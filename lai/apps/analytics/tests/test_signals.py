"""LAE signal handler tests: SkillEvidence save triggers history entry update (ADR-095)."""

from datetime import UTC, date, datetime

import pytest

from apps.catalog.models import LearningObjective
from apps.education.models import SkillEvidence
from apps.game_sessions.models import Correctness

from apps.analytics.models import LearningHistoryEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

AT_A = datetime(2026, 12, 1, 10, 0, tzinfo=UTC)
DAY_A = date(2026, 12, 1)


@pytest.fixture
def obj_math(db):
    obj, _ = LearningObjective.objects.get_or_create(
        code="addition-within-ten",
        defaults={"domain": "mathematics", "title": "Addition within 10"},
    )
    return obj


def test_signal_creates_history_entry_on_evidence_save(families, obj_math):
    """Saving a SkillEvidence row automatically triggers update_history_entry via signal."""
    assert not LearningHistoryEntry.objects.for_child(families.a1).exists()

    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
    )

    entry = LearningHistoryEntry.objects.for_child(families.a1).first()
    assert entry is not None
    assert entry.date == DAY_A
    assert entry.evidence_count == 1
    assert entry.correct_count == 1


def test_signal_does_not_duplicate_on_second_save(families, obj_math):
    """A second evidence row on the same day updates the existing entry, not creates a new one."""
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
    )
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.INCORRECT,
        support_level=0,
        observed_at=AT_A,
    )

    assert LearningHistoryEntry.objects.for_child(families.a1).count() == 1
    entry = LearningHistoryEntry.objects.for_child(families.a1).first()
    assert entry.evidence_count == 2


def test_signal_child_isolation(families, obj_math):
    """Evidence for two children creates separate history entries."""
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
    )
    SkillEvidence.objects.create(
        child=families.a2,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
    )

    assert LearningHistoryEntry.objects.for_child(families.a1).count() == 1
    assert LearningHistoryEntry.objects.for_child(families.a2).count() == 1

    e_a1 = LearningHistoryEntry.objects.for_child(families.a1).first()
    e_a2 = LearningHistoryEntry.objects.for_child(families.a2).first()
    assert e_a1.id != e_a2.id
