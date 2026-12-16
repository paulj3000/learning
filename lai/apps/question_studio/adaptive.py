"""Mastery-adaptive choice among published questions (LAI-AI-04; docs/ai/ADAPTIVE_CHALLENGES.md).

`selection.eligible_revisions` decides which approved questions a chest *may* serve; this module
decides which one a particular child *should* be served. Everything here is deterministic server
code over canonical rows:

* Difficulty follows demonstrated skill. The child's `SkillProgress` counters go through the
  authoritative mastery rules (`education.mastery`, review decay included) to a status, and the
  status to a target difficulty (`TARGET_DIFFICULTY`). Counters move only on server-graded
  evidence, so a single wrong answer never demotes a child.
* Relief is local. When the child's last answer *at this chest in this visit* was wrong, the
  retry aims one rung easier. Nothing is stored; the next chest starts from mastery again.
* Closest wins, easier on a tie. A pool rarely has every difficulty, so each candidate is
  ranked by its distance from its own skill's target, and between equally distant ones the
  easier is preferred (the same rule as `react/src/features/adaptive/selection.ts`).
* Replay-stable. Among the best-ranked candidates the pick is a hash of the session, chest and
  attempt number, so the same state always yields the same question and a retried request or a
  test can reproduce it. The session id is server-generated, so a client cannot steer it.

No model is called, nothing is written and no child data is logged, so selection can never wait
on, or be changed by, a provider.
"""

import hashlib
import re
from dataclasses import dataclass

from django.utils import timezone

from apps.education import ale_levels, learning_profile, mastery
from apps.education.models import SkillProgress, SkillStatus

from .taxonomy import Difficulty

# The ladder and the status -> difficulty table are ALE's one mapping (`ale_levels`, ADR-NNN).
DIFFICULTY_RUNGS: tuple[str, ...] = tuple(Difficulty(d) for d in ale_levels.DIFFICULTY_RUNGS)

TARGET_DIFFICULTY: dict[str, str] = {
    SkillStatus(status): Difficulty(difficulty)
    for status, difficulty in ale_levels.TARGET_DIFFICULTY.items()
}

# A revision whose difficulty is not on the ladder ranks after every one that is.
_OFF_LADDER = len(DIFFICULTY_RUNGS) + 1

MAX_HINT_LENGTH = 300


@dataclass(frozen=True, slots=True)
class Target:
    """Why a skill's questions are aimed where they are (for tests and docs; never stored)."""

    skill_status: str
    difficulty: str
    relieved: bool = False


def skill_statuses(child, skill_codes, *, now=None) -> dict[str, str]:
    """Each skill's mastery status for `child`, after read-time review decay.

    A skill with no progress row is INTRODUCED: an absence of evidence aims at the easiest
    questions rather than inventing an assessment. Prerequisites are not consulted; a chest's
    pool has already chosen the skill, and the status only sets difficulty within it.

    N3 (owner decision 2026-12-16): when the parent has turned adaptive play off
    (`LearningPreferences.adaptive_enabled`, fails closed), no evidence is read and every skill
    reads as INTRODUCED, exactly as for a child with no evidence: fixed and deterministic.
    """
    now_iso = (now or timezone.now()).isoformat()
    codes = sorted({code for code in skill_codes if code})
    if not learning_profile.adaptive_enabled(child):
        return {code: str(SkillStatus.INTRODUCED) for code in codes}
    rows = {
        row.learning_objective_code: row
        for row in SkillProgress.objects.for_child(child).filter(learning_objective_code__in=codes)
    }
    statuses = {}
    for code in codes:
        counts = mastery.counts_of(rows.get(code))
        status = mastery.compute_skill_status(counts, True)
        statuses[code] = str(mastery.apply_review_decay(status, counts["lastPracticedAt"], now_iso))
    return statuses


def target_for(skill_status: str, *, relieved: bool = False) -> Target:
    difficulty = TARGET_DIFFICULTY.get(skill_status, Difficulty(ale_levels.DEFAULT_DIFFICULTY))
    if relieved:
        difficulty = DIFFICULTY_RUNGS[max(DIFFICULTY_RUNGS.index(difficulty) - 1, 0)]
    return Target(skill_status, str(difficulty), relieved)


def _rank(difficulty: str, target: Target) -> tuple[int, int]:
    if difficulty not in DIFFICULTY_RUNGS:
        return (_OFF_LADDER, _OFF_LADDER)
    rung = DIFFICULTY_RUNGS.index(difficulty)
    return (abs(rung - DIFFICULTY_RUNGS.index(target.difficulty)), rung)


def stable_index(count: int, *parts) -> int:
    """A deterministic index in `range(count)` from `parts`."""
    digest = hashlib.sha256(":".join(str(p) for p in parts).encode()).digest()
    return int.from_bytes(digest[:8], "big") % count


def choose(candidates, targets: dict[str, Target], *key):
    """The candidate (`(revision, challenge)` pairs, in a stable order) to serve.

    `targets` maps a skill code to its `Target`; `key` seeds the tie-break among the
    best-ranked candidates. Returns None for an empty list.
    """
    if not candidates:
        return None
    default = target_for(SkillStatus.INTRODUCED)

    def rank(pair):
        revision = pair[0]
        return _rank(revision.difficulty, targets.get(revision.skill_code, default))

    best = min(rank(pair) for pair in candidates)
    tier = [pair for pair in candidates if rank(pair) == best]
    return tier[stable_index(len(tier), *key)]


def safe_hint(revision, answer: int) -> str:
    """The reviewed hint a published question may show, or "" when it must not be shown.

    Question Studio only warns when a hint seems to give the answer away, so a reviewer can
    approve past it. Here it is a hard rule, applied to the exact integer the child is graded
    on: a hint containing that number as a whole number is withheld. Over-long hints are
    withheld too, rather than cut mid-sentence.
    """
    text = str((revision.content or {}).get("hint") or "").strip()
    if not text or len(text) > MAX_HINT_LENGTH:
        return ""
    if re.search(rf"(?<!\d){answer}(?!\d)", text):
        return ""
    words = " ".join(re.findall(r"[a-z]+", text.lower()))
    spelled = number_words(answer)
    if spelled and re.search(rf"\b{spelled}\b", words):
        return ""
    return text


_ONES = (
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen "
    "fifteen sixteen seventeen eighteen nineteen"
).split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def number_words(value: int) -> str:
    """`value` spelled out ("forty two"), for 0 to 999; "" outside that range."""
    if not 0 <= value <= 999:
        return ""
    if value < 20:
        return _ONES[value]
    if value < 100:
        tens, ones = divmod(value, 10)
        return _TENS[tens] + (f" {_ONES[ones]}" if ones else "")
    hundreds, rest = divmod(value, 100)
    head = f"{_ONES[hundreds]} hundred"
    return head + (f" {number_words(rest)}" if rest else "")
