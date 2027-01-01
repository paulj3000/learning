"""D6 call site (owner, 2026-12-31): the parent's quest clear, `DELETE children/<id>/quests/`, is
the explicit erasure event. It removes that child's island selection in the same transaction,
whatever the island flag says, and a failure rolls the whole clear back. Real Postgres, real content
export, real records, no mocked eligibility. Only the rollback test stubs the island function."""

# ruff: noqa: F811  (fixtures reused from other test modules are redefined as test arguments)

import json

import pytest
from django.utils import timezone

from apps.personal_island import erasure_rule
from apps.personal_island.models import ChildIslandSelection, IslandImprovementDefinition
from apps.personal_island.seed import seed_island
from apps.personal_island.tests.test_snapshot_evaluator import complete_cove
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests.models import QuestProgress, QuestStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

BODY = {"variantKey": "variant-a", "expectedRevision": 0}


@pytest.fixture
def content(imported_content, families, settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()
    return families


def quests_url(child):
    return f"/api/v1/children/{child.pk}/quests/"


def island_url(child):
    return f"/api/v1/children/{child.pk}/island/"


def slot_url(child):
    return f"/api/v1/children/{child.pk}/island/slots/lighthouse/"


def put_choice(client, child):
    return client.put(slot_url(child), data=json.dumps(BODY), content_type="application/json")


def lighthouse(client, child):
    body = client.get(island_url(child)).json()
    return next(s for s in body["slots"] if s["slotId"] == "lighthouse")


def earn_and_choose(client, child):
    complete_cove(child)
    assert put_choice(client, child).status_code == 200
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


def counts(child):
    return (
        QuestProgress.objects.filter(child=child).count(),
        WorldChange.objects.filter(child=child).count(),
        ChildIslandSelection.objects.filter(child=child).count(),
    )


def assert_safe_refusal(response):
    """A retryable refusal: stable code, fixed message, a request id header, no slot or rule."""
    assert response.status_code == 503
    body = response.json()["error"]
    assert body["code"] == "island_configuration_error"
    assert body["message"] == "Your changes were not made. Please try again later."
    assert response["X-Request-ID"]
    text = response.content.decode().lower()
    for leak in ("lighthouse", "slot", "eligib", "rule", "nonsense", "traceback"):
        assert leak not in text


def test_clear_removes_that_childs_selection_and_only_that_childs(content, api, cognito):
    client = api(content.a)
    other_family = api(content.b)
    earn_and_choose(client, content.a1)
    earn_and_choose(client, content.a2)
    earn_and_choose(other_family, content.b1)
    assert client.delete(quests_url(content.a1)).status_code == 204
    assert counts(content.a1) == (0, 1, 0)  # quest rows and selection gone; the world change stays
    assert counts(content.a2) == (1, 1, 1)  # sibling untouched
    assert counts(content.b1) == (1, 1, 1)  # another family untouched
    assert lighthouse(client, content.a1)["state"] == "undeveloped"
    assert lighthouse(client, content.a2)["state"] == "built"


def test_the_flag_being_off_does_not_stop_the_erasure(content, api, cognito, settings):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    settings.LAI_MY_ISLAND_ENABLED = False
    assert client.delete(quests_url(content.a1)).status_code == 204
    assert ChildIslandSelection.objects.filter(child=content.a1).count() == 0
    settings.LAI_MY_ISLAND_ENABLED = True  # turning it back on must not bring the choice back
    assert lighthouse(client, content.a1)["state"] == "undeveloped"


def test_earning_it_again_after_a_clear_shows_ready_not_the_old_choice(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    client.delete(quests_url(content.a1))
    now = timezone.now()
    from apps.catalog.models import Quest

    QuestProgress.objects.create(
        child=content.a1,
        quest=Quest.objects.get(slug="pips-missing-treasure"),
        status=QuestStatus.COMPLETED,
        current_stage_id="return-to-pip",
        started_at=now,
        last_updated_at=now,
        completed_at=now,
    )
    again = lighthouse(client, content.a1)
    assert again["state"] == "ready" and again["chosen"] is None
    assert WorldChange.objects.filter(child=content.a1).count() == 1  # still exactly one


def test_a_scoring_only_erase_keeps_the_quest_the_world_change_and_the_choice(
    content, api, cognito
):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    before = counts(content.a1)
    assert client.delete(f"/api/v1/children/{content.a1.pk}/scoring/").status_code == 200
    assert counts(content.a1) == before
    assert lighthouse(client, content.a1)["state"] == "built"


def test_an_ordinary_replay_keeps_the_choice_and_adds_nothing(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    before = counts(content.a1)
    record_world_change(
        content.a1,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="TREASURE_COVE_QUEST_COMPLETE",
    )
    assert put_choice(client, content.a1).status_code == 200  # the same choice again
    assert counts(content.a1) == before
    assert lighthouse(client, content.a1)["state"] == "built"


def test_a_cosmetic_reset_keeps_the_quest_and_the_world_change(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    reset = client.post(f"/api/v1/children/{content.a1.pk}/island/appearance/reset/")
    assert reset.status_code == 200
    assert counts(content.a1) == (1, 1, 1)  # the row stays: the slot is still built
    row = ChildIslandSelection.objects.get(child=content.a1)
    assert row.variant_key == "default"  # only the look went back to the default
    assert lighthouse(client, content.a1)["state"] == "built"


def test_deleting_the_child_leaves_no_island_rows(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    pk = content.a1.pk
    content.a1.delete()
    assert not ChildIslandSelection.objects.filter(child_id=pk).exists()


def test_a_clear_for_a_child_with_no_choice_changes_nothing_else(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a2)
    complete_cove(content.a1)  # a quest row but no island choice
    assert client.delete(quests_url(content.a1)).status_code == 204
    assert counts(content.a1) == (0, 1, 0)
    assert counts(content.a2) == (1, 1, 1)


def test_another_family_cannot_clear_a_childs_quests_or_choice(content, api, cognito):
    earn_and_choose(api(content.a), content.a1)
    before = counts(content.a1)
    assert api(content.b).delete(quests_url(content.a1)).status_code == 404
    assert counts(content.a1) == before


def test_if_the_island_function_raises_the_clear_rolls_back(content, api, cognito, monkeypatch):
    client = api(content.a)
    earn_and_choose(client, content.a1)

    def boom(child, evaluate=None):
        raise erasure_rule.IslandConfigurationError("lighthouse")

    monkeypatch.setattr(erasure_rule, "remove_unqualified_selections", boom)
    response = client.delete(quests_url(content.a1))
    assert_safe_refusal(response)
    assert counts(content.a1) == (1, 1, 1)  # nothing deleted, nothing half erased


def test_a_malformed_stored_rule_fails_the_clear_and_keeps_the_quest(content, api, cognito):
    client = api(content.a)
    earn_and_choose(client, content.a1)
    IslandImprovementDefinition.objects.filter(slot_id="lighthouse").update(
        eligibility=[{"kind": "nonsense"}]
    )
    response = client.delete(quests_url(content.a1))
    assert_safe_refusal(response)
    assert counts(content.a1) == (1, 1, 1)
    assert response.json()["error"]["code"] == "island_configuration_error"
