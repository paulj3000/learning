"""`FakeWse`: a deterministic fake of the `wse.v0` port, for DAD (LAI-12) and EML (LAI-11) tests.

nge.v0 section 5.5. It implements exactly the three v0 functions, holds its state in memory, and
reads no database. It shares the pure precedence rule (`wse.choose_checkpoint`) with the real
port, and `tests/contracts/wse-v0.json` is run against both (`test_wse_contract.py`), so the fake
cannot drift from the engine.

    fake = FakeWse(
        enabled=True,
        change_keys={"BRIDGE_REPAIRED"},
        saved_place_checkpoint="welcome-harbor:dock",
        region_visit_checkpoints={"treasure-rush-cove": "treasure-rush-cove:cove-landing"},
        attempt_checkpoints={"repair-the-moonlight-bridge": "welcome-harbor:lookout"},
    )
    fake.checkpoint_for(child, "welcome-harbor", decision="continue",
                        adventure="repair-the-moonlight-bridge")

The `child` argument is accepted and ignored: one fake is one child's state.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping

from . import wse
from .lifecycle import CONTRACT_VERSION as ENTRY_CONTRACT_VERSION


def _slug(adventure) -> str | None:
    if adventure is None:
        return None
    return adventure if isinstance(adventure, str) else adventure.slug


class FakeWse:
    def __init__(
        self,
        *,
        enabled: bool = False,
        change_keys: Iterable[str] = (),
        saved_place_checkpoint: str | None = None,
        region_visit_checkpoints: Mapping[str, str] | None = None,
        attempt_checkpoints: Mapping[str, str] | None = None,
        adventures: Mapping[str, dict] | None = None,
        unlocks: Mapping[str, Iterable[str]] | None = None,
        region_chests: Mapping[str, Iterable[Mapping]] | None = None,
        region_puzzles: Mapping[str, Iterable[Mapping]] | None = None,
    ):
        self.enabled = enabled
        self.change_keys = set(change_keys)
        self.saved_place_checkpoint = saved_place_checkpoint
        self.region_visit_checkpoints = dict(region_visit_checkpoints or {})
        self.attempt_checkpoints = dict(attempt_checkpoints or {})
        self.adventures = dict(adventures or {})
        # region id -> its chests, as `region_state` reports them; an absent region gives [].
        self.region_chests = {
            region: [
                {
                    "entityId": c["entityId"],
                    "open": bool(c["open"]),
                    "lockReason": None if c["open"] else c.get("lockReason"),
                }
                for c in chests
            ]
            for region, chests in (region_chests or {}).items()
        }
        # region id -> its published puzzles, as `region_state` reports them.
        self.region_puzzles = {
            region: [
                {
                    "puzzleId": p["puzzleId"],
                    "solved": bool(p["solved"]),
                    "locked": bool(p["locked"]),
                }
                for p in puzzles
            ]
            for region, puzzles in (region_puzzles or {}).items()
        }
        unlocks = unlocks or {}
        self.unlocks: wse.Unlocks = {
            "places": sorted(set(unlocks.get("places", ()))),
            "regions": sorted(set(unlocks.get("regions", ()))),
        }

    def _source(self) -> wse.Source:
        return wse.ENGINE if self.enabled else wse.FALLBACK

    def _place_checkpoints(self) -> dict[str, str]:
        found: dict[str, str] = {}
        if scene := wse.scene_of(self.saved_place_checkpoint):
            found[scene] = self.saved_place_checkpoint  # type: ignore[assignment]
        if self.enabled:
            found.update(
                {r: c for r, c in self.region_visit_checkpoints.items() if wse.scene_of(c) == r}
            )
        return dict(sorted(found.items()))

    def world_state(self, child=None) -> wse.WorldStateView:
        return {
            "contract": wse.CONTRACT,
            "source": self._source(),
            "schemaVersion": wse.SCHEMA_VERSION,
            "changeKeys": sorted(self.change_keys),
            "placeCheckpoints": self._place_checkpoints(),
            "unlocks": {
                "places": list(self.unlocks["places"]),
                "regions": list(self.unlocks["regions"]),
            },
        }

    def region_state(self, child, region_id: str) -> wse.RegionStateView:
        return {
            "contract": wse.CONTRACT,
            "source": self._source(),
            "schemaVersion": wse.SCHEMA_VERSION,
            "regionId": region_id,
            "chests": [dict(c) for c in self.region_chests.get(region_id, [])],  # type: ignore[misc]
            "puzzles": [dict(p) for p in self.region_puzzles.get(region_id, [])],  # type: ignore[misc]
        }

    def adventure_state(self, child, adventure) -> dict:
        """The configured entry body for the adventure, or a NEW adventure that may start."""
        slug = _slug(adventure)
        entry = self.adventures.get(slug or "") or {
            "version": ENTRY_CONTRACT_VERSION,
            "adventureSlug": slug,
            "title": None,
            "state": "NEW",
            "actions": ["START"],
            "openSession": None,
            "completionCount": 0,
            "attemptCount": 0,
            "lastCompletedAt": None,
            "lastActivityAt": None,
            "mayStartNew": True,
        }
        return {
            "contract": wse.CONTRACT,
            "source": self._source(),
            "schemaVersion": wse.SCHEMA_VERSION,
            **entry,
        }

    def checkpoint_for(
        self, child, scene: str, *, decision: str | None = None, adventure=None
    ) -> wse.CheckpointView:
        if not isinstance(scene, str) or not wse.SCENE_ID.match(scene):
            raise wse.InvalidScene(scene)
        if decision is not None and decision not in wse.DECISIONS:
            raise wse.InvalidDecision(decision)
        attempt_checkpoint = None
        place_checkpoint = self.saved_place_checkpoint
        if not self.enabled:
            decision = None
        else:
            if decision == "continue":
                attempt_checkpoint = self.attempt_checkpoints.get(_slug(adventure) or "")
            visit = self.region_visit_checkpoints.get(scene)
            if wse.scene_of(visit) == scene:
                place_checkpoint = visit
        checkpoint_id, origin = wse.choose_checkpoint(
            scene,
            decision=decision,
            attempt_checkpoint_id=attempt_checkpoint,
            place_checkpoint_id=place_checkpoint,
        )
        return {
            "contract": wse.CONTRACT,
            "source": self._source(),
            "schemaVersion": wse.SCHEMA_VERSION,
            "scene": scene,
            "checkpointId": checkpoint_id,
            "origin": origin,
        }
