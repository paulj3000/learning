## BR20 / BR-FIX-08, BR-FIX-19: bridge traversal regression test (LAI-11, Game Engine and Collision)

Status: Development Complete (test only; no engine or manifest defect found). Branch
`fix/BR20-bridge-traversal` off `origin/main` `86865e2f`. Trello: KEcFgIgI (primary), 5Gmu2H8t,
66qzX8EF. Not owner-accepted.

- **Finding:** given a world state that holds `BRIDGE_REPAIRED`, the shared engine builds Welcome
  Harbor correctly:
  - the gated `harbor-bridge-gap` collider is left out;
  - the `bridge-plank-repaired` deck is drawn at y -0.15. The model spans y 0 to 0.15, so its top
    is level with the banks and its underside sits on the canal surface;
  - no derived box or staff collision profile makes the deck solid, because the gated gap counts as
    covering it in both states;
  - the shared controller walks from the approach zone (x 9) to x 11.63 (the east edge less the
    child's radius) with no jump.

  Without the key, the gap is solid, the broken props are drawn, and the walk stops at the west
  bank. The collider, the drawn scenery and `walkableProbe` all evaluate the same requirement.
- **Pirate Builder Bay with the tide-trial extension mounted:** with `BRIDGE_REPAIRED` and
  `TIDE_GATE_SET`, an Explorer crosses the channel (x -5 to past 4) with no jump. The extension
  adds no collider and hides nothing at build.
- **Where crossing leads:** the harbor deck ends at the east boundary wall (x 12), with nothing on
  the far bank. The trip to the bay is the `moonlight-bridge-crossing` APPROACH interaction on the
  west-bank zone (x 8 to 10), which navigates to the card route `locations/pirate-builder-bay`.
  Keyboard and the touch stick both drive the same controller, and guided tap-to-move plans on the
  same live colliders. The test drives the controller directly; it does not exercise touch input
  itself.
- **Likely cause of BR20 (view, LAI-12):** `loadWorldSnapshot` falls back to an empty context
  whenever any one read fails (F2). With an empty context the engine correctly builds the broken
  bridge.
- **Mid-visit key:** requirements are evaluated once, when the engine is built. The view's
  `instanceKey` leaves out world keys, so a key that arrives through `refreshWorld` leaves the
  gap and the broken props in place until the scene remounts. Only platform signals update live.
  This belongs to the view (LAI-12).
- **Test:** `react/src/features/island-map/three/runtime/bridgeTraversal.engine.test.ts`, 6 tests,
  all passing. A mutation check fails 3 tests when the gap loses its requirement, and 1 test when
  the deck is sunk 0.5 m. Neighbouring suites pass (welcomeHarborHub, collisionProfiles,
  jumpIntegration, derivedColliders: 56 tests in 5 files with the new one). `tsc -b` is clean.
- **Deferred to merge readiness:** full lint, full suites, browser/WebGL and Playwright.
