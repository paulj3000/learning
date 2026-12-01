## LAI 05 TR2-09: Crocodile Creek integration candidate (2026-11-30, `integration/tr2-creek-assembly`, `main` `d17b530f`)

Status: Integration in progress. Not merged, not owner-accepted. The browser acceptance run on the
candidate is still to come.

- **Candidate:** `integration/tr2-creek-assembly` @ `3d6cf474`, from `main` `d17b530f`. Merged
  with `--no-ff` in dependency order. Every source PR's CI is green, except #193's Django job, which
  failed on a CI infrastructure error ("Install host tools: HTTP Error 618 jwt:expired") and was
  re-run.
  1. Engine (LAI 04):
     - #164 `15b1da1d`, #167 `0e9a31e2`, #181 `38caf803`, #183 `d2ca3518`, #188 `319b8bb7`;
     - then #185 `fdf209db`, #192 `2e61927b`, #189 `950842fa`.
  2. Learning (LAI 06): #186 `08adc0a7`.
  3. Assets (LAI 07): #178 `dace57f5`.
  4. Creek (LAI 01): #166 `661338d5`, #184 `493e06a5`, #190 `c3dab170`, #191 `b6587213`,
     #193 `f93cb763`.
- **Conflicts:** three merges conflicted. Each was resolved by keeping both sides, and LAI 04
  reviewed all three:
  - #164 with #167 (`345cfb55`): adjacent optional host hooks;
  - #167 with #181 (`f520d9eb`): the forwarded and relayed event lists, which do not overlap;
  - #185 with #164, #167 and #188 (`9f182a0b`): the hooks, both views, and a closing brace added.
- **Tests on `3d6cf474`:**
  - Typecheck, lint, Prettier on the whole repository, ruff check and format, docs check and the
    production build: pass.
  - Engine (`npm run test:engine`): 911 passed.
  - Vitest, the full suite: 6867 of 6868 passed. The one failure was
    `piratesLeap.walkingRoutes.engine.test.ts` "walks from the log landing round the dock pool to
    the far dock", which timed out at 5035 ms of 5000 ms. The test gate reported timer stalls. In a
    matched comparison that file passed 2 of 2, twice on the candidate and once on `main`. No merged
    PR touches Pirate's Leap.
  - Django on PostgreSQL 18, every app the candidate changes (`assets`, `audio`, `regions`) and the
    apps that depend on them (`game_sessions`, `progression`, `scoring`): 3476 passed.
    `makemigrations --check`: no changes.
- **Baseline on `main` `d17b530f`:**
  - Django on PostgreSQL 18, every app: 6010 passed, 3 skipped.
  - `tests/deploy`: 300 passed, 6 skipped. This includes #160's two pruning tests,
    `test_native_release.py:624` and `test_release_scripts.py:528`.
- **Known gaps:**
  - Browser acceptance on the candidate has not run yet.
  - The cove-to-creek portal is not built: the owner's cove v11 decision.
  - There is no UI for the platforming setting (#187).
  - The Relaxed log rest is a LAI 01 follow-up, after #192 reaches `main`.
  - Crate, power-up and log cues are a follow-up.
  - The TR2-07 shared publication needs the owner.
- Fixed on the candidate, not on `main`: a straight-down landing on a number stone did not commit
  on `main` (GitHub #128); #167 fixes it.
- No live AWS calls and no deployment.
