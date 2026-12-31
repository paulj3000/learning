"""MLI-05 against real records and the real guards (LAI-13 review): the real eligibility check, an
unmocked recent sign-in, and a child's own session with the flag on."""

# ruff: noqa: F811  (fixtures reused from other test modules are redefined as test arguments)

import json
import time

import pytest

from apps.personal_island import erasure_rule
from apps.personal_island.models import ChildIslandSelection, ChildIslandSettingsAudit
from apps.personal_island.seed import seed_island
from apps.personal_island.tests.test_snapshot_evaluator import complete_cove
from apps.progression.models import WorldChange
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.users.tests.conftest import (  # noqa: F401  (fixtures reused for a live child session)
    child_client,
    child_pool,
    provision,
    sign_in,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def content(imported_content, families, settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()
    return families


def slot_url(child, slot="lighthouse"):
    return f"/api/v1/children/{child.pk}/island/slots/{slot}/"


def reset_url(child):
    return f"/api/v1/children/{child.pk}/island/appearance/reset/"


def settings_url(child):
    return f"/api/v1/children/{child.pk}/island/settings/"


def put(client, url, body, **extra):
    return client.put(url, data=json.dumps(body), content_type="application/json", **extra)


def error_of(response):
    body = dict(response.json()["error"])
    body.pop("requestId", None)
    body.pop("request_id", None)
    return body


def test_the_real_check_gates_a_choice_and_a_replay_adds_nothing(content, api, cognito):
    child = content.a1
    client = api(content.a)
    body = {"variantKey": "variant-a", "expectedRevision": 0}
    assert put(client, slot_url(child), body).status_code == 409  # not earned yet
    complete_cove(child)
    assert put(client, slot_url(child), body).status_code == 200
    assert put(client, slot_url(child), body).status_code == 200  # a retry
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
    assert WorldChange.objects.filter(child=child).count() == 1  # the island wrote nothing
    # a sibling in the same family has not earned it
    assert put(client, slot_url(content.a2), body).status_code == 409
    assert put(client, slot_url(content.a2), body).json()["code"] == "not_eligible"


def test_a_stale_sign_in_cannot_turn_the_switch_on_but_can_turn_it_off(
    content, api, token_for, cognito_revocation
):
    stale = api(
        token=token_for(
            content.a.cognito_sub, auth_time=int(time.time()) - 3600, iat=int(time.time()) - 3600
        )
    )
    refused = put(stale, settings_url(content.a1), {"childMayChange": True})
    assert refused.status_code == 403 and refused.json()["error"]["code"] == "recent_auth_required"
    assert not ChildIslandSettingsAudit.objects.exists()
    assert put(stale, settings_url(content.a1), {"childMayChange": False}).status_code == 200
    fresh = api(
        token=token_for(
            content.a.cognito_sub, auth_time=int(time.time()) - 30, iat=int(time.time()) - 30
        )
    )
    assert put(fresh, settings_url(content.a1), {"childMayChange": True}).status_code == 200
    audit = ChildIslandSettingsAudit.objects.get()
    assert (audit.actor, audit.old_value, audit.new_value) == ("PARENT", False, True)


def test_a_child_session_is_refused_the_parent_switch_in_every_way(
    content, provision, sign_in, api, cognito
):
    client, body = sign_in(provision(content.a, content.a1))
    csrf = {"HTTP_X_LAI_CHILD_CSRF": body["csrfToken"]}
    assert client.get(settings_url(content.a1)).status_code == 401
    assert (
        put(client, settings_url(content.a1), {"childMayChange": True}, **csrf).status_code == 401
    )
    assert not ChildIslandSettingsAudit.objects.exists()


def test_child_session_writes_aimed_at_a_sibling_or_stranger_are_the_same_404(
    content, provision, sign_in, api, cognito
):
    client, body = sign_in(provision(content.a, content.a1))
    csrf = {"HTTP_X_LAI_CHILD_CSRF": body["csrfToken"]}
    unknown = "00000000-0000-4000-8000-000000000009"
    payload = {"variantKey": "default", "expectedRevision": 0}
    answers = []
    for child_id in (content.a2.pk, content.b1.pk, unknown):
        slot = put(client, f"/api/v1/children/{child_id}/island/slots/lighthouse/", payload, **csrf)
        reset = client.post(f"/api/v1/children/{child_id}/island/appearance/reset/", **csrf)
        assert slot.status_code == reset.status_code == 404
        answers.append((error_of(slot), error_of(reset)))
    assert answers[0] == answers[1] == answers[2]
    assert not ChildIslandSelection.objects.exists()


def test_choose_applies_the_d6_switch_when_the_slot_is_ineligible(
    content, api, cognito, monkeypatch
):
    child = content.a1
    ChildIslandSelection.objects.create(child=child, slot_id="lighthouse", variant_key="variant-a")
    body = {"variantKey": "variant-a", "expectedRevision": 1}
    assert put(api(content.a), slot_url(child), body).status_code == 409
    assert ChildIslandSelection.objects.filter(child=child).count() == 1  # default: it survives
    monkeypatch.setattr(erasure_rule, "SELECTION_SURVIVES_SOURCE_ERASURE", False)
    assert put(api(content.a), slot_url(child), body).status_code == 409
    assert ChildIslandSelection.objects.filter(child=child).count() == 0


def test_a_first_write_with_a_non_zero_revision_is_stale(content, api, cognito):
    """With no stored row the only valid expected revision is 0 (kills the dropped-check mutant)."""
    child = content.a1
    complete_cove(child)
    client = api(content.a)
    stale = put(client, slot_url(child), {"variantKey": "variant-a", "expectedRevision": 3})
    assert stale.status_code == 409 and stale.json()["code"] == "stale_revision"
    assert not ChildIslandSelection.objects.filter(child=child).exists()
    ok = put(client, slot_url(child), {"variantKey": "variant-a", "expectedRevision": 0})
    assert ok.status_code == 200


def test_no_island_write_route_changes_a_world_change_row(content, api, cognito):
    """D2: the island never writes WorldChange. PUT slot, PUT settings and POST reset leave the
    child's rows identical (audited in progression/tests/test_world_change_audit.py)."""
    child = content.a1
    complete_cove(child)
    before = sorted(
        WorldChange.objects.values_list("pk", "child_id", "location_slug", "change_key")
    )
    assert before  # the cove world change is there
    client = api(content.a)
    assert (
        put(client, slot_url(child), {"variantKey": "variant-a", "expectedRevision": 0}).status_code
        == 200
    )
    assert put(client, settings_url(child), {"childMayChange": False}).status_code == 200
    assert client.post(reset_url(child)).status_code in (200, 204)
    after = sorted(WorldChange.objects.values_list("pk", "child_id", "location_slug", "change_key"))
    assert after == before
