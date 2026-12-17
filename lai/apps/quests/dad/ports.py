"""The ports DAD reads (contract v0 sections 5.1 to 5.3), as the consumer sees them.

DAD imports no other engine's internals: it is handed an object with exactly the v0 functions.
Tests pass deterministic doubles; production uses the real ports (`default_*`), each imported only
through its published module (`apps.regions.mechanics`, `apps.education.ale`,
`apps.game_sessions.wse`; W-2 and W-3). The registry default is `None` while EML is switched off,
and every caller treats `None` as "unavailable" and fails closed (a plan that needs it is
refused; a selection leaves it out). ALE and WSE answer FALLBACK themselves while off.

- `MechanicRegistry` is `eml.v0` (`apps.regions.mechanics`, LAI-11, draft #530): `definition`
  returns a `MechanicDefinition` (`age_bands`, `difficulty_levels`, `required_assets`,
  `required_interactions` of `commit`, `jump`, `non_jump_equivalent`, `skill_codes`) or raises a
  `LookupError` for an unknown id; `registry` lists every definition.
- `LearningEngine` is `ale.v0` (`apps.education.ale`, LAI-09): `recommend` returns the body with
  `source` and a `recommendation` (`objective`, `difficulty`, ...); `adaptive_enabled` reads only
  ALE's gate: True, False (ADAPTIVE_OFF) or None (ALE off or unavailable; #531 `067a52a1`).
- `WorldState` is the slice of `wse.v0` DAD needs (LAI-10): `adventure_state` returns at least
  `mayStartNew`, by the entry gate's own START rule.
- `Navigation` answers whether a destination is reachable for the child: `default_navigation`
  reads WSE's `world_state(child)["unlocks"]` (`WseNavigation`). The server has no walkable route
  graph yet:
  access (open, locked, hidden) is already Q1's `DESTINATION_NOT_OPEN` and `MECHANIC_NOT_APPROVED`
  on `destination_access`, and walkable routes inside every shipped scene are the client
  validators' job (NV2, empty allowlist). So there is no default: a caller passes a route-graph
  port when one exists, and `validate_plan` skips the check without one.
- `Assets` is DAD's adapter over the catalog's asset rows (`CatalogAssets`).
"""

from __future__ import annotations

import importlib
from collections.abc import Mapping, Sequence
from typing import Any, Protocol

from apps.catalog.models import AssetStatus, ContentAsset


class MechanicRegistry(Protocol):
    def registry(self) -> Sequence[Any]: ...

    def definition(self, mechanic_id: str) -> Any: ...


class LearningEngine(Protocol):
    def recommend(self, child, request: Mapping) -> Mapping: ...

    def adaptive_enabled(self, child) -> bool | None: ...


class WorldState(Protocol):
    def adventure_state(self, child, adventure) -> Mapping: ...


class Navigation(Protocol):
    def place_reachable(self, slug: str) -> bool: ...

    def area_reachable(self, region_id: str) -> bool: ...


class Assets(Protocol):
    def approved_count(self, region_id: str, role: str) -> int: ...


def _port(path: str):
    """A published engine module (imported by name so tests can stand one in)."""
    return importlib.import_module(path)


def default_registry() -> MechanicRegistry | None:
    """The real `eml.v0` port when switched on; else None."""
    module = _port("apps.regions.mechanics")
    return module if module.enabled() else None


def default_learning_engine() -> LearningEngine:
    """The real `ale.v0` port (it answers FALLBACK itself while off)."""
    return _port("apps.education.ale")


def default_world_state() -> WorldState:
    """The real `wse.v0` port (`apps.game_sessions.wse`, LAI-10): `mayStartNew` by the entry
    gate's own START rule, FALLBACK-labelled while off."""
    return _port("apps.game_sessions.wse")


class WseNavigation:
    """`Navigation` from a `wse.v0` `world_state` view: a Place or 3D Area is reachable when WSE
    lists it as open (`unlocks`, computed by `destination_access`, the Navigation Engine's one
    server access rule). Authoritative for one child; the view is read once per plan."""

    def __init__(self, view: Mapping):
        unlocks = view.get("unlocks") if isinstance(view, Mapping) else None
        unlocks = unlocks if isinstance(unlocks, Mapping) else {}
        self.places = _slugs(unlocks.get("places"))
        self.regions = _slugs(unlocks.get("regions"))

    def place_reachable(self, slug: str) -> bool:
        return slug in self.places

    def area_reachable(self, region_id: str) -> bool:
        return region_id in self.regions


def _slugs(values) -> frozenset[str]:
    """A list of strings, or nothing: a malformed value opens no destination."""
    if not isinstance(values, (list, tuple)):
        return frozenset()
    return frozenset(v for v in values if isinstance(v, str))


def default_navigation(child) -> Navigation | None:
    """`WseNavigation` over the real `wse.v0` view for `child`; None without a child (a band-start
    plan has no child to ask about)."""
    if child is None:
        return None
    return WseNavigation(default_world_state().world_state(child))


class CatalogAssets:
    """Active (not retired) catalog assets of a kind that the Area's Place uses.

    Scope: Place-level links only (`LocationAsset`, the content export's first-use list). Per-Area
    placements stay in the TypeScript manifests until LAI-0805, so an asset used only by a 3D Area
    and not linked to its Place is not counted (the check can refuse, never wrongly approve). The
    role is the catalog `kind`. Licence and approval beyond `ACTIVE` are the Asset Engine's.
    """

    def approved_count(self, region_id: str, role: str) -> int:
        return ContentAsset.objects.filter(
            status=AssetStatus.ACTIVE,
            kind=role,
            location_links__location__regions__region_id=region_id,
        ).count()


class ChestRules(Protocol):
    def chest_is_open(self, child, chest) -> bool: ...

    def chest_lock(self, child, chest) -> str | None: ...


class PlayChestRules:
    """The server's own chest rules (`game_sessions.play`: `chest_is_open`; `chest_lock` with
    PROGRESS, ITEM and PUZZLE). One adapter, so DAD never restates them; it moves to a `wse.v0`
    read if LAI-10 publishes one (Phase 4 hand-off)."""

    def chest_is_open(self, child, chest) -> bool:
        from apps.game_sessions import play

        return play.chest_is_open(child, chest)

    def chest_lock(self, child, chest) -> str | None:
        from apps.game_sessions import play

        return play.chest_lock(child, chest)
