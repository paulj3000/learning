"""World State and Checkpoint Engine: the `wse.v0` read port (NGE-00 directive 6, ADR-087).

LAI-10. One read interface over the stores that already exist; no second progress model
(ADR-033) and no new table:

- permanent world state: `progression.WorldChange`, read through `world_change_keys` (which drops
  a protected key recorded at the wrong place);
- the place checkpoint of a source-authored region: `WorldState.last_checkpoint_id` (one per
  child, written by `world-state/`);
- the place checkpoint of a published region (Treasure Cove, Firepeak, North Pole): the open
  region session's own `checkpoint_id`, written by `play.save_region_checkpoint` (G2);
- an adventure attempt and its scene checkpoint: `AdventureSession` of kind ADVENTURE, read
  through `lifecycle` (ADR-085, the entry contract v1);
- what is open: `destination_access`, the one server rule for navigation access.
- a published region's chests, open or locked for the child: `play.chest_is_open` and
  `play.chest_lock`, the play orchestrator's own rule (`region_state`, a wse.v0 §5.2 minor
  addition, LAI-14 approved). Information only: a caller chooses with it, never opens, unlocks
  or writes.

Rules (nge.v0 section 5):

- **Read only.** Nothing here writes. Gameplay writes go through the play orchestrator
  (`play.py`) and the existing routes (`world-changes/`, the entry actions, `entry/checkpoint/`,
  `world-state/`).
- **No NGE imports.** This module imports no ALE, EML or DAD port; DAD (LAI-12) and the EML
  outcome wiring (LAI-11) read world state through it.
- Every view carries `contract` (`"wse.v0"`), `source` and `schemaVersion`. With
  `LAI_WSE_ENABLED` off, `source` is `"FALLBACK"` and the answer is exactly today's behaviour:
  the place checkpoint is `WorldState.last_checkpoint_id` only, whatever the entry decision (the
  scene host passes it straight through today, CP3), so an attempt's checkpoint never reaches
  spawn (G1, as on `main`) and a published region has no checkpoint (G2, as on `main`).
  On, `source` is `"ENGINE"`: the CP3 precedence applies (Start Over and Play Again begin at the
  entry, Continue uses the attempt's checkpoint) and a published region's visit checkpoint is its
  place checkpoint.
- Inputs take a `ChildProfile` the caller already scoped (DJ2). Outputs carry codes and ids,
  never a child's name, free text, audio or answers.

Schema versions: every view is `schemaVersion` 1. The stored rows have no version column, so a
stored record reads as version 1; a later incompatible shape is a new major contract (`wse.v1`).
"""

from __future__ import annotations

import re
from typing import Literal, TypedDict

from django.conf import settings

from apps.catalog.models import Adventure
from apps.core.content_status import ContentStatus
from apps.progression.models import WorldState
from apps.progression.services import world_change_keys

from . import lifecycle
from .destination_access import child_destinations
from .models import OPEN_STATUSES, AdventureSession, SessionKind

CONTRACT = "wse.v0"
SCHEMA_VERSION = 1

ENGINE = "ENGINE"
FALLBACK = "FALLBACK"

#: Where a resume checkpoint came from (`checkpoint_for`).
ATTEMPT = "ATTEMPT"
PLACE = "PLACE"
ENTRY = "ENTRY"

#: The entry gate's decisions (`EntryDecision` in `safeSpawn.ts`). None is an ordinary visit.
DECISIONS = ("start", "continue", "start-over", "play-again")

#: An authored checkpoint id, `<scene>:<spot>` (the same shape `world-state/` and
#: `entry/checkpoint/` accept). Never coordinates.
CHECKPOINT_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,48}:[a-z0-9][a-z0-9-]{0,48}$")
SCENE_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")

Source = Literal["ENGINE", "FALLBACK"]
Origin = Literal["ATTEMPT", "PLACE", "ENTRY"]


class Unlocks(TypedDict):
    places: list[str]
    regions: list[str]


class WorldStateView(TypedDict):
    contract: str
    source: Source
    schemaVersion: int
    changeKeys: list[str]
    placeCheckpoints: dict[str, str]
    unlocks: Unlocks


class CheckpointView(TypedDict):
    contract: str
    source: Source
    schemaVersion: int
    scene: str
    checkpointId: str | None
    origin: Origin


LockReason = Literal["PROGRESS", "ITEM", "PUZZLE"]


class ChestView(TypedDict):
    entityId: str
    open: bool
    lockReason: LockReason | None


class PuzzleView(TypedDict):
    puzzleId: str
    solved: bool
    locked: bool


