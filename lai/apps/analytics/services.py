"""Learning Analytics Engine services (ADR-095, LAE-00).

Three independent service functions; each reads only from authoritative source records and
writes (or updates) only the LAE projection tables.

``update_history_entry(child, utc_date)``
    Rebuild one ``LearningHistoryEntry`` row from all evidence on that UTC day.  Called by
    signal on every new ``SkillEvidence`` save and can be called manually for a backfill.

``rebuild_subject_snapshots(child)``
    Rebuild all ``SubjectSnapshot`` rows for a child from their complete ``SkillProgress`` and
    ``SkillEvidence`` history.  Idempotent; uses ``update_or_create``.

``refresh_recommendations(child, now=None)``
    Recompute ``LearningRecommendation`` rows from ``SkillProgress`` and the catalog.  Deactivates
    stale rows.

``subject_summary(child)``
    Return the current subject summary for the parent dashboard (read-only).

``learning_history(child, days)``
    Return the last ``days`` days of ``LearningHistoryEntry`` rows for the parent dashboard.

``skill_trends(child, days)``
    Return per-skill trend data over the last ``days`` days.
"""

from __future__ import annotations

import logging
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Any

from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone

from apps.catalog.models import Adventure, LearningObjective
from apps.education import ale_levels
from apps.education import mastery as mastery_module
from apps.education.models import SkillEvidence, SkillProgress, SkillStatus
from apps.game_sessions.models import AdventureSession, Correctness, SessionStatus

from .models import (
    LearningHistoryEntry,
    LearningRecommendation,
    RecommendationReason,
    SubjectSnapshot,
)
from .subjects import display_name, domain_to_slug

logger = logging.getLogger("lai.analytics")

HISTORY_WINDOWS = (7, 30, 90)
DEFAULT_HISTORY_DAYS = 30
MAX_HISTORY_DAYS = 90
MAX_RECOMMENDATIONS = 5

# Recommendation priority weights (lower = higher priority)
_PRIORITY = {
    RecommendationReason.PRACTICE_NEEDED: 10,
    RecommendationReason.REVIEW_RECOMMENDED: 20,
    RecommendationReason.NEXT_SKILL: 40,
    RecommendationReason.PREVIOUSLY_ENJOYED: 60,
}


def _utc_today() -> date:
    return datetime.now(UTC).date()


def _objective_to_subject(code: str, _cache: dict[str, str] = {}) -> str:  # noqa: B006
    if code not in _cache:
        try:
            obj = LearningObjective.objects.only("domain").get(code=code)
            _cache[code] = domain_to_slug(obj.domain)
        except LearningObjective.DoesNotExist:
            _cache[code] = "other"
    return _cache[code]


def _clear_objective_cache() -> None:
    """Clear the in-process objective-to-subject cache (used in tests)."""
    _objective_to_subject.__defaults__[0].clear()  # type: ignore[index]


