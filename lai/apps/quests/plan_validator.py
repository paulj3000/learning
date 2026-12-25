"""Validator Q1 for assembled quest plans (LAI-AI-07, plan section 3.2; OD-29, OD-31).

AI-07 assembles quests by **selection, not invention**. A plan reuses parts that already exist in
the catalog: authored objective references, open destinations, published puzzles (ADR-082
mechanic descriptors, EML-02) and objective kinds the server quest engine can prove. A plan that
passes is only a candidate: OD-29 makes it a **draft** `Quest` revision that an administrator
reviews and publishes in Django Admin (ADR-047). No child sees a plan, and nothing here writes.

`validate_quest_plan(plan, child, catalog_version)` returns every reason the plan is refused for
this child, as `PlanIssue(path, code)` with a closed `code`; empty means valid. It never raises.
`validate_band_plan(plan, band, catalog_version)` is the same check for any child of `band` at
the start of play (no world changes): the only context AI-07 assembly uses for a draft, so every
destination in a published plan is open to every child of the band from the start.

The plan (`lai.quest-plan` v1) is the content quest record (`quests.json` shape) of the authored
quest it revises, plus provenance:

    {"schema": "lai.quest-plan", "version": 1, "seed": <hex>, "catalogVersion": <digest>,
     "baseQuestId": <quest id>, "mechanics": [{"kind", "regionId", "puzzleId"}], "quest": {...}}

What is refused, by code:

* `SHAPE`: not this shape (strict keys at every level, closed kinds, bounded sizes).
* `STALE_CATALOG`: built against another catalog version than the one given.
* `BASE_QUEST_UNAVAILABLE`: the base quest is unknown, inactive or not for the child's age band,
  or `quest.id` is not the base quest; the prerequisites differ from the base quest's.
* `AGE_BAND`: the plan's bands are not a subset of the base quest's, or exclude the child's band.
* `UNPROVABLE_OBJECTIVE`: an objective kind the server quest engine cannot prove, or a branch
  condition type it cannot evaluate.
* `NOT_AUTHORED`: an objective whose references (everything but `id`, `label` and `optional`)
  are not exactly those of an objective in an active authored quest; or an
  `OBJECTIVE_COMPLETED` condition naming no objective of the plan; or a `WORLD_CHANGE` or
  `ITEM_OWNED` condition on a key or item no active authored quest for the band uses (validator
  v2). A plan cannot invent an item,
  NPC, memory flag, world change key, discovery or adventure.
* `DESTINATION_NOT_OPEN`: a Place or an adventure's Place that is not open for this child. Locked,
  hidden and unknown give the same code, so the validator is no existence oracle.
* `ADVENTURE_UNAVAILABLE`: an adventure that is unknown, inactive or not for the child's band.
* `MECHANIC_NOT_APPROVED`: a mechanic that is not a published puzzle of that kind in a 3D Area
  open for this child, whose descriptor is not server-graded, does not accept the child's band
  or declares secret fields (owner D5: secrets are enforced before any generated use), or that
  no BUILD objective of the plan completes (its `world_change_key`).
* `CONSEQUENCE_NOT_ALLOWED`: any world change, NPC memory flag or reward in the plan. Rewards come
  only from the authored `RewardRule`s on completion (`grant_quest_completion_rewards`), and the
  authored consequences of the base quest are kept when a draft is made from the plan.
* `UNREACHABLE`: a duplicate or unknown stage id, a stage not reachable from the entry, no
  reachable final stage, a reachable stage from which no final stage can be reached (a trap: the
  engine stops a cycle without completing the quest; validator v2), or a stage with no required
  objective.
* `UNSAFE_COPY`: a title, summary, stage title, label or journal note that fails the model
  output rule (`content_safety.output_violations`), whoever wrote it.

Answers are still graded only by the existing graders; the plan names no answer.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from apps.ai.content_safety import (
    contains_url,
    normalize_for_screening,
    output_violations,
    requests_personal_information,
)
from apps.catalog.models import Adventure, ContentRelease, Location, Quest
from apps.core.content_status import ContentStatus
from apps.game_sessions.destination_access import ChildAccess
from apps.regions import puzzles
from apps.regions.models import AreaPuzzle
from apps.users.models import AgeBand

from .services import PROVABLE_OBJECTIVES

SCHEMA = "lai.quest-plan"
VERSION = 1
#: Bumped whenever a rule here changes; a plan records the validator version it passed.
VALIDATOR_VERSION = 2

MAX_STAGES = 8
MAX_OBJECTIVES = 6
MAX_BRANCHES = 4
MAX_MECHANICS = 4
MAX_COPY = 200

CODES = (
    "SHAPE",
    "STALE_CATALOG",
    "BASE_QUEST_UNAVAILABLE",
    "AGE_BAND",
    "UNPROVABLE_OBJECTIVE",
    "NOT_AUTHORED",
    "DESTINATION_NOT_OPEN",
    "ADVENTURE_UNAVAILABLE",
    "MECHANIC_NOT_APPROVED",
    "CONSEQUENCE_NOT_ALLOWED",
    "UNREACHABLE",
    "UNSAFE_COPY",
)

PLAN_KEYS = {"schema", "version", "seed", "catalogVersion", "baseQuestId", "mechanics", "quest"}
QUEST_KEYS = {
    "id",
    "title",
    "summary",
    "giverNpcId",
    "ageBands",
    "prerequisites",
    "entryStageId",
    "stages",
    "completion",
}
QUEST_REQUIRED = QUEST_KEYS - {"giverNpcId"}
STAGE_KEYS = {"id", "title", "objectives", "nextStageId", "branches"}
MECHANIC_KEYS = {"kind", "regionId", "puzzleId"}
COMPLETION_KEYS = {"journalNote"}
#: Fields that write a consequence: refused anywhere in a plan.
CONSEQUENCES = {"worldChanges", "setsNpcMemoryFlags", "reward", "rewards", "rewardRuleId", "points"}
#: Objective keys by kind (the `questObjective` schema), for the provable kinds.
OBJECTIVE_KEYS = {
    "TALK_TO": {"npcId", "memoryFlag"},
    "FIND": {"itemId"},
    "CRAFT": {"itemId"},
    "COLLECT": {"itemIds", "requiredCount"},
    "SOLVE": {"adventureSlug"},
    "DISCOVER": {"discoveryKey"},
    "BUILD": {"changeKey"},
}
OBJECTIVE_REQUIRED = {
    "TALK_TO": {"npcId", "memoryFlag"},
    "FIND": {"itemId"},
    "CRAFT": {"itemId"},
    "COLLECT": {"itemIds"},
    "SOLVE": {"adventureSlug"},
    "DISCOVER": {"discoveryKey"},
    "BUILD": {"changeKey"},
}
#: Present on every objective; the reference is everything else.
OBJECTIVE_COMMON = {"id", "kind", "label", "optional", "locationSlug"}
NOT_REFERENCE = {"id", "label", "optional"}
#: Branch conditions the server quest engine evaluates (`engine.condition_holds`).
PROVABLE_CONDITIONS = {
    "ALWAYS",
    "QUEST_COMPLETED",
    "WORLD_CHANGE",
    "ITEM_OWNED",
    "OBJECTIVE_COMPLETED",
}
CONDITION_KEYS = {
    "ALWAYS": set(),
    "QUEST_COMPLETED": {"questId"},
    "WORLD_CHANGE": {"changeKey"},
    "ITEM_OWNED": {"itemId"},
    "OBJECTIVE_COMPLETED": {"objectiveId"},
}
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$")
#: The age bands a band-start check accepts.
BANDS = frozenset(AgeBand.values)
SEED = re.compile(r"^[0-9a-f]{16,64}$")


@dataclass(frozen=True)
class PlanIssue:
    path: str
    code: str


def current_catalog_version() -> str:
    """The digest of the latest successful content import, or "" when there is none."""
    release = ContentRelease.objects.order_by("-imported_at", "-id").first()
    return release.content_digest if release else ""


class _Check:
    def __init__(self, child, catalog_version: str, band: str | None = None):
        self.child = child
        self.band = child.age_band if child is not None else band
        self.catalog_version = catalog_version
        self.issues: list[PlanIssue] = []
        self._access: ChildAccess | None = None
        self._places: dict[str, bool] = {}
        self._authored: set[tuple] | None = None
        self._authored_conditions: set[tuple[str, str]] | None = None

    def add(self, path: str, code: str) -> None:
        issue = PlanIssue(path, code)
        if issue not in self.issues:
            self.issues.append(issue)

    @property
    def access(self) -> ChildAccess:
        if self._access is None:
            self._access = (
                ChildAccess(self.child)
                if self.child is not None
                else ChildAccess.band_start(self.band)
            )
        return self._access

    # --- shape helpers ----------------------------------------------------------------------

    def keys(self, value: object, allowed: set, required: set, path: str) -> bool:
        if not isinstance(value, dict):
            self.add(path, "SHAPE")
            return False
        ok = True
        for key in value:
            if key in CONSEQUENCES:
                self.add(f"{path}.{key}" if path else key, "CONSEQUENCE_NOT_ALLOWED")
                ok = False
            elif key not in allowed:
                self.add(f"{path}.{key}" if path else key, "SHAPE")
                ok = False
        for key in required - set(value):
            self.add(f"{path}.{key}" if path else key, "SHAPE")
            ok = False
        return ok

    def ident(self, value: object, path: str) -> bool:
        if not isinstance(value, str) or ID.fullmatch(value) is None:
            self.add(path, "SHAPE")
            return False
        return True

    def copy(self, value: object, path: str) -> None:
        if not isinstance(value, str) or not value.strip() or len(value) > MAX_COPY:
            self.add(path, "SHAPE")
        elif unsafe(value):
            self.add(path, "UNSAFE_COPY")

    def items(self, value: object, path: str, limit: int) -> list:
        if not isinstance(value, list) or len(value) > limit:
            self.add(path, "SHAPE")
            return []
        return value

    # --- catalog reads --------------------------------------------------------------------

    def authored(self) -> set[tuple]:
        """Every objective reference in an active authored quest for the child's age band, as
        sorted (field, value) pairs."""
        if self._authored is None:
            found = set()
            quests = Quest.objects.filter(active=True, age_bands__contains=[self.band])
            for source in quests.values_list("source", flat=True):
                for stage in (source or {}).get("stages", []):
                    for objective in stage.get("objectives", []):
                        if all(
                            reference_value(k, v)
                            for k, v in objective.items()
                            if k not in NOT_REFERENCE
                        ):
                            found.add(reference(objective))
            self._authored = found
        return self._authored

    def authored_conditions(self) -> set[tuple[str, str]]:
        """Every world change key and item an active authored quest for the child's age band
        uses (branch conditions, BUILD keys, FIND, CRAFT and COLLECT items), as
        `("WORLD_CHANGE", key)` and `("ITEM_OWNED", item)` (validator v2, DAD)."""
        if self._authored_conditions is None:
            found: set[tuple[str, str]] = set()

            def add(kind: str, value: object) -> None:
                if isinstance(value, str):
                    found.add((kind, value))

            quests = Quest.objects.filter(active=True, age_bands__contains=[self.band])
            for source in quests.values_list("source", flat=True):
                for stage in (source or {}).get("stages", []):
                    for branch in stage.get("branches", []):
                        for condition in branch.get("conditions", []):
                            if condition.get("type") == "WORLD_CHANGE":
                                add("WORLD_CHANGE", condition.get("changeKey"))
                            elif condition.get("type") == "ITEM_OWNED":
                                add("ITEM_OWNED", condition.get("itemId"))
                    for objective in stage.get("objectives", []):
                        if objective.get("kind") == "BUILD":
                            add("WORLD_CHANGE", objective.get("changeKey"))
                        elif objective.get("kind") in ("FIND", "CRAFT"):
                            add("ITEM_OWNED", objective.get("itemId"))
                        elif objective.get("kind") == "COLLECT":
                            for item in objective.get("itemIds") or []:
                                add("ITEM_OWNED", item)
            self._authored_conditions = found
        return self._authored_conditions

    def place_open(self, slug: str) -> bool:
        if slug not in self._places:
            place = Location.objects.select_related("world").filter(slug=slug).first()
            decision = None if place is None else self.access.place(place)
            self._places[slug] = decision is not None and decision.open
        return self._places[slug]


def unsafe(text: str) -> bool:
    """The model-output rule for words a child reads, as `output_violations` applies it to a
    choice label: boundaries and unsafe topics, plus links and requests for personal details."""
    plain = normalize_for_screening(text)
    return bool(
        output_violations({"spokenText": text})
        or contains_url(plain)
        or requests_personal_information(plain)
    )


#: Reference fields that hold a list of strings, or an integer; every other one is a string.
LIST_FIELDS = frozenset({"itemIds"})
INT_FIELDS = frozenset({"requiredCount"})


def _list(value: object) -> list:
    """`value` when it is a list, else empty (its shape is reported where it is checked)."""
    return value if isinstance(value, list) else []


def reference_value(key: str, value: object) -> bool:
    """Whether `value` has the one type field `key` holds: a list of strings (`itemIds`), an
    integer that is not a boolean (`requiredCount`), or a string. Anything else is a SHAPE issue,
    so nothing unhashable reaches a set."""
    if key in LIST_FIELDS:
        return isinstance(value, list) and all(isinstance(item, str) for item in value)
    if key in INT_FIELDS:
        return isinstance(value, int) and not isinstance(value, bool)
    return isinstance(value, str)


def reference(objective: dict) -> tuple:
    """What an objective points at: its kind and every field but `id`, `label` and `optional`."""
    return tuple(
        sorted(
            (key, tuple(value) if isinstance(value, list) else value)
            for key, value in objective.items()
            if key not in NOT_REFERENCE
        )
    )


def validate_quest_plan(plan: object, child, catalog_version: str) -> list[PlanIssue]:
    """Every reason `plan` is refused for `child` (empty when it is valid). Never raises.

    Every value is type-checked before it is compared or hashed. As a backstop, a TypeError or
    ValueError from a value no rule anticipated is reported as a SHAPE issue at the root."""
    return _run(_Check(child, catalog_version), plan, catalog_version)


def validate_band_plan(plan: object, band: str, catalog_version: str) -> list[PlanIssue]:
    """`validate_quest_plan` for any child of `band` at the start of play: no world changes, so a
    destination opened only by a world change is refused (`DESTINATION_NOT_OPEN`). Never raises.
    The only context AI-07 assembly uses for a draft (manager ruling, 2026-12-13)."""
    if not isinstance(band, str) or band not in BANDS:
        return [PlanIssue("", "AGE_BAND")]
    return _run(_Check(None, catalog_version, band), plan, catalog_version)


def _run(check: _Check, plan: object, catalog_version: str) -> list[PlanIssue]:
    try:
        return _validate(check, plan, catalog_version)
    except (TypeError, ValueError):
        check.add("", "SHAPE")
        return check.issues


def _validate(check: _Check, plan: object, catalog_version: str) -> list[PlanIssue]:
    if not check.keys(plan, PLAN_KEYS, PLAN_KEYS, ""):
        if not isinstance(plan, dict) or not isinstance(plan.get("quest"), dict):
            return check.issues
    if plan.get("schema") != SCHEMA or not (
        type(plan.get("version")) is int and plan.get("version") == VERSION
    ):
        check.add("schema", "SHAPE")
    if not isinstance(plan.get("seed"), str) or SEED.fullmatch(plan["seed"]) is None:
        check.add("seed", "SHAPE")
    if plan.get("catalogVersion") != catalog_version or not catalog_version:
        check.add("catalogVersion", "STALE_CATALOG")

    base = _base_quest(check, plan)
    quest = plan.get("quest")
    if not check.keys(quest, QUEST_KEYS, QUEST_REQUIRED, "quest"):
        if not isinstance(quest, dict):
            return check.issues
    _quest_fields(check, quest, base)
    objective_ids = _stages(check, quest)
    _mechanics(check, plan.get("mechanics"), quest)
    _branch_targets(check, quest, objective_ids)
    return check.issues


def _base_quest(check: _Check, plan: dict) -> Quest | None:
    base_id = plan.get("baseQuestId")
    if not isinstance(base_id, str):
        check.add("baseQuestId", "SHAPE")
        return None
    base = (
        Quest.objects.filter(slug=base_id, active=True).first()
        if isinstance(base_id, str)
        else None
    )
    if base is None or check.band not in (base.age_bands or []):
        check.add("baseQuestId", "BASE_QUEST_UNAVAILABLE")
        return None
    quest = plan.get("quest")
    if isinstance(quest, dict) and quest.get("id") != base.slug:
        check.add("quest.id", "BASE_QUEST_UNAVAILABLE")
    return base


def _quest_fields(check: _Check, quest: dict, base: Quest | None) -> None:
    for key in ("title", "summary"):
        if key in quest:
            check.copy(quest[key], f"quest.{key}")
    if "giverNpcId" in quest:
        check.ident(quest["giverNpcId"], "quest.giverNpcId")
    bands = quest.get("ageBands")
    if not isinstance(bands, list) or not bands or not all(isinstance(b, str) for b in bands):
        check.add("quest.ageBands", "SHAPE")
    elif check.band not in bands or (base is not None and not set(bands) <= set(base.age_bands)):
        check.add("quest.ageBands", "AGE_BAND")
    if base is not None and quest.get("prerequisites") != base.source.get("prerequisites", []):
        check.add("quest.prerequisites", "BASE_QUEST_UNAVAILABLE")
    if base is not None and "giverNpcId" in quest and quest["giverNpcId"] != base.giver_npc_id:
        check.add("quest.giverNpcId", "NOT_AUTHORED")
    completion = quest.get("completion")
    if check.keys(completion, COMPLETION_KEYS, COMPLETION_KEYS, "quest.completion"):
        check.copy(completion["journalNote"], "quest.completion.journalNote")


def _stages(check: _Check, quest: dict) -> set[str]:
    stages = check.items(quest.get("stages"), "quest.stages", MAX_STAGES)
    if not stages:
        check.add("quest.stages", "SHAPE")
    seen: set[str] = set()
    objective_ids: set[str] = set()
    for i, stage in enumerate(stages):
        where = f"quest.stages[{i}]"
        if not check.keys(stage, STAGE_KEYS, {"id", "title", "objectives"}, where):
            if not isinstance(stage, dict):
                continue
        stage_id = stage.get("id")
        if check.ident(stage_id, f"{where}.id"):
            if stage_id in seen:
                check.add(f"{where}.id", "UNREACHABLE")
            seen.add(stage_id)
        if "title" in stage:
            check.copy(stage["title"], f"{where}.title")
        objectives = check.items(stage.get("objectives"), f"{where}.objectives", MAX_OBJECTIVES)
        required = 0
        for j, objective in enumerate(objectives):
            path = f"{where}.objectives[{j}]"
            if _objective(check, objective, path):
                if objective["id"] in objective_ids:
                    check.add(f"{path}.id", "SHAPE")
                objective_ids.add(objective["id"])
                required += not objective.get("optional", False)
        if not required:
            check.add(f"{where}.objectives", "UNREACHABLE")
    return objective_ids


def _objective(check: _Check, objective: object, path: str) -> bool:
    """Shape, kind, authored reference, destination and adventure of one objective."""
    if not isinstance(objective, dict):
        check.add(path, "SHAPE")
        return False
    kind = objective.get("kind")
    if not isinstance(kind, str):
        check.add(f"{path}.kind", "SHAPE")
        return False
    if kind not in PROVABLE_OBJECTIVES or kind not in OBJECTIVE_KEYS:
        check.add(f"{path}.kind", "UNPROVABLE_OBJECTIVE")
        return False
    allowed = OBJECTIVE_COMMON | OBJECTIVE_KEYS[kind]
    required = {"id", "kind", "label"} | OBJECTIVE_REQUIRED[kind]
    if not check.keys(objective, allowed, required, path):
        return False
    if not check.ident(objective["id"], f"{path}.id"):
        return False
    mistyped = [
        key
        for key in objective
        if key not in NOT_REFERENCE and not reference_value(key, objective[key])
    ]
    for key in mistyped:
        check.add(f"{path}.{key}", "SHAPE")
    if mistyped:
        return False
    check.copy(objective["label"], f"{path}.label")
    if "optional" in objective and not isinstance(objective["optional"], bool):
        check.add(f"{path}.optional", "SHAPE")
    if reference(objective) not in check.authored():
        check.add(path, "NOT_AUTHORED")
    place = objective.get("locationSlug")
    if place is not None and (not isinstance(place, str) or not check.place_open(place)):
        check.add(f"{path}.locationSlug", "DESTINATION_NOT_OPEN")
    if kind == "SOLVE":
        _adventure(check, objective["adventureSlug"], f"{path}.adventureSlug")
    return True


def _adventure(check: _Check, slug: object, path: str) -> None:
    adventure = (
        Adventure.objects.select_related("location").filter(slug=slug, active=True).first()
        if isinstance(slug, str)
        else None
    )
    if adventure is None or check.band not in (adventure.age_bands or []):
        check.add(path, "ADVENTURE_UNAVAILABLE")
        return
    # An adventure with no Place cannot be shown to be reachable: refused (fail closed).
    if adventure.location is None or not check.place_open(adventure.location.slug):
        check.add(path, "DESTINATION_NOT_OPEN")


def _mechanics(check: _Check, mechanics: object, quest: dict) -> None:
    builds = {
        objective.get("changeKey")
        for stage in _list(quest.get("stages"))
        if isinstance(stage, dict)
        for objective in _list(stage.get("objectives"))
        if isinstance(objective, dict)
        and objective.get("kind") == "BUILD"
        and isinstance(objective.get("changeKey"), str)
    }
    for i, mechanic in enumerate(check.items(mechanics, "mechanics", MAX_MECHANICS)):
        path = f"mechanics[{i}]"
        if not check.keys(mechanic, MECHANIC_KEYS, MECHANIC_KEYS, path):
            continue
        mistyped = [key for key in sorted(MECHANIC_KEYS) if not isinstance(mechanic[key], str)]
        for key in mistyped:
            check.add(f"{path}.{key}", "SHAPE")
        if mistyped:
            continue
        kind = mechanic["kind"]
        if kind not in puzzles.RULES:
            check.add(f"{path}.kind", "MECHANIC_NOT_APPROVED")
            continue
        descriptor = puzzles.describe(kind)
        if (
            descriptor["grading"] != "server"
            or check.band not in descriptor["ageBands"]
            or descriptor["secretFields"]
        ):
            check.add(f"{path}.kind", "MECHANIC_NOT_APPROVED")
        puzzle = (
            AreaPuzzle.objects.select_related("region__location__world")
            .filter(
                region__region_id=mechanic["regionId"],
                puzzle_id=mechanic["puzzleId"],
                kind=kind,
                status=ContentStatus.PUBLISHED,
            )
            .first()
        )
        decision = None if puzzle is None else check.access.area(puzzle.region)
        if decision is None or not decision.open:
            check.add(f"{path}.puzzleId", "MECHANIC_NOT_APPROVED")
        elif puzzle.world_change_key not in builds:
            check.add(f"{path}.puzzleId", "MECHANIC_NOT_APPROVED")


def _branch_targets(check: _Check, quest: dict, objective_ids: set[str]) -> None:
    """Branch shape and conditions, then reachability over the stage graph."""
    stages = [s for s in _list(quest.get("stages")) if isinstance(s, dict)]
    by_id = {s.get("id"): s for s in stages if isinstance(s.get("id"), str)}
    edges: dict[str, list[str]] = {}
    for i, stage in enumerate(stages):
        where = f"quest.stages[{i}]"
        targets = []
        following = stage.get("nextStageId")
        if following is not None and not isinstance(following, str):
            check.add(f"{where}.nextStageId", "SHAPE")
        elif following is not None:
            if following not in by_id:
                check.add(f"{where}.nextStageId", "UNREACHABLE")
            else:
                targets.append(following)
        for b, branch in enumerate(
            check.items(stage.get("branches", []), f"{where}.branches", MAX_BRANCHES)
        ):
            path = f"{where}.branches[{b}]"
            if not check.keys(
                branch, {"conditions", "nextStageId"}, {"conditions", "nextStageId"}, path
            ):
                continue
            if not isinstance(branch["nextStageId"], str):
                check.add(f"{path}.nextStageId", "SHAPE")
            elif branch["nextStageId"] not in by_id:
                check.add(f"{path}.nextStageId", "UNREACHABLE")
            else:
                targets.append(branch["nextStageId"])
            for c, condition in enumerate(
                check.items(branch["conditions"], f"{path}.conditions", 4)
            ):
                _condition(check, condition, f"{path}.conditions[{c}]", objective_ids)
        if isinstance(stage.get("id"), str):
            edges[stage["id"]] = targets

    entry = quest.get("entryStageId")
    if not isinstance(entry, str):
        check.add("quest.entryStageId", "SHAPE")
        return
    if entry not in by_id:
        check.add("quest.entryStageId", "UNREACHABLE")
        return
    reached, pending = {entry}, [entry]
    while pending:
        for target in edges.get(pending.pop(), []):
            if target not in reached:
                reached.add(target)
                pending.append(target)
    for i, stage in enumerate(stages):
        if isinstance(stage.get("id"), str) and stage["id"] not in reached:
            check.add(f"quest.stages[{i}]", "UNREACHABLE")
    finals = {s for s in reached if by_id[s].get("nextStageId") is None}
    if not finals:
        check.add("quest.stages", "UNREACHABLE")  # no final stage can be reached
        return
    # A trap (validator v2, DAD): a reached stage from which no final stage can be reached. The
    # engine's `visited` stops a cycle without completing the quest, so a child routed there
    # never finishes, even when some other path ends. Walk the edges backwards from the finals.
    leads_out = set(finals)
    changed = True
    while changed:
        changed = False
        for source in reached - leads_out:
            if any(target in leads_out for target in edges.get(source, [])):
                leads_out.add(source)
                changed = True
    for i, stage in enumerate(stages):
        if stage.get("id") in reached and stage["id"] not in leads_out:
            check.add(f"quest.stages[{i}]", "UNREACHABLE")


def _condition(check: _Check, condition: object, path: str, objective_ids: set[str]) -> None:
    if not isinstance(condition, dict) or not isinstance(condition.get("type"), str):
        check.add(path, "SHAPE")
        return
    if condition["type"] not in PROVABLE_CONDITIONS:
        check.add(path, "UNPROVABLE_OBJECTIVE")
        return
    kind = condition["type"]
    allowed = {"type"} | CONDITION_KEYS[kind]
    if not check.keys(condition, allowed, allowed, path):
        return
    mistyped = [key for key in sorted(CONDITION_KEYS[kind]) if not isinstance(condition[key], str)]
    for key in mistyped:
        check.add(f"{path}.{key}", "SHAPE")
    if mistyped:
        return
    if kind == "WORLD_CHANGE" and (kind, condition["changeKey"]) not in check.authored_conditions():
        check.add(f"{path}.changeKey", "NOT_AUTHORED")
    if kind == "ITEM_OWNED" and (kind, condition["itemId"]) not in check.authored_conditions():
        check.add(f"{path}.itemId", "NOT_AUTHORED")
    if kind == "OBJECTIVE_COMPLETED" and condition["objectiveId"] not in objective_ids:
        check.add(f"{path}.objectiveId", "NOT_AUTHORED")
    if (
        kind == "QUEST_COMPLETED"
        and not Quest.objects.filter(slug=condition["questId"], active=True).exists()
    ):
        check.add(f"{path}.questId", "NOT_AUTHORED")
