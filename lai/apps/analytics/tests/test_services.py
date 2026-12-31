"""Learning Analytics Engine service tests (ADR-095, LAE-00).

Covers: evidence ingestion into history entries, subject snapshot aggregation,
recommendation generation, idempotency, tenant/child isolation.

Requires PostgreSQL (ArrayField).
"""

from datetime import UTC, date, datetime, time, timedelta

import pytest

from apps.analytics import services
from apps.analytics.models import LearningHistoryEntry, SubjectSnapshot
from apps.catalog.models import ContentRelease, LearningObjective
from apps.education.models import SkillEvidence, SkillProgress, SkillStatus
from apps.game_sessions.models import AdventureSession, Correctness, SessionKind, SessionStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# Relative to today, never a calendar date: `learning_history` windows back from the day the test
# runs, so a fixed date falls out of the 30-day window as the calendar moves on (it failed on
# 2026-12-31 with 2026-12-01). Five days back keeps both days well inside every window used here.
DAY_A = services._utc_today() - timedelta(days=5)
DAY_B = DAY_A + timedelta(days=1)
AT_A = datetime.combine(DAY_A, time(10, 0), tzinfo=UTC)
AT_B = datetime.combine(DAY_B, time(10, 0), tzinfo=UTC)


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


@pytest.fixture
def obj_lang(_release):
    obj, _ = LearningObjective.objects.get_or_create(
        code="vocabulary",
        defaults={
            "domain": "language-arts",
            "title": "Vocabulary",
            "source": {},
            "last_seen_release": _release,
        },
    )
    return obj


def make_evidence(child, *, code, result=Correctness.CORRECT, support_level=0, at=AT_A):
    release, _ = ContentRelease.objects.get_or_create(
        content_digest="a" * 64,
        defaults={"schema_version": 1, "export_tool": "test-evidence", "files": [], "report": {}},
    )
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
    return SkillEvidence.objects.create(
        child=child,
        learning_objective_code=code,
        evidence_type="STEP",
        result=result,
        support_level=support_level,
        observed_at=at,
        adventure_session=session,
    )


def make_progress(child, *, code, level=SkillStatus.DEVELOPING, exposure=3, practiced_at=AT_A):
    return SkillProgress.objects.create(
        child=child,
        learning_objective_code=code,
        exposure_count=exposure,
        independent_success_count=1 if level != SkillStatus.INTRODUCED else 0,
        supported_success_count=1,
        consecutive_independent_correct=0,
        recent_level=level,
        last_practiced_at=practiced_at,
    )


# ---------------------------------------------------------------------------
# update_history_entry
# ---------------------------------------------------------------------------