def update_history_entry(child, utc_date: date) -> LearningHistoryEntry:
    """Rebuild (upsert) the ``LearningHistoryEntry`` for ``child`` on ``utc_date``.

    Reads all ``SkillEvidence`` rows whose ``observed_at`` falls on that UTC day and all
    ``AdventureSession`` completions on that day.  Thread-safe: uses
    ``select_for_update()`` inside a transaction.
    """
    day_start = datetime(utc_date.year, utc_date.month, utc_date.day, tzinfo=UTC)
    day_end = day_start + timedelta(days=1)

    evidence_qs = SkillEvidence.objects.filter(
        child=child,
        observed_at__gte=day_start,
        observed_at__lt=day_end,
    ).values("learning_objective_code", "result", "support_level", "adventure_session_id")

    evidence_count = 0
    correct_count = 0
    independent_count = 0
    skill_set: set[str] = set()
    subject_set: set[str] = set()

    for ev in evidence_qs:
        evidence_count += 1
        code = ev["learning_objective_code"]
        skill_set.add(code)
        subject_set.add(_objective_to_subject(code))
        if ev["result"] == Correctness.CORRECT:
            correct_count += 1
            if ev["support_level"] == 0:
                independent_count += 1

    completed_qs = AdventureSession.objects.filter(
        child=child,
        status=SessionStatus.COMPLETED,
        completed_at__gte=day_start,
        completed_at__lt=day_end,
    )
    adventure_completions = completed_qs.count()

    realm_slugs: list[str] = []
    if evidence_count > 0:
        session_ids = set(
            SkillEvidence.objects.filter(
                child=child,
                observed_at__gte=day_start,
                observed_at__lt=day_end,
                adventure_session_id__isnull=False,
            ).values_list("adventure_session_id", flat=True)
        )
        if session_ids:
            realm_slugs = list(
                AdventureSession.objects.filter(id__in=session_ids)
                .exclude(adventure__world__slug=None)
                .values_list("adventure__world__slug", flat=True)
                .distinct()
            )

    with transaction.atomic():
        entry, _ = LearningHistoryEntry.objects.select_for_update().get_or_create(
            child=child,
            date=utc_date,
            defaults={"evidence_count": 0},
        )
        entry.evidence_count = evidence_count
        entry.correct_count = correct_count
        entry.independent_count = independent_count
        entry.adventure_completions = adventure_completions
        entry.skills_practiced = sorted(skill_set)
        entry.subjects_practiced = sorted(subject_set)
        entry.realm_slugs = sorted(set(realm_slugs))
        entry.save()

    return entry


def rebuild_subject_snapshots(child) -> list[SubjectSnapshot]:
    """Rebuild all ``SubjectSnapshot`` rows for ``child`` from authoritative records.

    Groups ``SkillProgress`` rows by their objective's domain.  Counts evidence from
    ``SkillEvidence`` per domain.  Idempotent.
    """
    now_str = timezone.now().isoformat()
    today = _utc_today()

    progress_rows = list(SkillProgress.objects.for_child(child).select_related())
    objective_codes = [r.learning_objective_code for r in progress_rows]

    domain_map: dict[str, str] = {}
    if objective_codes:
        qs = LearningObjective.objects.filter(code__in=objective_codes).only("code", "domain")
        for obj in qs:
            domain_map[obj.code] = domain_to_slug(obj.domain)

    per_subject: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "evidence_count": 0,
            "correct_count": 0,
            "skills_practiced_count": 0,
            "skills_proficient_count": 0,
            "skills_mastered_count": 0,
            "last_practiced_at": None,
        }
    )

    for row in progress_rows:
        slug = domain_map.get(row.learning_objective_code, "other")
        s = per_subject[slug]
        s["skills_practiced_count"] += 1
        level = (
            mastery_module.apply_review_decay(
                row.recent_level,
                mastery_module.counts_of(row)["lastPracticedAt"],
                now_str,
            )
            if row.recent_level
            else SkillStatus.INTRODUCED
        )
        if ale_levels.is_known(level):
            s["skills_proficient_count"] += 1
        if level == SkillStatus.MASTERED:
            s["skills_mastered_count"] += 1
        if row.last_practiced_at:
            if s["last_practiced_at"] is None or row.last_practiced_at > s["last_practiced_at"]:
                s["last_practiced_at"] = row.last_practiced_at

    if objective_codes:
        evidence_counts = (
            SkillEvidence.objects.filter(child=child, learning_objective_code__in=objective_codes)
            .values("learning_objective_code")
            .annotate(
                n=Count("id"),
                correct=Count("id", filter=Q(result=Correctness.CORRECT)),
            )
        )
        for row in evidence_counts:
            slug = domain_map.get(row["learning_objective_code"], "other")
            per_subject[slug]["evidence_count"] += row["n"]
            per_subject[slug]["correct_count"] += row["correct"]

    snapshots = []
    with transaction.atomic():
        for subject_slug, data in per_subject.items():
            snap, _ = SubjectSnapshot.objects.update_or_create(
                child=child,
                subject_slug=subject_slug,
                defaults={
                    "evidence_count": data["evidence_count"],
                    "correct_count": data["correct_count"],
                    "skills_practiced_count": data["skills_practiced_count"],
                    "skills_proficient_count": data["skills_proficient_count"],
                    "skills_mastered_count": data["skills_mastered_count"],
                    "last_practiced_at": data["last_practiced_at"],
                    "snapshot_date": today,
                },
            )
            snapshots.append(snap)

    return snapshots


