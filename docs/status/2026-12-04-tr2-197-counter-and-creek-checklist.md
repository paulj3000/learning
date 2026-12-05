# #197 counter guard and the Creek owner checklist on `main`

Status: Development Complete (not merged, not owner accepted).
Branch: `test/tr2-197-counter-pointer` from `origin/main` (`bc37052f`). Test and docs only.
Agent: LAI 01. Trello: TR2-02 (#288). GitHub: #197.

## #197: the doubloon counter over the camera View button

The fix has been on `main` since 2026-12-04: #184 (`e3009680`), merged through #223 (`b3e178f9`). On the stage
the count sits in the Backpack's row, so the control column keeps Treasure Cove's three rows and
never reaches the View button. `.stageDoubloonCount` sets `pointer-events: none`, because the count is a
status, not a control.

The test on `main` checked only the row. This change adds:
- in the existing test, the counter has the stage class and is not inside a button;
- a new test that reads `RegionPlayPanels.module.css` and requires `.stageDoubloonCount` to have
  `pointer-events: none` and no `position` (it flows in the row and is never laid over the column).

The new test fails when `pointer-events` is changed to `auto` and passes on `main`. No runtime
code changes.

## Owner checklist

`docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md` is updated for `main`:
- the status;
- the setup commands;
- the creek address (there is no cove portal yet);
- what to expect: stand-ins, silent audio, and the setting only in Django Admin;
- the items that are **Not on `main`**: Pip at the trailhead, the cove portal, the app setting UI
  (#187), and Relaxed resting the logs.

No box is ticked.

## Verification on `main` `bc37052f` (by path)

- Django on PostgreSQL 18:
  - the 12 Creek and cove files: 277 passed;
  - Pirate Builder Bay (`adventures`, adventure launch, world changes, quest progress): 45 passed.
- Vitest:
  - `region-play`, `regionPlay`, `npc-manager/dialogue`: 868 passed;
  - engine bridge, content export, play API: 205 passed;
  - adventures and the location routes: 294 of 295. `OrderingStep` timed out under load, and it
    passes 4 of 4 when run on its own.
- This branch:
  - `RegionPlayCompanion.test.tsx`: 79 passed;
  - typecheck, oxlint and prettier are clean;
  - `make docs-check` passed.
- Browser: inconclusive. Deferred to the merge-readiness acceptance run (LAI 05), per the
  coordinator.
  - A desktop and tablet run of `crocodile-creek.spec.ts` on a host overloaded by concurrent suites
    gave 21 passed, 5 failed, 4 skipped and 7 that did not run.
  - The failures were the View click timing out, the posts test, two landings and a doubloon
    count.
  - A clean rerun was stopped by the host's memory guard.
  - `main` has changed 46 engine and region-play files since `b3e178f9` (mostly #224), so that run
    should include the Creek spec.

## Update 2026-12-05 (Wave 2, Priority 0)

- PR #244 merged (`55a45c5c`). This update is a follow-up PR from `main` `28cdb49a`.
- Checklist re-checked against `ef353c78`, then `28cdb49a`: added section I (HUD and overlays, including #197),
  the location of all 20 doubloons in G1, a table mapping the owner's eleven Priority 0 items to
  checklist rows, and the "Developer evidence on `main`" section.
- Evidence by path on `ef353c78`: Django 309 passed (Creek, Cove, progression); Vitest 939 passed;
  typecheck clean; on `28cdb49a`, Vitest 850 and Django 35 passed. Owner playtest not yet performed; nothing is accepted.
