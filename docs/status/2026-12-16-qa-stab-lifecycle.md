# QA-STAB-01: lifecycle regression, coverage and QA evidence (LAI-13 for LAI-15)

- Agent: LAI-13, standing in for LAI-15 (session offline). Manager: LAI 01-08.
- Cards: 6ASLHv4W, gANuBywA, X9DxI47t; Owner QA card GnCXrBzG (never moved or edited).
- Branch: `test/QA-STAB-01-lai13-lifecycle`, worktree `lai-13-asset-processing`, base main `5d1653fa`.
- Gate: Development Complete for a tests-only change. No production code changed.

## Re-audit of main `5d1653fa`

- Every client entry path reaches `AdventureEntryGate` (or `adventureEntryHref`), except the documented
  exemptions: co-op join and the Writing Room. The shared session hooks fail closed without a grant.
- Server: Start Over sets the attempt to ABANDONED (`ended_reason` START_OVER) and never deletes it;
  `requestId` idempotency; 409 `stale_session` / `stale_attempt`.
- `LAI_LIFECYCLE_START_BACKSTOP` defaults off: the legacy start routes still replay a finished
  adventure silently. Keep it off until the Writing Room is exempt (LAI-12, LAI-09).

## Guard mutant proof

A throwaway source file calling `resumeOrStartSession` and POSTing the step runner start route,
outside the allowlist, made both guards fail: `adventureEntryGate.guard.test.ts` and
`adventureSessionRoutes.guard.test.ts`, 3 of 17 failed. The file was removed at once (never
committed); with it gone, 17 passed.

## New tests: `lai/apps/game_sessions/tests/test_adv_lifecycle_gaps.py`

| Gap | Test |
|---|---|
| Start Over on COMPLETED_WITH_ACTIVE_REPLAY | keeps the first completion, `completionCount` 1, the state, and rewards; the replay is ABANDONED |
| Mastery after Start Over (only pinned after Play Again before) | SkillProgress unchanged |
| Rewards after a restart | with scoring on (development policy) and a reconcile after each phase: ledger, projection totals, items and world changes equal a sibling's one clean play; a guard asserts the clean play earned ledger entries and totals, so the comparison is never empty against empty (LAI-11 review) |
| Parent dashboard | scoring summary and learning insights unchanged by a Start Over, except `activity.sessionsStarted` +1 (a new attempt is counted as started; completions unchanged) |

## Checks (by path, `POSTGRES_DB=lai_lai13`)

| Check | Result |
|---|---|
| pytest: the new file and the three lifecycle files | 47 passed |
| Earlier, at `5d1653fa`: protection, integration, lifecycle, world-change audit, entry speech, tenant isolation | 86 passed |
| ruff format and check on the new file | clean |

## Open

- Owner: should `sessionsStarted` count a Start Over? It is pinned as current behaviour, not a defect.
- LAI-09's #487 nits (Start Over simulated by `.update` in the protection file; the line-based delete
  regex; pin 404 instead of (403, 404)) are not changed here: the new file uses the real route.
- GnCXrBzG step corrections: to follow as a card comment.
