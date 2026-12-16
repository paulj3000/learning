"""The child's learning profile: skill evidence, confidence, age band and preferences (LAI-AI-03).

One profile per child, across every realm, read from records the server already owns:

* skills: `SkillProgress` (written only by `mastery.apply_evidence` from server-graded evidence),
  with review decay applied at read time, as the parent dashboard and the AI learner summary do;
* subjects: grouped by `catalog.LearningObjective.domain`, the same grouping as the GE-105 subject
  projection (`scoring.projections.subjects_body`), so the profile and the scoring summary agree;
* realms: which realms (Island slugs) or explorable regions the evidence came from, from the
  evidence row's own source (adventure session, region session, chest challenge or Area puzzle);
* age band: the parent's `ChildProfile.age_band`;
* preferences and the adaptive switch: `LearningPreferences`, the only new stored row.

Nothing else is stored. A second set of counters would disagree with mastery the first time a
write path was missed, so the profile is derived, like the React `learning-profile` aggregate.

**Motor and academic skill are separate by construction.** Evidence is written only for a
deliberate, server-graded learning submission (docs/GAMEPLAY_DESIGN_PRINCIPLES.md P11): a missed
jump, fall or timeout is never evidence. This module never reads the platforming setting
(`ChildGameplaySettings`, ADR-077); `test_learning_profile.py` pins that, as does the gameplay
settings readers test.

**Data minimization.** The parent view carries authored codes, closed labels and the counters the
parent can already see on `skill-progress/`. No timestamps, durations, evidence ids, nickname,
interests or free text. The `adaptive` block, the only part meant for other services (AI, the
Director), carries statuses and a coarse confidence band only, and nothing at all from evidence
when the parent has turned adaptive play off or the child has no evidence yet (cold start).

Deterministic: the same rows give the same profile; every threshold is a named constant.
"""

from __future__ import annotations

import logging
from collections import defaultdict

from django.db import DatabaseError
from django.utils import timezone

from apps.catalog.models import LearningObjective

from . import ale_levels, mastery
from .models import LearningPreferences, SkillEvidence, SkillProgress, SkillStatus

logger = logging.getLogger("lai.education")

PROFILE_VERSION = 1

#: Attempts at which a skill's status is considered fully settled. The same constant as the
#: React aggregate (`react/src/features/learning-profile/profile.ts`).
CONFIDENCE_SATURATION_ATTEMPTS = 12
#: Confidence at or above which the adaptive block calls a status SETTLED.
SETTLED_CONFIDENCE = 0.6

SOURCE_EVIDENCE = "EVIDENCE"
SOURCE_AGE_BAND = "AGE_BAND"

_KNOWN = ale_levels.KNOWN  # ALE's one mapping (ADR-NNN)


def confidence(attempts: int, successes: int) -> float:
    """How much evidence stands behind a status, 0-1. Not how well the child did.

    A port of `confidenceFor` in the React aggregate: grows with the volume of attempts and is
    dampened when the success ratio is near 50/50, where the right level is genuinely unclear.
    """
    if attempts <= 0:
        return 0.0
    volume = min(1.0, attempts / CONFIDENCE_SATURATION_ATTEMPTS)
    ratio = min(1.0, successes / attempts)
    clarity = abs(ratio - 0.5) * 2
    return round(volume * (0.5 + clarity * 0.5), 4)


def preferences_for(child) -> LearningPreferences:
    """The child's saved row, or an unsaved one holding the defaults (never creates a row)."""
    return LearningPreferences.objects.for_child(child).first() or LearningPreferences(child=child)


def preferences_body(row: LearningPreferences) -> dict:
    return {
        "adaptiveEnabled": row.adaptive_enabled,
        "preferredModality": row.preferred_modality,
        "sessionPace": row.session_pace,
        "saved": not row._state.adding,  # noqa: SLF001
    }


def current_level(row: SkillProgress, now: str) -> str:
    """A practised skill's level as the parent sees it: the stored level, review decay at read
    time, and INTRODUCED while no level is stored yet. Read-only; the one reading the profile
    and the Learning Journey (`journey.py`) share."""
    if not row.recent_level:
        return SkillStatus.INTRODUCED
    counts = mastery.counts_of(row)
    return mastery.apply_review_decay(row.recent_level, counts["lastPracticedAt"], now)


