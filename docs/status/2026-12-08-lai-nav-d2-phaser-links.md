# LAI-NAV D2: Phaser views off child navigation (LAI 02, for LAI 04's file)

- **Owner decision:** D2 (2026-12-08). Phaser "from above" links and preview tiles come off child navigation. LAI 04 leads; the manager gave the slice to LAI 02, and LAI 04 reviews as file owner.
- **Branch:** `feature/LAI-NAV-D2-phaser-links`, stacked on LAI 03's #289 (`60299f40`, which includes main `942dcf2f`).
- **Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

## Changes

- `IslandLocationPage.tsx` removes these child-facing `/world/*` links:
  - the forest: "Try exploring the forest (new!)" and "Explore the forest from above instead";
  - the castle: "Try exploring the castle (new!)" and "Explore the castle from above instead";
  - the Writing Room: "Try exploring the room (new!)";
  - the camp: "Try exploring the camp (new!)";
  - Bolt's Workshop: "Try exploring the workshop (new!)".
- It also renames links:
  - "Peek at the 3D camp (preview)" becomes "Walk into the camp";
  - "Try the 3D room (preview)" becomes "Walk into the Writing Room".
- `WelcomeHarbor.tsx` removes the "Peek at an early 3D preview (new!)" tile (`/world/three-sandbox`).
- Sprouts now get "Walk into the forest" (owner D-NAV-02-E).
- **LAI 04's review (2026-12-08):** Sprouts keep their current route until the owner rules. They keep the Phaser camp ("Try exploring the camp (new!)") and the Phaser workshop ("Try exploring the workshop (new!)"). The owner said today that Sprouts keep their current workshop route, and a 3D-first camp for Sprouts would be a new ADR-008 exception. Only Pathfinders and Explorers lose those two links.
- Kept:
  - the bay's "See the bay from above", the Sprouts' non-3D route into the bay (read as R6);
  - every `/world/*` route in `AppRoutes`;
  - all Phaser code;
  - the ADR-020 retirement gates.

## Open (owner)

- Should Sprouts go 3D-first into the camp? The registry already sends their card there.
- Is Sprouts' "current route" to Bolt's Workshop the Phaser link (kept here) or the card?
- Bolt's Workshop has no 3D entry, so Pathfinders and Explorers have no walk-in route there after D2.
- LAI 03 adds its own no-`/world/` page test after this lands.

## Evidence

- `npm run typecheck`: exit 0.
- Gated Vitest run: `IslandLocationPage`, `WelcomeHarbor`, `AppRoutes.phaserWorlds` (new) and `AppRoutes.locationWorld`. 4 files, 82 passed.
  - The first run failed one test: my updated castle test used `getAllByRole` where nothing now matches. I fixed it to `queryAllByRole`, then the rerun passed.
- Deferred to merge readiness: the e2e specs, full suites, lint and build.
- After LAI 04's review (Sprouts' camp and workshop routes kept): typecheck 0. `IslandLocationPage`, `WelcomeHarbor` and `AppRoutes.phaserWorlds`: 3 files, 79 passed.
  - The first run of this change failed to load `IslandLocationPage.test.tsx`: my edit script left stray lines. I removed them, then the rerun passed.
