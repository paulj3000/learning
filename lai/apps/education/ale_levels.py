"""The one mapping from a skill status to what each reader does with it (ALE, ADR-086).

ALE owns this table. Question Studio, the director, the AI tutor, the learning profile, scoring
and ALE itself read it instead of keeping their own copies (there were five copies of "known"
alone). Behaviour is unchanged: `tests/test_ale_levels.py` pins every caller's outputs from
before the switch.

Pure data with no Django or app imports, so any app may read it. The values are the
`SkillStatus` strings, which compare and hash equal to the enum members. This is not behind
`LAI_ALE_ENABLED`: it is shared constants, not ALE behaviour, and the production paths depend on
the table only, never on the ALE port. Both adaptive selectors stay (D-AI-2); only where they
read the table from changes.

The React client keeps its own mirrors (`react/src/features/director/types.ts` and
`react/src/features/adaptive/`), which are outside this table.
"""

from __future__ import annotations

from types import MappingProxyType

LOCKED = "LOCKED"
INTRODUCED = "INTRODUCED"
DEVELOPING = "DEVELOPING"
PROFICIENT = "PROFICIENT"
MASTERED = "MASTERED"

#: Every status, least to most secure.
STATUS_ORDER: tuple[str, ...] = (LOCKED, INTRODUCED, DEVELOPING, PROFICIENT, MASTERED)

#: "Known": the statuses that satisfy a prerequisite, that the tutor and the learning profile count
#: as known, and that ALE reads as secure understanding.
KNOWN: frozenset[str] = frozenset({PROFICIENT, MASTERED})

#: The known statuses in the order a child reaches them (scoring's mastery milestones).
MILESTONES: tuple[str, ...] = (PROFICIENT, MASTERED)

#: The levels a parent sees, in dashboard order (LOCKED is never shown).
PARENT_LEVELS: tuple[str, ...] = (INTRODUCED, DEVELOPING, PROFICIENT, MASTERED)

#: How much a skill needs practice (the director's ranking; `SKILL_NEED_WEIGHT` in React).
NEED_WEIGHT = MappingProxyType(
    {LOCKED: 0, INTRODUCED: 3, DEVELOPING: 2, PROFICIENT: 1, MASTERED: 0}
)

#: Question Studio's difficulty ladder, easiest first.
DIFFICULTY_RUNGS: tuple[str, ...] = ("EASY", "MEDIUM", "HARD")

#: The difficulty a status aims at. An unknown status aims at the easiest rung.
TARGET_DIFFICULTY = MappingProxyType(
    {
        LOCKED: "EASY",
        INTRODUCED: "EASY",
        DEVELOPING: "MEDIUM",
        PROFICIENT: "MEDIUM",
        MASTERED: "HARD",
    }
)
DEFAULT_DIFFICULTY = "EASY"

#: The tutor's coarse learner level. Anything else (LOCKED, INTRODUCED, none) is NEW.
TUTOR_LEVEL = MappingProxyType(
    {DEVELOPING: "PRACTISING", PROFICIENT: "CONFIDENT", MASTERED: "CONFIDENT"}
)
DEFAULT_TUTOR_LEVEL = "NEW"


def is_known(status: str | None) -> bool:
    return status in KNOWN


def target_difficulty(status: str | None) -> str:
    return TARGET_DIFFICULTY.get(status, DEFAULT_DIFFICULTY)


def need_weight(status: str | None) -> int:
    return NEED_WEIGHT.get(status, 0)


def tutor_level(status: str | None) -> str:
    return TUTOR_LEVEL.get(status, DEFAULT_TUTOR_LEVEL)
