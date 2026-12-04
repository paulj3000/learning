## LAI-04 LAI-ENV-04: Asset Library materials and surface textures (2026-12-04, `feature/LAI-ENV-04-env-materials`, from `main` 85eb24d8)

Status: Development Complete. Merged to `main` in #227 through #236 (`10ad018c`, 2026-12-04); not owner-accepted. Trello #276, ADR-074, contract
`env-assets/1`. Doc: [environment-materials.md](../engineering/game-engine/environment-materials.md).

- **Code:**
  - `assets/envAssets.ts`: the env-assets/1 parser.
  - `api/assets/djangoAssetResolver.ts`: `render` passthrough and `resolveEnvMaterial`.
  - `assets/mediaAssets.ts`: colour space and wrap per profile; `loadImageEntry` cached by image
    key.
  - `runtime/visual/envMaterials.ts`: the builder, its caching, the quality tiers and disposal.
  - `runtime/visual/metreUvs.ts`.
  - The opt-in `materialAssetId` on scenery `FLAT_PLANE`/`BOX` and on `MaterialPresetSpec`, with
    its validation and its region-layout parse.
  - Engine wiring (`LocationEngineAssets.envMaterials`), and region-play wiring
    (`regionAssets.ts`).
- **One registry:** everything resolves through `DjangoAssetResolver`. Nothing bundled has
  images, so source-controlled regions keep their colours until a resolver is wired for them.
- **Compatibility:** no shipped scene names `materialAssetId`, so nothing changes. A textured
  static box is drawn on its own mesh, not batched; untextured boxes batch as before. Collision is
  unchanged.
- **Tests:**
  - 21 new tests across the parser, the builder and metre UVs.
  - 3 new loader tests.
  - 5 new resolver tests.
  - 4 new engine tests.
  - 1 validation test and 2 layout tests.
  - Typecheck passes.
  - Focused regression: see the PR.
- **Not run:** a browser or WebGL check with real WebP files (merge readiness, with LAI 05), and
  the Treasure Rush reference (#279, LAI 01). The reference waits on the owner's art-direction
  decision.
- **Dependencies:** none for merge. LAI 07's #211 pilot images and #226 budgets are needed only
  for the reference scene.