def refresh_recommendations(child, now: datetime | None = None) -> list[LearningRecommendation]:
    """Recompute ``LearningRecommendation`` rows from ``SkillProgress`` and the catalog.

    Does NOT modify mastery, scores or adventure sessions.  Only reads and writes
    ``LearningRecommendation``.  Deactivates rows whose adventure no longer qualifies.
    """
    if now is None:
        now = timezone.now()
    now_str = now.isoformat()

    progress_rows = {r.learning_objective_code: r for r in SkillProgress.objects.for_child(child)}

    objective_codes = list(progress_rows)
    domain_map: dict[str, str] = {}
    if objective_codes:
        qs = LearningObjective.objects.filter(code__in=objective_codes).only("code", "domain")
        for obj in qs:
            domain_map[obj.code] = domain_to_slug(obj.domain)

    recs: list[dict] = []

    for code, row in progress_rows.items():
        level = row.recent_level or SkillStatus.INTRODUCED
        if row.recent_level:
            level = mastery_module.apply_review_decay(
                row.recent_level,
                mastery_module.counts_of(row)["lastPracticedAt"],
                now_str,
            )

        if level == SkillStatus.MASTERED:
            continue

        if level in (SkillStatus.INTRODUCED, SkillStatus.DEVELOPING):
            reason = RecommendationReason.PRACTICE_NEEDED
        else:
            reason = RecommendationReason.REVIEW_RECOMMENDED

        adventures = list(
            Adventure.objects.filter(steps__objective_ids__contains=[code], active=True)
            .distinct()
            .values("slug")[:3]
        )
        for adv in adventures:
            recs.append(
                {
                    "adventure_slug": adv["slug"],
                    "subject_slug": domain_map.get(code, "other"),
                    "skill_code": code,
                    "reason_code": reason,
                    "priority": _PRIORITY[reason],
                }
            )

    recs.sort(key=lambda r: r["priority"])
    top_recs = recs[:MAX_RECOMMENDATIONS]

    new_slugs = {r["adventure_slug"] for r in top_recs}

    with transaction.atomic():
        LearningRecommendation.objects.filter(child=child, is_active=True).exclude(
            adventure_slug__in=new_slugs
        ).update(is_active=False)

        created = []
        for rec in top_recs:
            obj, _ = LearningRecommendation.objects.update_or_create(
                child=child,
                adventure_slug=rec["adventure_slug"],
                skill_code=rec["skill_code"],
                defaults={
                    "subject_slug": rec["subject_slug"],
                    "reason_code": rec["reason_code"],
                    "priority": rec["priority"],
                    "is_active": True,
                    "generated_at": now,
                },
            )
            created.append(obj)

    return created


def subject_summary(child) -> list[dict]:
    """Return subject summary rows for the parent dashboard.

    Reads from ``SubjectSnapshot`` (pre-computed) but falls back to empty if not yet built.
    """
    snaps = list(SubjectSnapshot.objects.for_child(child).order_by("subject_slug"))
    return [
        {
            "subjectSlug": s.subject_slug,
            "displayName": display_name(s.subject_slug),
            "evidenceCount": s.evidence_count,
            "correctCount": s.correct_count,
            "skillsPracticed": s.skills_practiced_count,
            "skillsProficient": s.skills_proficient_count,
            "skillsMastered": s.skills_mastered_count,
            "lastPracticedAt": s.last_practiced_at.isoformat() if s.last_practiced_at else None,
            "snapshotDate": s.snapshot_date.isoformat(),
        }
        for s in snaps
    ]


