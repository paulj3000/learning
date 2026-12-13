## LAI-14: cross-realm navigation test CI hook timeout (2026-12-12, `fix/LAI-14-crossrealm-hook-timeout`, from `main` `13c7e7f5`)

Status: Development Complete (draft PR, tests only). Not merged, not owner-accepted.

- **Problem:** `react/src/test/crossRealm/crossRealmNavigation.test.ts` built and validated every
  server realm in one `beforeAll`. It failed in CI (#300 @ `2974ba1f`) with "Hook timed out in
  10000ms". Validation is CPU-bound: locally about 3.5 s for all realms (North Pole about 0.9 s
  per band, the Heart 0.4 s), so a loaded runner exceeds the 10 s hook budget.
- **Fix:** no hook. Each realm is built and validated lazily in its own test
  (`<realm>: builds into a validator scene with both world states`, 60 s budget). The results are
  cached, and the cross-realm tests (allowlist, stale entries, spawn and checkpoint ground) read
  the cache with a 180 s budget, filling any gap themselves so a filtered run still works. The
  control tests that re-validate have a 60 s budget. `Promise.all` would not help, because the
  validator is synchronous. No assertion was removed or weakened. The old "builds every realm"
  test is now eight per-realm tests plus "checks every server realm".
- **Same pattern:** `checkpointRespawn.test.ts` builds only (about 20 ms in total). Its
  `beforeAll` now builds in parallel with an explicit 60 s budget.
- **Tests (three runs each):** navigation 16 passed, at 4.99 s, 4.98 s and 5.00 s (tests about
  4.1 s); checkpoint 12 passed, at 0.94 s, 0.88 s and 0.88 s. `src/test/crossRealm` 35 passed. A
  filtered run (`-t "documented allowlist"`) passed. `tsc -b` clean; oxlint and Prettier clean.
