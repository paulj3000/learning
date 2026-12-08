"""Shared, server-side limits on model calls (LAI-0708; docs/AI_SERVICE.md section 5).

Every limit is a fixed-window counter in PostgreSQL (`AIUsageCounter`), incremented with a
single atomic upsert, so it holds across gunicorn workers and EC2 instances without Redis. The
database is already shared by every Django process; a counter is one indexed row per subject
and window, and windows older than two days are pruned as new ones are written.

Checked in this order, before any model call; the first exhausted limit wins:

1. the runtime kill switch (`AIServiceControl`, cached briefly);
2. a global daily ceiling, the application's own cost cap;
3. per child per minute, per child per day, per family per day, per session per day;
4. concurrent turns per child (an in-flight count released when the turn ends; a crashed
   worker's slot lapses with its one-minute window).

A denied turn makes no model call and is audited as RATE_LIMITED (or KILL_SWITCH); it is never
counted as a generation. If the counter store itself fails, the turn fails closed: no model call
(`RATE_LIMIT_UNAVAILABLE`). Counts include denied attempts, so hammering a limit does not reopen
it.

LAI-AI-17 adds (docs/AI_COST_CONTROLS.md):

* a per-route kill switch (`AIServiceControl.disabled_routes`), checked with the global one;
* daily **token** budgets per session and per child (`SESSION_TOKENS`, `CHILD_TOKENS`). A turn is
  admitted only while the tokens already spent are under budget (`BUDGET_EXHAUSTED` otherwise);
  `charge()` adds what the call used once it returns. Tokens are only known afterwards, so one
  turn may overshoot a budget by at most its own size; the next one is refused.
"""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.db import DatabaseError, connection, transaction

from .. import cost_settings
from ..models import AIServiceControl, UsageScope

logger = logging.getLogger("lai.ai")

CONTROL_CACHE_SECONDS = 15
_CONTROL_CACHE_KEY = "lai-ai-service-control-v2"
PRUNE_AFTER = timedelta(days=2)


@dataclass(frozen=True)
class Admission:
    allowed: bool
    # "", "KILL_SWITCH", "RATE_LIMITED", "BUDGET_EXHAUSTED" or "RATE_LIMIT_UNAVAILABLE"
    denial: str = ""
    inflight_subject: str = ""
    inflight_window: datetime | None = None


@dataclass(frozen=True)
class Control:
    """The runtime switches, as every process sees them (cached `CONTROL_CACHE_SECONDS`)."""

    model_calls_enabled: bool = True
    response_cache_enabled: bool = True
    disabled_routes: frozenset[str] = frozenset()
    # Changes whenever the row is saved; part of every response-cache key, so any Admin change
    # to the switches also invalidates every cached reply on every process.
    generation: str = "default"


def control() -> Control:
    cached = cache.get(_CONTROL_CACHE_KEY)
    if isinstance(cached, Control):
        return cached
    row = AIServiceControl.objects.filter(pk=1).first()
    snapshot = (
        Control(
            model_calls_enabled=row.model_calls_enabled,
            response_cache_enabled=row.response_cache_enabled,
            disabled_routes=row.disabled_route_set(),
            generation=row.updated_at.isoformat(),
        )
        if row
        else Control()
    )
    cache.set(_CONTROL_CACHE_KEY, snapshot, CONTROL_CACHE_SECONDS)
    return snapshot


def model_calls_enabled() -> bool:
    return control().model_calls_enabled


def switch_denial(route_name: str = "") -> str:
    """The denial `KILL_SWITCH` when model calls are off everywhere or for this route, else ""."""
    current = control()
    if not current.model_calls_enabled or route_name in current.disabled_routes:
        return "KILL_SWITCH"
    return ""


def clear_control_cache() -> None:
    cache.delete(_CONTROL_CACHE_KEY)


def _window(at: datetime, size: str) -> datetime:
    at = at.astimezone(UTC)
    if size == "minute":
        return at.replace(second=0, microsecond=0)
    return at.replace(hour=0, minute=0, second=0, microsecond=0)


_UPSERT = """
INSERT INTO ai_aiusagecounter (scope, subject, window_start, count, child_id, parent_id)
VALUES (%s, %s, %s, %s, %s, %s)
ON CONFLICT (scope, subject, window_start)
DO UPDATE SET count = ai_aiusagecounter.count + EXCLUDED.count
RETURNING count
"""


def _bump(scope: str, subject: str, window: datetime, delta: int, *, child=None, parent=None):
    with connection.cursor() as cursor:
        cursor.execute(
            _UPSERT,
            [
                scope,
                subject,
                window,
                delta,
                getattr(child, "pk", None),
                getattr(parent, "pk", None),
            ],
        )
        return cursor.fetchone()[0]


