# npc-2-treasure.spec plays stage 1 of the five-stage cove (#198 follow-up)

Status: Development Complete (not integrated, not owner accepted).
Branch: `test/tr2-npc2-cove-stages` from `origin/main` (`d17b530f`). It merges #203
(`fix/tr2-area-touch-once`), which must reach `main` first. Requested by LAI 05; separate from
#205 so the NPC spec can be reviewed on its own. It also fixes a `main` defect the updated spec
found (Pip silent after stage rewards, below).

## Cause of the failure

The test "accepting the quest, Pip reacting to answers, rewards exactly once" opened `cove-chest`
directly and waited for a counting challenge (`POST .../challenge/`). Since the five-stage
redesign (#102), that chest opens only as stage 1's reward and no challenge is issued, so the test
timed out on clean `main` after 3 minutes. The serial return-visit test after it was then skipped.
The same staleness as `treasure-rush.spec.ts` (#198 part 2, fixed by #205).

On clean `main` (`d17b530f`), desktop:
- npc-1-admin: 12 passed;
- npc-2-treasure: 6 passed, 1 failed (the quest test), 1 did not run (the return visit).

## Change 1: the spec plays stage 1

The quest test now plays stage 1 as a child does:
1. the three map pieces;
2. a wrong sign (Shipwreck Beach), graded wrong;
3. the grove sign, which opens the chest.

Every Pip check is kept:
- Pip never covers a stage panel.
- Pip reacts after the reward reveal, with a non-modal bubble.
- The counter reaches "Find Pip's treasures: 1 of 4".
- Rewards are given once: talking to Pip and touching the opened chest add nothing.

The test timeout is 300 s (stage 1 is longer than a single chest). The helpers come from
`e2e/acceptance/support/coveStages.ts`. That file is byte-identical to the copy in #205, so the two
PRs merge without a conflict.

## Why it depends on #203

Without #203, the right sign reopens the solved stage as an unrequested Practice panel once the
reward closes (the #203 defect on `main`), and the test fails there. The spec does not work around
that defect.

## Change 2: Pip reacts to stage puzzles again (product fix)

With the spec updated, Pip never reacted to the stage-1 treasure. Since #102 the cove's rewards
come from Area puzzles (`POST /puzzles/<id>/solve/`). Their grading reached the sounds and the
visit claims, but never the NPC host. `signalsFromPlay` only knew chest challenges, pickups and
talks, so the redesign silently dropped Pip's `on_treasure_found` and answer reactions.

- `npc-manager/dialogue/triggers.ts`: a new `puzzle` play outcome maps to the existing triggers
  (`on_correct_answer` or `on_incorrect_answer`, `on_treasure_found` when items were granted,
  `on_quest_complete`). Practice and an already-solved stage give nothing. No trigger, contract
  or server change.
- `RegionPlayCompanion.solveWithSound` passes each graded outcome to `notifyPlay`. The host
  already holds the line while a panel is open, so Pip speaks once the reward is closed and
  never covers a stage panel. This applies to every Area with managed NPCs (Firepeak and North
  Pole included), with the same rules.

## Results (local, isolated `lai_e2e` PostgreSQL, swiftshader WebGL, desktop)

- Before (clean `main` `d17b530f`): npc-1 12 passed; npc-2 6 passed, 1 failed, 1 did not run.
- With the spec only: blocked by the #203 Practice panel, then by Pip's silence.
- With everything: **20 passed** (npc-1 12, npc-2 8; the quest took 45 s).
- Vitest `npc-manager`, `regionPlay` and `region-play`: 1,152 tests, all pass. The NPC
  acceptance unit test timed out once at 5 s under the full parallel run and passes alone (the
  known host timer latency).
- `npm run typecheck`, oxlint and prettier are clean on the changed files.

Harness note: two runs failed on Postgres "too many clients" (100). The threaded e2e `runserver`
keeps its connections open, and a cove load fires dozens of parallel requests. The local
container was raised to 300 connections. No repository change; reported to LAI 05.

Deferred: tablet project; `treasure-rush.spec` with this branch and #205 together (LAI 05's
candidate run).
