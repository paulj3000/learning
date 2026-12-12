"""Owner D7 (2026-12-08): the shared Django runner applies every kind of world change once.

LAI-NAV-01 fixed the client's stall at WORLD_CHANGE steps (6de9bdf0, 9638b4b4) in the shared
runner, with no per-adventure workaround. The owner asked for the consequences to be pinned
across kinds: a bridge repair, a door unlock, a gate set and an environment change. Each case
plays the real shipped step through the HTTP runner and checks:
- the change is recorded once, for the right place, and the progression read model shows it;
- a repeated request (same request id) records nothing again;
- a refresh (a new request for a step already passed) is refused and records nothing;
- an existing save that already holds the change advances without a second row;
- starting again resumes the same session at the next step (refresh and resume);
- the adventure's rewards are granted at most once.
The session is placed on the world-change step directly, so the earlier answers are not
retyped here; those are covered by each adventure's own tests.
"""

import json
import uuid

import pytest

from apps.game_sessions.models import AdventureSession
from apps.inventory.models import GrantedRule
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# (adventure, band, world-change step, location, change key): one shipped step per kind.
CASES = [
    pytest.param(
        "three-planks-for-the-bridge",
        "SPROUT",
        "bridge-mended",
        "pirate-builder-bay",
        "BRIDGE_REPAIRED",
        id="bridge-repair",
    ),
    pytest.param(
        "secret-door-chapter-2-pattern-lock",
        "EXPLORER",
        "door-opened",
        "castle-secret-passage",
        "CASTLE_SECRET_DOOR_OPENED",
        id="door-unlock",
    ),
    pytest.param(
        "the-tide-gate-calculation",
        "EXPLORER",
        "tide-gate-set",
        "pirate-builder-bay",
        "TIDE_GATE_SET",
        id="gate-set",
    ),
    pytest.param(
        "butterfly-chapter-2-plant-the-flowers",
        "SPROUT",
        "garden-replanted",
        "butterfly-garden",
        "BUTTERFLY_GARDEN_REPLANTED",
        id="environment-change",
    ),
]


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def start(client, child, slug):
    response = post(client, f"{base(child)}content/adventures/{slug}/start/")
    assert response.status_code in (200, 201), response.content
    return response.json()


def change(client, child, session_id, step_id, request_id):
    return post(
        client,
        f"{base(child)}sessions/{session_id}/answers/",
        {"stepId": step_id, "answer": {"kind": "world-change"}, "requestId": str(request_id)},
    )


def rows(child, location, key):
    return WorldChange.objects.filter(child=child, location_slug=location, change_key=key)


@pytest.fixture
def player(treasure, api):
    child = treasure.families.a1

    def as_band(band):
        child.age_band = band
        child.save(update_fields=["age_band"])
        return api(treasure.families.a), child

    return as_band


def on_step(child, slug, step_id, client):
    """A session for `slug`, placed on its world-change step."""
    session_id = start(client, child, slug)["session"]["id"]
    AdventureSession.objects.filter(pk=session_id).update(current_step_id=step_id)
    return session_id


@pytest.mark.parametrize(("slug", "band", "step_id", "location", "key"), CASES)
def test_a_world_change_applies_once_and_survives_retry_refresh_and_resume(
    player, slug, band, step_id, location, key
):
    client, child = player(band)
    session_id = on_step(child, slug, step_id, client)
    request_id = uuid.uuid4()

    first = change(client, child, session_id, step_id, request_id)
    assert first.status_code == 200, first.content
    assert first.json()["action"] == "ADVANCE"
    assert key in first.json()["worldChangeKeys"]
    assert rows(child, location, key).count() == 1
    # The child's world state (the progression read model) now shows the change.
    state = client.get(f"{base(child)}world-changes/")
    assert state.status_code == 200 and key in json.dumps(state.json())
    granted = GrantedRule.objects.filter(child=child).count()

    # A repeated request: the same answer replayed, nothing recorded or granted again.
    replay = change(client, child, session_id, step_id, request_id)
    assert replay.status_code == 200 and replay.json()["replayed"] is True
    assert rows(child, location, key).count() == 1

    # A refresh that re-sends the passed step as a new request is refused, recording nothing.
    stale = change(client, child, session_id, step_id, uuid.uuid4())
    assert stale.status_code != 200
    assert rows(child, location, key).count() == 1

    # Resume: starting again returns the same session, past the world-change step. A step that
    # finished the adventure leaves nothing to resume, and a new session starts instead.
    finished = first.json()["session"]["status"] == "COMPLETED"
    resumed = start(client, child, slug)
    assert (resumed["session"]["id"] == session_id) is not finished
    if not finished:
        assert resumed["step"]["id"] == first.json()["nextStepId"]
    assert GrantedRule.objects.filter(child=child).count() == granted


@pytest.mark.parametrize(("slug", "band", "step_id", "location", "key"), CASES)
def test_an_existing_save_that_already_has_the_change_advances_without_a_second_row(
    player, slug, band, step_id, location, key
):
    client, child = player(band)
    record_world_change(child, location_slug=location, change_type="CREATE", change_key=key)
    session_id = on_step(child, slug, step_id, client)

    response = change(client, child, session_id, step_id, uuid.uuid4())
    assert response.status_code == 200, response.content
    assert response.json()["action"] == "ADVANCE"
    assert rows(child, location, key).count() == 1
