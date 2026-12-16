"""The Adaptive Learning Engine service interface, version `ale.v0` (NGE ALE; LAI-09).

One read-only entry point that answers, for one child, the questions the island's systems keep
asking the mastery data in their own ways:

* `learner_state(child)`: per skill in the child's age band, the canonical mastery status, the
  error pattern, how much support recent answers needed, whether the same skill has just been
  missed several times in a row (`repeatedMistake`), a coarse `understanding` signal, and the
  skills that need attention (`gaps`);
* `recommend(child, objectives)`: among the objective codes a caller offers, the one to practise
  next, the difficulty to aim at and the hint to offer first.

What it reuses rather than re-deciding (nothing here is a new mastery rule):

* status: `director.mastery_summaries`, the most complete reading of `SkillProgress` on the
  server (prerequisites resolved, review decay at read time, the same rules as `mastery.py`);
* need: `director.need_weights`; band skills: `director.skills_for_age_band`;
* difficulty: `question_studio.adaptive.target_for`, the status-to-difficulty ladder, with its
  one-rung relief after a miss;
* the parent's switch: `learning_profile.adaptive_enabled` (fails closed).

What it never does: write anything, call a model, read the game score (`apps.scoring`), drive
navigation, rendering or adventure execution, or decide correctness. It only recommends; every
consumer stays free to ignore it, and D-AI-2 leaves both existing selectors as they are.

Hints: `hintLevel` is the level of the *first* hint to show when the child asks or misses, never
support applied before the child's own attempt. An unaided attempt therefore always stays
possible, so independent evidence (the only kind that raises mastery) can always be earned.

Fallback: with the flag off (`LAI_ALE_ENABLED`, default False; provisional until NGE contract
v0), with the parent's adaptive switch off, or on a database error, the answer is a fixed,
deterministic default marked `source: "FALLBACK"` with a closed `reason`, and (flag or switch
off) no child evidence is read at all. Output carries objective codes and closed labels only:
no child id, nickname, counts, timestamps or free text, so it is safe to show by skill to a
parent and safe to log as codes.
"""

from __future__ import annotations

import logging
from collections.abc import Sequence
from datetime import datetime

from django.conf import settings
from django.db import DatabaseError
from django.utils import timezone

from . import director, learning_profile, mastery
from .models import SkillEvidence, SkillProgress, SkillStatus

logger = logging.getLogger("lai.education")

ALE_VERSION = "ale.v0"
FLAG = "LAI_ALE_ENABLED"

#: How many of a skill's most recent answers the support and mistake signals look at.
RECENT_EVIDENCE = 5
#: A repeated mistake: this many most recent answers on one skill, all wrong.
REPEATED_MISTAKE_RUN = 3

SOURCE_ALE = "ALE"
SOURCE_FALLBACK = "FALLBACK"
FALLBACK_REASONS = ("DISABLED", "ADAPTIVE_OFF", "UNAVAILABLE")

#: Recent support, from the last `RECENT_EVIDENCE` answers (the tutor's vocabulary).
SUPPORT_NONE, SUPPORT_INDEPENDENT, SUPPORT_MIXED, SUPPORT_NEEDED_HINTS = (
    "NONE",
    "INDEPENDENT",
    "MIXED",
    "NEEDED_HINTS",
)
#: Understanding: a coarse, explainable reading of status and recent support.
UNDERSTANDING = ("UNKNOWN", "NOT_YET", "EMERGING", "SECURE")

_SECURE_STATUSES = frozenset({SkillStatus.PROFICIENT, SkillStatus.MASTERED})
_PRACTICE_PATTERNS = frozenset({"STALLED", "NEEDS_SUPPORT"})
_WRONG = frozenset({"INCORRECT", "PARTIAL"})

#: Hint levels ALE may recommend: 1 the usual first nudge, 2 a more concrete one.
HINT_FIRST, HINT_CONCRETE = 1, 2

FALLBACK_DIFFICULTY = "EASY"

RECOMMEND_REASONS = (
    "NEEDS_PRACTICE",  # highest need weight among the offered objectives
    "REPEATED_MISTAKE",  # the same skill was just missed several times: aim one rung easier
    "KEEP_PRACTISING",  # nothing needs attention; keep going where the child is
    "NO_CANDIDATE",  # no offered objective is a known, in-band skill
)


