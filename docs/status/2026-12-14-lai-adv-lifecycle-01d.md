# LAI-ADV-LIFECYCLE-01d: lifecycle integration, regression and architecture review

- P0, parent card 6ASLHv4W; this card gANuBywA. LAI-15 (Agent 4). Manager: the LAI 01-08 session.
- Branch: `test/LAI-ADV-LIFECYCLE-01d`, in the `lai15-lifecycle` worktree. Baseline: main `dfdbbb4c`.
- PR: #487 (draft). Integration candidate: #491, `integration/adv-lifecycle-rc` (DO NOT MERGE).
- Gate reached: Development Complete for the tests and the review. Not Owner Accepted, and not
  merged. #487 merges only together with #490 or after it: its tests call #490's entry routes and seed.

## What this adds

| File                                                             | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lai/apps/game_sessions/tests/test_adv_lifecycle_protection.py`  | 6 data-layer tests that hold on main too. Play Again keeps the first completion, its actions and evidence, and pays nothing twice. A set-aside (ABANDONED) attempt keeps its evidence, stories and actions. The bridge world change is recorded once after a restart. A duplicate start keeps one open attempt. Attempts never cross children. A guard fails if production code deletes an AdventureSession (except a parent's erasure), because deleting cascades to SkillEvidence, StoryArtifact, AdventureAction, ChallengeAttempt and PuzzleAttempt. |
| `lai/apps/game_sessions/tests/test_adv_lifecycle_integration.py` | 12 HTTP tests against entry contract v1 (#490): first entry; leave and return, then Continue; Go Back changes nothing; Start Over sets the attempt aside; repeated and stale Start Over; duplicate start; Play Again keeps history, pays once and never lowers mastery; an unfinished replay; legacy completions read as COMPLETED; child and family isolation; signed out.                                                                                                                                                                              |
| `react/src/test/adventureSessionRoutes.guard.test.ts`            | A new adventure or entry route inherits the lifecycle. Each route that opens a session is spelled only in its API module, and only the shared hook builds a step-runner API. This complements #489's call-site guard.                                                                                                                                                                                                                                                                                                                                    |
| `react/e2e/acceptance/adventure-lifecycle.spec.ts`               | Browser LC-01 to LC-15 on desktop and tablet: first entry, leave and return, Continue, Start Over with cancel and double tap, Go Back, Play Again, unfinished replay, refresh, Back and Forward, second device (stale-session notice), expired sign-in, network drop while a checkpoint saves, sibling isolation, mended bridge and rewards intact, dialog accessibility.                                                                                                                                                                                |
| `react/e2e/acceptance/br-fix-harbor-bridge.spec.ts`              | Updated for the entry dialog: a finished adventure now asks Play Again or Go Back (BR-FIX-09), and a half-played one asks before continuing (BR-FIX-05/07).                                                                                                                                                                                                                                                                                                                                                                                              |
| `tests/e2e/django_server.py`                                     | The acceptance Django server runs `seed_adventure_entry_speech_lines`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Coverage audit

There are 29 step adventures and 17 entry code paths, posted on gANuBywA. It was done independently, then compared
with LAI-12's list. The one gap was StoryPage: 12 chapter adventures, and the only route to the butterfly
chapters. LAI-12 gated it.

## Results

| Check                                                                                        | Where                                         | Result                                                                                                                         |
| -------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Lifecycle and protection tests, tenant isolation, #490's lifecycle and speech tests, by path | local, `POSTGRES_DB=lai_lai15`, RC `ce586771` | 80 passed                                                                                                                      |
| `adventure-lifecycle.spec.ts` and `br-fix-harbor-bridge.spec.ts`, strict                     | local acceptance harness, RC `cf89bc65`       | 24 passed (desktop and tablet)                                                                                                 |
| Full GitHub CI on the RC                                                                     | run 49359146437, `cf89bc65`                   | all green. Python 12,543 passed / 65 skipped; React 720 files / 8,282 tests; game engine 93 / 1,197; e2e 7 passed / 11 skipped |

The CI `e2e` job does not run `react/e2e/acceptance`, so the browser results above come from the local
harness only.

## Findings raised and fixed during integration

1. A Start Over that deleted the attempt would cascade-delete mastery evidence and stories. #490 sets
   it aside (ABANDONED) instead, and the guard pins that.
2. #489 parsed an older entry body, so every gated adventure stopped at "Try again" in the browser.
   Fixed to #490's shape.
3. Region launch points still opened a session before the gate. Now they only check (`validateOnly`).
4. The entry dialog asked for speech lines nobody seeded (a 404 and a console error on every dialog, and
   no narration for Sprouts). #490 now seeds dashed ids, #489 matches them, and the harness seeds them.
5. A stale Continue from a second device silently played the fresh attempt. Continue now sends
   `sessionId`: a stale one gets 409 and the "changed in another place" notice.
6. RC CI caught a tenant-isolation breach in #490's child lock, lint errors in #489, and a flaky focus
   test in #489. All are fixed.

## Open for the owner and manager

- Owner steps: running migration 0011; `seed_speech_voices` and `seed_adventure_entry_speech_lines` in
  any deployed environment; whether to turn on `LAI_LIFECYCLE_START_BACKSTOP` after #489 merges.
- Product decisions:
  - the Writing Room (it creates its record only on save);
  - Play Again at the Clockwork lighthouse once fixed;
  - the lifecycle for region free play;
  - place checkpoints in published regions (X9DxI47t).
- Non-blocking follow-ups:
  - #490 offers Start Over when `mayStartNew` is false;
  - #489 shows a 403 as "Try again";
  - #488 does not dispose checkpoint savers on sign-out.
