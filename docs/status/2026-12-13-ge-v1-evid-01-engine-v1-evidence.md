# GE-V1-EVID-01: Game Engine v1.0 evidence

- **Owner:** LAI-11 (Game Engine core)
- **Branch:** `docs/GE-V1-EVID-01-engine-v1-evidence`, worktree `lai-11-ge-v1-evid`
- **Baseline:** main `66d91987`; re-verified on main `8e62965e` (2026-12-14)
- **Status:** Development Complete (draft PR, docs only); owner review pending. Not owner accepted.

## Scope

Engine Completion Directive (2026-12-13), items 2 and 3:

- New `docs/engineering/game-engine/engine-v1.0-evidence.md`, which gives:
  - the v1.0 capability list with its code, its test files and the counts that ran;
  - a version note: a 1.0.0 freeze would reject the nine `engineApi: '>=0.1.0 <1.0.0'` content
    definitions;
  - the public-contract reconciliation;
  - the merge order and merge commits of the six engine PRs.
- `public-contracts.md` corrections (additive):
  - the Django intake is on `main`;
  - three engine-only presentation events are named;
  - catalogue rows for `gameplay.abilities`, `breakables`, `rollers` and `targets`;
  - SDK rows for `sdk/location.ts` and `sdk/semver.ts`;
  - the package entry points.
- README row.

No code changes. No realm migration (D-GE-4, OD-4).

## Tests run (2026-12-13, superseded by the 2026-12-14 runs below)

- `game/` (main plus #428's test rename): 28 targeted files, 405 passed.
- `react/` (main): `bridgeFallRecovery.engine` 2, `engineBridge` 16, `bridgeStabilization` 24,
  `useScoringClaims` 6, `piratesLeap.claims.engine` 7: 55 passed.
- Django (main, `POSTGRES_DB=lai_lai11 LAI_REQUIRE_POSTGRES=1`): `scoring/tests/test_engine_events.py`
  and `game_sessions/tests/test_gameplay_submissions.py`: 107 passed.
- #369, #315, #388 heads: zoneEvents 10, registration 6, mechanisms 13, aabbProvider 6,
  aabbProviderAdopt 8. All passed.
- `make docs-check`: see the PR.

## Deferred

Browser, WebGL, touch and per-band owner QA; performance measurement; the 1.0.0 freeze (owner decision).

## 2026-12-13: PR table refreshed

Section 4 now shows the heads after the review fixes (LAI-12 on #399; LAI-14 on #369, #306, #315
and #408) and the review state of each. Every PR still merged cleanly onto `main` `fae774bd` that day. Later, #306 and #315 each had
`main` merged in for the one-line capability-list conflict (see below).

## 2026-12-14: all six merged; re-verified on `main` `8e62965e`

LAI-14 requested changes at `e52f15ce`; all are fixed here.

- **Nine definitions, not eight.** `northPoleEngineDefinition.ts:154` also declares
  `'>=0.1.0 <1.0.0'`. A grep of `engineApi` on `main` finds those nine, plus `scaffold.ts` and the
  SDK test fixture.
- **Sections 1 to 3 and this file no longer describe open PRs.**
  - The register reference now says it was merged in #408, and notes the overlap with #410.
  - The "Where" column says Main for rows 7, 10 and 11.
  - The Gaps and contract paragraphs are rewritten for the merged state.
  - Section 4 says that #306 and #315 had `main` merged in.
- **Counts re-taken on `main` `8e62965e`:**
  - `game/`: 32 files, 447 passed (`zoneEvents.test.ts` 12, `mechanisms.test.ts` 16, after the
    review fixes);
  - `react/`: 5 files, 55 passed;
  - Django (`POSTGRES_DB=lai_lai11 LAI_REQUIRE_POSTGRES=1`): 2 files, 107 passed.
