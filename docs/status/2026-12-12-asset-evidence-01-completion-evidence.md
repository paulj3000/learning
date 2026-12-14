## ASSET-EVIDENCE-01: asset engine completion evidence (2026-12-12, `feature/ASSET-EVIDENCE-01-completion-evidence`)

**Status: Development Complete (docs only). Not owner acceptance.**

- Baseline `main` `7da07f8f`.
- Adds `docs/engineering/asset-engine-completion-evidence.md`. For each asset engine capability it gives:
  - the PR, its head and its merge commit;
  - the tests and their counts;
  - what is still missing;
  - what the owner needs to check.

  The capabilities are the registry, GLB loading, animation maps, validation, licensing, fallback, cache and dispose, preload, budgets, and TS and Django parity.
- Open PRs are listed as not delivered. Updated after #300 (`daa40cd3`), #350 (`48495717`) and #372 (`6588e06d`) merged; #381 and #390 stay open.
- Updated after #385 (`c21b82ce`) and #390 (`59c022bd`, head `ab45cda7`) merged. #390 is recorded as delivered, and #381's CI at `5acc0302` as passed. #395, #401 and #403 are listed as open drafts. `main` `59c022bd` was merged in.
- Every test count is either recorded in the PR at the time or comes from LAI-13's targeted re-run on `main` `7da07f8f`:
  - vitest by path: 15, 47, 3, 18, 32 and 14 passed, plus 224 for the whole assets folder and 5 for `game/src/assetUrls.test.ts`;
  - pytest with `POSTGRES_DB=lai_lai13`: 29, 293, 16, 39 and 36 passed;
  - 0 failures.
- Checks: `make docs-check`.
- Deferred: nothing applies (docs only).

### 2026-12-13 (Engine Completion Directive, items 3 and 6)

- `main` `66d91987` merged in (clean).
- New section 2.12: each guarantee re-verified on `main` `66d91987` in a clean worktree, with the test files named. Areas: loading and fallback, preload and unload, resource scopes, cache reference counts, GPU disposal, manifest and Django parity, collision metadata, animation compatibility, plus licence and quarantine. 0 failures:
  - vitest: 65, 23, 4 + 9, 32, 73 + 5, 11, 38 + 27;
  - pytest: 68, 33, 58, 60, 61.
- New `docs/assets/LICENCE-AUDIT-2026-12-13.md`: the read-only OD-7 re-audit of `main` `66d91987`, and of the eight open asset PRs merged locally. Section 2.5 links to it.
