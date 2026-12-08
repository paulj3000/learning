## LAI-NAV-06: navigation cannot bypass progression or unlock gates (2026-12-06, `fix/LAI-NAV-06-progression-integrity`, base `main` `125d95dc`)

Status: in development; Development Complete is recorded on Trello once the targeted runs pass.
Not merged, not owner-accepted (P0 Navigation initiative, Trello LAI-NAV-06, master card #371).

- **G1, 3D Areas.** `GET regions/{id}/`, `POST regions/{id}/session/` and launch-point starts
  now refuse a **new** session unless the Place is open by the same rules `islands/` applies:
  - the Island is active, for the age band, not seasonally hidden, and its `travelRequirement`
    is met;
  - the Place is active, not seasonally hidden, and its `unlockRequirement` is met.

  The refusals are 404 for the bootstrap and 409 `content_unavailable` for a session start
  (existing shapes). `discovery.entry_open` holds the rule.
- **G2, step Adventures.** `POST adventures/{slug}/session/` refuses a **new** session for
  another age band, or under a locked Place or Island (Creature Care Cove before
  `BRIDGE_REPAIRED`/`TIDE_GATE_SET`). A story chapter filed under the Place its own story
  unlocks (M-SEC-1: dragon, dino and robot chapters) is exempt from that one lock only
  (`keys_its_story_unlocks`).
- **Heart of Firepeak** (owner decision 2026-12-06): a new `firepeak-heart` session needs
  `FIREPEAK_VOLCANO_AWAKENED` (the-volcano-awakens completion, a server-only protected key),
  from `REGION_PREREQUISITES`. `islands/` reports the locked Area with
  `lockedReason: PREREQUISITES_NOT_MET` and its `prerequisites`.
- **Saves are kept.** An open (ACTIVE or PAUSED) session always resumes, whatever the lock or
  band now says.
- **No schema change, no new route, no change to `protected_changes.py`.** Protecting
  `BRIDGE_REPAIRED` and `TIDE_GATE_SET` is the owner-approved follow-up D-NAV-06-A.
- **Audit (no change needed):** world changes, discoveries, castle rooms, pickups, chests,
  puzzles, reward rules and ledger awards are idempotent on stable keys, so refresh, re-entry,
  route changes and session-expiry re-sign-in neither duplicate nor lose progress.
  IslandLocationPage writes nothing.
- **Known gaps:**
  - The Bolt's Workshop, Dragon's Sanctuary and Fossil Ridge Camp 3D worlds are bundled
    manifests, so their entry lock is client-only. Only their Adventures are gated by Django.
  - `BRIDGE_REPAIRED` is client-writable until D-NAV-06-A.
- Tests: `game_sessions/tests/test_navigation_unlock_gates.py`. The Heart fixtures in the Heart
  security, Heart play, realm-entry and puzzle-evidence tests now grant
  `FIREPEAK_VOLCANO_AWAKENED`. Run on PostgreSQL 18: see the Trello card for counts.
