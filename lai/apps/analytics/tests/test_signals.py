"""LAE signal handler tests: SkillEvidence save triggers history entry update (ADR-095)."""

from datetime import UTC, datetime, time, timedelta

import pytest

from apps.analytics import services
from apps.analytics.models import LearningHistoryEntry
from apps.catalog.models import ContentRelease, LearningObjective
from apps.education.models import SkillEvidence
from apps.game_sessions.models import AdventureSession, Correctness, SessionKind, SessionStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# Relative to today, never a calendar date (see test_services.py and #666): a fixed date can
# fall out of a days-back window as the calendar moves on.
DAY_A = services._utc_today() - timedelta(days=5)
AT_A = datetime.combine(DAY_A, time(10, 0), tzinfo=UTC)


@pytest.fixture
def _release(db):
    return ContentRelease.objects.create(
        content_digest="d" * 64, schema_version=1, export_tool="test", files=[], report={}
    )


@pytest.fixture
def obj_math(_release):
    obj, _ = LearningObjective.objects.get_or_create(
        code="addition-within-ten",
        defaults={
            "domain": "mathematics",
            "title": "Addition within 10",
            "source": {},
            "last_seen_release": _release,
        },
    )
    return obj


def _make_session(child, release, at=AT_A):
    session, _ = AdventureSession.objects.get_or_create(
        child=child,
        region_id="analytics-test-region",
        status=SessionStatus.ACTIVE,
        defaults={
            "kind": SessionKind.REGION,
            "content_release": release,
            "started_at": at,
            "last_activity_at": at,
        },
    )
    return session


def test_signal_creates_history_entry_on_evidence_save(families, obj_math, _release):
    """Saving a SkillEvidence row automatically triggers update_history_entry via signal."""
    assert not LearningHistoryEntry.objects.for_child(families.a1).exists()

    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
        adventure_session=_make_session(families.a1, _release),
    )

    entry = LearningHistoryEntry.objects.for_child(families.a1).first()
    assert entry is not None
    assert entry.date == DAY_A
    assert entry.evidence_count == 1
    assert entry.correct_count == 1


def test_signal_does_not_duplicate_on_second_save(families, obj_math, _release):
    """A second evidence row on the same day updates the existing entry, not creates a new one."""
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
        adventure_session=_make_session(families.a1, _release),
    )
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.INCORRECT,
        support_level=0,
        observed_at=AT_A,
        adventure_session=_make_session(families.a1, _release),
    )

    assert LearningHistoryEntry.objects.for_child(families.a1).count() == 1
    entry = LearningHistoryEntry.objects.for_child(families.a1).first()
    assert entry.evidence_count == 2


def test_signal_child_isolation(families, obj_math, _release):
    """Evidence for two children creates separate history entries."""
    SkillEvidence.objects.create(
        child=families.a1,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
        adventure_session=_make_session(families.a1, _release),
    )
    SkillEvidence.objects.create(
        child=families.a2,
        learning_objective_code="addition-within-ten",
        evidence_type="STEP",
        result=Correctness.CORRECT,
        support_level=0,
        observed_at=AT_A,
        adventure_session=_make_session(families.a2, _release),
    )

    assert LearningHistoryEntry.objects.for_child(families.a1).count() == 1
    assert LearningHistoryEntry.objects.for_child(families.a2).count() == 1

    e_a1 = LearningHistoryEntry.objects.for_child(families.a1).first()
    e_a2 = LearningHistoryEntry.objects.for_child(families.a2).first()
    assert e_a1.id != e_a2.id