class TestUpdateHistoryEntry:
    def test_creates_entry_for_day(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten")
        entry = services.update_history_entry(families.a1, DAY_A)
        assert entry.evidence_count == 1
        assert entry.correct_count == 1
        assert entry.independent_count == 1
        assert "addition-within-ten" in entry.skills_practiced
        assert "mathematics" in entry.subjects_practiced

    def test_incorrect_not_counted_as_correct(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten", result=Correctness.INCORRECT)
        entry = services.update_history_entry(families.a1, DAY_A)
        assert entry.evidence_count == 1
        assert entry.correct_count == 0
        assert entry.independent_count == 0

    def test_supported_correct_not_independent(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten", support_level=1)
        entry = services.update_history_entry(families.a1, DAY_A)
        assert entry.correct_count == 1
        assert entry.independent_count == 0

    def test_idempotent_rebuild(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten")
        entry1 = services.update_history_entry(families.a1, DAY_A)
        entry2 = services.update_history_entry(families.a1, DAY_A)
        assert entry1.id == entry2.id
        assert LearningHistoryEntry.objects.for_child(families.a1).count() == 1

    def test_multiple_evidence_same_day(self, families, obj_math, obj_lang):
        make_evidence(families.a1, code="addition-within-ten")
        make_evidence(families.a1, code="vocabulary", result=Correctness.INCORRECT)
        entry = services.update_history_entry(families.a1, DAY_A)
        assert entry.evidence_count == 2
        assert entry.correct_count == 1
        assert len(entry.skills_practiced) == 2
        assert len(entry.subjects_practiced) == 2

    def test_different_days_separate_entries(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten", at=AT_A)
        make_evidence(families.a1, code="addition-within-ten", at=AT_B)
        services.update_history_entry(families.a1, DAY_A)
        services.update_history_entry(families.a1, DAY_B)
        assert LearningHistoryEntry.objects.for_child(families.a1).count() == 2

    def test_child_isolation(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten")
        make_evidence(families.a2, code="addition-within-ten")
        entry_a1 = services.update_history_entry(families.a1, DAY_A)
        entry_a2 = services.update_history_entry(families.a2, DAY_A)
        assert entry_a1.id != entry_a2.id
        assert entry_a1.child_id == families.a1.id
        assert entry_a2.child_id == families.a2.id

    def test_no_evidence_gives_zeros(self, families):
        entry = services.update_history_entry(families.a1, DAY_A)
        assert entry.evidence_count == 0
        assert entry.skills_practiced == []


# ---------------------------------------------------------------------------
# rebuild_subject_snapshots
# ---------------------------------------------------------------------------


class TestRebuildSubjectSnapshots:
    def test_creates_snapshot_for_subject(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        make_evidence(families.a1, code="addition-within-ten")
        services._clear_objective_cache()
        snaps = services.rebuild_subject_snapshots(families.a1)
        assert len(snaps) == 1
        assert snaps[0].subject_slug == "mathematics"
        assert snaps[0].skills_practiced_count == 1

    def test_counts_evidence(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        make_evidence(families.a1, code="addition-within-ten")
        make_evidence(families.a1, code="addition-within-ten", result=Correctness.INCORRECT)
        services._clear_objective_cache()
        snaps = services.rebuild_subject_snapshots(families.a1)
        math_snap = next(s for s in snaps if s.subject_slug == "mathematics")
        assert math_snap.evidence_count == 2
        assert math_snap.correct_count == 1

    def test_idempotent(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        services._clear_objective_cache()
        services.rebuild_subject_snapshots(families.a1)
        services.rebuild_subject_snapshots(families.a1)
        assert SubjectSnapshot.objects.for_child(families.a1).count() == 1

    def test_child_isolation(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        make_progress(families.b1, code="addition-within-ten")
        services._clear_objective_cache()
        services.rebuild_subject_snapshots(families.a1)
        services.rebuild_subject_snapshots(families.b1)
        a1_snaps = SubjectSnapshot.objects.for_child(families.a1)
        b1_snaps = SubjectSnapshot.objects.for_child(families.b1)
        assert a1_snaps.count() == 1
        assert b1_snaps.count() == 1
        assert a1_snaps.first().id != b1_snaps.first().id

    def test_no_progress_gives_no_snapshots(self, families):
        snaps = services.rebuild_subject_snapshots(families.a1)
        assert snaps == []

    def test_mastered_skill_counted_in_mastered(self, families, obj_math):
        # Practised just now: review decay (21 days, mastery.REVIEW_DECAY_DAYS) steps MASTERED down
        # to PROFICIENT at read time, so a fixed past date makes this test fail once it ages out.
        make_progress(
            families.a1,
            code="addition-within-ten",
            level=SkillStatus.MASTERED,
            exposure=10,
            practiced_at=datetime.now(UTC),
        )
        services._clear_objective_cache()
        snaps = services.rebuild_subject_snapshots(families.a1)
        math_snap = next(s for s in snaps if s.subject_slug == "mathematics")
        assert math_snap.skills_mastered_count == 1
        assert math_snap.skills_proficient_count == 1  # MASTERED counts as PROFICIENT or above

    def test_two_subjects(self, families, obj_math, obj_lang):
        make_progress(families.a1, code="addition-within-ten")
        make_progress(families.a1, code="vocabulary")
        services._clear_objective_cache()
        snaps = services.rebuild_subject_snapshots(families.a1)
        slugs = {s.subject_slug for s in snaps}
        assert "mathematics" in slugs
        assert "language-arts" in slugs


# ---------------------------------------------------------------------------
# learning_history
# ---------------------------------------------------------------------------


class TestLearningHistory:
    def test_returns_entries_in_window(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten", at=AT_A)
        services.update_history_entry(families.a1, DAY_A)
        result = services.learning_history(families.a1, days=30)
        assert len(result) >= 1
        dates = [r["date"] for r in result]
        assert DAY_A.isoformat() in dates

    def test_child_isolation(self, families, obj_math):
        make_evidence(families.a1, code="addition-within-ten", at=AT_A)
        make_evidence(families.a2, code="addition-within-ten", at=AT_A)
        services.update_history_entry(families.a1, DAY_A)
        services.update_history_entry(families.a2, DAY_A)
        a1_history = services.learning_history(families.a1, days=30)
        a2_history = services.learning_history(families.a2, days=30)
        for entry in a1_history:
            assert entry["date"] != "other-child-data"
        # Both have one entry for the same day but they are separate rows
        assert len(a1_history) == 1
        assert len(a2_history) == 1

    def test_empty_history(self, families):
        result = services.learning_history(families.a1, days=30)
        assert result == []

    def test_outside_window_excluded(self, families, obj_math):
        old_date = date(2025, 1, 1)
        old_at = datetime(2025, 1, 1, 10, 0, tzinfo=UTC)
        make_evidence(families.a1, code="addition-within-ten", at=old_at)
        services.update_history_entry(families.a1, old_date)
        result = services.learning_history(families.a1, days=7)
        assert all(r["date"] != old_date.isoformat() for r in result)


# ---------------------------------------------------------------------------
# skill_trends
# ---------------------------------------------------------------------------


class TestSkillTrends:
    def test_returns_trend_data(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        make_evidence(families.a1, code="addition-within-ten")
        services._clear_objective_cache()
        trends = services.skill_trends(families.a1, days=30)
        assert len(trends) >= 1
        t = next((t for t in trends if t["skillCode"] == "addition-within-ten"), None)
        assert t is not None
        assert "currentLevel" in t
        assert "subjectSlug" in t

    def test_child_isolation(self, families, obj_math):
        make_progress(families.a1, code="addition-within-ten")
        make_progress(families.b1, code="addition-within-ten")
        services._clear_objective_cache()
        a1_trends = services.skill_trends(families.a1, days=30)
        b1_trends = services.skill_trends(families.b1, days=30)
        assert len(a1_trends) == 1
        assert len(b1_trends) == 1

    def test_empty_trends(self, families):
        result = services.skill_trends(families.a1, days=30)
        assert result == []
