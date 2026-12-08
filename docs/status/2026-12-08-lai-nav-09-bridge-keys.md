## LAI-NAV-09: protect BRIDGE_REPAIRED and TIDE_GATE_SET; bridge back-fill prepared (2026-12-08, `fix/LAI-NAV-09-bridge-keys`, stacked on #286 `fix/LAI-NAV-01-pbb-direct-entry`)

Status: Development Complete on the branch, as a draft PR based on #286. Not merged, not
owner-accepted. Owner decisions D13 (option B), D14 (option A, preparation only) and D15 (option A),
2026-12-08. Trello LAI-NAV-09.

- **D13, protection.**
  - `protected_changes.PROTECTED_ADVENTURE_KEYS` protects both keys. Their producers are derived
    from the export (with #286 `aedba2a5`):
    - `BRIDGE_REPAIRED`: three-planks-for-the-bridge (bridge-mended),
      repair-the-moonlight-bridge (bridge-repaired) and the-tide-gate-calculation (bridge-mended);
    - `TIDE_GATE_SET`: the-tide-gate-calculation (tide-gate-set).
  - The generic POST refuses them unless backed by a completed producing session that reached the
    step. That includes Beat the Tide's old write; LAI 04 removes the browser side.
  - Adventures still record both keys through the server step path.
  - Existing rows, whatever wrote them, are kept and still count.
- **D15.** `UNREWARDED_KEYS`: `grant_world_change_rewards` pays nothing for either key, so the spiral
  shell stays unawarded. The rule and item are kept. P2 follow-up: Trello rMjMOFh7.
- **D14.** `manage.py backfill_bridge_repairs` is a dry run by default.
  - Evidence comes from completed adventure sessions only, never from Beat the Tide.
  - Two classes are reported: `adventure` (recommended) and `tide-gate-before-two-stage` (only with
    `--include-legacy-tide-gate`).
  - It is safe to repeat and has no reward side effects. `--rollback` removes only its own rows.
  - Not run on any deployed database; that needs a separate owner authorization.
- Tests: `progression/tests/test_bridge_keys.py` (14). Three earlier tests used `BRIDGE_REPAIRED`
  as their example of an unprotected key and now use `CLOCKWORK_LIGHTHOUSE_FIXED`. On PostgreSQL 18:
  progression, inventory and test_tide_gate_bridge, 154 passed.
