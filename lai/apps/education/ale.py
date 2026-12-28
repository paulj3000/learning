"""The Adaptive Learning Engine port, contract `ale.v0` (NGE ALE; LAI-09; NGE contract v0 §5.1).

One read-only entry point that answers, for one child, the questions the island's systems keep
asking the mastery data in their own ways:

* `learner_state(child)`: per skill in the child's age band, the canonical mastery status, the
  error pattern, how much support recent answers needed, whether the same skill has just been
  missed several times in a row (`repeatedMistake`), a coarse `understanding` signal, the
  subject, prerequisites, the realms with evidence and recent history; the skills that need
  attention (`gaps`); and whether the parent allows adaptive play (`adaptiveEnabled`);
* `recommend(child, request)`: among the objective codes and EML mechanic ids a caller offers,
  the objective to practise next, the difficulty to aim at, the starting hint level and the
  reasons.

What it reuses rather than re-deciding (nothing here is a new mastery rule):

* status: `director.mastery_summaries` (prerequisites resolved, review decay at read time, the
  rules of `mastery.py`); need: `director.need_weights`; band skills:
  `director.skills_for_age_band`. The contract classifies the director as ALE;
* difficulty: `question_studio.adaptive.target_for`, with its one-rung relief after a miss;
* the parent's switch: `learning_profile.adaptive_enabled` (fails closed).

The decision rules are pure (`build_skills`, `choose`) and shared with `ale_testing.FakeAle`, so
the fake and this port answer the same vectors (`tests/contracts/ale-v0.json`).

What it never does: write anything, call a model, read the game score (`apps.scoring`), import
DAD, drive navigation, rendering or adventure execution, or decide correctness. It only
recommends; both D-AI-2 selectors keep their behaviour.

Hints: `startingHintLevel` is 0 unless the child has just missed the skill several times in a row
or has stalled on it, when it is 1. A supported correct answer ends the run of misses, so the next
recommendation starts unaided again and independent evidence (the only kind that raises mastery)
can always be earned. Movement is never evidence, so it can never lower anything here.

Fallback (`source: "FALLBACK"`, deterministic, authored here): the flag off (`LAI_ALE_ENABLED`,
default False; nothing about the child is read), the parent's adaptive switch off, or a database
error. Output carries objective codes and closed labels only: no child id, nickname, timestamps or
free text.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Callable, Iterable, Mapping, Sequence
from datetime import UTC, datetime

from django.conf import settings
from django.db import DatabaseError
from django.utils import timezone

from . import ale_levels, director, learning_profile, mastery
from .models import SkillEvidence, SkillProgress, SkillStatus

logger = logging.getLogger("lai.education")

CONTRACT = "ale.v0"
FLAG = "LAI_ALE_ENABLED"

#: How many of a skill's most recent answers the support, history and mistake signals look at.
RECENT_EVIDENCE = 5
#: A repeated mistake: this many most recent answers on one skill, all wrong.
REPEATED_MISTAKE_RUN = 3

SOURCE_ENGINE = "ENGINE"
SOURCE_FALLBACK = "FALLBACK"
FALLBACK_REASONS = ("DISABLED", "ADAPTIVE_OFF", "UNAVAILABLE")

SUPPORT_LABELS = ("NONE", "INDEPENDENT", "MIXED", "NEEDED_HINTS")
UNDERSTANDING = ("EMERGING", "DEVELOPING", "SECURE")
DIFFICULTIES = ("EASY", "MEDIUM", "HARD")
MAX_STARTING_HINT_LEVEL = 1  # nge.v0 (owner N1): 0 or 1

RECOMMEND_REASONS = (
    "NEEDS_PRACTICE",  # the highest need weight among the offered objectives
    "REPEATED_MISTAKE",  # the skill was just missed several times: one rung easier, a hint first
    "KEEP_PRACTISING",  # nothing offered needs attention; keep going where the child is
    "VIA_MECHANIC",  # the objective came from an offered EML mechanic
    "MECHANICS_UNRESOLVED",  # mechanic ids were offered but none named a known skill
    "NO_CANDIDATE",  # no offered objective is a known, in-band, unlocked skill
)

_SECURE_STATUSES = ale_levels.KNOWN
_PRACTICE_PATTERNS = frozenset({"STALLED", "NEEDS_SUPPORT"})
_WRONG = frozenset({"INCORRECT", "PARTIAL"})
FALLBACK_DIFFICULTY = "EASY"

#: `(result, support_level)` pairs, newest first.
Results = Sequence[tuple[str, int]]


def enabled() -> bool:
    return bool(getattr(settings, FLAG, False))


# --- pure rules (shared with ale_testing.FakeAle) ----------------------------------------------


def recent_support(results: Results) -> str:
    if not results:
        return "NONE"
    independent = [result == "CORRECT" and support == 0 for result, support in results]
    if all(independent):
        return "INDEPENDENT"
    if any(independent):
        return "MIXED"
    return "NEEDED_HINTS"


def repeated_mistake(results: Results) -> bool:
    """The newest `REPEATED_MISTAKE_RUN` answers on the skill were all wrong (hints or not)."""
    run = list(results[:REPEATED_MISTAKE_RUN])
    return len(run) == REPEATED_MISTAKE_RUN and all(result in _WRONG for result, _ in run)


def history(results: Results) -> dict:
    return {
        "independent": sum(1 for r, s in results if r == "CORRECT" and s == 0),
        "supported": sum(1 for r, s in results if r == "CORRECT" and s > 0),
        "missed": sum(1 for r, _ in results if r in _WRONG),
    }


def understanding(status: str, support: str, mistake: bool) -> str:
    if status in _SECURE_STATUSES and support in ("INDEPENDENT", "NONE") and not mistake:
        return "SECURE"
    if support in ("INDEPENDENT", "MIXED") and not mistake:
        return "DEVELOPING"
    return "EMERGING"


def starting_hint_level(error_pattern: str, mistake: bool) -> int:
    return 1 if mistake or error_pattern == "STALLED" else 0


def is_gap(skill: Mapping) -> bool:
    return (
        skill["repeatedMistake"]
        or skill["recentSupport"] == "NEEDED_HINTS"
        or skill["errorPattern"] in _PRACTICE_PATTERNS
    )


def build_skills(
    age_band: str,
    *,
    counts: Mapping[str, dict],
    patterns: Mapping[str, str],
    results: Mapping[str, Results],
    realms: Mapping[str, Iterable[str]],
    subjects: Mapping[str, str],
    now_iso: str,
    extra: Sequence[str] = (),
    curriculum: Mapping[str, Mapping[str, Iterable[str]]] | None = None,
) -> list[dict]:
    """The `ale.v0` skill list from already-scoped inputs. Pure.

    First the band's curriculum skills, in curriculum order, with prerequisites (the director's
    rules). Then every other catalog objective in `extra` (practised or offered), in that order:
    the catalog records no prerequisites for them, so their status is the mastery rule on the
    child's own counters with review decay, as Question Studio reads a skill.

    `curriculum` (code -> {"bands", "realms"}) is authored content only: the age bands and
    islands of the active adventures whose steps practise the objective. Each skill carries its
    alignment (`curriculum`) and its place in the objective progression (`progression`)."""
    codes = director.skills_for_age_band(age_band)
    statuses = list(director.mastery_summaries(codes, dict(counts), now_iso))
    for code in dict.fromkeys(extra):
        if code in codes:
            continue
        c = counts.get(code) or mastery.ZERO_COUNTS
        raw = mastery.compute_skill_status(c, True)
        statuses.append((code, str(mastery.apply_review_decay(raw, c["lastPracticedAt"], now_iso))))
    present = [code for code, _ in statuses]
    authored = curriculum or {}
    skills = []
    for code, status in statuses:
        recent = list(results.get(code, ()))[:RECENT_EVIDENCE]
        support = recent_support(recent)
        mistake = repeated_mistake(recent)
        skill = director.get_skill(code)  # authored curriculum
        skills.append(
            {
                "objective": code,
                "subject": subjects.get(code),
                "prerequisites": list(skill.prerequisite_skill_ids) if skill else [],
                "realms": sorted(realms.get(code, ())),
                "status": status,
                "errorPattern": patterns.get(code) or "NONE",
                "recentSupport": support,
                "repeatedMistake": mistake,
                "understanding": understanding(status, support, mistake),
                "history": history(recent),
                "curriculum": alignment(age_band, authored.get(code)),
                "progression": progression(code, status, present),
            }
        )
    return skills


def alignment(age_band: str, authored: Mapping[str, Iterable[str]] | None) -> dict:
    """Curriculum alignment from authored content: where the objective is taught, and whether
    any of it is authored for this child's band. No child data."""
    bands = sorted(set((authored or {}).get("bands", ())))
    return {
        "bands": bands,
        "realms": sorted(set((authored or {}).get("realms", ()))),
        "inBand": age_band in bands,
    }


