"""ALE's consumer of `lai.mechanic-outcome` v0 records (nge.v0 §5.3): idempotent evidence.

EML delivers one record per graded attempt, after the grading transaction commits
(`apps.regions.mechanics.subscribe`). Today the evidence writers in `services.py` already record
that attempt's evidence inside the same transaction, so a record usually finds its evidence
there. This consumer writes only what is missing for that attempt and never a second row:

- `attemptRef` (`<family>-<server attempt id>`) is the idempotency key. It names the attempt
  row, and the row names the child (the record itself carries no child data).
- `puzzle` and `chest` attempts hold at most one evidence row (the one-to-one link).
- A `step` answer (`AdventureAction`) holds one row per objective, keyed on its session, the
  objective and the time the answer was recorded, which is what `record_step_evidence` writes.

Only catalog `LearningObjective` codes are written, as every evidence writer requires. A
`not_applicable` outcome is no evidence. Every row is written by `services.write_outcome_evidence`
(all evidence writes stay in `services.py`), which moves mastery on that new row only, so a
record that finds its evidence changes nothing.

Behind `LAI_ALE_ENABLED` (off by default): while it is off the consumer reads and writes nothing.
Recording evidence is not adaptation, so the parent's adaptive setting (N3) does not stop it,
exactly as it does not stop the existing writers. `consume` never raises: gameplay is never
broken by it, and a failure is logged with field names only, never a child's data.
"""

from __future__ import annotations

import logging
import uuid
from enum import StrEnum

from django.db import DatabaseError, transaction

from apps.catalog.models import LearningObjective
from apps.game_sessions.models import AdventureAction, ChallengeAttempt, PuzzleAttempt

from . import ale
from .models import SkillEvidence
from .services import write_outcome_evidence

logger = logging.getLogger(__name__)

FAMILY_PUZZLE, FAMILY_CHEST, FAMILY_STEP = "puzzle", "chest", "step"
STEP_EVIDENCE_TYPE = "STEP"


class Processed(StrEnum):
    """What one record did."""

    RECORDED = "recorded"  # evidence for this attempt was missing and is now written
    ALREADY_RECORDED = "already_recorded"  # the attempt's evidence was there: nothing written
    NOT_EVIDENCE = "not_evidence"  # a not_applicable outcome
    NO_KNOWN_SKILL = "no_known_skill"  # no code the catalog holds (or none at all)
    MISMATCH = "mismatch"  # the attempt's evidence names another objective: nothing written
    UNKNOWN_ATTEMPT = "unknown_attempt"  # attemptRef names no attempt
    INVALID = "invalid"  # not a v0 record
    DISABLED = "disabled"  # LAI_ALE_ENABLED is off
    FAILED = "failed"  # a database error; logged, never raised


def consume(record) -> Processed:
    """The subscriber EML calls after commit. Never raises."""
    try:
        return process(record)
    except DatabaseError:
        logger.warning("education.outcome_evidence failed")
        return Processed.FAILED


def process(record) -> Processed:
    if not ale.enabled():
        return Processed.DISABLED
    try:
        reading = ale.read_outcome(record)
    except ale.InvalidOutcome as error:
        logger.warning("education.outcome_evidence invalid record: %s", error)
        return Processed.INVALID
    if record["outcome"] in ale.NOT_EVIDENCE:
        return Processed.NOT_EVIDENCE
    codes = [entry["objective"] for entry in reading["evidence"]]
    known = set(LearningObjective.objects.filter(code__in=codes).values_list("code", flat=True))
    evidence = [entry for entry in reading["evidence"] if entry["objective"] in known]
    if not evidence:
        return Processed.NO_KNOWN_SKILL
    family, _, attempt_id = reading["attemptRef"].partition("-")
    with transaction.atomic():
        if family == FAMILY_PUZZLE:
            return _one_to_one(PuzzleAttempt, "puzzle_attempt", attempt_id, evidence, "PUZZLE")
        if family == FAMILY_CHEST:
            return _one_to_one(
                ChallengeAttempt, "challenge_attempt", attempt_id, evidence, "CHALLENGE"
            )
        if family == FAMILY_STEP:
            return _step(attempt_id, evidence)
    return Processed.UNKNOWN_ATTEMPT


def _locked(model, attempt_id: str):
    """The attempt row, locked so two deliveries of one record cannot both write. An id that is
    not a UUID (every attempt's key) is no attempt, and is refused before the database."""
    try:
        key = uuid.UUID(attempt_id)
    except ValueError:
        return None
    return model.objects.select_for_update().filter(pk=key).first()


def _one_to_one(model, link: str, attempt_id: str, evidence: list[dict], kind: str) -> Processed:
    attempt = _locked(model, attempt_id)
    if attempt is None:
        return Processed.UNKNOWN_ATTEMPT
    existing = SkillEvidence.objects.filter(**{link: attempt}).first()
    if existing is not None:
        if existing.learning_objective_code == evidence[0]["objective"] and len(evidence) == 1:
            return Processed.ALREADY_RECORDED
        logger.warning("education.outcome_evidence mismatch: %s attempt objective", kind)
        return Processed.MISMATCH
    if len(evidence) != 1:
        # The link holds one row; several codes for one attempt are a content question.
        logger.warning("education.outcome_evidence mismatch: %s attempt names several", kind)
        return Processed.MISMATCH
    entry = evidence[0]
    write_outcome_evidence(
        attempt.child,
        objective=entry["objective"],
        kind=kind,
        result=entry["result"],
        support_level=entry["supportLevel"],
        observed_at=_observed(attempt),
        duration_ms=getattr(attempt, "duration_ms", None),
        **{link: attempt},
    )
    return Processed.RECORDED


def _step(attempt_id: str, evidence: list[dict]) -> Processed:
    action = _locked(AdventureAction, attempt_id)
    if action is None:
        return Processed.UNKNOWN_ATTEMPT
    session = action.session
    written = 0
    for entry in evidence:
        exists = SkillEvidence.objects.filter(
            adventure_session=session,
            learning_objective_code=entry["objective"],
            observed_at=action.created_at,
        ).exists()
        if exists:
            continue
        write_outcome_evidence(
            session.child,
            objective=entry["objective"],
            kind=STEP_EVIDENCE_TYPE,
            result=entry["result"],
            support_level=entry["supportLevel"],
            observed_at=action.created_at,
            difficulty=session.adventure.skill_level if session.adventure_id else None,
            adventure_session=session,
        )
        written += 1
    return Processed.RECORDED if written else Processed.ALREADY_RECORDED


def _observed(attempt):
    """When the attempt was graded: its own server time, never the record's."""
    return getattr(attempt, "answered_at", None) or getattr(attempt, "submitted_at", None)


def subscribe() -> bool:
    """Register `consume` with EML when its v0 port is installed. Returns whether it did."""
    try:
        from apps.regions import mechanics
    except ImportError:
        return False
    register = getattr(mechanics, "subscribe", None)
    if register is None:
        return False
    register(consume)
    return True
