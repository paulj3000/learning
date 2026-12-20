# LAI-NAV-02d: Storykeeper Castle direct entry for every band (2026-12-19)

Owner QA correction, P0, Trello zLGIVwyq. Branch `fix/LAI-NAV-02d-castle-direct-entry` from
`main` `fef94117`. Status: **Development Complete; depends on LAI-11's #565 (below)**. Not integrated, not owner accepted, not merged.

## Owner decision (2026-12-20), superseding D-NAV-02-A

"Visit Storykeeper Castle" on the Realms page enters the 3D castle immediately for Sprouts,
Pathfinders and Explorers. Quill's Picture Story is never auto-launched; it stays optional.
Recorded as D-NAV-02d in `docs/NAVIGATION_DESTINATION_MATRIX.md` (D-NAV-02-A struck through).

## Root cause

The destination registry (`react/src/features/portal/destinations/destinations.ts`) gave
`storykeeper-castle` a `SPROUT` band entry: an Adventure entry to `quills-picture-story` with a
"Walk inside the castle" finish. Every way in resolves through that registry
(`resolveDestination`: the Realms place card via `placeCardEntry`, the 3D harbor's castle path,
the home featured card), so a Sprout was sent into Quill's Picture Story instead of the castle.

## Fix

- The castle's band entry is removed: every band gets the default entry, `explore/storykeeper-
  castle`, spawning at `storykeeper-castle:entrance` (a saved checkpoint still wins on return).
  No castle-specific navigation code: the same registry, resolver and Navigation Engine access
  check (`canAccessDestination` on Django's `destinations/` answer).
- Unchanged: server destination access and unlocks, the "More ways to play here" link to the
  castle's Place page (the accessible non-3D fallback, where Quill's Picture Story stays an
  optional choice for Sprouts), the Writing Room, exits, and the adventure lifecycle (no session
  is created by entering the castle).
- The generic `then` finish mechanism stays (no row uses it now); its test uses a synthetic entry.

## Tests actually run (no Playwright, browser or live AWS)

- Vitest by path, 63 files, **1004 passed**: `features/portal` (destinations, placeEntry,
  worldGraph, access, exits), `routes/RealmExplorerPage`, `IslandLocationPage`, `WelcomeHarbor`,
  `WritingRoomWritePage`, `AdventurePage.harborBridgeLifecycle`, `features/realms`,
  `features/child-home`, `IslandLayout`, `adventures/lifecycle`, `leaveMidAdventure`,
  `castleTale/*`, `castleStandardExits`, `arrival`, `standardExitsInScenes`,
  `ThreeLocationWorldView`, `harborPaths3d`, `castleNavigationRegression`,
  `castleWalkReachability`, `castleSaveContract`, `lai03StandardExits`.
- New or changed: direct entry for all three bands (registry, card, harbor path); no card link
  to any adventure; "More ways to play here" kept; locked castle offers no way in; Django's
  answer loading or failed gives no client bypass; unknown destination stays unknown.
- Mutant: restoring the Sprout band entry fails 5 tests in 4 files.
- `npm run typecheck`: pass. `prettier --check` and `oxlint` on the changed files: pass.
- No Python changed, so no pytest run.
- `react/e2e/acceptance/p0-navigation.spec.ts` updated for the new rule; **not run** (Playwright
  is deferred to merge readiness).

## Open

- **Dependency: LAI-11's #565 (SC-R11-04, head `613444d8`).** Without it, the
  `castle-story-hall` APPROACH zone (`storykeeperCastleRegion.ts`, x -7 to -5) opens the band's
  tale, Quill's Picture Story for a Sprout, about six steps in from the entrance, without a tap.
  #565 shows only Quill's ambient line there; the tale opens on "Start the story" for every band,
  and a left-open session waits for the child (the entry gate then offers Continue or Start
  over). Merge #565 with or before this PR. Checked together (scratch merge of `74b1da35` and
  `613444d8`, no conflicts): 52 Vitest files, 903 passed, including both PRs' tests; `npm run
  typecheck` passes.
- Sprouts playtest (ADR-008, LAI-2303 gate) for the 3D castle as a Sprout's first entry.
