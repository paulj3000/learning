"""MLI-04 in the snapshot: the real eligibility check behind `default_evaluator()`.

The real content export and the seeded definitions, no monkeypatching of the evaluator: a child
who finished Pip's Missing Treasure sees the lighthouse ready, everyone else sees it undeveloped,
and the source records are read once per slot per request (LAI-13).
"""

import pytest
from django.utils import timezone

from apps.catalog.models import Quest
from apps.personal_island import eligibility as eligibility_module
from apps.personal_island.seed import seed_island
from apps.progression.services import record_world_change
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests.models import QuestProgress, QuestStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def content(imported_content, families, settings):  # noqa: F811
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()
    return families


def url(child):
    return f"/api/v1/children/{child.pk}/island/"


def slot(body, slot_id):
    return next(s for s in body["slots"] if s["slotId"] == slot_id)


def complete_cove(child):
    now = timezone.now()
    record_world_change(
        child,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="TREASURE_COVE_QUEST_COMPLETE",
    )
    QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug="pips-missing-treasure"),
        status=QuestStatus.COMPLETED,
        current_stage_id="return-to-pip",
        started_at=now,
        last_updated_at=now,
        completed_at=now,
    )


def test_a_child_who_finished_the_cove_sees_the_lighthouse_ready_and_others_do_not(content, api):
    complete_cove(content.a1)
    body = api(content.a).get(url(content.a1)).json()
    lighthouse = slot(body, "lighthouse")
    assert lighthouse["state"] == "ready"
    assert [o["variantKey"] for o in lighthouse["options"]] == ["default", "variant-a", "variant-b"]
    for sibling in (content.a2,):
        other = api(content.a).get(url(sibling)).json()
        assert slot(other, "lighthouse")["state"] == "undeveloped"
    stranger = api(content.b).get(url(content.b1)).json()
    assert slot(stranger, "lighthouse")["state"] == "undeveloped"


def test_the_other_four_slots_stay_undeveloped_for_an_eligible_child(content, api):
    complete_cove(content.a1)
    body = api(content.a).get(url(content.a1)).json()
    for slot_id in ("library", "botanical-garden", "invention-workshop", "museum"):
        assert slot(body, slot_id)["state"] == "undeveloped"


def test_the_check_runs_once_for_the_slot_per_request_not_once_per_variant(
    content, api, monkeypatch
):
    complete_cove(content.a1)
    calls = []
    real = eligibility_module.evaluate

    def spy(child, rules):
        calls.append(child.pk)
        return real(child, rules)

    monkeypatch.setattr(eligibility_module, "evaluate", spy)
    client = api(content.a)
    assert client.get(url(content.a1)).status_code == 200
    assert calls == [content.a1.pk]  # three lighthouse variants, one stored rule, one check
    client.get(url(content.a1))
    assert calls == [content.a1.pk, content.a1.pk]  # a new request asks again: no carry-over


def test_a_new_request_sees_a_change_the_previous_one_did_not(content, api):
    client = api(content.a)
    assert slot(client.get(url(content.a1)).json(), "lighthouse")["state"] == "undeveloped"
    complete_cove(content.a1)
    assert slot(client.get(url(content.a1)).json(), "lighthouse")["state"] == "ready"


def test_reading_the_snapshot_writes_no_world_change_or_quest_row(content, api):
    from apps.progression.models import WorldChange

    complete_cove(content.a1)
    before = (WorldChange.objects.count(), QuestProgress.objects.count())
    api(content.a).get(url(content.a1))
    api(content.a).get(url(content.a1))
    assert (WorldChange.objects.count(), QuestProgress.objects.count()) == before
