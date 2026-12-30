"""Adventure attempts: entry state, continue, start over, play again (ADR-085).

LAI-ADV-LIFECYCLE-01a.

An *attempt* is one `AdventureSession` of kind ADVENTURE. This module extends the existing
session service (`services.start_or_resume_session`); it is not a second session system.

- One open attempt per child and adventure (the database constraint
  `session_one_active_per_child_adventure`).
- **Start over** moves the open attempt to ABANDONED, with `ended_reason` START_OVER, and opens a
  new one at the entry step. The abandoned row and its actions are kept, never deleted. It opens a
  new attempt, so it is offered and allowed only when a new attempt may open (`may_start_new`;
  owner decision G19 = NO): otherwise it is refused with `start_over_not_allowed` and nothing
  changes. Continue is never refused for eligibility.
- **Play again** opens a new attempt after a completion. Every COMPLETED row is kept.
- **Continue** returns the open attempt. If its checkpoint no longer matches the content the
  attempt pinned (a later content release changed the step), the attempt is ABANDONED with
  `ended_reason` CHECKPOINT_INVALID, kept, and a new attempt opens at the entry step.
- Permanent progress is per child, never per attempt, and nothing here touches it: world changes
  (unique per child, place, key), granted reward rules (unique per child, rule), the scoring ledger
  (keyed by adventure and step), skill evidence and mastery, quests, discoveries and unlocks.

Every write runs in one transaction that row-locks the child, so two requests for the same child
are serialised. A client `requestId` makes each operation idempotent: an operation that opened an
attempt stores the id on it (`lifecycle_request_id`, unique per child), and a repeat returns that
attempt. Logs carry no child data.
"""

import re
import uuid
from dataclasses import dataclass, field

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.catalog.models import Adventure
from apps.users.services import lock_child_profile_for_system

from . import discovery, services
from .models import (
    AdventureSession,
    Correctness,
    EndedReason,
    SessionKind,
    SessionStatus,
)

NEW = "NEW"
IN_PROGRESS = "IN_PROGRESS"
COMPLETED = "COMPLETED"
COMPLETED_WITH_ACTIVE_REPLAY = "COMPLETED_WITH_ACTIVE_REPLAY"

ACTIONS = {
    NEW: ("START",),
    IN_PROGRESS: ("CONTINUE", "START_OVER", "GO_BACK"),
    COMPLETED_WITH_ACTIVE_REPLAY: ("CONTINUE", "START_OVER", "GO_BACK"),
    COMPLETED: ("PLAY_AGAIN", "GO_BACK"),
}

#: The actions that open a new attempt: offered only when the server says `mayStartNew`.
NEW_ATTEMPT_ACTIONS = ("START", "START_OVER", "PLAY_AGAIN")

CONTRACT_VERSION = 1

#: An authored scene checkpoint id, the same shape as `WorldState.last_checkpoint_id`.
SCENE_CHECKPOINT_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,48}:[a-z0-9][a-z0-9-]{0,48}$")


class LifecycleError(Exception):
    """A refused operation. `code` is the API's error code; the view adds the entry state."""

    status = 409
    code = "lifecycle_conflict"


class NoOpenAttempt(LifecycleError):
    code = "no_open_attempt"


class StaleSession(LifecycleError):
    code = "stale_session"


class StaleAttempt(LifecycleError):
    code = "stale_attempt"


class AttemptOpen(LifecycleError):
    code = "attempt_open"


class NotCompleted(LifecycleError):
    code = "not_completed"


class NotNew(LifecycleError):
    code = "not_new"


class CoopAttempt(LifecycleError):
    code = "coop_attempt"


class StartOverNotAllowed(LifecycleError):
    """Start Over while the server says no new attempt may open now (G19 = NO, N7).

    A 409 with the current entry state (which then offers no Start Over), so the client asks the
    child again. Nothing changes: the open attempt stays open and no new attempt opens.
    """

    code = "start_over_not_allowed"


class NotStartable(LifecycleError):
    """The adventure may not be started for this child now (band, unlock or release)."""

    status = 404
    code = "adventure_unavailable"


@dataclass
class Outcome:
    session: AdventureSession
    created: bool
    replayed: bool = False
    extra: dict = field(default_factory=dict)


# --- eligibility (the rules a NEW attempt must meet) -------------------------------------------


def in_play(adventure: Adventure) -> bool:
    """Active adventure, active Place and Island (ADR-031), as `is_playable` plus the Island."""
    worlds = [adventure.world, adventure.location.world if adventure.location else None]
    return services.is_playable(adventure) and all(w.active for w in worlds if w is not None)


def may_start(child, adventure: Adventure) -> bool:
    """A NEW session only for the child's age band, where the map would let them go (LAI-NAV-06).

    A direct link must not skip the Island travel requirement or a Place's unlock. Resuming the
    child's ACTIVE session is never refused here, so a save is never taken away."""
    return child.age_band in (adventure.age_bands or []) and discovery.entry_open(
        child,
        adventure.location,
        island=adventure.world,
        unlocked_by=discovery.keys_its_story_unlocks(adventure.slug),
    )


