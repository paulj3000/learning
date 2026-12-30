# NGE Owner QA baseline (2026-12-30)

- **Status:** Draft for the owner. **Nothing here is an acceptance.** Only the owner passes a step.
  Earlier gameplay QA (Treasure Cove, Crocodile Creek, child sign-in) is **not** NGE acceptance and
  is not counted here.
- **Owner:** project owner (passes steps). **Written by:** LAI-13 (2026-12-30), card NGE-00
  (NPrs5uVP), card #477.
- **Replaces:** the 20-step list in `docs/status/2026-12-17-nge-integrated-owner-qa-readiness.md`,
  which exists only on the branch `claude/happy-hopper-nfj7c3` and was written for the integration
  branch at `da9a5a19`, not for `main`.
- **Fits into:** Session D of `docs/qa/OWNER_QA_MASTER_2026-12-30.md`.

## 1. Which commit, and what to pull

- **Baseline SHA: `d0de17e4bac5bc9cedb4d9dc10a81d636db67301`** (`main`, merge of PR #603).
  GitHub CI on that commit passed all three jobs (Typecheck, lint, unit test, build; Python,
  Django, PostgreSQL; End-to-end tests). It contains NGE (#549, merge `8a27c1fd`), DS9 (#596),
  CAE with its flag off (#597), `seed_all` (#598) and the NGE flag-off pin (#595).
- **Why not the newest `main`.** When this was written, `main` was `1473b818` (merges #532, #604,
  #606 and #610 on top), and CI on those later commits had not finished, so none had three green
  jobs. The change from `d0de17e4` to `1473b818` is 29 files: `react/src` (portal destinations,
  the island-map runtime, child home, the avatar customiser, routes) and docs. **It touches no
  backend NGE code** (no file under `lai/apps/education`, `game_sessions`, `regions`, `quests`,
  `npcs` or `progression`). If you would rather test the newest `main`, use the first later commit
  that shows three green jobs, write its SHA on every result, and read the later changes as
  unrelated to NGE. The Sprouts 3D Pirate Builder Bay entry (#604) is among them and is not NGE.
- **What you pull:** `git fetch origin` then check out `d0de17e4bac5bc9cedb4d9dc10a81d636db67301`
  in **a separate worktree of your own**, with **your own database**. Do not use the Owner QA
  checkout `f0b9f4a5` or its database, and no agent does. Write the SHA you actually checked out on
  every result: `git rev-parse HEAD`.
- **No new migration** is part of NGE. A fresh database is migrated by `seed_all`.

## 2. What changed since the 2026-12-17 list

1. **It runs on `main`.** NGE is merged; the integration branch is no longer the thing to test.
2. **`seed_all` replaces the manual setup.** It publishes Pip's 11 Treasure Cove stage puzzles
   (`publish_treasure_rush`), so the old optional "publish them in Django Admin" step is gone. On a
   fresh database I checked that Treasure Cove is PUBLISHED with 11 PUBLISHED puzzles.
3. **Flags cannot be set by an environment variable** except `LAI_WSE_ENABLED`. The other three
   (`LAI_ALE_ENABLED`, `LAI_EML_ENABLED`, `LAI_DAD_ENABLED`) are read with a `False` default and
   have no settings line, so enabling them needs a small settings file (section 4).
4. **The browser does not call every NGE engine.** The React client never calls the DAD route
   (`children/<id>/dad/next/`) on this commit, and no screen shows a DAD choice. The old steps 13
   and 16 ("the suggested next adventure") cannot be seen by playing, so they are marked
   **server-only** and rest on the automated tests in section 7. The client shows WSE (the visit
   choice dialog), and ALE only through the existing Clockwork Harbor lighthouse and the parent
   views.
5. **There is no parent screen for the adaptive setting.** The server has the setting
   (`LearningPreferences.adaptive_enabled`) and a route to change it, but no React page calls it.
   Step C1 turns it off with a Django shell command (section 5).
6. **DS9 and CAE are in this build.** Both are off or unused by the NGE steps. Do not mix their
   checks into these; CAE has its own session (E).

## 3. Setup (local only, your own checkout and database)

Everything below is local. No AWS call, no deploy. `seed_all` refuses unless `DEBUG` is on and the
database is on this machine.

1. Create your own empty PostgreSQL database (any name; keep it separate from your Owner QA one)
   and point `POSTGRES_DB` at it. Work in `lai/` with `config.settings.local`.
2. `python manage.py seed_all` (migrates, loads content, seeds and publishes the local regions).
   Run it again: every step should say `unchanged`.
3. `python manage.py seed_all --publish` so the NPC releases exist (Pip and the others). Read its
   output: it names any staff content the release also ships.
4. Create the families through the app: parent 1 with a **Pathfinder** child and a **sibling**
   child; parent 2 (a second sign-in) with one child, for the isolation step.
5. Start Django and the React app as you do for Owner QA. Sign in as parent 1.
6. Record `git rev-parse HEAD` and the date.

## 4. Turning the NGE flags on (and off again)

With nothing changed, **all four flags are off** and `LAI_AI_PROVIDER` is `fake` locally. That is
Pass A. For Pass B, add a small settings file **outside the repository** (it is not committed):

```python
# ~/nge-qa/nge_qa_settings.py
from config.settings.local import *  # noqa: F401,F403

LAI_ALE_ENABLED = True
LAI_WSE_ENABLED = True
LAI_EML_ENABLED = True
LAI_DAD_ENABLED = True
```

Start Django with that file, then restart it (flags are read at start):

```bash
cd lai
PYTHONPATH=~/nge-qa DJANGO_SETTINGS_MODULE=nge_qa_settings python manage.py runserver
```

To confirm the flags in the running configuration (no data is read or changed):

```bash
PYTHONPATH=~/nge-qa DJANGO_SETTINGS_MODULE=nge_qa_settings python manage.py shell -c "
from apps.education import ale
from apps.game_sessions import wse
from apps.quests.dad import flags
print('ALE', ale.enabled(), 'WSE', wse.enabled(), 'DAD', flags.dad_enabled(), 'DAD_AI', flags.ai_selection_enabled())"
```

On this commit I ran that against a seeded local database: with `config.settings.local` it prints
`ALE False WSE False DAD False DAD_AI False`; with the file above it prints
`ALE True WSE True DAD True DAD_AI False`. **Leave `LAI_DAD_AI_SELECTION_ENABLED` off**: it is a
separate flag for letting a model pick among the eligible adventures, and it stays an owner decision.
To go back to Pass A, restart Django without `DJANGO_SETTINGS_MODULE=nge_qa_settings`.

## 5. Helper commands used by two steps

- **Adaptive off for one child (step C1).** Replace `Pathfinder name` with that child's nickname.
  This writes one row in **your own** QA database only:

  ```bash
  python manage.py shell -c "
  from apps.users.models import ChildProfile
  from apps.education.models import LearningPreferences
  c = ChildProfile.objects.get(nickname='Pathfinder name')
  LearningPreferences.objects.update_or_create(child=c, defaults={'adaptive_enabled': False})"
  ```

  To turn it back on, use `defaults={'adaptive_enabled': True}`. On a scratch database I checked
  that this takes `ale.adaptive_enabled(child)` from `True` to `False`.
- **AI disabled (step C2).** Add `LAI_AI_PROVIDER = "disabled"` to the same settings file, restart,
  and remove it afterwards.

## 6. Steps

Record each step as PASS, FAIL or N/A with the SHA you ran. A FAIL is not fixed in the session; it
becomes a defect ticket, reported to LAI-13. **Expected results below come from the code and the
automated tests at the baseline SHA. I did not click through them in a browser for this document,
so a mismatch in wording is a note, not necessarily a defect.**

### Pass A: every NGE flag off

1. [ ] **Treasure Cove.** From Home open **Treasure Cove**, collect a treasure, open a chest, leave
   and come back. Expected: it plays exactly as on your earlier baseline, and **no** "Welcome back"
   choice dialog appears for the region visit (that dialog needs the WSE flag).
2. [ ] **An adventure entry.** Start and leave a regular adventure from Home. Expected: the existing
   entry dialog ("Welcome back to ...", Continue Adventure, Start Over, Go Back) behaves as before.
   It is not new in NGE.
3. [ ] **Clockwork Harbor lighthouse** (Pathfinder child). Expected: it opens the variant for the
   child's demonstrated skill, as before.
4. [ ] **DAD route is absent** (server-only). With the flag off, `children/<id>/dad/next/` answers 404
   as on the old `main`. Evidence: `apps/quests/tests/test_dad_route.py::test_flag_off_is_404_and_reads_nothing`
   and `test_m0_all_off_is_404_as_on_main` (section 7). You do not need to call it by hand.

### Pass B: ALE, WSE, EML and DAD on (section 4), fake AI

5. [ ] **Confirm the flags** with the shell command in section 4. Expected output
   `ALE True WSE True DAD True DAD_AI False`. Stop if not.
6. [ ] **Start.** Open Treasure Cove for the first time as the Pathfinder child. Expected: it starts
   with no choice dialog (nothing is saved yet).
7. [ ] **Continue.** Collect something, leave through the exit, come back. Expected: a "Welcome back"
   dialog offers **Continue Adventure**, **Start Over** and **Go Back**. Continue puts you where you
   left off.
8. [ ] **Checkpoint.** Reach a second authored checkpoint in the Cove (a spawn point the region
   authors), leave and return, choose Continue. Expected: you appear at that
   checkpoint, not at the entrance. A checkpoint that no longer exists falls back to the entrance
   and never crashes.
9. [ ] **Start Over.** Choose **Start Over**, then **Yes, start over** (the other choice is **No,
   keep my place**). Expected: a new visit at the entrance; opened chests, items, quests and stars
   are kept. If the child may not start a new run, **Start Over is not shown**, and the server
   refuses it.
10. [ ] **Play Again.** Finish Pip's Missing Treasure, then use **Play again**. Expected: a fresh
    run, with the replay note "You got it! No new treasure this time. Play again any time!" where
    the screen shows one; earlier rewards are kept and nothing is rewarded twice.
11. [ ] **World changes persist.** Expected: opened chests and solved puzzles stay solved after
    leaving, after Start Over and after Play Again.
12. [ ] **Mechanics (EML).** Play a chest challenge and one of Pip's stage puzzles. Expected: they
    play as today; the jump route and the panel route count the same; there is **no timer** and no
    countdown anywhere.
13. [ ] **Learning evidence (ALE).** As the parent open the child's dashboard and read **Learning Analytics
    for <nickname>** (the DS9 section). There is no separate learning-insights screen on this
    commit. Expected: the practised skills moved once
    per answer; no transcript or typed text appears.
14. [ ] **Never locked.** Expected: nothing the child could start is locked, hidden or refused
    because of ALE or DAD. They only inform; access stays on the existing unlock rules.
15. [ ] **Another device or sign-in.** Sign out and in, or open the child through child sign-in on
    another browser (local use only; production child sign-in stays off). Expected: the same
    progress.
16. [ ] **DAD selection** (server-only). Nothing on screen shows it. Evidence: `test_dad_route.py`
    and `test_dad_treasure_cove.py` (section 7). You may mark this **N/A, covered by automated
    tests**.

### Pass C: parental setting, AI off, isolation

17. [ ] **C1. Adaptive off for the Pathfinder only** (section 5 command). Expected: the Clockwork
    Harbor lighthouse gives the gentlest variant for the child's age band (fixed, not levelled by
    evidence); evidence is still kept and still shows in Learning Analytics; the sibling is
    unaffected. Turn it back on afterwards.
18. [ ] **C2. AI unavailable.** Add `LAI_AI_PROVIDER = "disabled"` (section 5), restart. Expected:
    nothing breaks; NPC hints and the director show authored text; selection is deterministic.
    Expected automated-test failures in this mode are explained in section 8.
19. [ ] **C3. Isolation.** Signed in as **parent 2**, open or paste a link to parent 1's child (the
    child's profile, a game link). Expected: not found or refused, everywhere. Server-only: parent
    2 requesting `children/<parent 1's child>/dad/next/` is 404
    (`test_another_familys_or_an_unknown_child_is_404`).
20. [ ] **Flags back off.** Restart without `nge_qa_settings`. Expected: Pass A behaviour returns
    (no visit dialog, DAD route 404).

## 7. Automated evidence at the baseline SHA

Run by LAI-13 on `d0de17e4` with the seeded test database of my own (not yours, not shared):

| Mode | Settings | Apps | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| M0 | All flags off (local test settings) | education, game_sessions, regions, quests, npcs, progression, users, analytics | 4,742 | 0 | 5 |
| M1 | ALE, WSE, EML, DAD on, fake AI | the same 8 apps | 4,741 | 1 | 5 |
| M3 | AI provider disabled | the same 8 apps | 4,677 | 65 | 5 |

- **The one M1 failure** is `game_sessions/tests/test_nge_flag_off_defaults.py::test_test_settings_do_not_turn_wse_on`,
  a test that asserts `LAI_WSE_ENABLED` is off. It fails by construction when the flag is on.
- **The 65 M3 failures** are the same 65 test ids as the known set (identical list), explained in
  section 8.
- Modes were run with a throwaway settings module; the test settings pin the fake AI provider and
  do not read these flags from the environment. The parental adaptive-off mode (M2) is a per-child
  setting and was not run as a suite; step C1 covers it by hand.

The route tests behind steps 4, 16 and 19:
`apps/quests/tests/test_dad_route.py` (19 tests, all passed on this commit) and
`apps/quests/tests/test_dad_treasure_cove.py`.

**Not run for this document:** GitHub CI beyond the three green jobs on `d0de17e4`, Playwright,
WebGL or any browser click-through, live AWS, a real tablet or phone. Those are what your steps
add.

## 8. Known, not NGE regressions

- **AI-disabled mode.** With `LAI_AI_PROVIDER = "disabled"`, 65 automated tests fail in the ALE,
  DAD and NPC suites: 50 assume the fake provider (they assert audit rows or `source == "AI"`) and
  15 are `test_dad_ai.py` tests that assert the model path ran. They fail identically before NGE
  or because the model is off by design. None is a production regression (classification by
  LAI-14, repeated by me on the ids). This does not affect step C2.
- **Pip's stage puzzles** are published locally by `seed_all`. In any deployed environment they
  are staff content and a release is the owner's decision.

## 9. What stays an owner decision

Enabling any NGE flag in any deployed environment; `LAI_DAD_AI_SELECTION_ENABLED`; the client
wiring and extra mechanics deferred after Owner QA (G1 checkpoint wiring, the five new EML graders,
the locked-objective option); the order of integrating the NPC stub adapters into real gameplay
(planned separately, flags stay off). Nothing in this document enables a flag outside your own
local run.

## 10. What this does not do

It records no acceptance, moves no card and marks no gate complete. It does not claim a browser
click-through; the expected results are from the code and tests at the baseline SHA.
