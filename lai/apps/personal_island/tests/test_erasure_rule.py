"""D6 (owner, 2026-12-31): permanently erased progress removes the island selection, and nothing
else does. Reads never delete."""

# ruff: noqa: F811  (fixtures reused from other test modules are redefined as test arguments)

import pytest

from apps.personal_island import erasure_rule
from apps.personal_island import snapshot as snapshot_module
from apps.personal_island.models import ChildIslandSelection
from apps.personal_island.seed import seed_island
from apps.personal_island.tests.test_snapshot_evaluator import complete_cove
from apps.progression.models import WorldChange
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests.models import QuestProgress

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def content(imported_content, families, settings):
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()
    return families


def select(child, variant="variant-a"):
    return ChildIslandSelection.objects.create(
        child=child, slot_id="lighthouse", variant_key=variant
    )


def lighthouse(client, family, child):
    body = client(family).get(f"/api/v1/children/{child.pk}/island/").json()
    return next(s for s in body["slots"] if s["slotId"] == "lighthouse")


def test_erasing_the_quest_removes_only_that_childs_selection(content):
    a1, a2, b1 = content.a1, content.a2, content.b1
    for child in (a1, a2, b1):
        complete_cove(child)
        select(child)
    QuestProgress.objects.filter(child=a1).delete()  # the parent's quest clear, for one child
    assert erasure_rule.remove_unqualified_selections(a1) == 1
    assert not ChildIslandSelection.objects.filter(child=a1).exists()
    assert ChildIslandSelection.objects.filter(child=a2).exists()
    assert ChildIslandSelection.objects.filter(child=b1).exists()


def test_earning_it_again_after_an_erase_shows_ready_not_the_old_choice(content, api, cognito):
    child = content.a1
    complete_cove(child)
    select(child)
    QuestProgress.objects.filter(child=child).delete()
    erasure_rule.remove_unqualified_selections(child)
    # the world change survives a quest clear, so only a genuine new completion qualifies again
    assert WorldChange.objects.filter(child=child).count() == 1
    assert lighthouse(api, content.a, child)["state"] == "undeveloped"
    from django.utils import timezone

    from apps.personal_island.tests.test_snapshot_evaluator import Quest
    from apps.personal_island.tests.test_snapshot_evaluator import QuestProgress as QP
    from apps.quests.models import QuestStatus

    now = timezone.now()
    QP.objects.create(
        child=child,
        quest=Quest.objects.get(slug="pips-missing-treasure"),
        status=QuestStatus.COMPLETED,
        current_stage_id="return-to-pip",
        started_at=now,
        last_updated_at=now,
        completed_at=now,
    )
    again = lighthouse(api, content.a, child)
    assert again["state"] == "ready" and again["chosen"] is None


def test_progress_that_still_qualifies_loses_nothing(content):
    """An ordinary replay, a cosmetic reset and a scoring-only reset leave the quest and world
    change in place, so the hook finds the slot qualified and removes nothing."""
    child = content.a1
    complete_cove(child)
    select(child)
    assert erasure_rule.remove_unqualified_selections(child) == 0
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


def test_a_withdrawn_asset_is_not_an_erasure(content, monkeypatch):
    """Presentation problems never decide qualification: with eligibility true, nothing goes."""
    child = content.a1
    select(child)
    monkeypatch.setattr(snapshot_module, "_asset_ref", lambda definition: None)
    assert erasure_rule.remove_unqualified_selections(child, lambda c, rules: True) == 0
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


def test_a_read_never_deletes(content, api, cognito):
    child = content.a1
    select(child)  # no qualifying progress at all
    assert lighthouse(api, content.a, child)["state"] == "undeveloped"
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


def test_the_privacy_deletion_is_not_switchable_by_the_flag(content, settings):
    child = content.a1
    select(child)
    settings.LAI_MY_ISLAND_ENABLED = False
    assert erasure_rule.remove_unqualified_selections(child) == 1
    settings.LAI_MY_ISLAND_ENABLED = True
    assert not ChildIslandSelection.objects.filter(child=child).exists()