class RegionStateView(TypedDict):
    contract: str
    source: Source
    schemaVersion: int
    regionId: str
    chests: list[ChestView]
    puzzles: list[PuzzleView]


class InvalidScene(ValueError):
    """A scene id that is not a region or place id."""


class InvalidDecision(ValueError):
    """A decision other than the entry gate's four."""


def enabled() -> bool:
    return bool(getattr(settings, "LAI_WSE_ENABLED", False))


def _source() -> Source:
    return ENGINE if enabled() else FALLBACK


def scene_of(checkpoint_id: str | None) -> str | None:
    """The scene (region or place id) a checkpoint id belongs to, or None if it is not one."""
    if not checkpoint_id or not CHECKPOINT_ID.match(checkpoint_id):
        return None
    return checkpoint_id.split(":", 1)[0]


# --- pure precedence (shared by the port and `wse_testing.FakeWse`) ----------------------------


def choose_checkpoint(
    scene: str,
    *,
    decision: str | None,
    attempt_checkpoint_id: str | None,
    place_checkpoint_id: str | None,
) -> tuple[str | None, Origin]:
    """CP3 (`chooseStartCheckpoint`), on the server's two stores.

    - Start Over and Play Again begin at the entry: no attempt checkpoint and no saved place.
    - Continue prefers the attempt's own checkpoint, then the saved place.
    - Start, or an ordinary visit: the saved place.
    A checkpoint of another scene is never used. The client still checks the answer against the
    scene it builds (`chooseSafeSpawn`), so a covered or removed spot falls back to the entry.
    """
    if decision is not None and decision not in DECISIONS:
        raise InvalidDecision(decision)
    if decision in ("start-over", "play-again"):
        return None, ENTRY
    if decision == "continue" and scene_of(attempt_checkpoint_id) == scene:
        return attempt_checkpoint_id, ATTEMPT
    if scene_of(place_checkpoint_id) == scene:
        return place_checkpoint_id, PLACE
    return None, ENTRY


# --- stores ------------------------------------------------------------------------------------


def _saved_place_checkpoint(child) -> str | None:
    state = WorldState.objects.for_child(child).only("last_checkpoint_id").first()
    return (state.last_checkpoint_id or None) if state else None


def _region_visit_checkpoints(child) -> dict[str, str]:
    """Each open region visit's checkpoint, by region (one open visit per child and region)."""
    rows = (
        AdventureSession.objects.for_child(child)
        .filter(kind=SessionKind.REGION, status__in=OPEN_STATUSES)
        .exclude(checkpoint_id="")
        .values_list("region_id", "checkpoint_id")
    )
    return {region: checkpoint for region, checkpoint in rows if scene_of(checkpoint) == region}


def _place_checkpoints(child) -> dict[str, str]:
    found: dict[str, str] = {}
    saved = _saved_place_checkpoint(child)
    if scene := scene_of(saved):
        found[scene] = saved  # type: ignore[assignment]
    if enabled():
        found.update(_region_visit_checkpoints(child))
    return dict(sorted(found.items()))


# --- the port ----------------------------------------------------------------------------------


def world_state(child) -> WorldStateView:
    """What the child has changed on the island, where they can resume, and what is open."""
    places, areas = child_destinations(child)
    return {
        "contract": CONTRACT,
        "source": _source(),
        "schemaVersion": SCHEMA_VERSION,
        "changeKeys": sorted(world_change_keys(child)),
        "placeCheckpoints": _place_checkpoints(child),
        "unlocks": {
            "places": sorted({d.place.slug for d in places if d.access.open}),
            "regions": sorted({d.region.region_id for d in areas if d.access.open}),
        },
    }


def _visible_region(child, region_id: str):
    """The published region this child may see now, by the region route's own rule
    (`RegionView`): published in an active Place, for the child's age band, and either an open
    visit or an open map entry. None otherwise, so an answer never reveals that a region exists."""
    from . import discovery, play, play_state

    try:
        region = play_state.published_region(region_id)
    except play_state.RegionNotFound:
        return None
    if not region.supports_band(child.age_band):
        return None
    if not play.has_open_region_session(child, region) and not discovery.region_entry_open(
        child, region
    ):
        return None
    return region


