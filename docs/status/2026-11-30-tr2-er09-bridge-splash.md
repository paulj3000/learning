## LAI-04 TR2 ER-09 on the engine bridge: the default water splash (#134; 2026-11-30, `feature/TR2-ER09-bridge-splash`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #188), not owner-accepted. Found in the ER-01 to
ER-09 completion audit: water entry had an event but nothing drew a splash on region play.

- **What it adds:** `bridgeWaterSplash.ts`, mounted with a host scene when `gameplay.hazards` is
  installed: a ring at the entry point of a `surface: 'WATER'` hazard that widens and fades over
  0.6 s; under reduced motion it only fades; at most four rings, reused. Docs:
  `water-recovery.md`, "On the engine bridge".
- Opt-in by data: only a hazard authored `surface: 'WATER'` emits the event. No `game/` change.
- **Tests:** `engineBridgeWaterSplash.test.ts` (new, 3: ring at the entry point widens, fades and
  hides; reduced motion fades without widening; no splash without `surface`), the bridge folder
  (54); `npm run typecheck`.
