"""MLI-03: the child-scoped island snapshot (contract sections 4, 5 and 10)."""

# ruff: noqa: F811  (fixtures reused from the users tests are redefined as test arguments)

import json

import pytest

from apps.personal_island import snapshot as snapshot_module
from apps.personal_island.models import ChildIslandSelection, IslandImprovementDefinition, Status
from apps.personal_island.seed import seed_island
from apps.users.tests.conftest import (  # noqa: F401  (fixtures reused for a live child session)
    child_client,
    child_pool,
    provision,
    sign_in,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

FORBIDDEN = ("mastery", "learning_points", "score", "evidence", "licence", "quest", "nickname")


@pytest.fixture
def island(settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()


def url(child):
    return f"/api/v1/children/{child.pk}/island/"


def eligible_for(monkeypatch, *children):
    ids = {c.pk for c in children}
    monkeypatch.setattr(
        snapshot_module,
        "default_evaluator",
        lambda: lambda child, rules: child.pk in ids,
    )


def without_request_id(body):
    error = dict(body["error"])
    error.pop("requestId", None)
    error.pop("request_id", None)
    return error


def slot(body, slot_id):
    return next(s for s in body["slots"] if s["slotId"] == slot_id)


def test_flag_off_every_caller_with_access_gets_404(api, families, cognito, settings):
    settings.LAI_MY_ISLAND_ENABLED = False
    seed_island()
    assert api(families.a).get(url(families.a1)).status_code == 404


def test_default_settings_have_the_routes_live(api, families, cognito):
    """No override: the shipped default is on (owner decision 2026-12-31)."""
    seed_island()
    assert api(families.a).get(url(families.a1)).status_code == 200


def test_unauthenticated_is_refused_whether_the_flag_is_on_or_off(api, families, island):
    assert api().get(url(families.a1)).status_code == 401


def test_sibling_and_stranger_are_the_same_404(api, families, cognito, island):
    own = api(families.a).get(url(families.a1))
    foreign = api(families.a).get(url(families.b1))
    unknown = api(families.a).get("/api/v1/children/00000000-0000-4000-8000-000000000009/island/")
    assert own.status_code == 200
    assert foreign.status_code == unknown.status_code == 404
    assert without_request_id(foreign.json()) == without_request_id(unknown.json())


def test_no_published_template_is_a_404_not_a_500(api, families, cognito, settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    assert api(families.a).get(url(families.a1)).status_code == 404


def test_a_fresh_child_sees_five_undeveloped_slots_in_order(api, families, cognito, island):
    response = api(families.a).get(url(families.a1))
    body = response.json()
    assert response["Cache-Control"] == "private, no-cache"
    assert body["schemaVersion"] == 1 and body["template"]["templateId"] == "my-island"
    assert [s["slotId"] for s in body["slots"]] == [
        "lighthouse",
        "library",
        "botanical-garden",
        "invention-workshop",
        "museum",
    ]
    assert {s["state"] for s in body["slots"]} == {"undeveloped"}
    assert all(
        s["options"] == [] and s["chosen"] is None and s["revision"] == 0 for s in body["slots"]
    )


def test_eligible_child_sees_ready_with_every_lighthouse_option_pending(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    body = api(families.a).get(url(families.a1)).json()
    lighthouse = slot(body, "lighthouse")
    assert lighthouse["state"] == "ready" and lighthouse["chosen"] is None
    assert [o["variantKey"] for o in lighthouse["options"]] == ["default", "variant-a", "variant-b"]
    assert all(
        o["assetRef"] == {"kind": "pending", "pendingReason": "D5_LIGHTHOUSE_ASSET"}
        for o in lighthouse["options"]
    )
    # definition-only slots stay undeveloped even for an eligible child
    assert slot(body, "library")["state"] == "undeveloped"


def test_a_selection_makes_it_built_and_belongs_to_one_child(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1, families.a2)
    ChildIslandSelection.objects.create(
        child=families.a1, slot_id="lighthouse", variant_key="variant-a", revision=3
    )
    mine = slot(api(families.a).get(url(families.a1)).json(), "lighthouse")
    sibling = slot(api(families.a).get(url(families.a2)).json(), "lighthouse")
    assert mine["state"] == "built" and mine["chosen"]["variantKey"] == "variant-a"
    assert mine["revision"] == 3
    assert sibling["state"] == "ready" and sibling["revision"] == 0


def test_a_retired_choice_resolves_to_its_fallback_and_never_raises(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    ChildIslandSelection.objects.create(
        child=families.a1, slot_id="lighthouse", variant_key="variant-a"
    )
    retired = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="variant-a")
    retired.status = Status.RETIRED
    retired.save()
    chosen = slot(api(families.a).get(url(families.a1)).json(), "lighthouse")["chosen"]
    assert chosen["variantKey"] == "default"


def test_a_choice_with_no_eligibility_reads_undeveloped_not_resurrected(
    api, families, cognito, island
):
    ChildIslandSelection.objects.create(
        child=families.a1, slot_id="lighthouse", variant_key="variant-a"
    )
    lighthouse = slot(api(families.a).get(url(families.a1)).json(), "lighthouse")
    assert lighthouse["state"] == "undeveloped" and lighthouse["chosen"] is None


def test_the_child_snapshot_leaks_nothing_parent_only(api, families, cognito, island, monkeypatch):
    eligible_for(monkeypatch, families.a1)
    ChildIslandSelection.objects.create(
        child=families.a1, slot_id="lighthouse", variant_key="default"
    )
    text = json.dumps(api(families.a).get(url(families.a1)).json()).lower()
    for word in FORBIDDEN:
        assert word not in text
    assert "TREASURE_COVE".lower() not in text and "pips-missing".lower() not in text


def test_deleting_the_child_leaves_no_island_rows(families, island):
    ChildIslandSelection.objects.create(
        child=families.a1, slot_id="lighthouse", variant_key="default"
    )
    families.a1.delete()
    assert ChildIslandSelection.objects.count() == 0


def test_an_asset_without_a_published_version_is_left_out_at_read_time():
    from types import SimpleNamespace

    def definition(version):
        asset = SimpleNamespace(asset_id="lighthouse-x", default_version=version)
        return SimpleNamespace(asset_id=1, asset=asset, pending_reason="")

    published = SimpleNamespace(status="PUBLISHED")
    assert snapshot_module._asset_ref(definition(published)) == {
        "kind": "asset",
        "assetId": "lighthouse-x",
    }
    assert snapshot_module._asset_ref(definition(None)) is None
    assert snapshot_module._asset_ref(definition(SimpleNamespace(status="RETIRED"))) is None


# --- a child's own session, flag on (the generic sweep runs with the flag off) -----------------


def test_a_child_session_reads_its_own_island_and_a_sibling_and_stranger_are_the_same_404(
    api, families, cognito, island, provision, sign_in
):
    client, _body = sign_in(provision(families.a, families.a1))
    own = client.get(url(families.a1))
    sibling = client.get(url(families.a2))
    stranger = client.get(url(families.b1))
    unknown = client.get("/api/v1/children/00000000-0000-4000-8000-000000000009/island/")
    assert own.status_code == 200 and own.json()["schemaVersion"] == 1
    assert sibling.status_code == stranger.status_code == unknown.status_code == 404
    assert (
        without_request_id(sibling.json())
        == without_request_id(stranger.json())
        == without_request_id(unknown.json())
    )


def test_the_121st_request_in_a_minute_is_throttled(api, families, cognito, island):
    from django.core.cache import cache

    cache.clear()
    client = api(families.a)
    codes = [client.get(url(families.a1)).status_code for _ in range(121)]
    assert codes[:120] == [200] * 120 and codes[120] == 429
    cache.clear()