def enabled() -> bool:
    return bool(getattr(settings, FLAG, False))


# --- pure rules -------------------------------------------------------------------------------


def recent_support(results: Sequence[tuple[str, int]]) -> str:
    """`(result, support_level)` pairs, newest first -> a closed support label."""
    if not results:
        return SUPPORT_NONE
    independent = [result == "CORRECT" and support == 0 for result, support in results]
    if all(independent):
        return SUPPORT_INDEPENDENT
    if any(independent):
        return SUPPORT_MIXED
    return SUPPORT_NEEDED_HINTS


def repeated_mistake(results: Sequence[tuple[str, int]]) -> bool:
    """The newest `REPEATED_MISTAKE_RUN` answers on the skill were all wrong (hints or not)."""
    run = list(results[:REPEATED_MISTAKE_RUN])
    return len(run) == REPEATED_MISTAKE_RUN and all(result in _WRONG for result, _ in run)


def understanding(status: str, support: str, mistake: bool) -> str:
    if support == SUPPORT_NONE and status in (SkillStatus.LOCKED, SkillStatus.INTRODUCED):
        return "UNKNOWN"
    if mistake or support == SUPPORT_NEEDED_HINTS:
        return "NOT_YET"
    if status in _SECURE_STATUSES and support in (SUPPORT_INDEPENDENT, SUPPORT_NONE):
        return "SECURE"
    return "EMERGING"


def hint_level(error_pattern: str, support: str, mistake: bool) -> dict:
    """The first hint to show when the child asks or misses, and whether to offer it openly."""
    concrete = mistake or error_pattern == "STALLED"
    return {
        "level": HINT_CONCRETE if concrete else HINT_FIRST,
        "offerOpenly": concrete
        or error_pattern in _PRACTICE_PATTERNS
        or support == SUPPORT_NEEDED_HINTS,
    }


def is_gap(skill: dict) -> bool:
    return (
        skill["repeatedMistake"]
        or skill["understanding"] == "NOT_YET"
        or skill["errorPattern"] in _PRACTICE_PATTERNS
    )


# --- reads ------------------------------------------------------------------------------------


def _fallback(reason: str, objectives: Sequence[str] = ()) -> dict:
    if reason not in FALLBACK_REASONS:
        raise ValueError(reason)
    first = next((code for code in objectives if code), None)
    return {
        "version": ALE_VERSION,
        "source": SOURCE_FALLBACK,
        "reason": reason,
        "skills": [],
        "gaps": [],
        "recommendation": {
            "objective": first,
            "difficulty": FALLBACK_DIFFICULTY,
            "hint": {"level": HINT_FIRST, "offerOpenly": False},
            "reason": None,
        },
    }


def _gate(child) -> str | None:
    """The fallback reason, or None when ALE may read this child's evidence."""
    if not enabled():
        return "DISABLED"
    if not learning_profile.adaptive_enabled(child):
        return "ADAPTIVE_OFF"
    return None


def _recent_results(child, code: str) -> list[tuple[str, int]]:
    return list(
        SkillEvidence.objects.for_child(child)
        .filter(learning_objective_code=code)
        .order_by("-observed_at", "-id")
        .values_list("result", "support_level")[:RECENT_EVIDENCE]
    )


def history(results: Sequence[tuple[str, int]]) -> dict:
    """Recent performance, by kind of answer, over the last `RECENT_EVIDENCE` answers."""
    return {
        "independent": sum(1 for r, s in results if r == "CORRECT" and s == 0),
        "supported": sum(1 for r, s in results if r == "CORRECT" and s > 0),
        "missed": sum(1 for r, _ in results if r in _WRONG),
    }


def _subjects(codes: Sequence[str]) -> dict[str, str]:
    """Each objective's subject (`catalog.LearningObjective.domain`, authored content)."""
    from apps.catalog.models import LearningObjective

    return dict(
        LearningObjective.objects.filter(code__in=list(codes)).values_list("code", "domain")
    )


