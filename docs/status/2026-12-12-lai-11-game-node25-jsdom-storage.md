## LAI-11 engine tests: jsdom storage on Node 25+ (2026-12-12, `fix/LAI-11-game-node25-jsdom-storage`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

The engine counterpart of LAI-14's `react/src/test/setup.ts` fix (draft PR #360), requested by the
LAI 09 to 16 manager. Test-environment only.

- **Cause:** Node 25+ defines a global `localStorage` that is `undefined` without
  `--localstorage-file`; Vitest's jsdom environment does not overwrite it. On main `8c888709`, on
  Node v26.14.0, `game/src/camera/cameraPreference.test.ts` "works with the browser's own storage"
  failed (963 passed, 1 failed). CI pins Node 22 and was green.
- **Fix:** new `game/src/test/setup.ts`, wired as `setupFiles` in `game/vitest.config.ts`: when a
  jsdom test sees `localStorage` or `sessionStorage` as `undefined`, it defines them as getters onto
  jsdom's own window storage. Node-environment tests (no jsdom) and Node 22 are unaffected.
- **Tests (local, Node v26.14.0, no `NODE_OPTIONS`):** full engine suite 74 files, 964 passed.
  `tsc --noEmit -p game/tsconfig.json` clean.
- No app code, dependency, Node pin or CI change.