def progression(code: str, status: str, present: Sequence[str]) -> dict:
    """Objective progression. `ready`: the prerequisites are known, so the objective is open
    (LOCKED means they are not). `next`: the objectives in this list that build on it, in list
    order (the curriculum's prerequisites; a catalog-only objective has none)."""
    return {
        "ready": status != SkillStatus.LOCKED,
        "next": [
            other
            for other in present
            if (skill := director.get_skill(other)) is not None
            and code in skill.prerequisite_skill_ids
        ],
    }


def curriculum_from(
    steps: Iterable[tuple[Iterable[str], Iterable[str], str | None]], codes: Iterable[str]
) -> dict[str, dict[str, set[str]]]:
    """Fold authored steps of active adventures, `(objective codes, age bands, island slug)`,
    into each wanted objective's bands and islands. Pure; the real port and the fake share it."""
    wanted = set(codes)
    found: dict[str, dict[str, set[str]]] = {}
    for objective_ids, bands, world in steps:
        for code in set(objective_ids) & wanted:
            entry = found.setdefault(code, {"bands": set(), "realms": set()})
            entry["bands"].update(bands or ())
            if world:
                entry["realms"].add(world)
    return found


def realm_progress(skills: Sequence[dict]) -> list[dict]:
    """Cross-realm progress, read-only: per realm the child has evidence from, the objectives
    practised there and how many of them are known. Realms in name order."""
    by_realm: dict[str, list[dict]] = {}
    for skill in skills:
        for realm in skill["realms"]:
            by_realm.setdefault(realm, []).append(skill)
    return [
        {
            "realm": realm,
            "objectives": [s["objective"] for s in found],
            "known": sum(1 for s in found if ale_levels.is_known(s["status"])),
        }
        for realm, found in sorted(by_realm.items())
    ]