def _skills(child, now_iso: str) -> list[dict]:
    codes = director.skills_for_age_band(child.age_band)
    subjects = _subjects(codes)
    # Cross-realm progress: the realms each objective has evidence from (authored slugs only).
    realms = learning_profile._realms_by_objective(child)  # noqa: SLF001 - same app
    rows = {
        row.learning_objective_code: row
        for row in SkillProgress.objects.for_child(child).filter(learning_objective_code__in=codes)
    }
    counts = {code: mastery.counts_of(row) for code, row in rows.items()}
    skills = []
    for code, status in director.mastery_summaries(codes, counts, now_iso):
        row = rows.get(code)
        pattern = (row.error_pattern if row else "") or "NONE"
        results = _recent_results(child, code) if row else []
        support = recent_support(results)
        mistake = repeated_mistake(results)
        skill = director.get_skill(code)  # authored curriculum
        skills.append(
            {
                "objective": code,
                "subject": subjects.get(code),
                "prerequisites": list(skill.prerequisite_skill_ids) if skill else [],
                "realms": sorted(realms.get(code, ())),
                "history": history(results),
                "status": status,
                "errorPattern": pattern,
                "recentSupport": support,
                "repeatedMistake": mistake,
                "understanding": understanding(status, support, mistake),
            }
        )
    return skills


def _state(child, now: datetime | None) -> dict:
    skills = _skills(child, (now or timezone.now()).isoformat())
    return {
        "version": ALE_VERSION,
        "source": SOURCE_ALE,
        "reason": None,
        "skills": skills,
        "gaps": [s["objective"] for s in skills if is_gap(s)],
    }


def learner_state(child, *, now: datetime | None = None) -> dict:
    """The child's ALE learner state (`ale.v0`), or the fallback. Never raises on a DB error."""
    reason = _gate(child)
    if reason is not None:
        return {k: v for k, v in _fallback(reason).items() if k != "recommendation"}
    try:
        return _state(child, now)
    except DatabaseError:
        logger.warning("education.ale unavailable")  # exception type only (ADR-025)
        return {k: v for k, v in _fallback("UNAVAILABLE").items() if k != "recommendation"}


def choose(skills: list[dict], objectives: Sequence[str]) -> dict:
    """Pure: the recommendation among `objectives` from an `ale.v0` skill list."""
    # Imported here: question_studio depends on education, never the other way at import time.
    from apps.question_studio.adaptive import target_for

    by_code = {s["objective"]: s for s in skills}
    offered = [by_code[code] for code in dict.fromkeys(objectives) if code in by_code]
    weights = director.need_weights([(s["objective"], s["status"]) for s in offered])
    reachable = [s for s in offered if s["status"] != SkillStatus.LOCKED]
    if not reachable:
        return {
            "objective": None,
            "difficulty": FALLBACK_DIFFICULTY,
            "hint": {"level": HINT_FIRST, "offerOpenly": False},
            "reason": "NO_CANDIDATE",
        }
    order = {code: index for index, code in enumerate(dict.fromkeys(objectives))}
    best = min(
        reachable,
        key=lambda s: (
            -weights.get(s["objective"], (None, 0))[1],
            not s["repeatedMistake"],
            order[s["objective"]],
        ),
    )
    if best["repeatedMistake"]:
        reason = "REPEATED_MISTAKE"
    elif best["objective"] in weights:
        reason = "NEEDS_PRACTICE"
    else:
        reason = "KEEP_PRACTISING"
    target = target_for(best["status"], relieved=best["repeatedMistake"])
    return {
        "objective": best["objective"],
        "difficulty": target.difficulty,
        "hint": hint_level(best["errorPattern"], best["recentSupport"], best["repeatedMistake"]),
        "reason": reason,
    }


def recommend(child, objectives: Sequence[str], *, now: datetime | None = None) -> dict:
    """The learner state plus a recommendation among `objectives` (objective codes, in the
    caller's preferred order; provisional candidate shape until NGE contract v0)."""
    objectives = [code for code in objectives if isinstance(code, str) and code]
    reason = _gate(child)
    if reason is not None:
        return _fallback(reason, objectives)
    try:
        state = _state(child, now)
    except DatabaseError:
        logger.warning("education.ale unavailable")
        return _fallback("UNAVAILABLE", objectives)
    return {**state, "recommendation": choose(state["skills"], objectives)}
