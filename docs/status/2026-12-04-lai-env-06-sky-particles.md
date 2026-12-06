## LAI-04 LAI-ENV-06: Asset Library skies and particle images (2026-12-04, `feature/LAI-ENV-06-sky-particles`, stacked on #232)

Status: Development Complete for skies and particle images. Merged to `main` in #233 through #236 (`10ad018c`, 2026-12-04); not owner-accepted. Trello
#278, ADR-074. Doc: [environment-sky-particles.md](../engineering/game-engine/environment-sky-particles.md).

- **Code:**
  - `runtime/visual/envSky.ts`: equirectangular, cube strip and cube grid skies.
  - `motes.ts`: `useImage`, `riseSpeed` and `risenHeight`.
  - `environment.skyAssetId`, and on variants.
  - `MOTES.particleAssetId` and `riseSpeed`.
  - Django `scene.environment.skyAssetId` and `scene.layout.effects`.
  - Validation and engine wiring through the one env library.
- **Compatibility:** opt-in. The colour and plain points stay as fallbacks, the tier caps and
  reduced motion are unchanged, and no shipped scene uses the fields.
- **Tests:** 7 sky tests, 3 mote tests, 3 engine tests, 2 layout tests and 1 validation test.
  Typecheck passes.
- **Deferred, blocker:** terrain blending needs a blend-map role in `env-assets/1`. That is a
  contract change with LAI 07, then an owner decision.
- **Not run:** a browser check with a real sky image (merge readiness).
