# Instanced pickups (ER-07)

- **Status:** Proposed (TR2 ER-07, LAI 04); Development Complete on its branch, not merged, not owner-accepted
- **Last reviewed:** 2026-11-29
- **Source:** `react/src/features/island-map/three/extensions/regionPlay/instancedPickups.ts`, the `instancedPickups` flag in `react/src/features/region-play/regionPlayConfig.ts`, the trail helper `lai/apps/regions/trail_points.py`

A course of 20 to 60 doubloons must not cost one draw call each. With the opt-in flag, pickups
that share a look or a model are drawn as one `InstancedMesh` per mesh of that look or model, so
the cost is constant in the number of pickups.

## Where pickups are drawn

`game/` has no pickup rendering. The engine (`game/src/components/collectibles.ts`) detects the
pickup radius and emits `collectible.collected`; it draws nothing, and only `three` may be imported
there. Pickups are drawn by the region-play scene extension in the React Three layer
(`regionPlayScene.ts`), which is the engine bridge path for server regions. The older live system
in `island-map/three/platforms/` is not touched. Instancing therefore lives next to the existing
per-pickup holders, in `instancedPickups.ts`.

## Opt-in, not automatic

`instancedPickups: true` in the region-play config turns it on. Absent or false is the path every
shipped region uses: one holder per pickup (`region-play:pickup:<id>`), parented to the entity
root. Automatic instancing would change the scene graph (holder names, parenting, a model swap per
holder) that existing tests and the Feather defect fix rely on, so it is opt-in. A course seed
sets the flag.

## Behaviour

- One batch per model (`assetId`) or per look. Each batch is one `InstancedMesh` per mesh in the
  template, geometry cloned with the template transform baked in, material shared (never disposed
  here). `frustumCulled` is off, so a batch is one draw call wherever the child stands.
- Collecting calls `setPickupCollected` as before: the slot's matrix is set to zero scale, no
  rebuild, and the slot is skipped each frame. `setHidden(id, false)` shows it again.
- A model that loads replaces the stand-in template for its batch; slots and hidden state are
  kept. A model that fails keeps the stand-in, with a warning.
- Instances hover and turn together, held still under reduced motion.
- Unchanged: the pickup radius, the claim, focus, labels and beacons. The entity roots stay where
  the runtime put them; the engine never grades.

## Authoring a trail

`lai/apps/regions/trail_points.py` (pure data, used by Python seeds, which is where regions are
authored) returns evenly spaced positions: `arc_trail(start, end, apex_height, count)` for a jump
arc and `curve_trail(controls, count)` for a Catmull-Rom curve through the controls. Equal spacing
is by arc length, endpoints included, 2 to 64 points, rounded to millimetres.

## Tests

`instancedPickups.test.ts` (scene graph only), `instancedPickups.engine.test.ts` (60 pickups in
the region-play scene, on and off), `lai/apps/regions/tests/test_trail_points.py`.
