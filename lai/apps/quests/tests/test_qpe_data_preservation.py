"""QPE-10: Player data preservation tests.

Verifies that existing QuestProgress records are correctly handled by the QPE
service layer and that it never silently resets progress.

Uses SimpleTestCase with mocks to stay fast and DB-free.
"""

from unittest.mock import MagicMock, patch, PropertyMock
from django.test import SimpleTestCase

from apps.quests.models import QuestStatus
from apps.quests.qpe_service import QuestAvailability, QuestProgressionEngine


def _make_child(age_band="PATHFINDER", pk="child-1"):
    child = MagicMock()
    child.pk = pk
    child.age_band = age_band
    return child


def _make_quest(slug="test-quest", active=True, age_bands=None, source=None, sort_order=0):
    quest = MagicMock()
    quest.slug = slug
    quest.active = active
    quest.age_bands = age_bands or ["PATHFINDER"]
    quest.source = source or {"stages": [], "prerequisites": []}
    quest.sort_order = sort_order
    quest.pk = slug
    return quest


def _make_progress(quest, status=QuestStatus.ACTIVE, completed_stage_ids=None,
                   completed_objective_ids=None, current_stage_id="stage-1"):
    progress = MagicMock()
    progress.quest = quest
    progress.status = status
    progress.current_stage_id = current_stage_id
    progress.completed_stage_ids = completed_stage_ids or []
    progress.completed_objective_ids = completed_objective_ids or []
    progress.started_at = None
    progress.completed_at = None
    return progress


class TestDataPreservationActiveQuest(SimpleTestCase):
    """QPE returns ACTIVE for existing active quest — does not reset it."""

    def test_active_quest_returned_as_active(self):
        child = _make_child()
        quest = _make_quest()
        progress = _make_progress(quest, status=QuestStatus.ACTIVE)

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = progress

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            result = engine.get_quest_availability(child, quest)

        self.assertEqual(result, QuestAvailability.ACTIVE)

    def test_active_quest_not_locked(self):
        """QPE never returns LOCKED for an already-active quest."""
        child = _make_child()
        quest = _make_quest()
        progress = _make_progress(quest, status=QuestStatus.ACTIVE)

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = progress

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            result = engine.get_quest_availability(child, quest)

        self.assertNotEqual(result, QuestAvailability.LOCKED)

    def test_completed_stage_ids_preserved(self):
        """QPE does not modify completed_stage_ids on existing progress."""
        child = _make_child()
        quest = _make_quest()
        original_stages = ["stage-1", "stage-2"]
        progress = _make_progress(quest, status=QuestStatus.ACTIVE,
                                   completed_stage_ids=list(original_stages))

        qs_mock = MagicMock()
        # get_active_quests: .filter(status=ACTIVE).select_related().order_by()
        qs_mock.filter.return_value.select_related.return_value.order_by.return_value = [progress]

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            active = engine.get_active_quests(child)

        self.assertEqual(active[0].completed_stage_ids, original_stages)

    def test_completed_objective_ids_preserved(self):
        """QPE does not modify completed_objective_ids on existing progress."""
        child = _make_child()
        quest = _make_quest()
        original_objs = ["obj-a", "obj-b", "obj-c"]
        progress = _make_progress(quest, status=QuestStatus.ACTIVE,
                                   completed_objective_ids=list(original_objs))

        qs_mock = MagicMock()
        qs_mock.filter.return_value.select_related.return_value.order_by.return_value = [progress]

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            active = engine.get_active_quests(child)

        self.assertEqual(active[0].completed_objective_ids, original_objs)


class TestDataPreservationCompletedQuest(SimpleTestCase):
    """QPE returns COMPLETED/REPEATABLE for existing completed quest — does not reset."""

    def test_completed_non_repeatable_quest(self):
        child = _make_child()
        quest = _make_quest(source={"stages": [], "prerequisites": [], "repeatable": False})
        progress = _make_progress(quest, status=QuestStatus.COMPLETED)

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = progress

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            result = engine.get_quest_availability(child, quest)

        self.assertEqual(result, QuestAvailability.COMPLETED)

    def test_completed_repeatable_quest(self):
        child = _make_child()
        quest = _make_quest(source={"stages": [], "prerequisites": [], "repeatable": True})
        progress = _make_progress(quest, status=QuestStatus.COMPLETED)

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = progress

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            result = engine.get_quest_availability(child, quest)

        self.assertEqual(result, QuestAvailability.REPEATABLE)

    def test_completed_quest_already_complete_flag(self):
        """A COMPLETED quest returns COMPLETED availability — QPE will not advance it again.

        Note: testing the full complete_objective() path requires a live DB
        (the method is @transaction.atomic). This test verifies the status
        check that guards it: availability is COMPLETED so no start is offered.
        The DB-level guarantee (no modify on completed) is covered by services
        tests (test_quest_progress.py) and by the select_for_update lock.
        """
        child = _make_child()
        quest = _make_quest(source={"stages": [], "prerequisites": [], "repeatable": False})
        progress = _make_progress(quest, status=QuestStatus.COMPLETED)

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = progress

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            # Verify QPE reports COMPLETED — no further action offered
            av = engine.get_quest_availability(child, quest)

        self.assertEqual(av, QuestAvailability.COMPLETED)


class TestStartQuestIdempotency(SimpleTestCase):
    """QPE start_quest_for_child is idempotent — no duplicate progress."""

    def test_start_already_started_quest_returns_existing(self):
        child = _make_child()
        quest = _make_quest()
        progress = _make_progress(quest, status=QuestStatus.ACTIVE)

        with patch("apps.quests.qpe_service.start_quest") as mock_start:
            mock_start.return_value = (progress, False)
            engine = QuestProgressionEngine()
            result = engine.start_quest_for_child(child, quest)

        self.assertFalse(result.created)
        self.assertIs(result.progress, progress)
        mock_start.assert_called_once_with(child, quest)


class TestChildIsolation(SimpleTestCase):
    """QPE queries always scope to the requesting child — isolation primitive."""

    def test_for_child_called_with_correct_child(self):
        child_a = _make_child(pk="child-a")
        quest = _make_quest()

        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = None
        qs_mock.filter.return_value.select_related.return_value.order_by.return_value = []

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP, \
             patch("apps.quests.qpe_service.build_context") as mock_ctx, \
             patch("apps.quests.qpe_service.engine") as mock_engine:
            MockQP.objects.for_child.return_value = qs_mock
            mock_ctx.return_value = MagicMock(
                completed_quest_ids=frozenset(),
                world_change_keys=frozenset(),
            )
            mock_engine.conditions_hold.return_value = True
            engine_svc = QuestProgressionEngine()
            engine_svc.get_quest_availability(child_a, quest)

        MockQP.objects.for_child.assert_called_with(child_a)