def choose(skills: list[dict], objectives: Sequence[str], mechanic_skills: Mapping) -> dict:
    """Pure: the recommendation among offered objectives and the skills of offered mechanics."""
    # Imported here: question_studio depends on education at import time, never the reverse.
    from apps.question_studio.adaptive import target_for

    by_code = {s["objective"]: s for s in skills}
    via_mechanic = [c for codes in mechanic_skills.values() for c in codes if c in by_code]
    offered_codes = list(dict.fromkeys([*objectives, *via_mechanic]))
    order = {code: i for i, code in enumerate(offered_codes)}
    offered = [by_code[c] for c in offered_codes if c in by_code]
    weights = director.need_weights([(s["objective"], s["status"]) for s in offered])
    reachable = [s for s in offered if s["status"] != SkillStatus.LOCKED]
    extra = ["MECHANICS_UNRESOLVED"] if mechanic_skills and not via_mechanic else []
    if not reachable:
        return {
            "objective": None,
            "difficulty": FALLBACK_DIFFICULTY,
            "startingHintLevel": 0,
            "reasons": ["NO_CANDIDATE", *extra],
        }
    best = min(
        reachable,
        key=lambda s: (
            -weights.get(s["objective"], (None, 0))[1],
            not s["repeatedMistake"],
            order[s["objective"]],
        ),
    )
    if best["repeatedMistake"]:
        reasons = ["REPEATED_MISTAKE"]
    elif best["objective"] in weights:
        reasons = ["NEEDS_PRACTICE"]
    else:
        reasons = ["KEEP_PRACTISING"]
    if best["objective"] in via_mechanic and best["objective"] not in objectives:
        reasons.append("VIA_MECHANIC")
    target = target_for(best["status"], relieved=best["repeatedMistake"])
    return {
        "objective": best["objective"],
        "difficulty": str(target.difficulty),
        "startingHintLevel": starting_hint_level(best["errorPattern"], best["repeatedMistake"]),
        "reasons": [*reasons, *extra],
    }


