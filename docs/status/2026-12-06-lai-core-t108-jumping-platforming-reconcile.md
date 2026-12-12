## LAI-11 LAI-CORE-T108 [Subproject] Jumping & Platforming Adventures: reconciliation (Trello #108; 2026-12-06, `feature/lai-11-game-engine-mechanics`)

Status: Reconciled, docs only. No code changed and nothing re-implemented. The subproject's
P0 slice (controller, platforms, checkpoints, input, cues, Pirate's Leap) is Development Complete
on `main` with owner QA pending. The parts still open are blocked by the card's own dependencies,
by owner decisions, or by paths this assignment does not cover. Not merged, not owner-accepted.

- **Baseline:** this worktree is at `21569647`. `main` is at `125d95dc`, 65 commits ahead. `main`
  was read with `git show` and `git grep` only; the branch was not changed or merged. In
  `125d95dc`, the platforming files that differ from this worktree are:
  - `game/src/input/pointerControls.ts` and its test (#278, gamepad jump release);
  - `pirates_leap_seed.py` and `pirates_leap_course.json` (#251, child copy);
  - `platformCopy.ts` (#208, the "How tricky?" copy);
  - the Creek and Cove stage content (#250, #251).
- **Dependencies (card's orchestrator block):**
  - **LAI-CORE-T287 (TR2-01):** Development Complete. PR #278 (reconcile, gamepad
    jump-release test) and #208 (ER-06 child control) are now merged on `main` (`9133b92f`,
    `2c8a5788`). It is not owner-Complete: owner feel QA (ER-05, ER-08), ADR-078 ratification, the
    running-jump overshoot choice and LAI 05's browser runs are still open. The LAI-18 audit
    (`docs/status/LAI18_DEVELOPMENT_COMPLETE_AUDIT.csv`, row 287) records that T287 "Blocks
    LAI-JMP-05, LAI-JMP-06, LAI-CORE-T108 (need Complete)".
  - **LAI-JMP-06 (platforming audio and accessibility):** Backlog
    (`docs/TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md`, row "LAI-JMP-06"). No branch or PR was found.
  - So the dependency gate for new T108 work is not met. Under the card's rule ("existing active
    or completed work must not be restarted"), this run records state and does not start new
    work.

### Scope against `main`

| Scope item | State on `main` | Evidence | Open |
|---|---|---|---|
| Shared controller and collision (LAI-JMP-01, ADR-063) | Development Complete, merged via #44 | `game/src/movement/firstPersonController*.test.ts`, `jumpConfiguration.test.ts` | Owner device QA; ADR-063 Proposed |
| Platform types (LAI-JMP-02, LAI-JMP-04, ADR-059) | Static, moving, plate, switch, zone, signal, world-state, appearing, vanishing, bounce and turntable platforms are merged | `platforms/platformSystem.test.ts`, `runtime/platforms.engine.test.ts`, `docs/PLATFORMING.md` | LAI-JMP-04 is Rework Required in the LAI-18 audit: a slow-sinking barrel kind is missing (STAND-vanish stands in). This needs code or an owner waiver. Tilting, seesaw, rope and rolling platforms need an unapproved physics dependency. |
| Checkpoint and respawn | Merged: course checkpoints, hazards, safe ground, no lives, no timer, rewards untouched | `platformSystem.test.ts`, `piratesLeap.engine.test.ts` ("a missed jump ... with no loss") | Owner QA |
| Mobile and gamepad input | Merged: touch Jump button, gamepad A/Cross, and jump cut on all three inputs (#278) | `game/src/input/gamepadInput.test.ts`; `pointerControls.test.ts` on `main` | Owner device QA; remap and one-switch mode are listed as future in the TR2 plan |
| Learning interactions | Pirate's Leap riddle drum and treasure chest (optional, never a gate); Castle pad answers (SC-JMP-03, SC-JMP-09); Creek stepping-stone landings (T284) | `test_pirates_leap.py`, `piratesLeap.claims.engine.test.ts`, `castlePlatformAnswers` | LAI-JMP-05 is Backlog. The TR2 plan says its gameplay-submission row is fulfilled by contract #135 but still marks that row NOT STARTED, while T284 is Development Complete. LAI 05 should reconcile that row. |
| Sound Manager cues | Merged: `sfx.platform.*` and `sfx.player.recover`, optional and silent when missing | `piratesLeap.engine.test.ts` ("audio parity"), `docs/PLATFORMING.md` | LAI-JMP-06 (Backlog, dependency) |
| Django Admin authoring | Tuning is staff-authored and validated on publish (`platformTuning`); layout is seed-owned | `lai/apps/regions/tests/test_platforming.py` | Layout authoring waits on the LAI-0805 decision; course builder LAI-JMP-14 and SC-JMP-19 are Backlog |
| 8 adventures | `main` has no list of eight adventures. Built so far: Pirate's Leap (Treasure Cove), Crocodile Creek stepping stones (TR2), and Castle pad answers in the existing five castle adventures (SC-JMP-09) | as above | The remaining adventures need owner-approved briefs. Castle SC-JMP-07 (was LAI-JMP-12) and SC-JMP-10 to 17 are Backlog awaiting owner curriculum approval. |
| Rollout: more Realms | Firepeak 2.0 and North Pole 2.0 design docs reference the shared controller | `docs/FIREPEAK_2_ENGINE_REQUIREMENTS.md`, `docs/NORTH_POLE_2_ENGINE_REQUIREMENTS.md` | Design only; not started |

### Card acceptance

- **Full platforming route on desktop and touch:** covered by engine tests only. A full run
  through the course, and every required place reached on foot, are tested in
  `piratesLeap.engine.test.ts` and `piratesLeap.walkingRoutes.engine.test.ts`. No owner
  walkthrough on desktop or mobile is recorded (LAI-18 audit, LAI-JMP-03).
- **Accessible, forgiving retries:** wide tops, waiting platforms, checkpoints, reduced motion, a
  walking alternative for every section, no timers and no lives (`docs/PIRATES_LEAP.md`,
  `docs/PLATFORMING.md`).
- **No mandatory arithmetic on Realm exit:**
  - Castle: tested by `castleExitsNoArithmetic.test.ts`.
  - Pirate's Leap: the riddle and chest are optional and the doc says no arithmetic is needed to
    leave. No test was found that checks the Treasure Cove exit specifically. That is a test gap
    for a future ticket with React paths; it was not addressed here.
- **Child safety and contracts preserved:**
  - Questions come from Django `ChallengeSpec` rows, not the engine.
  - Claims carry nothing graded or scored (`piratesLeap.claims.engine.test.ts`).
  - Rewards are one-time per child on the server.
  - Nothing in this run changes them.

### Checks run (worktree HEAD `21569647`, not `main` `125d95dc`)

- `npx vitest run game/src/movement/firstPersonController.jump.test.ts game/src/movement/firstPersonController.jumpCut.test.ts game/src/movement/jumpConfiguration.test.ts game/src/input/gamepadInput.test.ts`
  (repo root): 4 files, 81 tests passed.
- `npx vitest run src/features/island-map/three/platforms/platformSystem.test.ts src/features/island-map/three/runtime/platforms.engine.test.ts src/features/island-map/three/extensions/regionPlay/piratesLeap.engine.test.ts src/features/island-map/three/extensions/regionPlay/piratesLeap.walkingRoutes.engine.test.ts src/features/island-map/three/extensions/regionPlay/piratesLeap.claims.engine.test.ts src/features/island-map/three/castleExitsNoArithmetic.test.ts`
  (from `react/`): 6 files, 57 tests passed. The same command run from the repo root, even with
  `--root react`, fails 21 tests with ENOENT, because `react/src/test/playFixtures.ts` reads
  `../lai/...` relative to `process.cwd()`. That is a test-harness path issue, not a product
  defect.
- `python -m pytest -q lai/apps/regions/tests/test_platforming.py lai/apps/game_sessions/tests/test_pirates_leap.py`
  (PostgreSQL): 29 passed.
- No browser, device, Playwright or AWS checks.

### Remaining (for LAI 05 and the owner)

1. **Re-run on `main`:** run the suites above on `main` `125d95dc` or later. `pointerControls`,
   the Pirate's Leap seed and `platformCopy.ts` changed after this worktree's base.
2. **Owner QA:** owner walkthroughs on desktop and touch for LAI-JMP-01, 01a, 02 and 03. Then
   ratify the Proposed ADR-056, 059 and 063.
3. **Dependency close-out:** close T287 owner-side (ER-05, ER-08 feel QA; ADR-078) and schedule
   LAI-JMP-06. Both gate further T108 work.
4. **Owner decision on LAI-JMP-04:** waive the slow-sinking barrel, or authorize a sinking
   platform kind (code paths under `react/src/features/island-map/three/platforms`).
5. **Owner decision on adventure scope:** approve the briefs for the remaining adventures
   Built so far: Pirate's Leap, Crocodile Creek, and pads in the Castle's five existing
   adventures. Whether these count toward the card's 8 is the owner's call. Castle SC-JMP-07 and
   SC-JMP-10 to 17 are Backlog.
   Also decide LAI-0805 before any Django Admin layout authoring (LAI-JMP-14).
6. **Optional test gap:** a Treasure Cove "exit needs no arithmetic" test, mirroring
   `castleExitsNoArithmetic.test.ts` (needs React paths).
7. **LAI 05:** reconcile the stale "Gameplay submissions" row in
   `docs/TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md`; it is another agent's file, so it is not edited
   here.

No commit, PR, merge, deployment or Trello change was made.

### Integration review (LAI-17, 2026-12-07, on `main` `5c53ef9a`)

Corrections to the worker's record above, which was written against an older base:

- **LAI-JMP-05 and LAI-JMP-06 are owner-accepted and in Complete** (owner, 2026-12-07). The
  "Backlog" entries above for both are stale.
- **LAI-CORE-T287 (TR2-01) is still not Complete,** so the card's dependency gate for new T108 work
  remains unmet. The conclusion stands: no new T108 work until T287 closes.
- The remaining items (owner walkthroughs, ADR-056/059/063 ratification, the LAI-JMP-04 barrel
  decision, adventure scope, LAI-0805) are owner decisions. LAI-JMP-14 (the Django Admin course
  builder) was also returned BLOCKED on LAI-0805 on 2026-12-07.
