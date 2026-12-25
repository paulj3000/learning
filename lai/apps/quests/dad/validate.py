"""`validate_plan` (contract `dad.v0`, section 5.4): AI-07 Q1 plus the directive's section 8 checks.

Every reason a plan is refused, as `PlanFinding(path, code)` with a closed code; empty means valid.
It never raises and never writes. Q1 (`apps.quests.plan_validator`) runs first, unchanged, so its
codes keep their meaning (unsolvable and circular plans, invented keys and items, unlock bypass,
destinations not open). DAD then checks each plan mechanic against the registered mechanics:

* `MECHANIC_NOT_APPROVED` (Q1's code): the kind is not in the EML registry, or the registry is not
  available. Fails closed: without the registry a plan that uses a mechanic cannot be approved.
* `DIFFICULTY_OUT_OF_BAND`: the registered mechanic does not serve the band, or declares difficulty
  levels that leave the band out.
* `JUMP_ONLY_OBJECTIVE`: a jump interaction with no registered non-jump equivalent, or no non-jump
  interaction at all (owner decision 2026-12-16: jumping is never required for an educational
  objective; every route earns equal credit).
* `ASSET_MISSING`: the mechanic needs more active assets of a role than the Area's Place has.
* `DESTINATION_UNREACHABLE`: the navigation port says a Place or Area is not reachable for the
  child: by default WSE's `world_state` unlocks when `wse.v0` is installed (a child plan only);
  none for a band-start plan or without WSE (see `ports.Navigation`).
"""

from __future__ import annotations

from dataclasses import dataclass

from apps.catalog.models import Adventure
from apps.quests.plan_validator import (
    CODES as Q1_CODES,
)
from apps.quests.plan_validator import (
    current_catalog_version,
    validate_band_plan,
    validate_quest_plan,
)

from . import ports

#: The puzzle family of `eml.v0` mechanic ids (`<family>:<kind>`); a plan mechanic is a puzzle.
PUZZLE_FAMILY = "puzzle"

DAD_CODES = (
    *Q1_CODES,
    "DIFFICULTY_OUT_OF_BAND",
    "JUMP_ONLY_OBJECTIVE",
    "ASSET_MISSING",
    "DESTINATION_UNREACHABLE",
)

#: Sentinel: "use the real port" (None means "explicitly unavailable").
DEFAULT = object()


@dataclass(frozen=True)
class PlanFinding:
    path: str
    code: str


def validate_plan(
    plan: object,
    *,
    child=None,
    band: str | None = None,
    catalog_version: str | None = None,
    registry=DEFAULT,
    assets=DEFAULT,
    navigation=DEFAULT,
) -> list[PlanFinding]:
    """Every finding for `plan`, for one child or for any child of `band` at the start of play."""
    version = current_catalog_version() if catalog_version is None else catalog_version
    if child is not None:
        band = child.age_band
        issues = validate_quest_plan(plan, child, version)
    else:
        issues = validate_band_plan(plan, band, version)
    findings = [PlanFinding(issue.path, issue.code) for issue in issues]
    if not isinstance(plan, dict) or not isinstance(band, str):
        return findings

    if navigation is DEFAULT:
        navigation = ports.default_navigation(child)
    check = _Check(
        band,
        findings,
        ports.default_registry() if registry is DEFAULT else registry,
        ports.CatalogAssets() if assets is DEFAULT else assets,
        navigation,
    )
    mechanics = plan.get("mechanics")
    for i, mechanic in enumerate(mechanics if isinstance(mechanics, list) else []):
        check.mechanic(mechanic, f"mechanics[{i}]")
    if navigation is not None:
        check.destinations(plan.get("quest"))
    return findings


class _Check:
    def __init__(self, band, findings, registry, assets, navigation):
        self.band = band
        self.findings = findings
        self.registry = registry
        self.assets = assets
        self.navigation = navigation

    def add(self, path: str, code: str) -> None:
        finding = PlanFinding(path, code)
        if finding not in self.findings:
            self.findings.append(finding)

    def mechanic(self, mechanic: object, path: str) -> None:
        if not isinstance(mechanic, dict) or not isinstance(mechanic.get("kind"), str):
            return  # Q1 already refused the shape
        definition = self._definition(f"{PUZZLE_FAMILY}:{mechanic['kind']}")
        if definition is None:
            self.add(f"{path}.kind", "MECHANIC_NOT_APPROVED")
            return
        if not _serves_band(definition, self.band):
            self.add(path, "DIFFICULTY_OUT_OF_BAND")
        if _jump_only(definition):
            self.add(path, "JUMP_ONLY_OBJECTIVE")
        region_id = mechanic.get("regionId")
        if isinstance(region_id, str):
            if self.assets is None or not self._assets_met(definition, region_id):
                self.add(path, "ASSET_MISSING")
            if self.navigation is not None and not self.navigation.area_reachable(region_id):
                self.add(f"{path}.regionId", "DESTINATION_UNREACHABLE")

    def _definition(self, mechanic_id: str):
        if self.registry is None:
            return None
        try:
            return self.registry.definition(mechanic_id)
        except LookupError:
            return None

    def _assets_met(self, definition, region_id: str) -> bool:
        for role, spec in dict(getattr(definition, "required_assets", {}) or {}).items():
            needed = spec.get("count", 1) if isinstance(spec, dict) else 1
            if self.assets.approved_count(region_id, role) < needed:
                return False
        return True

    def destinations(self, quest: object) -> None:
        stages = quest.get("stages") if isinstance(quest, dict) else None
        for i, stage in enumerate(stages if isinstance(stages, list) else []):
            objectives = stage.get("objectives") if isinstance(stage, dict) else None
            for j, objective in enumerate(objectives if isinstance(objectives, list) else []):
                if not isinstance(objective, dict):
                    continue
                path = f"quest.stages[{i}].objectives[{j}]"
                place = objective.get("locationSlug")
                if isinstance(place, str) and not self.navigation.place_reachable(place):
                    self.add(f"{path}.locationSlug", "DESTINATION_UNREACHABLE")
                slug = objective.get("adventureSlug")
                if isinstance(slug, str):
                    location = (
                        Adventure.objects.filter(slug=slug)
                        .values_list("location__slug", flat=True)
                        .first()
                    )
                    if location and not self.navigation.place_reachable(location):
                        self.add(f"{path}.adventureSlug", "DESTINATION_UNREACHABLE")


def _serves_band(definition, band: str) -> bool:
    if band not in tuple(getattr(definition, "age_bands", ()) or ()):
        return False
    levels = (getattr(definition, "difficulty_levels", None) or {}).get("levels")
    return levels is None or band in levels


def _jump_only(definition) -> bool:
    interactions = tuple(getattr(definition, "required_interactions", ()) or ())
    ground = {i.commit for i in interactions if not i.jump}
    if not ground:
        return True
    return any(i.jump and i.non_jump_equivalent not in ground for i in interactions)