def normalize_request(request) -> tuple[list[str], list[str]]:
    """`{"objectives": [...], "mechanics": [...]}` -> two clean lists of non-empty strings."""
    request = request if isinstance(request, Mapping) else {}

    def clean(values) -> list[str]:
        if not isinstance(values, (list, tuple)):
            return []
        return list(dict.fromkeys(v for v in values if isinstance(v, str) and v))

    return clean(request.get("objectives")), clean(request.get("mechanics"))


def known_only(mechanic_skills: Mapping, known: Iterable[str]) -> dict[str, list[str]]:
    """Keep only the catalog objective codes each mechanic names (never guess the others)."""
    known = frozenset(known)
    return {mid: [c for c in codes if c in known] for mid, codes in mechanic_skills.items()}


def flatten(mechanic_skills: Mapping) -> list[str]:
    return list(dict.fromkeys(c for codes in mechanic_skills.values() for c in codes))


def fallback(reason: str, objectives: Sequence[str] = (), *, adaptive=None) -> dict:
    """The authored, deterministic fallback answer."""
    if reason not in FALLBACK_REASONS:
        raise ValueError(reason)
    return {
        "contract": CONTRACT,
        "source": SOURCE_FALLBACK,
        "reason": reason,
        "adaptiveEnabled": adaptive,
        "skills": [],
        "gaps": [],
        "realms": [],
        "recommendation": {
            "objective": next(iter(objectives), None),
            "difficulty": FALLBACK_DIFFICULTY,
            "startingHintLevel": 0,
            "reasons": [],
        },
    }


def state_body(skills: list[dict]) -> dict:
    return {
        "contract": CONTRACT,
        "source": SOURCE_ENGINE,
        "reason": None,
        "adaptiveEnabled": True,
        "skills": skills,
        "gaps": [s["objective"] for s in skills if is_gap(s)],
        "realms": realm_progress(skills),
    }


def without_recommendation(body: dict) -> dict:
    return {k: v for k, v in body.items() if k != "recommendation"}


# --- the lai.mechanic-outcome v0 record (nge.v0 §5.3), read only ------------------------------

OUTCOME_CONTRACT, OUTCOME_VERSION = "lai.mechanic-outcome", 0
OUTCOME_KEYS = frozenset(
    {
        "contract",
        "version",
        "mechanicId",
        "mechanicVersion",
        "outcome",
        "skillCodes",
        "supportLevel",
        "attemptRef",
        "occurredAt",
    }
)
#: The record's outcomes (the step engine's values, which EML reports) -> the evidence result.
#: Defined here so ALE imports no engine; `test_ale_outcome.py` pins them to the step engine.
OUTCOME_RESULTS = {
    "correct": "CORRECT",
    "incorrect": "INCORRECT",
    "partial": "PARTIAL",
    "not_applicable": "NOT_APPLICABLE",
}
#: An outcome that is not evidence: the evidence services write none for it (`services.py`).
NOT_EVIDENCE = frozenset({"not_applicable"})
#: The step engine's hint ceiling, the one EML reports against (pinned by the same test).
MAX_SUPPORT_LEVEL = 5
_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
_SKILL_CODE = re.compile(r"^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$")
_MECHANIC_ID = re.compile(r"^[a-z]+:[A-Za-z0-9_-]+$")
_ATTEMPT_REF = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


class InvalidOutcome(ValueError):
    """A record that is not a `lai.mechanic-outcome` v0 server record. The message names the
    field only, never its value (a value could be free text)."""


