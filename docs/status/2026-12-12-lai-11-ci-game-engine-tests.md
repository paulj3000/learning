## LAI-11 CI: run the game engine unit tests (2026-12-12, `ci/LAI-11-game-engine-unit-tests`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Requested by the LAI 09 to 16 manager on behalf of LAI-12. Root `npm run test` runs only the React
workspace, so the shared engine's own Vitest suite (`game/vitest.config.ts`, every
`game/src/**/*.test.ts`) did not run in CI.

- **Change:** one step in the `checks` job of `.github/workflows/ci.yml`, after "Unit tests":
  `npm run test -w @lai/game-engine`. The whole engine suite runs, navigation included, so a
  separate per-folder step (such as LAI-12's navigation step, if it lands) is redundant and can be
  dropped by whichever PR merges second.
- **Docs:** `docs/TESTING_STRATEGY.md`, "Continuous integration", lists the new step.
- **Local evidence (main `8c888709`, Node 26.14.0):** 74 files, 963 passed, 1 failed. The failure,
  `src/camera/cameraPreference.test.ts` "works with the browser's own storage", is local only:
  Node 25+ ships its own `localStorage` global, which shadows jsdom's and is undefined without
  `--localstorage-file`. With `NODE_OPTIONS=--no-webstorage` the file passes (6/6). CI pins Node 22,
  where Node's web storage is off by default. The PR's CI run is the confirmation.
- **Cost:** the suite takes about 2 seconds.
- **Follow-up (not in this PR):** make the camera-preference test independent of the Node version,
  so it also passes on Node 25 and later.
- No runtime code, dependency or engine interface changed. No AWS.

## Update: one engine step after #302

Main gained #302 (NAV-ENGINE-01), which added a navigation-only step
(`npm run test -w @lai/game-engine -- src/navigation`). After merging main, this branch replaces
that step with the full-suite step, so CI has one engine step and the navigation tests still run.
`docs/engineering/navigation/graph-validation.md` ("In CI") is updated to match.
