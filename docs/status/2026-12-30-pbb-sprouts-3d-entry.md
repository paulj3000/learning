# Pirate Builder Bay: Sprouts enter the 3D bay (LAI-2202)

Status: Development Complete (draft PR). Not Owner QA, not merged. Owner decision 2026-12-30.

## What changed

- `portal/destinations/destinations.ts`: the bay has no band entry any more. Every band, Sprouts
  included, opens `explore/pirate-builder-bay` (supersedes D-NAV-01-A).
- `routes/IslandLocationPage.tsx`: one primary route, "Walk into the bay", for every band. The
  Sprouts' picture adventure (Three Planks for the Bridge) stays as a visibly secondary link. The
  "See the bay from above" link is gone for every band (owner request 2026-12-17). The Phaser
  route `/island/:childId/world/pirate-builder-bay` still resolves (direct links, bookmarks) as
  the compatibility fallback until the 3D bay passes QA. Nothing is retired.
- The 3D scene's own "Prefer not to walk in 3D? Use the location page instead" link is unchanged.
- Tests that pinned the Sprout card route now pin the 3D route; a new parity test shows a Sprout at
  the broken bridge gets Three Planks (not the Pathfinder card, not Beat the Tide).

## Already done before this change (read, not redone)

- #286 / LAI-NAV-01: one-click direct entry, no Treasure Cove detour; Three Planks opens through
  the entry gate; rewards and saves unchanged.
- LAI-2104S B1/B2: the guided Sprouts profile (tap to move, assisted camera, large Interact
  button) is wired in `ThreeLocationWorldView` (`isGuidedBand`).
- SC-JMP: Sprouts get flat markers instead of solid platforms where a manifest authors them.
- `resolveAdventureForAgeBand`: one authored spot serves each band (Sprout: Three Planks).
- No arithmetic gates and no time limits are added; world changes still come from the server.

## Not done, and why

- LAI-2303 (human Sprouts playtest on desktop and tablet) is the QA gate. This change cannot
  replace it.
- The scene's instruction line still describes keyboard and mouse movement for every band. A
  Sprout in guided mode taps to walk. A band-aware line is shared view code used by every realm,
  so it is a separate change, not part of this routing change.
- Voice-first narration of the bay for Sprouts is not verified here (needs a real device).
- `br-fix-harbor-bridge.spec.ts` (Playwright) was not run, per the no local browser rule.
- `AppRoutes.phaserWorlds.test.tsx` passes; no Phaser route was changed.

## Tests run (by path)

`vitest` over portal, realms, routes, worlds, child-home, adventures and island-map runtime
(about 2,500 tests), `tsc -p tsconfig.app.json --noEmit`, prettier on `src`.
