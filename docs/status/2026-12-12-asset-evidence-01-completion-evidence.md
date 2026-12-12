## ASSET-EVIDENCE-01: asset engine completion evidence (2026-12-12, `feature/ASSET-EVIDENCE-01-completion-evidence`)

**Status: Development Complete (docs only). Not owner acceptance.**

- Baseline `main` `7da07f8f`.
- Adds `docs/engineering/asset-engine-completion-evidence.md`. For each asset engine capability it gives:
  - the PR, its head and its merge commit;
  - the tests and their counts;
  - what is still missing;
  - what the owner needs to check.

  The capabilities are the registry, GLB loading, animation maps, validation, licensing, fallback, cache and dispose, preload, budgets, and TS and Django parity.
- Open PRs (#300, #350, #372, #381) are listed as not delivered.
- Every test count is either recorded in the PR at the time or comes from LAI-13's targeted re-run on `main` `7da07f8f`:
  - vitest by path: 15, 47, 3, 18, 32 and 14 passed, plus 224 for the whole assets folder and 5 for `game/src/assetUrls.test.ts`;
  - pytest with `POSTGRES_DB=lai_lai13`: 29, 293, 16, 39 and 36 passed;
  - 0 failures.
- Checks: `make docs-check`.
- Deferred: nothing applies (docs only).
