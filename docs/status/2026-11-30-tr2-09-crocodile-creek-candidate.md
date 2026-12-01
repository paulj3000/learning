## LAI 05 TR2-09: Crocodile Creek integration candidate (2026-11-30, `integration/tr2-creek-assembly`, `main` `d17b530f`)

Status: Integration candidate. Not merged, not owner-accepted. Every check below is developer
verification; owner acceptance of the creek (the 5 to 10 minute play-through) is a separate gate.

- **Candidate:** `integration/tr2-creek-assembly` from `main` `d17b530f`, Creek layout v7. Merged
  with `--no-ff` in dependency order; every source PR's CI is green at the merged head (Django
  jobs that failed on the CI infrastructure error "Install host tools: HTTP Error 618
  jwt:expired" were re-run, and passed).
  1. Engine (LAI 04):
     - #164 `15b1da1d`, #167 `0e9a31e2`, #181 `38caf803`, #183 `d2ca3518`, #188 `319b8bb7`;
     - then #185 `fdf209db`, #192 `2e61927b`, #189 `950842fa`.
  2. Learning (LAI 06): #186 `08adc0a7`.
  3. Assets (LAI 07): #178 `dace57f5`.
  4. Creek (LAI 01): #166 `661338d5`, #184 `493e06a5`, #190 `c3dab170`, #191 `b6587213`,
     #193 `f93cb763`.
  5. Browser acceptance spec (LAI 05): `integration/tr2-crocodile-creek-completion` `01e372e2`,
     extended in `9e4615ed`.
  6. Defect fixes found by the browser run (LAI 01):
     - #195 `ce07dcea`: the creek's "Go back to Treasure Cove" opens the cove, not the harbor
       (GitHub #194);
     - #196 `40312e31`: the "Not quite" line stays when a wrong option is reopened. This also
       changes two Treasure Cove puzzles (owner decision, recommended);
     - the creek stack again at #166 `f96439ca`, #184 `76125a97`, #190 `5ff50876`,
       #191 `1a3e5e9b`, #193 `539e7ee5`: the doubloon count no longer covers the desktop View
       button (GitHub #197); a ravine checkpoint for the log lane; walls drawn as boxes the size of
       their colliders; one landed answer at a time on the pads (a bounce race). Creek v7.
- **Conflicts:** each was resolved by keeping both sides.
  - Engine: #164 with #167 (`345cfb55`), #167 with #181 (`f520d9eb`), #185 with #164, #167 and
    #188 (`9f182a0b`, a closing brace added). LAI 04 reviewed all three.
  - Creek: #195 with v6 (`crocodile_creek_layout.py`: the cove id and v6; both tests kept);
    #190's box walls with #191's coconut and nest stand-ins; #191's v7 notes with the sound
    section in `docs/regions/crocodile-creek.md`. The scene JSON equals #193's plus #195's
    `altNavRegionId` line.
- **Tests on the v7 candidate:**
  - Typecheck; ruff check and format (whole repository); Prettier (`react/src`, `react/e2e`,
    `docs`): pass.
  - Vitest, region play, the region-play extension and the engine runtime: 1971 passed.
  - Django on PostgreSQL 18, `lai/apps/regions`: 984 passed.
  - Browser (Playwright, swiftshader WebGL, isolated `lai_e2e` database, seeded test parents
    only), `crocodile-creek.spec.ts`, desktop and tablet: 33 passed, 4 fixme, 0 failed. See the
    acceptance checklist below.
- **Tests on the earlier v6 candidate `3d6cf474`** (before the defect fixes):
  - Typecheck, lint, Prettier, ruff, docs check and the production build: pass.
  - Engine (`npm run test:engine`): 911 passed.
  - Vitest, the full suite: 6867 of 6868. The one failure was the Pirate's Leap walking test,
    which timed out at 5035 ms of 5000 ms with the test gate reporting timer stalls; it passed
    2 of 2 twice on the candidate and once on `main`. No merged PR touches Pirate's Leap.
  - Django, `assets`, `audio`, `regions`, `game_sessions`, `progression`, `scoring`: 3476
    passed. `makemigrations --check`: no changes.
- **Baseline on `main` `d17b530f`:** Django, every app: 6010 passed, 3 skipped. `tests/deploy`:
  300 passed, 6 skipped, including #160's pruning tests (`test_native_release.py:624`,
  `test_release_scripts.py:528`).
- **Browser acceptance, what passes** (desktop and tablet unless marked):
  - Realm Explorer launch of Treasure Rush; scene start with no console errors; the exit link to
    Treasure Cove and Leave island; keys walk and jump; full screen; the camera View control; a
    375 px phone.
  - A real jump onto a number stone; landing order wrong then right (LAND); a straight-down
    standing-jump landing commits (GitHub #128, fixed by #167).
  - Water recovery with nothing lost; splash returns to the latest checkpoint, and a reload
    resumes there.
  - L1 posts, L2 pads, L3 bells by the action button; one Pearl; reload keeps it; replay is
    practice.
  - L2 pads by BOUNCE and L3 bells by BUMP; the chest opens; one Pearl.
  - Doubloons: picked up by touch, "Doubloons: N of 20", kept across a reload, never granted
    twice.
  - Crates by stomp and by the action key; crate C4 hides the tunnel; the cavern opens and its
    door holds before L2; walls and gates drawn where they collide.
  - The Bouncing Coconut (higher jump), the high nest; the log lane's warning before it rolls and
    the recovery.
  - The platforming setting through the API: a Relaxed child's landing commits later than a
    Challenge child's (time-based).
- **Browser acceptance, not run (fixme):** the cove-to-creek trail portal (owner decision, cove
  v11); a mid-air key release onto a stone (cannot be driven reliably by the test); Relaxed
  resting the logs (not in this candidate); choosing Relaxed or Challenge in the app (no UI,
  GitHub #187).
- **Matched comparison with `main`:** `treasure-rush.spec.ts` fails at the pedestal step and
  `realm-explorer.spec.ts` stops at its first test, identically on `main` and the candidate
  (GitHub #198, owner MVP QA, not TR2).
- **Checked and closed:** the bank splash at z 11.4 does not reproduce. A child standing at
  z 11.4 or 11.2 stays dry; the water starts at z 11.0, as designed.
- **Known gaps:** the cove portal (owner, cove v11); no setting UI (#187); the Relaxed log rest
  (after #192 reaches `main`); crate, power-up and log cues; the TR2-07 shared publication (owner);
  a running jump overshoots the stones (controller tuning, LAI 04, after the gate).
- No live AWS calls and no deployment.
