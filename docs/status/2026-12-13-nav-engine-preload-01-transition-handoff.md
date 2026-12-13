# NAV-ENGINE-PRELOAD-01: scene transitions warm the next scene (LAI 12)

- **Directive:** Engine Completion Directive (2026-12-13), item 5. Coordinated with LAI-13
  (Asset Engine): uses `preloadScene` and the `location-assets` scope as ASSET-ADOPT-01 left them.
- **Branch:** `feature/NAV-ENGINE-PRELOAD-01-transition-handoff`, stacked on
  `feature/NAV-ENGINE-04-typed-portals` (#405) at `ccba234f` (main `66d91987` merged in).
- **State:** Development Complete. Not merged, not owner-accepted. Merges after #405.

## What

- `runtime/sceneHandoff.ts`: `beginSceneHandoff`, `settleSceneHandoff`, a 30 s time-to-live.
- `runtime/portals.ts`: `sceneIdForHref` (the source 3D scene an href opens, if any).
- `WorldActionPanel.tsx`: "Go there" starts the handoff for a 3D destination, with the view's
  `assets.preloadScene` (passed down by `ThreeLocationWorldView`; absent means no warming).
- `createLocationEngine.ts`: settles the handoff once its own entry preload settles.
- `docs/engineering/navigation/portals.md`, "Transition preload".

No href, route, persisted data or loader policy changes.

## Tests (local, by path)

- New: `runtime/sceneHandoff.engine.test.ts` (6, on the real asset loader: an asset both
  scenes use keeps a handle through the transition; idempotent and replacing; time-to-live;
  rejected preload; href mapping), 2 in `WorldActionPanel.test.tsx`.
- react: all of `three/runtime` (manifests included), `three/assets`, `src/test/crossRealm`,
  `src/features/region-play`, `src/features/portal`, `engineBoundary`: 199 files, 2363 passed
  and 1 expected fail (main's `it.fails`). `tsc` clean; Prettier and oxlint clean on the changed
  files.
- Mutation: removing the engine's settle fails 2; removing the click warm-up fails 1.

## Deferred

- Browser timing check of a warm transition (merge readiness).
- Other ways out of a scene (the top-bar harbor button, the browser Back button) do not warm yet;
  they can call `beginSceneHandoff` the same way if wanted.
