"""Parent learning insights (AP-09): activity, time, questions, skill mastery and progress.

Read only and aggregate only. Every figure is a count or a whole number of minutes built from
records Django already keeps for this one child; nothing here returns an answer, a question's
text, a record id, a place name or anything another child did. The view that serves it is
child-scoped (`ChildScopedAPIView`), so the parent is the authenticated account and the child is
resolved through that parent before this module runs.

Definitions (also in docs/PARENT_LEARNING_INSIGHTS.md, which is the parent-facing source):

- Window: the last `days` days ending at `now` (7, 30 or 90; default 7). Days are UTC days.
- Active day: a UTC day in the window on which a play session started, a play session was last
  active, or a question was answered.
- Sessions started: play sessions (adventures and free-play regions) whose start is in the window.
- Adventures completed: step-based adventure sessions completed in the window.
- Estimated play minutes: for each session, the time from its start to its last recorded
  activity, clipped to the window and capped at `SESSION_MINUTES_CAP` per session, summed and
  rounded down. It is an estimate: a session open with no activity counts only up to its last
  activity, and a long-paused session cannot add more than the cap.
- Questions answered: graded skill evidence observed in the window (adventure steps, chest
  challenges, Area puzzles, story checks). Evidence that was not graded (`NOT_APPLICABLE`) is
  not a question.
- Correct / correct without help / partly correct / not yet correct: those answered questions
  by result; "without help" means no hints were used (support level 0).
- Skill mastery: every skill practiced at least once, all time, counted by its current level,
  with the same read-time review decay the learning profile applies.
- Progress: all-time totals (adventures completed, skills practiced, skills proficient or
  mastered).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from django.utils import timezone

from apps.education import mastery
from apps.education.models import SkillEvidence, SkillProgress, SkillStatus
from apps.game_sessions.models import AdventureSession, Correctness, SessionKind, SessionStatus

CONTRACT_VERSION = 1
WINDOW_DAYS = (7, 30, 90)
DEFAULT_WINDOW_DAYS = 7
SESSION_MINUTES_CAP = 120

# Parent-facing order: the order the dashboard lists levels in.
MASTERY_LEVELS = (
    SkillStatus.INTRODUCED,
    SkillStatus.DEVELOPING,
    SkillStatus.PROFICIENT,
    SkillStatus.MASTERED,
)


class InvalidWindow(ValueError):
    """`days` is not one of `WINDOW_DAYS`."""


def parse_window(raw: str | None) -> int:
    if raw in (None, ""):
        return DEFAULT_WINDOW_DAYS
    try:
        days = int(raw)
    except (TypeError, ValueError):
        raise InvalidWindow from None
    if days not in WINDOW_DAYS:
        raise InvalidWindow
    return days


def _utc_day(moment: datetime):
    return moment.astimezone(UTC).date()


def _activity_and_time(child, start: datetime, end: datetime) -> tuple[dict, set, int]:
    sessions = list(
        AdventureSession.objects.filter(child=child)
        .filter(started_at__lte=end, last_activity_at__gte=start)
        .values_list("kind", "status", "started_at", "last_activity_at", "completed_at")
    )
    days: set = set()
    started = 0
    completed = 0
    seconds = 0
    cap = SESSION_MINUTES_CAP * 60
    for kind, status, began, last, done in sessions:
        if start <= began <= end:
            started += 1
            days.add(_utc_day(began))
        if start <= last <= end:
            days.add(_utc_day(last))
        if (
            kind == SessionKind.ADVENTURE
            and status == SessionStatus.COMPLETED
            and done is not None
            and start <= done <= end
        ):
            completed += 1
        span = (min(last, end) - max(began, start)).total_seconds()
        seconds += min(max(span, 0), cap)
    return {"sessionsStarted": started, "adventuresCompleted": completed}, days, int(seconds // 60)


def _questions(child, start: datetime, end: datetime) -> tuple[dict, set]:
    rows = (
        SkillEvidence.objects.filter(child=child, observed_at__gte=start, observed_at__lte=end)
        .exclude(result=Correctness.NOT_APPLICABLE)
        .values_list("result", "support_level", "observed_at")
    )
    counts = {
        "answered": 0,
        "correct": 0,
        "correctWithoutHelp": 0,
        "partlyCorrect": 0,
        "notYetCorrect": 0,
    }
    days: set = set()
    for result, support, observed in rows:
        counts["answered"] += 1
        days.add(_utc_day(observed))
        if result == Correctness.CORRECT:
            counts["correct"] += 1
            if support == 0:
                counts["correctWithoutHelp"] += 1
        elif result == Correctness.PARTIAL:
            counts["partlyCorrect"] += 1
        else:
            counts["notYetCorrect"] += 1
    return counts, days


def _mastery(child, start: datetime, now: datetime) -> dict:
    by_level = {level.value: 0 for level in MASTERY_LEVELS}
    practiced_in_window = 0
    now_iso = now.isoformat()
    for row in SkillProgress.objects.filter(child=child, exposure_count__gt=0):
        counts = mastery.counts_of(row)
        level = (
            mastery.apply_review_decay(row.recent_level, counts["lastPracticedAt"], now_iso)
            if row.recent_level
            else SkillStatus.INTRODUCED
        )
        # LOCKED never follows a practiced skill; read it as just started rather than drop it.
        key = level if level in by_level else SkillStatus.INTRODUCED.value
        by_level[str(key)] += 1
        if row.last_practiced_at and start <= row.last_practiced_at <= now:
            practiced_in_window += 1
    return {
        "skillsPracticed": sum(by_level.values()),
        "skillsPracticedInWindow": practiced_in_window,
        "byLevel": by_level,
    }


def _progress(child, skill_mastery: dict) -> dict:
    completed = AdventureSession.objects.filter(
        child=child, kind=SessionKind.ADVENTURE, status=SessionStatus.COMPLETED
    ).count()
    levels = skill_mastery["byLevel"]
    return {
        "adventuresCompleted": completed,
        "skillsPracticed": skill_mastery["skillsPracticed"],
        "skillsProficientOrMastered": levels[SkillStatus.PROFICIENT] + levels[SkillStatus.MASTERED],
    }


def learning_insights(child, days: int = DEFAULT_WINDOW_DAYS, now: datetime | None = None) -> dict:
    """The aggregate for one child. `child` must already be resolved through its parent."""
    if days not in WINDOW_DAYS:
        raise InvalidWindow
    now = now or timezone.now()
    start = now - timedelta(days=days)
    activity, session_days, minutes = _activity_and_time(child, start, now)
    questions, question_days = _questions(child, start, now)
    skill_mastery = _mastery(child, start, now)
    progress = _progress(child, skill_mastery)
    activity = {"activeDays": len(session_days | question_days), **activity}
    has_activity = bool(activity["activeDays"] or questions["answered"])
    return {
        "contractVersion": CONTRACT_VERSION,
        "window": {"days": days, "start": start.isoformat(), "end": now.isoformat()},
        "hasActivity": has_activity,
        "hasHistory": bool(
            has_activity or progress["adventuresCompleted"] or progress["skillsPracticed"]
        ),
        "activity": activity,
        "time": {"estimatedPlayMinutes": minutes, "sessionMinutesCap": SESSION_MINUTES_CAP},
        "questions": questions,
        "skillMastery": skill_mastery,
        "progress": progress,
    }
