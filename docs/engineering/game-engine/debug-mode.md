# Debug mode (`?debug`, development only)

- **Status:** Implemented on `feature/GE-debug-flag` (LAI 04); not merged, not owner-accepted.
- **Code:** `react/src/features/island-map/three/runtime/collisionDebug.ts`
  (`debugModeEnabled`, the overlay), `createLocationEngine.ts` (the `debug` option),
  `worldEngineEvents.ts` (`WorldEngineEventBus.tap`).

The debug mode is one switch for every developer view of a live 3D location: Places, Areas and the
regions on the engine bridge (Treasure Cove, Crocodile Creek, Firepeak, North Pole, Storykeeper
Castle and the rest). It is off by default and never a child-facing control. A production build
never turns it on: the check reads `import.meta.env.DEV`, which `vite build` replaces with `false`.

## Turning it on

In `make web`, open any 3D location with `?debug` on the URL, for example
`/island/<childId>/explore/crocodile-creek?debug`. `?debug=1` and `?debug=true` work too;
`?debug=0` and `?debug=false` turn it off. To keep it on across reloads, run
`localStorage.setItem('lai.debug', '1')` in the browser console; `localStorage.removeItem('lai.debug')`
turns it off. A `?debug=0` on the URL wins over the stored flag.

## What it shows

| View | Where | What |
|---|---|---|
| Coordinates panel | Bottom left of the scene (`data-testid="collision-debug"`) | `pos x y z` (the controller's feet, metres) and `yaw` (degrees, 0 to 359); horizontal and vertical velocity (m/s); `grounded` or `air`; the trigger zones the child stands in; movement state and real speed; collision radius and skin; avatar drift; camera mode and distance |
| Collision boundaries | In the scene | The child's footprint (green cylinder); feet (white dot), avatar (magenta) and camera aim (yellow); solid colliders within 6 m (red) and jumpable ones (orange), including the colliders the engine bridge mirrors (crates, platforms, stones, walls) |
| Trigger zones | In the scene | Every manifest zone (walk-in areas, saved checkpoints) as a blue 2 m outline, named `collision-debug:zone:<id>` |
| Gameplay event log | Browser console, `console.debug` (enable "Verbose") | Every world-engine event, by name and payload, tagged `[lai-debug]`: zones, interactions, jumps, landings, footsteps, recoveries, platform and hazard events, target commits and, once the bridge forwards them, breakables, rollers, abilities and water |
| Diagnostics | Console table on leaving; `window.__laiDiag.report()` | SC-R11 frame times, `renderer.info` counts, load timings, create and release counts |

`?collisionDebug=1` (the collision view and panel only) and `?lai-diag=1` (diagnostics, also in a
release build) keep working on their own.

## Rules

- It only reads the engine: nothing it does can move the child, change a collider or answer a
  puzzle. The event log is a bus `tap`, an observer that runs before the listeners and is removed
  when the engine is disposed.
- No child data: the log carries engine ids and positions only. Nothing is sent over the network.
- New debug output for the live engine goes through this switch rather than a new flag, so
  `?debug` stays the one place to turn everything on.
