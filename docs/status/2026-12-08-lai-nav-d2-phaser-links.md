# LAI-NAV D2: Phaser views off child navigation (LAI 02, for LAI 04's file)

- **Owner decision:** D2 (2026-12-08). Phaser "from above" links and preview tiles come off child navigation. LAI 04 leads; the manager gave the slice to LAI 02, and LAI 04 reviews as file owner.
- **Branch:** `feature/LAI-NAV-D2-phaser-links`, stacked on LAI 03's #289 (`60299f40`, which includes main `942dcf2f`).
- **Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

## Changes

- `IslandLocationPage.tsx` removes these child-facing `/world/*` links:
  - the forest: "Try exploring the forest (new!)" and "Explore the forest from above instead";
  - the castle: "Try exploring the castle (new!)" and "Explore the castle from above instead";
  - the Writing Room: "Try exploring the room (new!)";
  - the camp: "Try exploring the camp (new!)".
- It also renames links:
  - "Peek at the 3D camp (preview)" becomes "Walk into the camp";
  - "Try the 3D room (preview)" becomes "Walk into the Writing Room".
- `WelcomeHarbor.tsx` removes the "Peek at an early 3D preview (new!)" tile (`/world/three-sandbox`).
- Sprouts now get "Walk into the forest" (owner D-NAV-02-E).
- Sprouts get "Walk into the camp" too. The owner decided on 2026-12-06 (sicxnDVb, part 2) that Fossil Ridge Camp Sprouts enter the 3D camp directly (ADR-008 waiver for this entry; RULE-NO-PHASER). LAI 05 found this decision after LAI 04's review asked for confirmation.
- **Temporary exception, Bolt's Workshop only** (owner decision (b), 2026-12-08): the Phaser walk-in "Try exploring the workshop (new!)" stays for every band until the 3D Bolt's Workshop passes its tests, [LAI-2208](https://trello.com/c/9vCASHja). After that it comes off for Pathfinders and Explorers as a separate change; Sprouts keep their current route regardless. This reopens Phaser for no other place.
- Kept:
  - the bay's "See the bay from above", the Sprouts' non-3D route into the bay (read as R6);
  - every `/world/*` route in `AppRoutes`;
  - all Phaser code;
  - the ADR-020 retirement gates.

## Follow-up

- When LAI-2208's 3D Bolt's Workshop passes its tests, remove the workshop's Phaser walk-in for Pathfinders and Explorers, in a separate change.

## Evidence

- `npm run typecheck`: exit 0.
- Gated Vitest run: `IslandLocationPage`, `WelcomeHarbor`, `AppRoutes.phaserWorlds` (new) and `AppRoutes.locationWorld`. 4 files, 82 passed.
  - The first run failed one test: my updated castle test used `getAllByRole` where nothing now matches. I fixed it to `queryAllByRole`, then the rerun passed.
- Deferred to merge readiness: the e2e specs, full suites, lint and build.
- After LAI 04's review (Sprouts' camp and workshop routes kept): typecheck 0. `IslandLocationPage`, `WelcomeHarbor` and `AppRoutes.phaserWorlds`: 3 files, 79 passed.
  - The first run of this change failed to load `IslandLocationPage.test.tsx`: my edit script left stray lines. I removed them, then the rerun passed.
- Camp restored to 3D for Sprouts (owner 2026-12-06): typecheck 0; 3 files, 79 passed on the first run.
- Bolt's Workshop walk-in restored for every band (owner decision (b)): typecheck 0; 3 files, 82 passed on the first run.