def test_retiring_every_variant_does_not_mass_delete_qualified_selections(content):
    from apps.personal_island.models import IslandImprovementDefinition, Status

    child = content.a1
    complete_cove(child)
    select(child)
    IslandImprovementDefinition.objects.filter(slot_id="lighthouse").update(status=Status.RETIRED)
    assert erasure_rule.remove_unqualified_selections(child) == 0


def test_a_malformed_rule_never_deletes_and_rolls_the_erase_back(content, caplog):
    from django.db import transaction

    from apps.personal_island.models import IslandImprovementDefinition, Status

    child = content.a1
    complete_cove(child)
    select(child)
    IslandImprovementDefinition.objects.filter(
        slot_id="lighthouse", status=Status.PUBLISHED
    ).update(eligibility=[{"kind": "bogus"}])
    with pytest.raises(erasure_rule.IslandConfigurationError), transaction.atomic():
        QuestProgress.objects.filter(child=child).delete()
        erasure_rule.remove_unqualified_selections(child)
    assert QuestProgress.objects.filter(child=child).exists()
    assert ChildIslandSelection.objects.filter(child=child).exists()
    assert str(child.pk) not in caplog.text and "lighthouse" in caplog.text


def test_a_failure_in_the_removal_rolls_back_the_surrounding_erase(content):
    from django.db import transaction

    child = content.a1
    complete_cove(child)
    select(child)

    def boom(c, rules):
        raise RuntimeError("fail")

    with pytest.raises(RuntimeError), transaction.atomic():
        QuestProgress.objects.filter(child=child).delete()
        erasure_rule.remove_unqualified_selections(child, boom)
    assert QuestProgress.objects.filter(child=child).exists()
    assert ChildIslandSelection.objects.filter(child=child).exists()


def test_cosmetic_reset_and_replay_delete_nothing(content, api, cognito):
    child = content.a1
    complete_cove(child)
    select(child)
    reset = api(content.a).post(f"/api/v1/children/{child.pk}/island/appearance/reset/")
    assert reset.status_code in (200, 204)
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
    assert QuestProgress.objects.filter(child=child).exists()
    assert WorldChange.objects.filter(child=child).exists()


def test_a_row_on_a_definition_only_slot_cannot_be_judged_so_nothing_is_deleted(content):
    child = content.a1
    complete_cove(child)
    ChildIslandSelection.objects.create(child=child, slot_id="library", variant_key="default")
    with pytest.raises(erasure_rule.IslandConfigurationError):
        erasure_rule.remove_unqualified_selections(child)
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


def test_an_unrelated_quest_clear_keeps_a_still_qualified_selection(content):
    child = content.a1
    complete_cove(child)
    select(child)
    assert erasure_rule.remove_unqualified_selections(child, lambda c, rules: True) == 0


def test_a_scoring_only_reset_leaves_the_selection_quest_and_world_change(content, api, cognito):
    child = content.a1
    complete_cove(child)
    select(child)
    response = api(content.a).delete(f"/api/v1/children/{child.pk}/scoring/")
    assert response.status_code == 200
    assert erasure_rule.remove_unqualified_selections(child) == 0
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
    assert QuestProgress.objects.filter(child=child).exists()
    assert WorldChange.objects.filter(child=child).exists()


def test_check_island_rules_reports_a_broken_rule_before_a_parent_hits_it(content):
    from io import StringIO

    from django.core.management import call_command
    from django.core.management.base import CommandError

    from apps.personal_island.models import IslandImprovementDefinition, Status

    out = StringIO()
    with pytest.raises(CommandError):  # the four definition-only slots have no rule yet
        call_command("check_island_rules", stdout=out)
    assert "unjudgeable: lighthouse" not in out.getvalue()
    assert "unjudgeable: library" in out.getvalue()
    IslandImprovementDefinition.objects.filter(
        slot_id="lighthouse", status=Status.PUBLISHED
    ).update(eligibility=[{"kind": "quest_completed", "questSlug": "no-such-quest"}])
    out = StringIO()
    with pytest.raises(CommandError):
        call_command("check_island_rules", stdout=out)
    assert "unjudgeable: lighthouse" in out.getvalue()