def _realms_by_objective(child) -> dict[str, set[str]]:
    """Authored realm or region slugs each objective has evidence from. No child data."""
    found: dict[str, set[str]] = defaultdict(set)
    rows = (
        SkillEvidence.objects.for_child(child)
        .values_list(
            "learning_objective_code",
            "adventure_session__adventure__world__slug",
            "adventure_session__region_id",
            "challenge_attempt__region_id",
            "puzzle_attempt__region_id",
            "story_progress_id",
        )
        .distinct()
    )
    for code, world, session_region, chest_region, puzzle_region, story in rows:
        realm = world or session_region or chest_region or puzzle_region
        if realm:
            found[code].add(realm)
        elif story is not None:
            found[code].add("story")
    return found


def _skills(child, now: str) -> list[dict]:
    subjects = dict(LearningObjective.objects.values_list("code", "domain"))
    realms = _realms_by_objective(child)
    skills = []
    rows = SkillProgress.objects.for_child(child).order_by("learning_objective_code")
    for row in rows:
        status = current_level(row, now)
        skills.append(
            {
                "objective": row.learning_objective_code,
                "subject": subjects.get(row.learning_objective_code) or "other",
                "status": status,
                "errorPattern": row.error_pattern or None,
                "attempts": row.exposure_count,
                "independentSuccesses": row.independent_success_count,
                "supportedSuccesses": row.supported_success_count,
                "confidence": confidence(row.exposure_count, row.independent_success_count),
                "realms": sorted(realms.get(row.learning_objective_code, ())),
            }
        )
    return skills


def _subjects(skills: list[dict]) -> list[dict]:
    buckets: dict[str, dict] = {}
    for skill in skills:
        bucket = buckets.setdefault(
            skill["subject"],
            {"objectives": 0, "known": 0, "attempts": 0, "successes": 0, "realms": set()},
        )
        bucket["objectives"] += 1
        bucket["known"] += skill["status"] in _KNOWN
        bucket["attempts"] += skill["attempts"]
        bucket["successes"] += skill["independentSuccesses"]
        bucket["realms"].update(skill["realms"])
    return [
        {
            "subject": subject,
            "objectives": b["objectives"],
            "known": b["known"],
            "attempts": b["attempts"],
            "independentSuccesses": b["successes"],
            "confidence": confidence(b["attempts"], b["successes"]),
            "realms": sorted(b["realms"]),
        }
        for subject, b in sorted(buckets.items())
    ]


def _adaptive(child, prefs: LearningPreferences, skills: list[dict]) -> dict:
    """The only part of the profile other services may use. Coarse, and age band alone when
    the parent turned adaptive play off or there is no evidence yet (cold start)."""
    if not prefs.adaptive_enabled or not skills:
        return age_band_fallback(child)
    return {
        "source": SOURCE_EVIDENCE,
        "ageBand": child.age_band,
        "skills": {
            s["objective"]: {
                "status": s["status"],
                "settled": s["confidence"] >= SETTLED_CONFIDENCE,
            }
            for s in skills
        },
        "preferredModality": prefs.preferred_modality,
        "sessionPace": prefs.session_pace,
    }


def age_band_fallback(child) -> dict:
    """The deterministic answer when evidence may not or cannot be used."""
    return {
        "source": SOURCE_AGE_BAND,
        "ageBand": child.age_band,
        "skills": {},
        "preferredModality": None,
        "sessionPace": None,
    }


def build_profile(child, *, now: str | None = None) -> dict:
    """The parent's view: `GET children/{id}/learning-profile/`."""
    now = now or timezone.now().isoformat()
    prefs = preferences_for(child)
    skills = _skills(child, now)
    return {
        "version": PROFILE_VERSION,
        "ageBand": child.age_band,
        "coldStart": not skills,
        "preferences": preferences_body(prefs),
        "subjects": _subjects(skills),
        "skills": skills,
        "adaptive": _adaptive(child, prefs, skills),
    }


def adaptive_profile(child, *, now: str | None = None) -> dict:
    """The adaptive block for another service. Never raises: a read failure is the age band."""
    try:
        prefs = preferences_for(child)
        if not prefs.adaptive_enabled:
            return age_band_fallback(child)
        return _adaptive(child, prefs, _skills(child, now or timezone.now().isoformat()))
    except DatabaseError:
        # Exception type only (ADR-025): never the message, which can carry row values.
        logger.warning("education.learning_profile unavailable")
        return age_band_fallback(child)


def adaptive_enabled(child) -> bool:
    """Whether the parent allows other services to use this child's evidence. Fails closed."""
    try:
        return preferences_for(child).adaptive_enabled
    except DatabaseError:
        logger.warning("education.learning_preferences unavailable")
        return False
