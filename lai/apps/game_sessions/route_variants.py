"""Director route variants (LAI-AI-06 slice D4; owner decision OD-30, 2026-12-13).

Plan: docs/engineering/ai-06-07-design-test-plan.md section 2.2 (D4). A route variant is an
**optional** objective of the child's current quest stage that the director may suggest in
contract v3 (`routeVariant: {questId, objectiveId}`, `apps/ai/adventure/contracts_v3.py`). It is a
suggestion a host may offer: it never moves the child, never completes anything and never unlocks
anything. The quest engine (`apps/quests/engine.py`) alone decides completion, as before.

Eligibility reads server records only (nothing a client posts, nothing a model says). An
objective is eligible when all of these hold:

* the child has an ACTIVE `QuestProgress` for an active quest of their age band, and the
  objective is in that progress's current stage;
* it is authored `optional` and is not already complete;
* its kind is one the server can prove (`quests.services.PROVABLE_OBJECTIVES`), so the child can
  really finish it;
* every destination it names is open for this child by the one access rule
  (`destination_access`, NAV-ENGINE-02a): its `locationSlug` Place, and the Place of the
  adventure its `adventureSlug` names. A locked destination is skipped, and a hidden or unknown
  one is skipped exactly like a locked one, so a variant never reveals it. An adventure with no
  Place is skipped too (fail closed);
* an adventure it names is active and for the child's age band.

Objectives on `main` reference no assets, so the plan's published-asset check has nothing to read
here yet; a later objective field that names an asset must add it.

The choice is deterministic: at `STEADY` (or with no pacing suggestion) the first eligible variant
in authored order; at `GENTLER` or `SUPPORT_IN_PLACE` none, so a child who needs support is not
offered an extra detour. A model choice among variants is not part of this slice.

Off unless the engine, the realm allowlist and `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` are all
on; off reads nothing. Nothing here writes. Nothing serves a v3 decision yet: AI-08 is the first
consumer.
"""

from __future__ import annotations

from apps.ai.adventure import flags
from apps.catalog.models import Adventure, Location
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.services import PROVABLE_OBJECTIVES

from .destination_access import ChildAccess

#: Paces at which no extra detour is offered.
_NO_DETOUR = frozenset({"GENTLER", "SUPPORT_IN_PLACE"})


def _current_stage(progress: QuestProgress) -> dict | None:
    for stage in progress.quest.source.get("stages", []):
        if stage.get("id") == progress.current_stage_id:
            return stage
    return None


def _place_open(access: ChildAccess, slug: str, places: dict[str, Location | None]) -> bool:
    if slug not in places:
        places[slug] = Location.objects.select_related("world").filter(slug=slug).first()
    place = places[slug]
    decision = None if place is None else access.place(place)
    return decision is not None and decision.open


def _adventure_open(access: ChildAccess, slug: str, places: dict[str, Location | None]) -> bool:
    adventure = Adventure.objects.filter(slug=slug, active=True).first()
    if adventure is None or access.band not in (adventure.age_bands or []):
        return False
    # An adventure with no Place cannot be shown to be reachable: skipped (fail closed), as the
    # AI-07 plan validator refuses it (LAI-09 on #454).
    if not adventure.location_id:
        return False
    return _place_open(access, adventure.location.slug, places)


def eligible_variants(child, quest_id: str) -> list[dict]:
    """Every `{questId, objectiveId}` this child may be offered now, in authored order. Pure read;
    no flag check (the caller, `route_variant`, owns that)."""
    progress = (
        QuestProgress.objects.for_child(child)
        .select_related("quest")
        .filter(
            quest__slug=quest_id,
            quest__active=True,
            quest__age_bands__contains=[child.age_band],
            status=QuestStatus.ACTIVE,
        )
        .first()
    )
    if progress is None:
        return []
    stage = _current_stage(progress)
    if stage is None:
        return []
    done = set(progress.completed_objective_ids)
    access = ChildAccess(child)
    places: dict[str, Location | None] = {}
    found = []
    for objective in stage.get("objectives", []):
        objective_id = objective.get("id")
        if (
            not objective.get("optional")
            or not isinstance(objective_id, str)
            or objective_id in done
            or objective.get("kind") not in PROVABLE_OBJECTIVES
        ):
            continue
        place = objective.get("locationSlug")
        if place and not _place_open(access, place, places):
            continue
        adventure = objective.get("adventureSlug")
        if adventure and not _adventure_open(access, adventure, places):
            continue
        found.append({"questId": quest_id, "objectiveId": objective_id})
    return found


def route_variant(child, *, realm_id: str, quest_id: str, pacing: str | None) -> dict | None:
    """The v3 `routeVariant` for this child and quest, or None (off, nothing eligible, or a pace
    that offers no detour). Never writes."""
    if not flags.route_variants_enabled() or not flags.engine_enabled_for(realm_id):
        return None
    if pacing in _NO_DETOUR:
        return None
    variants = eligible_variants(child, quest_id)
    return variants[0] if variants else None