def _prune(at: datetime) -> None:
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM ai_aiusagecounter WHERE window_start < %s", [at - PRUNE_AFTER])


_READ = """
SELECT count FROM ai_aiusagecounter WHERE scope = %s AND subject = %s AND window_start = %s
"""


def _read(scope: str, subject: str, window: datetime) -> int:
    with connection.cursor() as cursor:
        cursor.execute(_READ, [scope, subject, window])
        row = cursor.fetchone()
    return row[0] if row else 0


def _session_subject(child, session_id: str) -> str:
    return f"session:{child.pk}:{session_id}"[:160]


def admit(
    child, *, session_id: str = "", route_name: str = "", at: datetime | None = None
) -> Admission:
    """Counts this turn against every limit and says whether a model call may happen."""
    at = at or datetime.now(UTC)
    try:
        denial = switch_denial(route_name)
        if denial:
            return Admission(False, denial)
        with transaction.atomic():
            return _count(child, session_id, at)
    except DatabaseError:
        logger.exception("ai.usage store unavailable")
        return Admission(False, "RATE_LIMIT_UNAVAILABLE")
    except ImproperlyConfigured:
        # A budget setting out of range: fail closed, never call the model unbounded.
        logger.exception("ai.usage budget misconfigured")
        return Admission(False, "CONFIGURATION")


def _count(child, session_id: str, at: datetime) -> Admission:
    day, minute = _window(at, "day"), _window(at, "minute")
    child_key = f"child:{child.pk}"
    checks = [
        (UsageScope.GLOBAL_DAY, "global", day, settings.LAI_AI_GLOBAL_TURNS_PER_DAY, {}),
        (
            UsageScope.CHILD_MINUTE,
            child_key,
            minute,
            settings.LAI_AI_CHILD_TURNS_PER_MINUTE,
            {"child": child},
        ),
        (
            UsageScope.CHILD_DAY,
            child_key,
            day,
            settings.LAI_AI_CHILD_TURNS_PER_DAY,
            {"child": child},
        ),
        (
            UsageScope.FAMILY_DAY,
            f"family:{child.parent_id}",
            day,
            settings.LAI_AI_FAMILY_TURNS_PER_DAY,
            {"parent": child.parent},
        ),
    ]
    if session_id:
        checks.append(
            (
                UsageScope.SESSION_DAY,
                _session_subject(child, session_id),
                day,
                settings.LAI_AI_SESSION_TURNS_PER_DAY,
                {"child": child},
            )
        )
    for scope, subject, window, limit, owners in checks:
        if _bump(scope, subject, window, 1, **owners) > limit:
            return Admission(False, "RATE_LIMITED")
    budgets = [(UsageScope.CHILD_TOKENS, child_key, "LAI_AI_CHILD_TOKENS_PER_DAY")]
    if session_id:
        budgets.append(
            (
                UsageScope.SESSION_TOKENS,
                _session_subject(child, session_id),
                "LAI_AI_SESSION_TOKENS_PER_DAY",
            )
        )
    for scope, subject, setting in budgets:
        if _read(scope, subject, day) >= cost_settings.get(setting):
            return Admission(False, "BUDGET_EXHAUSTED")
    inflight = _bump(UsageScope.CHILD_INFLIGHT, child_key, minute, 1, child=child)
    if inflight > settings.LAI_AI_CHILD_CONCURRENT_TURNS:
        _bump(UsageScope.CHILD_INFLIGHT, child_key, minute, -1, child=child)
        return Admission(False, "RATE_LIMITED")
    if at.second == 0 or minute.minute == 0:
        _prune(at)
    return Admission(True, inflight_subject=child_key, inflight_window=minute)


def release(child, admission: Admission) -> None:
    if not admission.allowed or admission.inflight_window is None:
        return
    try:
        with transaction.atomic():
            _bump(
                UsageScope.CHILD_INFLIGHT,
                admission.inflight_subject,
                admission.inflight_window,
                -1,
                child=child,
            )
    except DatabaseError:
        logger.exception("ai.usage release failed")


def charge(child, *, session_id: str = "", tokens: int, at: datetime | None = None) -> None:
    """Adds the tokens one model call used to the child's and the session's daily budgets.

    Best effort, like `release`: a failed write is logged, never raised. The next admission
    reads the store again, so a lost charge only ever makes a budget looser by one turn.
    """
    if tokens <= 0:
        return
    day = _window(at or datetime.now(UTC), "day")
    try:
        with transaction.atomic():
            _bump(UsageScope.CHILD_TOKENS, f"child:{child.pk}", day, tokens, child=child)
            if session_id:
                _bump(
                    UsageScope.SESSION_TOKENS,
                    _session_subject(child, session_id),
                    day,
                    tokens,
                    child=child,
                )
    except DatabaseError:
        logger.exception("ai.usage charge failed")
