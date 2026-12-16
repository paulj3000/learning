"""The ports DAD reads (contract v0 sections 5.1 to 5.3), as the consumer sees them.

DAD imports no other engine's internals: it is handed an object with exactly the v0 functions.
Tests pass deterministic doubles; production passes the real ports (`default_*`). Each default is
`None` when its engine is not present or is switched off, and every caller treats `None` as
"unavailable" and fails closed (a plan that needs it is refused; a selection leaves it out).

- `MechanicRegistry` is `eml.v0` (`apps.regions.mechanics`, LAI-11, draft #530): `definition`
  returns a `MechanicDefinition` (`age_bands`, `difficulty_levels`, `required_assets`,
  `required_interactions` of `commit`, `jump`, `non_jump_equivalent`, `skill_codes`) or raises a
  `LookupError` for an unknown id; `registry` lists every definition.
- `LearningEngine` is `ale.v0` (`apps.education.ale`, LAI-09, draft #531): `recommend` returns the
  body with `source` and a `recommendation` (`objective`, `difficulty`, ...).
- `WorldState` is the slice of `wse.v0` DAD needs (LAI-10): `adventure_state` returns at least
  `mayStartNew`. Until LAI-10 publishes the port, `EntryGateWorldState` answers it from the
  Adventure entry gate's own START rule.
- `Navigation` answers whether a destination can be walked to. The server has no route graph yet:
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


class WorldState(Protocol):
    def adventure_state(self, child, adventure) -> Mapping: ...


class Navigation(Protocol):
    def place_reachable(self, slug: str) -> bool: ...

    def area_reachable(self, region_id: str) -> bool: ...


class Assets(Protocol):
    def approved_count(self, region_id: str, role: str) -> int: ...


def _optional_module(path: str):
    try:
        return importlib.import_module(path)
    except ImportError:
        return None


def default_registry() -> MechanicRegistry | None:
    """The real `eml.v0` port when it is installed and switched on; else None."""
    module = _optional_module("apps.regions.mechanics")
    if module is None or not getattr(module, "enabled", lambda: False)():
        return None
    return module


def default_learning_engine() -> LearningEngine | None:
    """The real `ale.v0` port when installed (it answers FALLBACK itself while off); else None."""
    return _optional_module("apps.education.ale")


class EntryGateWorldState:
    """`adventure_state` from the Adventure entry gate (entry contract v1), until `wse.v0`."""

    def adventure_state(self, child, adventure) -> Mapping:
        from apps.game_sessions.lifecycle_views import may_start_new

        return {"mayStartNew": may_start_new(child, adventure)}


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