def test_retiring_the_only_published_default_is_refused_while_children_depend_on_it(content):
    from apps.personal_island.models import IslandImprovementDefinition, Status
    from apps.personal_island.validation import retire_definition

    child = content.a1
    complete_cove(child)
    select(child)
    IslandImprovementDefinition.objects.filter(slot_id="lighthouse").exclude(
        variant_key="default"
    ).update(status=Status.RETIRED)
    only_default = IslandImprovementDefinition.objects.get(
        slot_id="lighthouse", variant_key="default"
    )
    with pytest.raises(ValueError):
        retire_definition(only_default)
    only_default.refresh_from_db()
    assert only_default.status == Status.PUBLISHED
    assert ChildIslandSelection.objects.filter(child=child).count() == 1


QUEST_RULE = [{"kind": "quest_completed", "questSlug": "pips-missing-treasure"}]


def give_rule(slot_id, rule):
    from apps.personal_island.models import IslandImprovementDefinition

    IslandImprovementDefinition.objects.filter(slot_id=slot_id).update(eligibility=rule)


def test_a_qualified_selection_on_another_slot_survives_the_removal(content):
    """Only the unqualified slot's row goes: a still-qualified row on a second slot stays."""
    child = content.a1
    other_rule = QUEST_RULE  # the lighthouse keeps its own, different two-condition rule
    give_rule("library", other_rule)
    select(child)  # lighthouse: its rule will fail
    ChildIslandSelection.objects.create(child=child, slot_id="library", variant_key="default")
    removed = erasure_rule.remove_unqualified_selections(
        child, lambda c, rules: rules == other_rule
    )
    assert removed == 1
    assert list(
        ChildIslandSelection.objects.filter(child=child).values_list("slot_id", flat=True)
    ) == ["library"]


def test_the_function_is_atomic_on_its_own_outside_any_caller_transaction(content):
    """A failure after a partial delete leaves nothing deleted even when the caller opened no
    transaction of its own (pins the inner `atomic()`)."""
    child = content.a1
    give_rule(
        "botanical-garden", QUEST_RULE
    )  # judged first (slot order), found unqualified: deleted
    # "library" keeps its empty rule: it cannot be judged, so the function raises afterwards
    ChildIslandSelection.objects.create(
        child=child, slot_id="botanical-garden", variant_key="default"
    )
    ChildIslandSelection.objects.create(child=child, slot_id="library", variant_key="default")
    with pytest.raises(erasure_rule.IslandConfigurationError):
        erasure_rule.remove_unqualified_selections(child, lambda c, rules: False)
    assert ChildIslandSelection.objects.filter(child=child).count() == 2


# --- one evaluator instance, two children (it memoises per rule, on the destructive path) ---


def test_one_evaluator_instance_answers_each_child_on_its_own_records(content):
    """The memo key includes the child, so a shared instance never leaks one child's answer."""
    from apps.personal_island.seed import COVE_ELIGIBILITY

    qualifies, does_not = content.a1, content.a2
    complete_cove(qualifies)
    evaluate = snapshot_module.default_evaluator()
    assert evaluate(qualifies, COVE_ELIGIBILITY) is True
    assert evaluate(does_not, COVE_ELIGIBILITY) is False
    assert evaluate(qualifies, COVE_ELIGIBILITY) is True
    assert evaluate(does_not, COVE_ELIGIBILITY) is False


@pytest.mark.parametrize("qualified_first", [True, False])
def test_removal_with_one_shared_evaluator_removes_only_the_disqualified_childs_row(
    content, qualified_first
):
    qualifies, does_not = content.a1, content.a2
    complete_cove(qualifies)
    select(qualifies)
    select(does_not)
    evaluate = snapshot_module.default_evaluator()  # the SAME instance for both children
    order = (qualifies, does_not) if qualified_first else (does_not, qualifies)
    removed = [erasure_rule.remove_unqualified_selections(child, evaluate) for child in order]
    assert sum(removed) == 1
    assert ChildIslandSelection.objects.filter(child=qualifies).count() == 1
    assert ChildIslandSelection.objects.filter(child=does_not).count() == 0