def read_outcome(record: object, *, known: Iterable[str] | None = None) -> dict:
    """Read one `lai.mechanic-outcome` v0 record, as EML builds it after the server grades.

    Read only: it writes nothing and reads no child data (the record carries none). It checks
    the record is exactly the v0 shape, then returns the evidence it stands for, one entry per
    skill code: `{mechanicId, attemptRef, observedAt, evidence: [{objective, result,
    supportLevel}], unresolved}`. A `not_applicable` outcome stands for no evidence, as the
    evidence services treat it. With `known` (catalog objective codes, `catalog_codes()`), a
    code outside it is listed in `unresolved` instead of `evidence`, never guessed. Writing the
    evidence stays with the evidence services."""
    if not isinstance(record, Mapping):
        raise InvalidOutcome("record")
    if set(record) != OUTCOME_KEYS:
        raise InvalidOutcome("keys")
    if record["contract"] != OUTCOME_CONTRACT:
        raise InvalidOutcome("contract")
    version = record["version"]
    if isinstance(version, bool) or version != OUTCOME_VERSION:
        raise InvalidOutcome("version")
    mechanic_id = record["mechanicId"]
    if not isinstance(mechanic_id, str) or not _MECHANIC_ID.match(mechanic_id):
        raise InvalidOutcome("mechanicId")
    if not isinstance(record["mechanicVersion"], str) or not _SEMVER.match(
        record["mechanicVersion"]
    ):
        raise InvalidOutcome("mechanicVersion")
    outcome = record["outcome"]
    if not isinstance(outcome, str) or outcome not in OUTCOME_RESULTS:
        raise InvalidOutcome("outcome")
    codes = record["skillCodes"]
    if not isinstance(codes, list) or not all(
        isinstance(c, str) and _SKILL_CODE.match(c) for c in codes
    ):
        raise InvalidOutcome("skillCodes")
    support = record["supportLevel"]
    if isinstance(support, bool) or not isinstance(support, int):
        raise InvalidOutcome("supportLevel")
    if not 0 <= support <= MAX_SUPPORT_LEVEL:
        raise InvalidOutcome("supportLevel")
    attempt = record["attemptRef"]
    if not isinstance(attempt, str) or not _ATTEMPT_REF.match(attempt):
        raise InvalidOutcome("attemptRef")
    observed = _aware(record["occurredAt"])
    allowed = None if known is None else frozenset(known)
    codes = list(dict.fromkeys(codes))
    kept = [c for c in codes if allowed is None or c in allowed]
    return {
        "mechanicId": mechanic_id,
        "attemptRef": attempt,
        "observedAt": observed.isoformat().replace("+00:00", "Z"),
        "evidence": []
        if outcome in NOT_EVIDENCE
        else [
            {"objective": code, "result": OUTCOME_RESULTS[outcome], "supportLevel": support}
            for code in kept
        ],
        "unresolved": [c for c in codes if c not in kept],
    }


def _aware(value: object) -> datetime:
    if not isinstance(value, str):
        raise InvalidOutcome("occurredAt")
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        raise InvalidOutcome("occurredAt") from None
    if moment.tzinfo is None:
        raise InvalidOutcome("occurredAt")
    return moment.astimezone(UTC)


# --- the real port ----------------------------------------------------------------------------


def _subjects(codes: Sequence[str]) -> dict[str, str]:
    """Each objective's subject (`catalog.LearningObjective.domain`, authored content)."""
    from apps.catalog.models import LearningObjective

    return dict(
        LearningObjective.objects.filter(code__in=list(codes)).values_list("code", "domain")
    )


#: The curriculum's skills carry their own age bands (`director.SKILL_AGE_BANDS`): one outside the
#: child's band is never added. Catalog objectives outside the curriculum have no band and are
#: added when practised or offered.
CURRICULUM = frozenset(skill.id for skill in director.SKILLS)
_CURRICULUM = CURRICULUM


def catalog_codes() -> frozenset[str]:
    """Every objective code ALE knows: the catalog's `LearningObjective` codes (the codes evidence
    is written under, contract §5.1) plus the curriculum's skills."""
    from apps.catalog.models import LearningObjective

    known = set(LearningObjective.objects.values_list("code", flat=True))
    return frozenset(known | CURRICULUM)


def _load(child, now: datetime | None, offered: Sequence[str] = ()) -> list[dict]:
    known = catalog_codes()
    band = director.skills_for_age_band(child.age_band)
    rows = {
        row.learning_objective_code: row
        for row in SkillProgress.objects.for_child(child)
        .filter(learning_objective_code__in=sorted(known))
        .order_by("learning_objective_code")
    }
    extra = [c for c in [*rows, *offered] if c in known and c not in _CURRICULUM]
    results = {
        code: list(
            SkillEvidence.objects.for_child(child)
            .filter(learning_objective_code=code)
            .order_by("-observed_at", "-id")
            .values_list("result", "support_level")[:RECENT_EVIDENCE]
        )
        for code in rows
    }
    return build_skills(
        child.age_band,
        counts={code: mastery.counts_of(row) for code, row in rows.items()},
        patterns={code: row.error_pattern for code, row in rows.items()},
        results=results,
        # Cross-realm progress: the realms each objective has evidence from (authored slugs).
        realms=learning_profile._realms_by_objective(child),  # noqa: SLF001 - same app
        subjects=_subjects([*band, *extra]),
        now_iso=(now or timezone.now()).isoformat(),
        extra=extra,
        curriculum=_curriculum([*band, *extra]),
    )