def learning_history(child, days: int = DEFAULT_HISTORY_DAYS) -> list[dict]:
    """Return learning history entries for the last ``days`` days (most recent first)."""
    if days not in HISTORY_WINDOWS and days > MAX_HISTORY_DAYS:
        days = DEFAULT_HISTORY_DAYS
    cutoff = _utc_today() - timedelta(days=days - 1)
    entries = (
        LearningHistoryEntry.objects.for_child(child).filter(date__gte=cutoff).order_by("-date")
    )
    return [
        {
            "date": e.date.isoformat(),
            "evidenceCount": e.evidence_count,
            "correctCount": e.correct_count,
            "independentCount": e.independent_count,
            "adventureCompletions": e.adventure_completions,
            "skillsPracticed": e.skills_practiced,
            "subjectsPracticed": e.subjects_practiced,
            "realmSlugs": e.realm_slugs,
        }
        for e in entries
    ]


def skill_trends(child, days: int = DEFAULT_HISTORY_DAYS) -> list[dict]:
    """Aggregate skill-level trend data from history entries over the last ``days`` days.

    Returns per-skill data: practice frequency, recent vs historical counts, improvement.
    Does not expose sample counts below 2 (insufficient evidence label).
    """
    if days > MAX_HISTORY_DAYS:
        days = DEFAULT_HISTORY_DAYS
    cutoff = _utc_today() - timedelta(days=days - 1)
    mid = _utc_today() - timedelta(days=days // 2)

    now_str = timezone.now().isoformat()
    progress_rows = list(SkillProgress.objects.for_child(child))
    objective_codes = [r.learning_objective_code for r in progress_rows]

    if not objective_codes:
        return []

    domain_map: dict[str, str] = {}
    for obj in LearningObjective.objects.filter(code__in=objective_codes).only("code", "domain"):
        domain_map[obj.code] = domain_to_slug(obj.domain)

    day_start = datetime(cutoff.year, cutoff.month, cutoff.day, tzinfo=UTC)
    mid_dt = datetime(mid.year, mid.month, mid.day, tzinfo=UTC)

    all_evidence = list(
        SkillEvidence.objects.filter(
            child=child,
            learning_objective_code__in=objective_codes,
            observed_at__gte=day_start,
        ).values("learning_objective_code", "result", "support_level", "observed_at")
    )

    per_skill: dict[str, dict] = {}
    for code in objective_codes:
        per_skill[code] = {
            "early_total": 0,
            "early_correct": 0,
            "recent_total": 0,
            "recent_correct": 0,
        }

    for ev in all_evidence:
        code = ev["learning_objective_code"]
        is_recent = ev["observed_at"] >= mid_dt
        bucket = "recent" if is_recent else "early"
        per_skill[code][f"{bucket}_total"] += 1
        if ev["result"] == Correctness.CORRECT:
            per_skill[code][f"{bucket}_correct"] += 1

    trends = []
    for row in progress_rows:
        code = row.learning_objective_code
        level = row.recent_level or SkillStatus.INTRODUCED
        if row.recent_level:
            level = mastery_module.apply_review_decay(
                row.recent_level,
                mastery_module.counts_of(row)["lastPracticedAt"],
                now_str,
            )

        s = per_skill.get(code, {})
        early_total = s.get("early_total", 0)
        recent_total = s.get("recent_total", 0)
        early_correct = s.get("early_correct", 0)
        recent_correct = s.get("recent_correct", 0)

        improving = None
        if early_total >= 2 and recent_total >= 2:
            early_rate = early_correct / early_total
            recent_rate = recent_correct / recent_total
            if recent_rate > early_rate + 0.1:
                improving = True
            elif recent_rate < early_rate - 0.1:
                improving = False

        trends.append(
            {
                "skillCode": code,
                "subjectSlug": domain_map.get(code, "other"),
                "currentLevel": level,
                "windowDays": days,
                "recentAttempts": recent_total,
                "recentCorrect": recent_correct,
                "historicalAttempts": early_total,
                "historicalCorrect": early_correct,
                "improving": improving,
                "lastPracticedAt": (
                    row.last_practiced_at.isoformat() if row.last_practiced_at else None
                ),
            }
        )

    trends.sort(key=lambda t: (t["currentLevel"] != SkillStatus.MASTERED, -t["recentAttempts"]))
    return trends