def may_start_new(child, adventure: Adventure) -> bool:
    """A NEW attempt (Start, Start Over, Play Again): the same rules as the existing start."""
    return in_play(adventure) and may_start(child, adventure)


# --- reads -------------------------------------------------------------------------------------


def _attempts(child, adventure: Adventure):
    return AdventureSession.objects.for_child(child).filter(
        kind=SessionKind.ADVENTURE, adventure=adventure
    )


# An adventure attempt is open only while ACTIVE: nothing pauses one (`play.change_session_status`
# moves REGION sessions only), and the database keeps one ACTIVE attempt per child and adventure,
# the same rule `services.start_or_resume_session` resumes by.
ATTEMPT_OPEN = (SessionStatus.ACTIVE,)


def open_attempt(child, adventure: Adventure) -> AdventureSession | None:
    return (
        _attempts(child, adventure)
        .filter(status__in=ATTEMPT_OPEN)
        .order_by("-started_at", "-pk")
        .first()
    )


def state_of(child, adventure: Adventure) -> str:
    has_open = _attempts(child, adventure).filter(status__in=ATTEMPT_OPEN).exists()
    has_completed = _attempts(child, adventure).filter(status=SessionStatus.COMPLETED).exists()
    if has_open:
        return COMPLETED_WITH_ACTIVE_REPLAY if has_completed else IN_PROGRESS
    return COMPLETED if has_completed else NEW


def checkpoint_valid(session: AdventureSession) -> bool:
    """Whether the attempt's current step is still the content it pinned when it started."""
    try:
        services._current_step_body(session)
    except services.ContentVersionChanged:
        return False
    return True


def _objectives(session: AdventureSession, done: list[str]) -> list[str]:
    """The learning objective ids of the steps this attempt has completed, in step order."""
    bodies = dict(
        session.pinned_revisions.filter(kind="adventure-step", record_key__in=done).values_list(
            "record_key", "body"
        )
    )
    found: list[str] = []
    for step_id in done:
        for objective in (bodies.get(step_id) or {}).get("objectiveIds") or []:
            if isinstance(objective, str) and objective not in found:
                found.append(objective)
    return found


def attempt_number(child, session: AdventureSession) -> int:
    """The attempt's 1-based number: its place among the child's attempts, by start time."""
    return (
        _attempts(child, session.adventure)
        .filter(started_at__lte=session.started_at)
        .exclude(started_at=session.started_at, pk__gt=session.pk)
        .count()
    )


def attempt_body(child, session: AdventureSession) -> dict:
    done = services.completed_step_ids(child, session.pk)
    actions = session.actions.filter(action_type="ANSWER")
    number = attempt_number(child, session)
    return {
        "id": str(session.pk),
        "attempt": number,
        "status": session.status,
        "currentStepId": session.current_step_id,
        "startedAt": session.started_at.isoformat(),
        "lastActivityAt": session.last_activity_at.isoformat(),
        "checkpoint": {
            "stepId": session.current_step_id,
            "doneStepIds": done,
            "valid": checkpoint_valid(session),
        },
        "checkpointId": session.checkpoint_id or None,
        "objectives": _objectives(session, done),
        "score": {
            "stepsDone": len(done),
            "correctAnswers": actions.filter(correctness=Correctness.CORRECT).count(),
            "hintsUsed": sum(int(v) for v in (session.hint_levels or {}).values()),
        },
    }


def entry_state(child, adventure: Adventure, *, may_start_new: bool) -> dict:
    attempts = _attempts(child, adventure)
    completed = attempts.filter(status=SessionStatus.COMPLETED)
    latest_completion = completed.order_by("-completed_at").first()
    latest = attempts.order_by("-last_activity_at").first()
    state = state_of(child, adventure)
    session = open_attempt(child, adventure)
    return {
        "version": CONTRACT_VERSION,
        "adventureSlug": adventure.slug,
        "title": adventure.title,
        "state": state,
        # START, START_OVER and PLAY_AGAIN only when a new attempt may open (band, unlocks,
        # published, parental controls). Start Over opens a new attempt, so it obeys the same
        # eligibility (owner decision G19 = NO, N7). A saved attempt is never refused: CONTINUE
        # and GO_BACK stay.
        "actions": [
            action
            for action in ACTIONS[state]
            if may_start_new or action not in NEW_ATTEMPT_ACTIONS
        ],
        "openSession": attempt_body(child, session) if session else None,
        "completionCount": completed.count(),
        "attemptCount": attempts.count(),
        "lastCompletedAt": (
            latest_completion.completed_at.isoformat() if latest_completion else None
        ),
        "lastActivityAt": latest.last_activity_at.isoformat() if latest else None,
        "mayStartNew": may_start_new,
    }


# --- writes ------------------------------------------------------------------------------------


def _lock_child(child) -> None:
    # The child is already authorized by the caller (`ChildScopedAPIView`); this only serializes
    # this child's attempt operations, through the users service (tenant-isolation rule).
    lock_child_profile_for_system(child.pk)


def _replay(child, adventure: Adventure, request_id: uuid.UUID) -> AdventureSession | None:
    return _attempts(child, adventure).filter(lifecycle_request_id=request_id).first()


