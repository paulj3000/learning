## LAI-12 LAI-JMP-05: Education-Driven Platforming Challenges, reconciliation (Trello #113; 2026-12-05, `feature/lai-12-game-engine-activities` at `21569647`, read against `origin/main` `3edea646`)

Status: Reconciled, docs only. No code changed. The ticket's acceptance is met on `main` by the
Treasure Rush 2.0 work that already took over #113: the TR2-06 gameplay submission contract (#135)
and Crocodile Creek (#136, #128). Two parts of the original list are not authored yet: spelling,
and colour as an answer cue. Both are content that needs the owner's approval, so they are listed
under Remaining and not built here. ADR-076 and ADR-077 are still Proposed. Not merged. Not
owner-accepted.

- **Earlier work found:** `docs/TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md` section 4 records #113 as
  "Fulfilled by the gameplay submission contract (#135)". The work is on `main`:
  - `936b1422` TR2 ER-01: the opt-in `gameplay.targets` capability
    (`game/src/components/targetCommits.ts`). It emits `PlayerLandedOn` after a dwell, plus
    `PlayerBouncedFrom` and `PlayerBumpedHead`. A carried arrival, a respawn or a mid-air brush
    emits no commit.
  - `5d37fc4e` TR2-06: `commitMethod` on the solve API, stored as analytics only
    (`game_sessions` migration 0009, `serializers.py`, `play.py`). Grading is unchanged (ADR-076).
  - `7efb36d6` and `c1a5ee24`: Crocodile Creek's three challenges, and number stones that are
    answered by landing on them. Later Creek versions (v3) added the pad drums (BOUNCE) and the bell
    coconuts (BUMP).
  - `react/src/features/region-play/gameplayCommits.ts` and `AreaPuzzleLayer.tsx`: a commit makes
    the same choice as the action button on that target. Nothing is graded on the client.

  No open branch carries newer JMP-05 work. Nothing was duplicated or restarted.
- **Original scope against `main`:**

  | Ticket requirement | On `main` | Evidence |
  |---|---|---|
  | Reusable platform interactions | One engine capability plus one client mapping, for any `CHOOSE_ANSWER` or `ORDER_SEQUENCE` puzzle in any region scene | `targetCommits.test.ts`, `gameplayCommits.test.ts` |
  | Colour and shape recognition | Shape patterns (star/moon, circle/square, heart/star) on the pads. Every option also has a symbol, so a Sprout never depends on reading or colour (the accessibility rule in `crocodile_creek_content.py`) | `test_crocodile_creek_content.py` |
  | Counting, skip-counting, multiplication | Number stones and grotto bells: `counting-sets`, `comparing-and-ordering-numbers`, `patterns` (count by 2, 5, 10), `multiplication-facts` (3 and 4 times tables, Explorer) | `test_crocodile_creek_learning.py` |
  | Logic | Pattern rules ("find the rule from the first two numbers") and size ordering (`comparing-lengths`). There is no separate logic template | as above |
  | Spelling | Not authored. `ORDER_SEQUENCE` can take letter items with no code change, through Django authoring | Remaining 1 |
  | Difficulty and content from Django authoring | Seeded first revisions (ADR-047). Staff edit them in Admin, and a re-seed never overwrites an edit. Variants are per age band | `crocodile_creek_content.py` docstring; authoring tests |
  | Correct jumps unlock progress | A full commit sequence is graded on the server. A solved puzzle unlocks the next one (`requiresChangeKeys`), and the chest opens after the last | `test_crocodile_creek_learning.py`, `test_gameplay_submissions.py` |
  | Friendly guidance and retry on mistakes | A wrong answer shows its explanation and allows a retry. Each band has 2 hints, offered after a set number of wrong tries. A fall is movement, never a wrong answer (learning design section 2). Practice again records nothing twice | `areaPuzzleHints.test.ts`, `areaPuzzleChoice.test.ts`; `scoring/engine_events.py` |
  | Never force arithmetic when leaving a Realm | The back link comes only from the scene's copy. It has no gate field, and `ThreeLocationWorldView` always renders it. The Creek manifest is built with every puzzle unsolved and the chest puzzle-locked, and it still links back to Treasure Cove. The castle has its own guard | `crocodileCreekRegion.test.ts` ("goes back to Treasure Cove"), `treasureCoveView.test.tsx` (exit on the stage), `castleExitsNoArithmetic.test.ts` |
  | At least 3 age-banded templates | Three: LAND (stones), BOUNCE (pads), BUMP (bells). Each has Sprout, Pathfinder and Explorer variants (3, 4 or 5 targets, several variants per band) | `test_crocodile_creek_content.py` |
  | Accessible, non-speed alternatives | The action button answers every target (the `ACTION` route), and every commit method earns exactly what the button earns. No timers or deadlines. The dwell time follows the parent's platforming setting (Relaxed 0.8 s), never the age band (ADR-077) | `test_crocodile_creek_learning.py::test_every_commit_method_earns_exactly_what_the_action_button_earns` |
  | Progress preservation | Leaving and returning keeps every step. Creek play leaves Treasure Cove progress unchanged | `test_treasure_cove_stages.py::test_progress_survives_leaving_and_coming_back`, `test_crocodile_creek_learning.py::test_creek_play_leaves_treasure_cove_progress_unchanged`, `test_realm_entry.py` |

- **Gaps found and not fixed here:** spelling and colour-as-answer content (Remaining 1 and 2).
  Both are new child-facing copy for owner-approved Creek content. They would also change
  `crocodile_creek_scene.json` and the golden content digest. This worktree is 56 commits behind
  `origin/main`, and `crocodile_creek_content.py` differs there by 146 lines, so an edit here would
  conflict. No code gap was found in the allowed paths.
- **Checks run** (worktree `21569647`; the evidence files are identical on `origin/main`, except the
  Creek content and scene, which gained replay variants there):
  - `python -m pytest -q apps/game_sessions/tests/test_gameplay_submissions.py apps/regions/tests/test_crocodile_creek_learning.py apps/regions/tests/test_crocodile_creek_content.py apps/game_sessions/tests/test_treasure_cove_stages.py apps/regions/tests/test_realm_entry.py`
    (from `lai/`, PostgreSQL): 126 passed.
  - `npx vitest run src/features/region-play/gameplayCommits.test.ts src/features/region-play/crocodileCreekRegion.test.ts src/features/region-play/regionManifest.test.ts src/features/region-play/treasureCoveView.test.tsx src/features/island-map/three/castleExitsNoArithmetic.test.ts`
    (from `react/`): 5 files, 66 passed.
  - `npx vitest run src/components/targetCommits.test.ts src/components/registration.test.ts`
    (from `game/`): 2 files, 25 passed.
  - Running these Vitest suites from the repository root fails with `ENOENT` on
    `../lai/apps/regions/crocodile_creek_scene.json`. That is a working-directory artifact, not a
    defect.
  - No browser, device, Playwright, AWS or deployment.
- **Remaining:**
  1. Spelling: LAI 01 drafts a letter-order variant set, for example a Pathfinder and Explorer
     `ORDER_SEQUENCE` of letters on the stones. The owner approves the copy, and it goes in through
     Django authoring or a reseed on current `main`.
  2. Colour: if the owner wants colour recognition, every colour option keeps a symbol or shape,
     so a Sprout or a colour-blind child never depends on colour alone.
  3. Owner decisions on ADR-076 and ADR-077 (both Proposed), and owner playthrough QA of the Creek
     (`docs/status/LAI18_OWNER_QA_CHECKLIST.md` on `origin/main`).
  4. LAI 05 re-runs the checks above on the integration candidate.
