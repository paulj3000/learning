"""QPE-14: Quest Journal API endpoint tests.

Tests the GET /api/children/{id}/quest-journal/ endpoint added in QPE-12.

Uses Django's test client infrastructure via SimpleTestCase with mocks —
no live DB or Cognito required.
"""

from unittest.mock import MagicMock, patch

from django.test import RequestFactory, SimpleTestCase

from apps.quests.qpe_service import (
    QuestAvailability,
    QuestJournalData,
    QuestJournalEntry,
)


def _make_journal_entry(quest_id="q1", availability=QuestAvailability.ACTIVE):
    return QuestJournalEntry(
        quest_id=quest_id,
        title=f"Quest {quest_id}",
        summary="A test quest.",
        availability=availability,
        stage_count=3,
        stages_completed=1,
        current_stage_title="Find the map",
        completed_objective_ids=["obj-intro"],
        giver_npc_id="chatty",
    )


class TestQuestJournalView(SimpleTestCase):
    """Tests the QuestJournalView (QPE-12)."""

    def setUp(self):
        self.factory = RequestFactory()

    def _call_view(self, child_id="child-1", journal_data=None):
        """Call QuestJournalView directly with mocked dependencies."""
        from apps.quests.views import QuestJournalView

        if journal_data is None:
            journal_data = QuestJournalData(
                entries=[_make_journal_entry()],
                child_id=child_id,
            )

        request = self.factory.get(f"/api/children/{child_id}/quest-journal/")
        view = QuestJournalView()
        view.child = MagicMock()
        view.child.pk = child_id
        request.user = MagicMock()

        with patch("apps.quests.qpe_service.QuestProgressionEngine") as MockEngine:
            mock_instance = MockEngine.return_value
            mock_instance.get_quest_journal.return_value = journal_data
            response = view.get(request, child_id)

        return response, mock_instance

    def test_returns_journal_key(self):
        response, _ = self._call_view()
        self.assertIn("journal", response.data)

    def test_journal_entries_serialized(self):
        response, _ = self._call_view()
        entries = response.data["journal"]
        self.assertEqual(len(entries), 1)
        entry = entries[0]
        self.assertEqual(entry["questId"], "q1")
        self.assertEqual(entry["title"], "Quest q1")
        self.assertEqual(entry["availability"], "ACTIVE")

    def test_all_expected_fields_present(self):
        response, _ = self._call_view()
        entry = response.data["journal"][0]
        required_fields = {
            "questId",
            "title",
            "summary",
            "availability",
            "stageCount",
            "stagesCompleted",
            "currentStageTitle",
            "completedObjectiveIds",
            "giverNpcId",
        }
        self.assertFalse(
            required_fields - entry.keys(),
            f"Missing fields: {required_fields - entry.keys()}",
        )

    def test_empty_journal_returns_empty_list(self):
        empty = QuestJournalData(entries=[], child_id="child-1")
        response, _ = self._call_view(journal_data=empty)
        self.assertEqual(response.data["journal"], [])

    def test_multiple_entries(self):
        entries = [
            _make_journal_entry("q1", QuestAvailability.ACTIVE),
            _make_journal_entry("q2", QuestAvailability.AVAILABLE),
            _make_journal_entry("q3", QuestAvailability.COMPLETED),
        ]
        journal = QuestJournalData(entries=entries, child_id="child-1")
        response, _ = self._call_view(journal_data=journal)
        self.assertEqual(len(response.data["journal"]), 3)
        availabilities = [e["availability"] for e in response.data["journal"]]
        self.assertIn("ACTIVE", availabilities)
        self.assertIn("AVAILABLE", availabilities)
        self.assertIn("COMPLETED", availabilities)

    def test_qpe_engine_called_with_child(self):
        _, mock_engine = self._call_view(child_id="child-99")
        mock_engine.get_quest_journal.assert_called_once()

    def test_giver_npc_id_can_be_none(self):
        entry = QuestJournalEntry(
            quest_id="q-no-giver",
            title="Ungiven quest",
            summary="",
            availability=QuestAvailability.AVAILABLE,
            stage_count=1,
            stages_completed=0,
            current_stage_title="",
            completed_objective_ids=[],
            giver_npc_id=None,
        )
        journal = QuestJournalData(entries=[entry], child_id="child-1")
        response, _ = self._call_view(journal_data=journal)
        self.assertIsNone(response.data["journal"][0]["giverNpcId"])


class TestRealmRegistryIntegration(SimpleTestCase):
    """QPE-13: CrossRealmQuestState returns expected structure."""

    def test_cross_realm_state_structure(self):
        from apps.quests.qpe_service import CrossRealmQuestState, QuestProgressionEngine
        from apps.quests.realm_integration import RealmQuestRegistry, _register_known_realms

        RealmQuestRegistry._reset()
        _register_known_realms()

        child = MagicMock()
        child.pk = "child-1"
        child.age_band = "PATHFINDER"

        with (
            patch("apps.quests.qpe_service.QuestProgress") as MockQP,
            patch("apps.quests.qpe_service.Quest") as MockQuest,
            patch("apps.quests.qpe_service.build_context") as mock_ctx,
        ):
            MockQP.objects.for_child.return_value.select_related.return_value = []
            MockQuest.objects.filter.return_value = []
            mock_ctx.return_value = MagicMock(
                completed_quest_ids=frozenset(), world_change_keys=frozenset()
            )
            engine = QuestProgressionEngine()
            state = engine.get_cross_realm_quest_state(child)

        self.assertIsInstance(state, CrossRealmQuestState)
        self.assertEqual(state.child_id, "child-1")
        self.assertIsInstance(state.quest_availabilities, dict)
        self.assertIsInstance(state.active_chain_ids, list)
