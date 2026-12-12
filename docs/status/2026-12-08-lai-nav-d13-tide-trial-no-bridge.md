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

## Explorer crossing after a reload (confirmed by LAI 06, 2026-12-08)

A Beat the Tide win alone no longer mends the bridge, as D13 decided. No Explorer is stranded:

1. Since #286, an Explorer playing The Tide Gate Calculation records `BRIDGE_REPAIRED` itself
   (step `bridge-mended`, before `TIDE_GATE_SET`).
2. Existing `BRIDGE_REPAIRED` rows, including ones Beat the Tide wrote before D13, are kept.
3. Explorers who finished the old one-stage Tide Gate (`TIDE_GATE_SET` only) can replay it (it
   starts at the broken bridge and pays nothing twice), or the D14 back-fill's legacy class can
   cover them if the owner includes it.

LAI 06 checked `a294c4b8` against #320 (`e58549c0`): nothing in the trial hits the new 400.
