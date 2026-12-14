## Region quest status keeps a started quest whatever its band (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-region-status-keeps-started-quests`, with `main` `1870dd85` merged in. Manager
approval (option 2, from the OD-38 progress check), under the rule that a child's progression is
never lost. **It must merge before OD-38.** Not owner accepted.

- **The gap:** `game_sessions/discovery.quest_status_entries` dropped any quest outside the
  child's age band before it looked at progress. A content band change such as OD-38 would
  therefore remove a quest the child had already started from:
  - the native region view (`regions/<id>/adventures/`);
  - the place list.

  `play_state.quest_entries` (region play, child progress) and the client journal already kept
  it.
- **Change:** one condition. A started quest is kept whatever its bands. An unstarted quest
  outside the band is still hidden, so offers do not change. An inactive quest is still hidden,
  as before.
- **Tests** (`apps/game_sessions/tests/test_native_api.py`), 4 new:
  - a started out-of-band quest is shown as ACTIVE;
  - an unstarted one stays hidden;
  - another child's progress never shows it: a sibling's progress doesn't show it to this
    child, and another family's child is a 404;
  - a started inactive quest stays hidden.
- **Results:**
  - `apps/game_sessions`, `quests`, `regions` and `npcs` gave **2691 passed**.
  - Vacuity: without the change, the 2 "started" tests fail.
  - `ruff` clean.
- **Deferred to merge readiness:** CI and the full gates. No AWS call.
