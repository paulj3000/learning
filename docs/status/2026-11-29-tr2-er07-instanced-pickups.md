## TR2 ER-07 course collectibles at scale (2026-11-29, `feature/TR2-ER07-instanced-pickups`, base `0f54ae49`)

Status: Development Complete, merged to `main` in #154 (`d16989f9`, 2026-11-29), NOT owner accepted (Treasure Rush 2.0 engine requirement
ER-07, LAI 04).

- Pickups are drawn in the React Three layer (region-play scene extension), not in `game/`, which
  only detects and claims. New `instancedPickups.ts` there draws pickups that share a look or
  model as one `InstancedMesh` per mesh; collecting writes a zero-scale matrix (no rebuild);
  `setHidden(id, false)` restores it. The older `island-map/three/platforms/` system is untouched.
- Opt-in through `instancedPickups: true` in the region-play config (`regionPlayConfig.ts`).
  Default is the unchanged holder-per-pickup path; no shipped region sets it. Pickup radius,
  claims, focus and beacons are unchanged.
- Trail authoring helper `lai/apps/regions/trail_points.py` (`arc_trail`, `curve_trail`), pure data,
  evenly spaced by arc length, because region seeds are Python.
- Docs: `docs/engineering/game-engine/instanced-pickups.md`, linked from that folder's README.
- Tests: react `instancedPickups.test.ts` (7), `instancedPickups.engine.test.ts` (3, 60 pickups,
  on and off), existing `pickups.engine.test.ts` unchanged; Python `test_trail_points.py` (10).
  Full results are in the hand-off report.
- Not done: no seed uses the flag or helper yet (Crocodile Creek content is a later ticket);
  full suites, lint gates and browser checks deferred to merge readiness.

Not owner accepted.