def _end(session: AdventureSession, reason: str) -> None:
    session.status = SessionStatus.ABANDONED
    session.ended_reason = reason
    session.last_activity_at = max(timezone.now(), session.last_activity_at)
    session.save(update_fields=["status", "ended_reason", "last_activity_at"])


def _open_new(child, adventure: Adventure, request_id: uuid.UUID) -> AdventureSession:
    """A new attempt at the entry step, through the existing session service."""
    try:
        with transaction.atomic():
            session, created = services.start_or_resume_session(child, adventure)
    except (services.InvalidTransition, services.ProgressNotFound):
        raise NotStartable from None
    if not created:  # the child lock makes this unreachable; never reuse an attempt silently
        raise AttemptOpen
    session.lifecycle_request_id = request_id
    session.save(update_fields=["lifecycle_request_id"])
    return session


@transaction.atomic
def start(child, adventure: Adventure, *, request_id, may_start_new: bool) -> Outcome:
    _lock_child(child)
    if replayed := _replay(child, adventure, request_id):
        return Outcome(replayed, created=False, replayed=True)
    if state_of(child, adventure) != NEW:
        raise NotNew
    if not may_start_new:
        raise NotStartable
    return Outcome(_open_new(child, adventure, request_id), created=True)


@transaction.atomic
def continue_attempt(child, adventure: Adventure, *, request_id, session_id=None) -> Outcome:
    """Continue the open attempt. With `session_id` (the attempt the child was shown), a newer
    attempt opened elsewhere (Start Over on another device) is refused with `stale_session`."""
    _lock_child(child)
    if replayed := _replay(child, adventure, request_id):
        return Outcome(replayed, created=False, replayed=True)
    session = open_attempt(child, adventure)
    if session is None:
        raise NoOpenAttempt
    if session_id is not None and str(session.pk) != str(session_id):
        raise StaleSession
    if checkpoint_valid(session):
        return Outcome(session, created=False)
    # The checkpoint names content this attempt cannot be graded against any more: keep the
    # attempt, flagged, and start the child again at the entry step.
    _end(session, EndedReason.CHECKPOINT_INVALID)
    fresh = _open_new(child, adventure, request_id)
    return Outcome(fresh, created=True, extra={"recoveredFromSessionId": str(session.pk)})


@transaction.atomic
def start_over(
    child, adventure: Adventure, *, request_id, session_id, may_start_new: bool
) -> Outcome:
    _lock_child(child)
    if replayed := _replay(child, adventure, request_id):
        abandoned = (
            _attempts(child, adventure)
            .filter(status=SessionStatus.ABANDONED, ended_reason=EndedReason.START_OVER)
            .exclude(pk=replayed.pk)
            .filter(last_activity_at__lte=replayed.started_at)
            .order_by("-last_activity_at")
            .first()
        )
        extra = {"abandonedSessionId": str(abandoned.pk)} if abandoned else {}
        return Outcome(replayed, created=False, replayed=True, extra=extra)
    # G19: Start Over never bypasses server eligibility. Refused before anything changes.
    if not may_start_new:
        raise StartOverNotAllowed
    session = open_attempt(child, adventure)
    if session is None:
        raise NoOpenAttempt
    if str(session.pk) != str(session_id):
        raise StaleSession
    if session.coop_session_id is not None:
        raise CoopAttempt
    _end(session, EndedReason.START_OVER)
    fresh = _open_new(child, adventure, request_id)
    return Outcome(fresh, created=True, extra={"abandonedSessionId": str(session.pk)})


@transaction.atomic
def play_again(child, adventure: Adventure, *, request_id, may_start_new: bool) -> Outcome:
    _lock_child(child)
    if replayed := _replay(child, adventure, request_id):
        return Outcome(replayed, created=False, replayed=True)
    state = state_of(child, adventure)
    if state in (IN_PROGRESS, COMPLETED_WITH_ACTIVE_REPLAY):
        raise AttemptOpen
    if state != COMPLETED:
        raise NotCompleted
    if not may_start_new:
        raise NotStartable
    return Outcome(_open_new(child, adventure, request_id), created=True)


@transaction.atomic
def save_checkpoint(child, adventure: Adventure, *, session_id, attempt: int, checkpoint_id: str):
    """Records the scene checkpoint of the open attempt (the attempt fence).

    A write for any attempt other than the open one (a delayed retry from before a Start Over or
    Play Again) is refused with `stale_attempt`, so it can never overwrite the newer attempt.
    Setting the same value again is a no-op, so a retried write is safe.
    """
    _lock_child(child)
    session = open_attempt(child, adventure)
    if session is None or str(session.pk) != str(session_id):
        raise StaleAttempt
    if attempt_number(child, session) != attempt:
        raise StaleAttempt
    if session.checkpoint_id != checkpoint_id:
        session.checkpoint_id = checkpoint_id
        session.last_activity_at = max(timezone.now(), session.last_activity_at)
        session.save(update_fields=["checkpoint_id", "last_activity_at"])
    return session


def is_unique_violation(error: IntegrityError) -> bool:
    return "session_lifecycle_request_once" in str(error)
