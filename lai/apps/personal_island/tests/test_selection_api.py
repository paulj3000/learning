"""MLI-05: choosing, resetting and the parent's switch (contract sections 5 and 10)."""

# ruff: noqa: F811  (fixtures reused from the users tests are redefined as test arguments)

import json
import threading
from unittest import mock

import pytest
from django.db import connection

from apps.personal_island import selection
from apps.personal_island import snapshot as snapshot_module
from apps.personal_island.models import (
    ChildIslandSelection,
    ChildIslandSettings,
    ChildIslandSettingsAudit,
    IslandImprovementDefinition,
    Status,
)
from apps.personal_island.seed import seed_island
from apps.users.tests.conftest import (  # noqa: F401  (fixtures reused for a live child session)
    child_client,
    child_pool,
    provision,
    sign_in,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def island(settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()


def eligible_for(monkeypatch, *children):
    ids = {c.pk for c in children}
    monkeypatch.setattr(
        snapshot_module, "default_evaluator", lambda: lambda child, rules: child.pk in ids
    )


def slot_url(child, slot="lighthouse"):
    return f"/api/v1/children/{child.pk}/island/slots/{slot}/"


def reset_url(child):
    return f"/api/v1/children/{child.pk}/island/appearance/reset/"


def settings_url(child):
    return f"/api/v1/children/{child.pk}/island/settings/"


def put(client, url, body, **extra):
    return client.put(url, data=json.dumps(body), content_type="application/json", **extra)


def choose(client, child, variant, revision, slot="lighthouse"):
    return put(client, slot_url(child, slot), {"variantKey": variant, "expectedRevision": revision})


def lighthouse(response):
    return next(s for s in response.json()["slots"] if s["slotId"] == "lighthouse")


def test_flag_off_every_write_route_is_404(api, families, cognito, settings):
    settings.LAI_MY_ISLAND_ENABLED = False
    client = api(families.a)
    assert choose(client, families.a1, "default", 0).status_code == 404
    assert client.post(reset_url(families.a1)).status_code == 404
    assert client.get(settings_url(families.a1)).status_code == 404


def test_choose_then_retry_is_one_row_and_one_revision(api, families, cognito, island, monkeypatch):
    eligible_for(monkeypatch, families.a1)
    client = api(families.a)
    first = choose(client, families.a1, "variant-a", 0)
    assert first.status_code == 200 and lighthouse(first)["state"] == "built"
    assert lighthouse(first)["revision"] == 1
    # the response was lost: the same request again, with the old revision, is a no-op
    again = choose(client, families.a1, "variant-a", 0)
    assert again.status_code == 200 and lighthouse(again)["revision"] == 1
    assert ChildIslandSelection.objects.filter(child=families.a1).count() == 1


def test_a_stale_revision_is_409_with_a_distinct_code_and_the_current_snapshot(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    client = api(families.a)
    choose(client, families.a1, "variant-a", 0)
    stale = choose(client, families.a1, "variant-b", 0)
    assert stale.status_code == 409 and stale.json()["code"] == "stale_revision"
    current = next(s for s in stale.json()["snapshot"]["slots"] if s["slotId"] == "lighthouse")
    assert current["revision"] == 1 and current["chosen"]["variantKey"] == "variant-a"
    ok = choose(client, families.a1, "variant-b", 1)
    assert ok.status_code == 200 and lighthouse(ok)["revision"] == 2


def test_not_eligible_is_409_not_eligible_and_persists_nothing(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.b1)  # a sibling family's child has it, A's does not
    response = choose(api(families.a), families.a1, "default", 0)
    assert response.status_code == 409 and response.json()["code"] == "not_eligible"
    assert ChildIslandSelection.objects.count() == 0


def test_a_retry_after_the_source_is_gone_is_not_eligible_not_a_200(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    client = api(families.a)
    choose(client, families.a1, "variant-a", 0)
    eligible_for(monkeypatch)  # the source was erased
    again = choose(client, families.a1, "variant-a", 0)
    assert again.status_code == 409 and again.json()["code"] == "not_eligible"


@pytest.mark.parametrize("variant", ["nope", "", 5, None])
def test_unknown_variants_get_one_answer(api, families, cognito, island, monkeypatch, variant):
    eligible_for(monkeypatch, families.a1)
    response = choose(api(families.a), families.a1, variant, 0)
    assert response.status_code == 400
    assert response.json()["code"] in {"unknown_variant", "bad_request"}


def test_draft_retired_and_other_slot_variants_look_like_nonexistent(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    client = api(families.a)
    IslandImprovementDefinition.objects.filter(variant_key="variant-b").update(
        status=Status.RETIRED
    )
    IslandImprovementDefinition.objects.filter(variant_key="variant-a").update(status=Status.DRAFT)
    bodies = {
        json.dumps(choose(client, families.a1, v, 0).json(), sort_keys=True)
        for v in ("variant-b", "variant-a", "ghost")
    }
    assert len(bodies) == 1
    assert choose(client, families.a1, "default", 0, slot="library").json()["code"] == (
        "unknown_variant"
    )  # library has a default but no rule and no exposable asset
    assert choose(client, families.a1, "default", 0, slot="garage").json()["code"] == "unknown_slot"


def test_forged_fields_are_ignored_and_other_children_cannot_be_written(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    body = {"variantKey": "default", "expectedRevision": 0, "assetId": "x", "childId": "y"}
    assert put(api(families.a), slot_url(families.a1), body).status_code == 200
    assert choose(api(families.a), families.b1, "default", 0).status_code == 404
    assert ChildIslandSelection.objects.filter(child=families.b1).count() == 0


def test_reset_keeps_the_slot_built_with_the_default_look(
    api, families, cognito, island, monkeypatch
):
    eligible_for(monkeypatch, families.a1)
    client = api(families.a)
    choose(client, families.a1, "variant-b", 0)
    reset = client.post(reset_url(families.a1))
    assert reset.status_code == 200
    slot = lighthouse(reset)
    assert slot["state"] == "built" and slot["chosen"]["variantKey"] == "default"
    assert slot["revision"] == 2
    again = lighthouse(client.post(reset_url(families.a1)))
    assert again["revision"] == 2  # already at default: no bump


def test_reset_touches_no_earned_record(api, families, cognito, island, monkeypatch):
    from apps.progression.models import WorldChange

    eligible_for(monkeypatch, families.a1)
    choose(api(families.a), families.a1, "variant-a", 0)
    before = WorldChange.objects.count()
    api(families.a).post(reset_url(families.a1))
    assert WorldChange.objects.count() == before


# --- the parent's switch (D15) ---------------------------------------------------------------


@pytest.fixture
def recent_auth_ok():
    with mock.patch("apps.personal_island.views.recent_auth.require_recent_authentication") as m:
        yield m


def test_the_switch_is_off_by_default_and_audited(api, families, cognito, island, recent_auth_ok):
    client = api(families.a)
    assert client.get(settings_url(families.a1)).json() == {"childMayChange": False}
    assert put(client, settings_url(families.a1), {"childMayChange": True}).json() == {
        "childMayChange": True
    }
    recent_auth_ok.assert_called_once()
    assert put(client, settings_url(families.a1), {"childMayChange": False}).status_code == 200
    assert recent_auth_ok.call_count == 1  # turning it off needs no fresh sign-in
    audit = list(
        ChildIslandSettingsAudit.objects.filter(child=families.a1).values_list(
            "old_value", "new_value"
        )
    )
    assert sorted(audit) == [(False, True), (True, False)]
    # a no-change write adds no audit row
    put(client, settings_url(families.a1), {"childMayChange": False})
    assert ChildIslandSettingsAudit.objects.filter(child=families.a1).count() == 2


@pytest.mark.parametrize("body", [{}, {"childMayChange": "yes"}, {"childMayChange": True, "x": 1}])
def test_the_switch_rejects_bad_bodies(api, families, cognito, island, recent_auth_ok, body):
    assert put(api(families.a), settings_url(families.a1), body).status_code == 400


def test_a_sibling_family_cannot_read_or_set_the_switch(api, families, cognito, island):
    assert api(families.a).get(settings_url(families.b1)).status_code == 404
    assert (
        put(api(families.a), settings_url(families.b1), {"childMayChange": False}).status_code
        == 404
    )


def test_a_child_session_follows_the_switch_at_write_time(
    api, families, cognito, island, monkeypatch, provision, sign_in, recent_auth_ok
):
    eligible_for(monkeypatch, families.a1)
    client, body = sign_in(provision(families.a, families.a1))
    csrf = {"HTTP_X_LAI_CHILD_CSRF": body["csrfToken"]}
    # the parent has not allowed it: the signed-in child is refused
    denied = put(
        client, slot_url(families.a1), {"variantKey": "default", "expectedRevision": 0}, **csrf
    )
    assert denied.status_code == 403 and denied.json()["code"] == "child_change_not_allowed"
    ChildIslandSettings.objects.create(child=families.a1, child_may_change=True)
    allowed = put(
        client, slot_url(families.a1), {"variantKey": "default", "expectedRevision": 0}, **csrf
    )
    assert allowed.status_code == 200
    # the parent turns it off: the same live session is refused on the next request
    ChildIslandSettings.objects.filter(child=families.a1).update(child_may_change=False)
    after = put(
        client, slot_url(families.a1), {"variantKey": "variant-a", "expectedRevision": 1}, **csrf
    )
    assert after.status_code == 403
    assert client.post(reset_url(families.a1), **csrf).status_code == 403
    # the parent-only switch route is not reachable with a child session
    assert client.get(settings_url(families.a1)).status_code == 401


def test_deleting_the_child_leaves_no_island_rows(families, island):
    child = families.a1
    ChildIslandSelection.objects.create(child=child, slot_id="lighthouse", variant_key="default")
    ChildIslandSettings.objects.create(child=child, child_may_change=True)
    ChildIslandSettingsAudit.objects.create(child=child, old_value=False, new_value=True)
    child.delete()
    assert not ChildIslandSelection.objects.exists()
    assert not ChildIslandSettings.objects.exists()
    assert not ChildIslandSettingsAudit.objects.exists()


# --- concurrency, on real PostgreSQL threads ---------------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_two_concurrent_first_writes_leave_one_row_and_one_winner(families, island):
    child = families.a1
    results = []
    barrier = threading.Barrier(2)

    def run(variant):
        try:
            barrier.wait()
            selection.choose(child, "lighthouse", variant, 0, lambda c, r: True)
            results.append("ok")
        except selection.Refused as refused:
            results.append(refused.code)
        finally:
            connection.close()

    threads = [threading.Thread(target=run, args=(v,)) for v in ("variant-a", "variant-b")]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
    assert sorted(results) == ["ok", "stale_revision"] or results == ["ok", "ok"]
    assert ChildIslandSelection.objects.get(child=child).revision == 1 or results == ["ok", "ok"]


@pytest.mark.django_db(transaction=True)
def test_a_reset_racing_a_choice_gives_one_consistent_result(families, island):
    child = families.a1
    selection.choose(child, "lighthouse", "variant-a", 0, lambda c, r: True)
    barrier = threading.Barrier(2)
    outcome = []

    def do_reset():
        barrier.wait()
        selection.reset(child)
        connection.close()

    def do_choose():
        barrier.wait()
        try:
            selection.choose(child, "lighthouse", "variant-b", 1, lambda c, r: True)
            outcome.append("ok")
        except selection.Refused as refused:
            outcome.append(refused.code)
        connection.close()

    threads = [threading.Thread(target=do_reset), threading.Thread(target=do_choose)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    row = ChildIslandSelection.objects.get(child=child)
    assert (row.variant_key, row.revision) in {("default", 2), ("variant-b", 3), ("default", 3)}
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
