# QA-STAB-01 (LAI-11): lifecycle "never erased" over every child table (tests only)

Status: **Development Complete (tests only).** Not merged, not owner-accepted.
Cards:
- parent directive LAI-ADV-LIFECYCLE-01 (https://trello.com/c/6ASLHv4W);
- coordination QA-STAB-01 (https://trello.com/c/bwI55pUN).

LAI-11 took over the lifecycle QA when LAI-13 parked it.

**Setup**
- Baseline: `main` `5d1653fa`.
- Branch: `test/QA-STAB-01-lai11-lifecycle-never-erases`.
- Worktree: `lai-11-game-engine-mechanics`.
- Database: `lai_lai11` only.
- No production code changed.

## Why

The directive says a restart or a replay never erases:
- mastery and AI learning profiles;
- completion history;
- achievements;
- permanent world changes;
- unlocks;
- permanent rewards;
- parent dashboard history.

The existing lifecycle tests pin the tables those name directly:
- world changes;
- granted rules;
- inventory;
- the award ledger;
- skill evidence and progress;
- story artifacts;
- the place checkpoint, for Start Over.

The other child tables had no test:
- the AI learning profile (`LearningPreferences`);
- story progress;
- NPC friendships;
- quest progress;
- the progression projection;
- seasonal completions;
- every child-owned table added later.

A mutant that made **Play Again delete the child's story progress** passed all 33 existing
lifecycle tests.

## What is added

`lai/apps/game_sessions/tests/test_adv_lifecycle_never_erases.py`:
- **Snapshot.** It takes every `ChildOwnedModel` table for the child, all rows and values.
- **Real entry contract.** It drives `entry/start-over/` and `entry/play-again/` (ADR-085).
- **Two checks.** It asserts that:
  - no row of any child-owned table is deleted;
  - no row outside the attempt table (`AdventureSession`) is changed or added.
- **Scenarios:** Start Over of an unfinished replay; Play Again after a completion; Start Over of
  a first, unfinished attempt.
- **Non-vacuity.** The snapshot must hold rows in the named tables. The test seeds the AI
  learning profile, a story's progress, an NPC friendship and the place checkpoint.
- **New models are covered automatically.** A child table added later is checked as soon as it
  exists. One that a new attempt must write has to be added to `ATTEMPT_TABLES`, with its
  reason.

## Evidence (by path, `POSTGRES_DB=lai_lai11`)

**Runs**
- New file: 4 passed.
- With `test_adventure_lifecycle.py` and `test_adv_lifecycle_protection.py`: 35 passed.
- Ruff check and format: clean.

**Mutants in `lifecycle.py`** (both reverted, nothing committed):

| Mutant | New tests | Existing tests |
|---|---|---|
| Start Over clears `WorldState.last_checkpoint_id` | 2 fail | 1 fails |
| Play Again deletes `StoryProgress` | 2 fail | **0 fail** (the gap) |

## Lifecycle guard evidence (same takeover, nothing committed)

**Static bypasses.** Throwaway ungated source files, one bypass each:
- a hand-written classic session route;
- the step-runner start route;
- the launch-point start route;
- a hand-written entry route;
- `resumeOrStartSession`, called or passed as a value;
- an own step runner calling `.start`;
- `startLaunchPoint`;
- an entry `decide` outside the gate.

All 9 are caught by `adventureSessionRoutes.guard.test.ts` and/or
`adventureEntryGate.guard.test.ts`.

**Gate and runtime.**
- Removing `<AdventureEntryGate>` from `AdventurePage` fails the inline-gate test.
- Making `useDjangoAdventureSession` play without a grant fails 2 runtime tests.

**Owner QA steps.** The 14 steps on GnCXrBzG were checked against main `ec2c2198`. Corrections are
posted on the card, which was not moved.

## Deferred

The full suites, lint over the whole tree, and browser checks run at merge readiness.

## Revision after LAI-12's review (REQUEST CHANGES at `1ceb8eb4`)

LAI-12 found three child tables that are not `ChildOwnedModel`, so the first version skipped
them:
- `AdventureAction`, an attempt's answer history, reached through its session;
- `CoopParticipant`;
- `AIUsageCounter`.

A mutant deleting the child's `AdventureAction` rows passed all 4 tests.

**Fix.** The table list now comes from the model graph: every model with a foreign key to
`ChildProfile`, or one hop through a model that has one. That is 32 tables. A guard test pins
that the walk finds those three. `AdventureAction` must also hold rows, so the snapshot is not
vacuous.

**Re-run (by path, `lai_lai11`): 4 passed.** Mutants in `lifecycle.py`, all reverted:

| Mutant | New tests |
|---|---|
| LAI-12's: Play Again deletes `AdventureAction` | 1 fails (the only test that snapshots before Play Again) |
| Start Over clears the place checkpoint | 2 fail |
| Play Again deletes `StoryProgress` | 2 fail |

