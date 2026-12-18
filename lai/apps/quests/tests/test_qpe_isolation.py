"""QPE-14: Child and tenant isolation tests.

Verifies that child A's quests are not accessible to child B, and that
QPE always passes the requesting child to for_child() (the ChildOwnedModel
query gate).

Uses SimpleTestCase with mocks — the ChildOwnedModel for_child() manager
filter is the DB-level isolation gate; these tests verify that QPE always
calls it with the correct child.
"""

from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase

from apps.quests.qpe_service import QuestProgressionEngine


def _make_child(pk):
    child = MagicMock()
    child.pk = pk
    child.age_band = "PATHFINDER"
    return child


def _make_quest(slug="q1"):
    quest = MagicMock()
    quest.slug = slug
    quest.pk = slug
    quest.active = True
    quest.age_bands = ["PATHFINDER"]
    quest.source = {"stages": [], "prerequisites": []}
    return quest


class TestChildIsolationInQueries(SimpleTestCase):
    """QPE always passes the requesting child to QuestProgress.objects.for_child()."""

    def _run_get_availability(self, child, quest):
        qs_mock = MagicMock()
        qs_mock.filter.return_value.first.return_value = None
        fake_ctx = MagicMock()
        fake_ctx.completed_quest_ids = frozenset()
        fake_ctx.world_change_keys = frozenset()

        with (
            patch("apps.quests.qpe_service.QuestProgress") as MockQP,
            patch("apps.quests.qpe_service.build_context", return_value=fake_ctx),
            patch("apps.quests.qpe_service.engine") as mock_eng,
            patch("apps.quests.qpe_service.RealmQuestRegistry") as MockReg,
        ):
            MockQP.objects.for_child.return_value = qs_mock
            mock_eng.conditions_hold.return_value = True
            MockReg.get_prerequisites.return_value = None
            engine = QuestProgressionEngine()
            engine.get_quest_availability(child, quest)
            return MockQP.objects.for_child.call_args_list

    def test_child_a_query_uses_child_a(self):
        child_a = _make_child("child-a")
        quest = _make_quest()
        calls = self._run_get_availability(child_a, quest)
        # Every for_child call must use child_a, never another child
        for call_args in calls:
            self.assertIs(call_args[0][0], child_a)

    def test_child_b_query_uses_child_b(self):
        child_b = _make_child("child-b")
        quest = _make_quest()
        calls = self._run_get_availability(child_b, quest)
        for call_args in calls:
            self.assertIs(call_args[0][0], child_b)

    def test_child_a_and_child_b_are_distinct(self):
        """for_child(child_a) and for_child(child_b) are called independently."""
        child_a = _make_child("child-a")
        child_b = _make_child("child-b")
        quest = _make_quest()

        calls_a = self._run_get_availability(child_a, quest)
        calls_b = self._run_get_availability(child_b, quest)

        # The child passed in call_a must not be child_b and vice versa
        for call_args in calls_a:
            self.assertIsNot(call_args[0][0], child_b)
        for call_args in calls_b:
            self.assertIsNot(call_args[0][0], child_a)


class TestGetActiveQuestsIsolation(SimpleTestCase):
    """get_active_quests scopes to the requesting child."""

    def test_active_quests_scoped_to_child(self):
        child = _make_child("child-x")
        qs_mock = MagicMock()
        qs_mock.filter.return_value.select_related.return_value.order_by.return_value = []

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            engine.get_active_quests(child)

        MockQP.objects.for_child.assert_called_with(child)


class TestGetCompletedQuestsIsolation(SimpleTestCase):
    """get_completed_quests scopes to the requesting child."""

    def test_completed_quests_scoped_to_child(self):
        child = _make_child("child-y")
        qs_mock = MagicMock()
        qs_mock.filter.return_value.select_related.return_value.order_by.return_value = []

        with patch("apps.quests.qpe_service.QuestProgress") as MockQP:
            MockQP.objects.for_child.return_value = qs_mock
            engine = QuestProgressionEngine()
            engine.get_completed_quests(child)

        MockQP.objects.for_child.assert_called_with(child)


class TestCrossRealmStateIsolation(SimpleTestCase):
    """get_cross_realm_quest_state scopes to the requesting child."""

    def test_cross_realm_state_scoped_to_child(self):
        child = _make_child("child-z")
        # Minimal mocks so get_all_quest_availabilities returns empty
        qs_mock = MagicMock()
        qs_mock.select_related.return_value = []

        with (
            patch("apps.quests.qpe_service.QuestProgress") as MockQP,
            patch("apps.quests.qpe_service.Quest") as MockQuest,
            patch("apps.quests.qpe_service.build_context") as mock_ctx,
        ):
            MockQP.objects.for_child.return_value = qs_mock
            MockQuest.objects.filter.return_value = []
            mock_ctx.return_value = MagicMock(
                completed_quest_ids=frozenset(), world_change_keys=frozenset()
            )
            engine = QuestProgressionEngine()
            result = engine.get_cross_realm_quest_state(child)

        self.assertEqual(result.child_id, "child-z")