def region_state(child, region_id: str) -> RegionStateView:
    """Which of a region's chests and puzzles are open, solved or locked for this child
    (wse.v0 §5.2 minor; puzzles added with LAI-14's approval, #532 `c436b6e5`).

    Built from the play orchestrator's own rules:
    - chests, in authored order (`sort_order`, then `entityId`): `open` is `play.chest_is_open`
      (a REPLAY activity is never open: it can always be played again), and a closed chest's
      `lockReason` is `play.chest_lock` (PROGRESS, ITEM or PUZZLE; null when it may be opened);
    - puzzles, the published ones only, in authored order (`sort_order`, then `puzzleId`):
      `solved` is `play.puzzle_is_solved` and `locked` is `play.puzzle_is_locked`, on the
      published body.

    Ids and booleans only: no answers, challenge or puzzle parameters, or child data. A region
    that is unknown, unpublished, for another age band, or not open to this child gives empty
    lists and never an error. Read only: information for choosing, never for opening, unlocking
    or writing. With the flag off it is `FALLBACK` with the same values, because it is today's
    server rule.
    """
    from apps.inventory.services import owned_item_ids

    from .play import (
        chest_is_open,
        chest_lock,
        puzzle_body,
        puzzle_is_locked,
        puzzle_is_solved,
        puzzle_opened_keys,
    )
    from .play_state import world_change_keys_by_location

    chests: list[ChestView] = []
    puzzles: list[PuzzleView] = []
    region = _visible_region(child, region_id)
    if region is not None:
        keys = world_change_keys_by_location(child)
        items = owned_item_ids(child)
        puzzle_keys = puzzle_opened_keys(region)
        for chest in region.chests.select_related("region__location").order_by(
            "sort_order", "entity_id"
        ):
            is_open = chest_is_open(child, chest)
            chests.append(
                {
                    "entityId": chest.entity_id,
                    "open": is_open,
                    "lockReason": None
                    if is_open
                    else chest_lock(child, chest, keys=keys, items=items, puzzle_keys=puzzle_keys),
                }
            )
        for puzzle in region.puzzles.filter(status=ContentStatus.PUBLISHED).order_by(
            "sort_order", "puzzle_id"
        ):
            body = puzzle_body(None, puzzle)  # as published
            puzzles.append(
                {
                    "puzzleId": puzzle.puzzle_id,
                    "solved": puzzle_is_solved(child, puzzle, body),
                    "locked": puzzle_is_locked(child, puzzle, body),
                }
            )
    return {
        "contract": CONTRACT,
        "source": _source(),
        "schemaVersion": SCHEMA_VERSION,
        "regionId": region_id,
        "chests": chests,
        "puzzles": puzzles,
    }


def adventure_state(child, adventure: Adventure) -> dict:
    """The entry contract v1 (LC1): state, open attempt, `mayStartNew` and the offered actions.

    The same body `adventures/<slug>/entry/` returns, computed by the entry gate's own rule
    (`may_start_new`, not a copy), plus the port's `contract`, `source` and version. Its actions
    offer Start, Start Over and Play Again only when `mayStartNew` is true (G19 = NO, #537).
    """
    entry = lifecycle.entry_state(
        child, adventure, may_start_new=lifecycle.may_start_new(child, adventure)
    )
    return {
        "contract": CONTRACT,
        "source": _source(),
        "schemaVersion": SCHEMA_VERSION,
        **entry,
    }


def checkpoint_for(
    child, scene: str, *, decision: str | None = None, adventure: Adventure | None = None
) -> CheckpointView:
    """The checkpoint to resume `scene` from: the attempt's (on Continue), the place's, or the
    entry (`checkpointId` None). `adventure` names the attempt being continued, if any."""
    if not isinstance(scene, str) or not SCENE_ID.match(scene):
        raise InvalidScene(scene)
    if decision is not None and decision not in DECISIONS:
        raise InvalidDecision(decision)
    attempt_checkpoint = None
    place_checkpoint = _saved_place_checkpoint(child)
    if not enabled():
        decision = None  # today's behaviour: the saved place, whatever the gate decided
    else:
        if adventure is not None and decision == "continue":
            session = lifecycle.open_attempt(child, adventure)
            attempt_checkpoint = (session.checkpoint_id or None) if session else None
        visit = _region_visit_checkpoints(child).get(scene)
        if visit is not None:
            place_checkpoint = visit
    checkpoint_id, origin = choose_checkpoint(
        scene,
        decision=decision,
        attempt_checkpoint_id=attempt_checkpoint,
        place_checkpoint_id=place_checkpoint,
    )
    return {
        "contract": CONTRACT,
        "source": _source(),
        "schemaVersion": SCHEMA_VERSION,
        "scene": scene,
        "checkpointId": checkpoint_id,
        "origin": origin,
    }
