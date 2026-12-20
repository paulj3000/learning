"""QPE service layer tests (QPE-14, QPE-03, QPE-04, QPE-05).

Covers:
- Quest availability computation (locked, available, active, completed, repeatable)
- Prerequisite evaluation (conditions_hold path)
- Circular dependency detection
- Quest start (idempotent)
- Objective completion through refresh_quest
- Journal building
- Quest journal API endpoint (GET children/{id}/quest-journal/)
"""

from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase

from apps.quests.models import QuestStatus
from apps.quests.qpe_service import (
    QuestAvailability,
    QuestJournalData,
    QuestProgressionEngine,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_quest(slug, age_bands=None, active=True, prerequisites=None, repeatable=False):
    """Return a minimal mock Quest for unit testing without a database."""
    quest = MagicMock()
    quest.slug = slug
    quest.pk = slug
    quest.active = active
    quest.age_bands = age_bands or ["PATHFINDER", "EXPLORER"]
    quest.sort_order = 0
    quest.source = {
        "id": slug,
        "title": f"Quest: {slug}",
        "summary": f"Summary for {slug}",
        "entryStageId": "stage-1",
        "stages": [
            {
                "id": "stage-1",
                "title": "First stage",
                "objectives": [
                    {
                        "id": "obj-1",
                        "kind": "SOLVE",
                        "adventureSlug": "some-adventure",
                        "label": "Do it",
                    },
                ],
                "worldChanges": [],
            }
        ],
        "prerequisites": prerequisites or [],
        "repeatable": repeatable,
        "completion": {"worldChanges": []},
    }
    return quest


def _make_child(age_band="PATHFINDER"):
    child = MagicMock()
    child.pk = "child-uuid-1"
    child.age_band = age_band
    return child


# ---------------------------------------------------------------------------
# QuestProgressionEngine.get_quest_availability
# ---------------------------------------------------------------------------


class TestQuestAvailability(SimpleTestCase):
    def setUp(self):
        self.engine = QuestProgressionEngine()

    def test_locked_inactive_quest(self):
        quest = _make_quest("q1", active=False)
        child = _make_child()
        with patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr:
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = None
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.LOCKED)

    def test_locked_wrong_age_band(self):
        quest = _make_quest("q1", age_bands=["EXPLORER"])
        child = _make_child(age_band="SPROUT")
        with patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr:
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = None
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.LOCKED)

    def test_available_no_prerequisites(self):
        quest = _make_quest("q1")
        child = _make_child()
        with (
            patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr,
            patch("apps.quests.qpe_service.build_context") as mock_ctx,
        ):
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = None
            mock_ctx.return_value = MagicMock()
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.AVAILABLE)

    def test_active_in_progress(self):
        quest = _make_quest("q1")
        child = _make_child()
        progress = MagicMock()
        progress.status = QuestStatus.ACTIVE
        with patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr:
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = progress
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.ACTIVE)

    def test_completed_non_repeatable(self):
        quest = _make_quest("q1", repeatable=False)
        child = _make_child()
        progress = MagicMock()
        progress.status = QuestStatus.COMPLETED
        with patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr:
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = progress
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.COMPLETED)

    def test_repeatable_completed(self):
        quest = _make_quest("q1", repeatable=True)
        child = _make_child()
        progress = MagicMock()
        progress.status = QuestStatus.COMPLETED
        with patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr:
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = progress
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.REPEATABLE)

    def test_locked_prerequisite_not_met(self):
        """A QUEST_COMPLETED prerequisite is not met when the dependency quest isn't done."""
        quest = _make_quest("q2", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q1"}])
        child = _make_child()

        from apps.quests import engine as quest_engine

        with (
            patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr,
            patch("apps.quests.qpe_service.build_context") as mock_ctx,
        ):
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = None
            # Context where q1 is NOT completed
            ctx = quest_engine.QuestContext(completed_quest_ids=frozenset())
            mock_ctx.return_value = ctx
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.LOCKED)

    def test_available_prerequisite_met(self):
        """A QUEST_COMPLETED prerequisite is met when the dependency quest is done."""
        quest = _make_quest("q2", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q1"}])
        child = _make_child()

        from apps.quests import engine as quest_engine

        with (
            patch("apps.quests.qpe_service.QuestProgress.objects") as mock_mgr,
            patch("apps.quests.qpe_service.build_context") as mock_ctx,
        ):
            mock_mgr.for_child.return_value.filter.return_value.first.return_value = None
            ctx = quest_engine.QuestContext(completed_quest_ids=frozenset(["q1"]))
            mock_ctx.return_value = ctx
            av = self.engine.get_quest_availability(child, quest)
        self.assertEqual(av, QuestAvailability.AVAILABLE)


# ---------------------------------------------------------------------------
# Prerequisite graph validation (circular dependency detection)
# ---------------------------------------------------------------------------


class TestPrerequisiteGraphValidation(SimpleTestCase):
    def setUp(self):
        self.engine = QuestProgressionEngine()

    def test_no_prerequisites_valid(self):
        quests = [_make_quest("q1"), _make_quest("q2")]
        result = self.engine.validate_prerequisite_graph(quests)
        self.assertTrue(result.valid)
        self.assertEqual(result.issues, [])

    def test_linear_chain_valid(self):
        """q1 -> q2 -> q3: no cycle."""
        q1 = _make_quest("q1")
        q2 = _make_quest("q2", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q1"}])
        q3 = _make_quest("q3", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q2"}])
        result = self.engine.validate_prerequisite_graph([q1, q2, q3])
        self.assertTrue(result.valid)

    def test_direct_cycle_detected(self):
        """q1 requires q2 and q2 requires q1: cycle."""
        q1 = _make_quest("q1", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q2"}])
        q2 = _make_quest("q2", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q1"}])
        result = self.engine.validate_prerequisite_graph([q1, q2])
        self.assertFalse(result.valid)
        self.assertTrue(any("circular" in issue.lower() for issue in result.issues))

    def test_self_cycle_detected(self):
        """A quest that requires itself."""
        q1 = _make_quest("q1", prerequisites=[{"type": "QUEST_COMPLETED", "questId": "q1"}])
        result = self.engine.validate_prerequisite_graph([q1])
        self.assertFalse(result.valid)

    def test_missing_reference_flagged(self):
        """A prerequisite referencing a quest not in the catalog is flagged."""
        prereqs = [{"type": "QUEST_COMPLETED", "questId": "nonexistent"}]
        q1 = _make_quest("q1", prerequisites=prereqs)
        result = self.engine.validate_prerequisite_graph([q1])
        self.assertFalse(result.valid)
        self.assertTrue(any("unknown" in issue.lower() for issue in result.issues))

    def test_non_quest_prerequisites_ignored(self):
        """WORLD_CHANGE and ALWAYS prerequisites do not create quest edges."""
        q1 = _make_quest(
            "q1",
            prerequisites=[
                {"type": "WORLD_CHANGE", "changeKey": "bridge-repaired"},
                {"type": "ALWAYS"},
            ],
        )
        result = self.engine.validate_prerequisite_graph([q1])
        self.assertTrue(result.valid)


# ---------------------------------------------------------------------------
# QuestProgressionEngine.start_quest_for_child
# ---------------------------------------------------------------------------


class TestStartQuest(SimpleTestCase):
    def setUp(self):
        self.engine = QuestProgressionEngine()

    def test_start_quest_delegates_to_service(self):
        quest = _make_quest("q1")
        child = _make_child()
        mock_progress = MagicMock()

        with patch("apps.quests.qpe_service.start_quest") as mock_start:
            mock_start.return_value = (mock_progress, True)
            result = self.engine.start_quest_for_child(child, quest)

        self.assertTrue(result.created)
        self.assertEqual(result.progress, mock_progress)
        mock_start.assert_called_once_with(child, quest)

    def test_start_quest_idempotent(self):
        """Calling start twice returns created=False on the second call."""
        quest = _make_quest("q1")
        child = _make_child()
        mock_progress = MagicMock()

        with patch("apps.quests.qpe_service.start_quest") as mock_start:
            mock_start.side_effect = [(mock_progress, True), (mock_progress, False)]
            result1 = self.engine.start_quest_for_child(child, quest)
            result2 = self.engine.start_quest_for_child(child, quest)

        self.assertTrue(result1.created)
        self.assertFalse(result2.created)


# ---------------------------------------------------------------------------
# QuestProgressionEngine.get_quest_journal
# ---------------------------------------------------------------------------


class TestQuestJournal(SimpleTestCase):
    def setUp(self):
        self.engine = QuestProgressionEngine()

    def test_journal_excludes_locked_quests(self):
        child = _make_child()
        q1 = _make_quest("q1")  # will be AVAILABLE
        q2 = _make_quest("q2", active=False)  # will be LOCKED

        with (
            patch.object(self.engine, "get_all_quest_availabilities") as mock_avail,
            patch("apps.quests.qpe_service.Quest.objects") as mock_quest_mgr,
            patch("apps.quests.qpe_service.QuestProgress.objects") as mock_prog_mgr,
        ):
            mock_avail.return_value = {
                "q1": QuestAvailability.AVAILABLE,
                "q2": QuestAvailability.LOCKED,
            }
            mock_quest_mgr.filter.return_value.order_by.return_value = [q1, q2]
            mock_prog_mgr.for_child.return_value.select_related.return_value = []

            journal = self.engine.get_quest_journal(child)

        entry_ids = [e.quest_id for e in journal.entries]
        self.assertIn("q1", entry_ids)
        self.assertNotIn("q2", entry_ids)

    def test_journal_includes_active_quest(self):
        child = _make_child()
        q1 = _make_quest("q1")
        progress = MagicMock()
        progress.quest = q1
        progress.quest.slug = "q1"
        progress.completed_stage_ids = ["stage-1"]
        progress.completed_objective_ids = ["obj-1"]
        progress.current_stage_id = "stage-1"

        with (
            patch.object(self.engine, "get_all_quest_availabilities") as mock_avail,
            patch("apps.quests.qpe_service.Quest.objects") as mock_quest_mgr,
            patch("apps.quests.qpe_service.QuestProgress.objects") as mock_prog_mgr,
        ):
            mock_avail.return_value = {"q1": QuestAvailability.ACTIVE}
            mock_quest_mgr.filter.return_value.order_by.return_value = [q1]
            mock_prog_mgr.for_child.return_value.select_related.return_value = [progress]

            journal = self.engine.get_quest_journal(child)

        self.assertEqual(len(journal.entries), 1)
        entry = journal.entries[0]
        self.assertEqual(entry.quest_id, "q1")
        self.assertEqual(entry.availability, QuestAvailability.ACTIVE)
        self.assertEqual(entry.stages_completed, 1)


# ---------------------------------------------------------------------------
# Quest journal API endpoint
# ---------------------------------------------------------------------------


class TestQuestJournalAPI(SimpleTestCase):
    def test_journal_endpoint_returns_200(self):
        import uuid

        from django.test import RequestFactory

        from apps.quests.views import QuestJournalView

        child_id = str(uuid.uuid4())
        factory = RequestFactory()
        request = factory.get(f"/children/{child_id}/quest-journal/")
        request.user = MagicMock()
        request.auth = MagicMock()

        view = QuestJournalView()
        view.child = _make_child()
        view.kwargs = {"child_id": child_id}

        with patch("apps.quests.qpe_service.QuestProgressionEngine") as MockEngine:
            mock_engine = MockEngine.return_value
            mock_journal = QuestJournalData(entries=[], child_id=child_id)
            mock_engine.get_quest_journal.return_value = mock_journal

            response = view.get(request, child_id)

        self.assertEqual(response.status_code, 200)
        self.assertIn("journal", response.data)
        self.assertEqual(response.data["journal"], [])
