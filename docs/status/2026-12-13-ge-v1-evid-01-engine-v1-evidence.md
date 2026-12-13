# GE-V1-EVID-01: Game Engine v1.0 evidence

- **Owner:** LAI-11 (Game Engine core)
- **Branch:** `docs/GE-V1-EVID-01-engine-v1-evidence`, worktree `lai-11-ge-v1-evid`
- **Baseline:** main `66d91987`
- **Status:** Development Complete (draft PR, docs only); owner review pending. Not owner accepted.

## Scope

Engine Completion Directive (2026-12-13), items 2 and 3:

- New `docs/engineering/game-engine/engine-v1.0-evidence.md`, which gives:
  - the v1.0 capability list with its code, its test files and the counts that ran;
  - a version note: a 1.0.0 freeze would reject the eight `engineApi: '>=0.1.0 <1.0.0'` content
    definitions;
  - the public-contract reconciliation;
  - the merge order of the open engine PRs.
- `public-contracts.md` corrections (additive):
  - the Django intake is on `main`;
  - three engine-only presentation events are named;
  - catalogue rows for `gameplay.abilities`, `breakables`, `rollers` and `targets`;
  - SDK rows for `sdk/location.ts` and `sdk/semver.ts`;
  - the package entry points.
- README row.

No code changes. No realm migration (D-GE-4, OD-4).

## Tests run (2026-12-13)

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
and #408) and the review state of each. Every PR still merges cleanly onto `main` `fae774bd`; none
was re-merged.
