## LAI-04 LAI-ENV-05: Asset Library sprites and decals (2026-12-04, `feature/LAI-ENV-05-sprites-decals`, stacked on #227)

Status: Development Complete. Merged to `main` in #232 through #236 (`10ad018c`, 2026-12-04); not owner-accepted. Trello #277, ADR-074. Doc:
[environment-sprites-decals.md](../engineering/game-engine/environment-sprites-decals.md).

- **Code:**
  - `runtime/visual/envSprites.ts`: instanced sprite and decal batches, billboards, sheets,
    reduced motion, LOW thinning, decorative-only meshes.
  - `EnvMaterialLibrary.image(id, roles)`: the same loader and cache as LAI-ENV-04.
  - Scenery kinds `SPRITES` and `DECALS`, with their validation and region-layout parse.
  - Engine wiring: one library per scene, with batches freed on dispose.
- **Compatibility:** opt-in; no shipped scene uses the new kinds. No collider is added, and the
  meshes are never raycast.
- **Tests:**
  - 12 unit tests;
  - 4 engine tests;
  - 2 layout tests and 1 validation test.
  - Typecheck passes.
- **Not run:** a browser check with real images (merge readiness, with LAI 05, on the
  environmental integration branch).
- **Depends on:** #227.