def _curriculum(codes: Sequence[str]) -> dict[str, dict[str, set[str]]]:
    """Authored alignment per objective: the age bands and island slugs of the active adventures
    whose steps practise it. Content only, no child data."""
    from apps.catalog.models import AdventureStep

    rows = AdventureStep.objects.filter(
        adventure__active=True, objective_ids__overlap=sorted(set(codes))
    ).values_list("objective_ids", "adventure__age_bands", "adventure__world__slug")
    return curriculum_from(rows, codes)


def resolve_mechanics(mechanic_ids: Sequence[str]) -> dict[str, list[str]]:
    """Each offered EML mechanic id -> its curriculum skill codes, through the EML v0 port only
    (`apps.regions.mechanics.definition(id).skill_codes`, contract §5.3). Empty while that port is
    absent or off, and for an unknown id. Codes that are not catalog objectives are dropped by
    `known_only` and reported by `choose` (`MECHANICS_UNRESOLVED`), never guessed."""
    if not mechanic_ids:
        return {}
    try:
        from apps.regions import mechanics  # the EML v0 port (#530); absent on older bases
    except ImportError:
        return {mid: [] for mid in mechanic_ids}
    found = {}
    for mid in mechanic_ids:
        try:
            codes = list(getattr(mechanics.definition(mid), "skill_codes", ()) or ())
        except (LookupError, RuntimeError):  # UnknownMechanic, MechanicsDisabled
            codes = []
        found[mid] = codes
    return found


def _gate(child) -> str | None:
    if not enabled():
        return "DISABLED"
    if not learning_profile.adaptive_enabled(child):
        return "ADAPTIVE_OFF"
    return None


def adaptive_enabled(child) -> bool | None:
    """Whether ALE adapts for this child: `learner_state(child)["adaptiveEnabled"]`, reading only
    the gate (the flag and the parent's switch, N3; at most one query), never the evidence.

    True: adapting. False: the parent switched adaptive play off. None: ALE cannot say (its flag
    is off, or the database is unavailable). A caller treats only True as on.
    """
    if not enabled():
        return None
    try:
        return learning_profile.adaptive_enabled(child) is True
    except DatabaseError:
        logger.warning("education.ale unavailable")  # exception type only (ADR-025)
        return None


def learner_state(child, *, now: datetime | None = None) -> dict:
    """The child's `ale.v0` learner state, or the fallback. Never raises on a DB error."""
    reason = _gate(child)
    if reason is not None:
        return without_recommendation(
            fallback(reason, adaptive=False if reason == "ADAPTIVE_OFF" else None)
        )
    try:
        return state_body(_load(child, now))
    except DatabaseError:
        logger.warning("education.ale unavailable")  # exception type only (ADR-025)
        return without_recommendation(fallback("UNAVAILABLE"))


def recommend(
    child,
    request,
    *,
    now: datetime | None = None,
    mechanic_resolver: Callable[[Sequence[str]], Mapping] | None = None,
) -> dict:
    """The learner state plus `recommendation` for `request`
    (`{"objectives": [codes], "mechanics": ["<family>:<kind>"]}`)."""
    objectives, mechanic_ids = normalize_request(request)
    reason = _gate(child)
    if reason is not None:
        adaptive = False if reason == "ADAPTIVE_OFF" else None
        return fallback(reason, objectives, adaptive=adaptive)
    try:
        known = catalog_codes()
        resolved = known_only((mechanic_resolver or resolve_mechanics)(mechanic_ids), known)
        offered = [c for c in [*objectives, *flatten(resolved)] if c in known]
        body = state_body(_load(child, now, offered))
    except DatabaseError:
        logger.warning("education.ale unavailable")
        return fallback("UNAVAILABLE", objectives)
    return {**body, "recommendation": choose(body["skills"], objectives, resolved)}
