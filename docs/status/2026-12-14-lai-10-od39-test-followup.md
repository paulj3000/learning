# LAI-10 OD-39 test follow-up (LAI-09's #475 review notes)

- Ticket: LAI-10 (OD-39 follow-up, manager-approved, test-only)
- Branch: `feature/LAI-10-od39-test-followup`, worktree `lai-10-ai-adventure-integration`
- Baseline: `0d251be1` (main, #475 merged)
- Gate reached: Development Complete. Not Owner Accepted; not merged.

## Changes (tests only, no product code)

1. `lai/apps/quests/tests/test_quest_plan_validator.py`, `TestBandStart`:
   - the authored `light-the-harbor` plan (its repair stage a BUILD since OD-39) validates to `[]`
     at band start for both bands it serves, PATHFINDER and EXPLORER;
   - the world-change gate case now asserts the exact issues: for the child it is opened for,
     only `NOT_AUTHORED` at `quest.stages[1].objectives[0]`; at band start, that plus
     `DESTINATION_NOT_OPEN`, and nothing else.
2. `lai/apps/progression/tests/adventure_play.py`: `play` fails the test when `stop_before` does not
   name an authored step, before starting a session, instead of playing quietly to the end. A test
   in `test_lighthouse_key.py` pins it (fails on main's helper, passes here).

## Evidence

- `pytest apps/quests/tests/test_quest_plan_validator.py apps/progression/tests/
  apps/quests/tests/test_od39_build_on_world_change.py`: 241 passed.
- ruff check and format: clean.

## Deploy path

None: test files only. Nothing ships, no export or golden change.
