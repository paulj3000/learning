# LAI-NAV D13: Beat the Tide records no world change

- **Status:** Development Complete on `fix/LAI-NAV-D13-tide-trial-no-bridge` (from `main`
  `942dcf2f`). Not merged, not owner accepted.
- **Owner decision:** D13 option B (2026-12-08): Beat the Tide must not set `BRIDGE_REPAIRED`; only
  the bridge-repair adventures do. Its legitimate in-scene result stays, and a correctly earned
  repair is never removed.
- **Pairs with:** LAI 06's LAI-NAV-09 (#320), which makes the server refuse a protected
  `BRIDGE_REPAIRED` or `TIDE_GATE_SET` write without a completed bridge-adventure session. This
  must land with or before #320.

## What changed

- `TideTrialOverlay.tsx`: the win no longer calls `recordWorldChangeOnce`. It still re-reads the
  world, quietly: a failure never shows the child an error.
- `tideTrialConfig.ts` and the `pirateBuilderBay.ts` manifest: the trial has no `worldChange`.
- Kept: the trial itself, its deck and tide, the bridge collider removal so the child walks
  across, Bolt's gestures and the "Walk across the bridge" celebration. Nothing else was written by
  the trial, so no reward or pickup is lost.

## Tests

- `pirateBuilderBayParity.test.tsx`: an Explorer's win shows "Walk across the bridge", completes
  the trial and posts no world change.
- `tideTrialConfig.test.ts`: the parsed and raw bay config have no `worldChange`.
- `clientWorldChangeKeys.test.ts`: no tide trial in any bundled scene is configured to post one.
- Gate: tide trial, every manifest, `clientWorldChangeKeys`, `TideTrialPanel`, `tideTrial`, the
  bay region and the engine boundary: 41 files, 697 passed. Typecheck clean.

## Note for the owner

After this, an Explorer's bridge stays mended after Beat the Tide only for the current visit; on a
reload the cove crossing depends on the server's rule for the Explorer adventure (The Tide Gate
Calculation records `TIDE_GATE_SET`). That rule is LAI 06's (#320 and the NAV-09 back-fill).
