# npc-2-treasure.spec plays stage 1 of the five-stage cove (#198 follow-up)

Status: Development Complete (not integrated, not owner accepted).
Branch: `test/tr2-npc2-cove-stages` from `origin/main` (`d17b530f`). It merges #203
(`fix/tr2-area-touch-once`), which must reach `main` first. Requested by LAI 05; separate from
#205 so the NPC spec can be reviewed on its own.

## Cause of the failure

The test "accepting the quest, Pip reacting to answers, rewards exactly once" opened `cove-chest`
directly and waited for a counting challenge (`POST .../challenge/`). Since the five-stage
redesign (#102), that chest opens only as stage 1's reward and no challenge is issued, so the test
timed out on clean `main` after 3 minutes. The serial return-visit test after it was then skipped.
The same staleness as `treasure-rush.spec.ts` (#198 part 2, fixed by #205).

On clean `main` (`d17b530f`), desktop:
- npc-1-admin: 12 passed;
- npc-2-treasure: 6 passed, 1 failed (the quest test), 1 did not run (the return visit).

## Change (test only)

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

## Results (local, isolated `lai_e2e` PostgreSQL, swiftshader WebGL)

See the PR description for the run with #203 merged. oxlint and prettier are clean on both spec
files.
