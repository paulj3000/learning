## LAI-14 jsdom storage on Node 25+ (2026-12-12, `fix/LAI-14-node25-jsdom-storage`, from `8c888709`); Development Complete, NOT owner accepted

Test-environment-only fix, raised by the LAI 09–16 manager: on a workstation running Node 25 or
later, `ThreeLocationWorldView.test.tsx` failed 7 tests on unmodified main `8c888709` with
"TypeError: Cannot read properties of undefined (reading 'clear')", while CI (Node 22) was green.

- **Cause:** Node 25+ ships a global Web Storage. Without `--localstorage-file`, its
  `localStorage` getter returns `undefined`. Vitest's jsdom environment does not overwrite globals
  Node already defines, so `window.localStorage` was `undefined` in DOM tests. The workstation runs
  Node v26.14.0; `.github/workflows/ci.yml` pins Node 22, which has no global storage.
- **Fix:** `react/src/test/setup.ts`, in DOM tests only: when `localStorage` or `sessionStorage`
  is `undefined`, define it as a getter onto jsdom's own `window` storage (Vitest's `jsdom`
  global). On Node 22 both are already defined, so nothing changes in CI.
- **Tests (local Node v26.14.0, `--maxWorkers=2`):** the 5 test files that use
  `localStorage`/`sessionStorage` went from 7 failed and 73 passed to 80 passed.
  `ThreeLocationWorldView.test.tsx`: 34 passed. `npm run typecheck -w react` is clean.
- **Unchanged:** no app code, dependency, Node pin or CI change.
- **Deferred to merge readiness:** full suites, lint and format gates (LAI 05).
