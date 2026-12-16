"""A child who signed in on their own plays through the adventure lifecycle (ADR-075, ADR-085).

LAI-08 child sign-in v2 (replacement of PR #119 on main). The child-session allowlist gained the
lifecycle entry routes, the Navigation Engine's destinations and the adventure director; the
learning profile, its preferences and the parent's learning insights stay parent-only. These run
on real content ("Repair the Moonlight Bridge", Pathfinder) with the child's own cookie, never a
parent token.
"""

import json
import uuid

import pytest
from django.utils import timezone

from apps.game_sessions.models import AdventureSession, SessionStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SLUG = "repair-the-moonlight-bridge"


def child_url(child, suffix=""):
    return f"/api/v1/children/{child.pk}/{suffix}"


def entry_url(child, action=""):
    return child_url(child, f"adventures/{SLUG}/entry/" + (f"{action}/" if action else ""))


def write(client, csrf, url, body=None):
    return client.post(
        url,
        json.dumps({"requestId": str(uuid.uuid4()), **(body or {})}),
        content_type="application/json",
        HTTP_X_LAI_CHILD_CSRF=csrf,
    )


@pytest.fixture
def child(treasure, provision, sign_in):
    """(client, csrf, child): the Pathfinder signed in with their own sign-in."""
    families = treasure.families
    client, body = sign_in(provision(families.a, families.a1))
    return client, body["csrfToken"], families.a1


def test_the_child_goes_through_the_whole_entry_lifecycle_on_their_own(child):
    client, csrf, me = child
    first = client.get(entry_url(me))
    assert first.status_code == 200, first.content
    assert first.json()["state"] == "NEW"

    started = write(client, csrf, entry_url(me, "start"))
    assert started.status_code in (200, 201), started.content
    session = AdventureSession.objects.get(child=me, adventure__slug=SLUG)

    back = client.get(entry_url(me)).json()
    assert back["state"] == "IN_PROGRESS"
    assert back["openSession"]["id"] == str(session.pk)

    saved = write(
        client,
        csrf,
        entry_url(me, "checkpoint"),
        {"sessionId": str(session.pk), "attempt": 1, "checkpointId": "bay:dock"},
    )
    assert saved.status_code == 200, saved.content

    continued = write(client, csrf, entry_url(me, "continue"), {"sessionId": str(session.pk)})
    assert continued.status_code == 200, continued.content

    over = write(client, csrf, entry_url(me, "start-over"), {"sessionId": str(session.pk)})
    assert over.status_code in (200, 201), over.content
    session.refresh_from_db()
    assert session.status == SessionStatus.ABANDONED  # set aside, never deleted
    assert AdventureSession.objects.filter(child=me, status=SessionStatus.ACTIVE).count() == 1


def test_play_again_is_open_to_the_child_after_a_completion(child):
    client, csrf, me = child
    write(client, csrf, entry_url(me, "start"))
    AdventureSession.objects.filter(child=me, adventure__slug=SLUG).update(
        status=SessionStatus.COMPLETED, completed_at=timezone.now()
    )
    again = write(client, csrf, entry_url(me, "play-again"))
    assert again.status_code in (200, 201), again.content
    assert AdventureSession.objects.filter(child=me, adventure__slug=SLUG).count() == 2


def test_the_child_reads_their_destinations(child):
    client, _, me = child
    assert client.get(child_url(me, "destinations/")).status_code == 200


def test_entry_writes_need_the_child_csrf_header(child):
    client, _, me = child
    response = client.post(
        entry_url(me, "start"),
        json.dumps({"requestId": str(uuid.uuid4())}),
        content_type="application/json",
    )
    assert response.status_code == 403
    assert not AdventureSession.objects.filter(child=me).exists()


@pytest.mark.parametrize("who", ["a2", "b1"])
def test_a_child_session_never_reaches_a_siblings_or_strangers_entry(treasure, child, who):
    client, csrf, _ = child
    other = getattr(treasure.families, who)
    assert client.get(entry_url(other)).status_code == 404
    assert write(client, csrf, entry_url(other, "start")).status_code == 404
    assert not AdventureSession.objects.filter(child=other).exists()
