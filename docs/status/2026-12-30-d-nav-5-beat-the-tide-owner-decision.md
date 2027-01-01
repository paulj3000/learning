# Owner decision D-NAV-5: does Beat the Tide write the bridge state?

- **For:** the owner. **From:** LAI-11, 2026-12-30. **Cards:** #393 (LAI-NAV-09), #371.
- **Status:** a decision to confirm. Nothing here is accepted until the owner says so.

## The question

An Explorer at the harbor bridge plays the in-scene trial "Beat the Tide". When they win, should the
game record that the bridge is mended (`BRIDGE_REPAIRED`) so it stays mended after a refresh?

## What happens today (facts from main, read in code and tests)

- The trial is a short 3D challenge. A win shows "Walk across the bridge" and lets the child cross in
  that visit (the gap collider is removed in the scene).
- Since D13 (option B, 2026-12-08, `docs/status/2026-12-08-lai-nav-d13-tide-trial-no-bridge.md`) the
  trial **writes no world change**. The server also refuses `BRIDGE_REPAIRED` and `TIDE_GATE_SET`
  without a completed bridge-repair adventure session (LAI-NAV-09, #320), so a browser write would be
  refused anyway.
- The bridge is mended for good only by finishing a bridge adventure: Three Planks (Sprouts), Moonlight
  Bridge (Pathfinders) and The Tide Gate Calculation (Explorers, which writes `BRIDGE_REPAIRED`).
- Result: an Explorer who only wins Beat the Tide crosses now, but meets the broken bridge again after
  leaving and returning, until they finish The Tide Gate Calculation. Nothing is lost or paid twice.
- Children who finished the old one-stage Tide Gate (`TIDE_GATE_SET` only) are covered by the back-fill
  `backfill_bridge_repairs --include-legacy-tide-gate`, which needs separate owner authorization to
  run on a deployed database. It is not run anywhere.

## Options

| | A. The trial writes `BRIDGE_REPAIRED` | B. The trial writes nothing (today) | C. The trial writes a separate, harmless "played" marker |
|---|---|---|---|
| Child sees | Bridge stays mended after a win | Bridge breaks again on re-entry until the adventure is finished | Same as B for the bridge; the trial can say "you beat the tide before" |
| Server change | Yes: accept a trial win as proof (a new proof path for a protected key, plus tests) | None | A new unprotected key and tests |
| Risk | Weakens D13 and the "one proof, a finished adventure" rule; a browser could claim the repair | None new | Low; a second state to keep in step and explain |
| Existing saves | Rows written before D13 are kept either way | Unchanged | Unchanged |
| Rewards | Could switch on the dormant bridge reward (`reward-bridge-world-change`) if the key pays | No change | No change |

## Recommendation

**B, keep it as it is (no write).** It is what shipped after D13, it keeps one proof for the bridge (a
finished adventure), and it needs no new code or server rule. If the owner finds the re-broken bridge
confusing in play, take **C** later as a small, separate change; do not take A.

## What the owner is asked

1. Confirm B (or choose A or C). The 2026-12-30 reconciliation records B as "relayed, not confirmed".
2. Separately, and only when ready: whether to authorize the back-fill on a deployed database. That
   needs a backup, a dry run, a written rollback (`--rollback` removes only the back-fill's own rows)
   and its own approval. Not requested here.

## Local back-fill evidence (development only)

- `manage.py backfill_bridge_repairs` is a dry run unless `--apply`, reports counts only, grants no
  reward, and `--rollback` removes only its own rows.
- Tests passed by path on main `2e096f48` or newer: `test_bridge_keys.py`, `test_tide_gate_bridge.py`
  and `test_br_fix_bridge_progression.py`, 51 passed.
- A local dry run on my own database scanned 0 children (an empty seed database), so it shows the
  report shape only. Nothing was applied anywhere. No deployed database was touched.
