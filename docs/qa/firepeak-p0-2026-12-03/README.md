# Firepeak P0 browser evidence (2026-12-03)

Headless Chromium (SwiftShader WebGL) through `react/e2e/acceptance/firepeak.spec.ts` on branch
`fix/firepeak-p0-progression` (PR #222), the disposable e2e Django with both Firepeak adventures
published. Desktop 1280x720 and the tablet project (iPad landscape, touch taps). Result: 5 passed.

| File | Shows |
|---|---|
| `EXPLORER-02-map-open.png` | The Heart's explorer's map: a trail map, five separate places, no Professor Ember |
| `EXPLORER-03-map-all-found.png`, `PATHFINDER-03-map-all-found.png` | Every place ticked, "You found all 5!" (3 for Pathfinders), Flint's line for the last place |
| `tablet-EXPLORER-03-map-all-found.png` | The same with touch taps on the tablet project |
| `EXPLORER-05-lava-before-bridge.png` | After walking into the lava before the bridge: back on the near bank |
| `EXPLORER-06-bridge-built.png` | Just after the stone numbers are solved |
| `EXPLORER-07-far-bank.png` | Walked across the basalt bridge with no jump; the path markers on the far bank |
| `EXPLORER-08-reentry-bridge.png` | After leaving and re-entering: the bridge is still there and crossed again |
| `VOLCANO-02-carrying.png` | Firepeak Volcano: "You are carrying: Small stone" still shown 2 s after the press |
| `VOLCANO-04-across.png` | Walked across the Volcano's lava on the placed stones |

Not owner acceptance. The owner's own retest follows `docs/firepeak/FIREPEAK_OWNER_QA.md`
section 0.
