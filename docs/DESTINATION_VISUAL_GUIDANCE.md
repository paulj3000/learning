# Destination identity and bridge visual guidance: Welcome Harbor and Pirate Builder Bay

Status: proposed placement spec, LAI 07 (Trello LAI-NAV-07, `q0K44cYp`), P0 Navigation and
Adventure Entry initiative (`sicxnDVb`). Baseline `origin/main` 125d95dc. The owner has not
accepted it.

Owner QA on 2026-12-06 found that Welcome Harbor is hard to identify, that the harbor bridge is
hard to find, and that the bridge question has too little visual context (findings 1, 3 and 6).
This document lists the approved, already-bundled assets that answer those findings and where
they go. It sets no runtime behaviour: placement in the shared manifests is agreed with the file
owners (LAI 04 for `welcomeHarbor.ts` and `worldObjects.ts`, LAI 01 for `pirateBuilderBay.ts`)
and lands through their PRs or with their agreement.

## Decisions this spec follows

| Item | Decision | Source |
|---|---|---|
| D24 | Readable sign text is drawn in code as a canvas texture (LAI 04). No sign-face asset is sourced. Each sign below carries a text key. | Owner, relayed by the manager 2026-12-06 |
| Q1 | The generated primitives in Welcome Harbor and Pirate Builder Bay are acceptable for this P0. Any art upgrade is a separate, later item. | Owner, relayed by the manager 2026-12-06 |
| D1 | `/island/:id` becomes the titled "Welcome Harbor" page with a primary "Walk the harbor and fix the bridge" entry. That page carries destination identity before in-world sign text exists. | Owner, relayed by the manager 2026-12-06 |
| D-NAV-01-A | A Sprout's "Visit Pirate Builder Bay" starts the panel adventure "Three Planks for the Bridge" directly. Pathfinders and Explorers go to the 3D bay. | Owner, relayed by LAI 01 2026-12-06 |

No purchases. No new assets. Nothing published to shared storage. No AWS.

## Approved assets used

All are bundled in `react/public/models/` and registered in
`react/src/features/island-map/three/assets/manifest.ts`. Provenance is in
`docs/ASSET_LICENCES.md` (generated in-repo kit pieces).

| Asset id | Kind | Used for | Collision |
|---|---|---|---|
| `signpost` | prop | Destination and bridge signs | None: decoration placed off walk paths, as the existing `bay-signpost` |
| `bridge-plank` | kit piece | Existing broken stubs and fallen plank (unchanged) | None of its own; the gap collider blocks |
| `bridge-plank-repaired` | kit piece | Existing mended deck (unchanged) | None |
| `BOX` primitive, colour `0xffd75e` (`--color-sun`) | code primitive | Missing-plank markers on the water | None (scenery boxes add no collider) |

The manifest schema has no opacity or highlight field, so a translucent "ghost plank" would need
engine work. The markers instead use a thin bright strip at each plank slot, which needs none.

## Welcome Harbor (3D scene, `runtime/manifests/welcomeHarbor.ts`, LAI 04 gates)

Compass: the child spawns on the dock to the south (+z); the canal and bridge are east, x 10 to
12, z -1.5 to 1.5; the approach zone is x 8 to 10.

| Scenery id | Asset | Position (x, z) | Shown | Purpose | Sign text key and copy |
|---|---|---|---|---|---|
| `harbor-bridge-signpost` | `signpost` | (9.4, 2.0), dock side of the bridge, outside the approach zone | While `BRIDGE_REPAIRED` is absent | Shows the child, walking up from the dock, where the bridge job is | `harbor.sign.bridge`: "Fix the bridge here" |
| `harbor-bay-signpost` | `signpost` | (9.4, 2.0), same spot | Once `BRIDGE_REPAIRED` is present | Names where the mended bridge leads | `harbor.sign.toBay`: "To Pirate Builder Bay" |
| `harbor-missing-plank-105`, `-115` | `BOX` `0xffd75e` | Strips at x 10.5 and 11.5 (the mended deck's plank positions), z -1.25 to 1.25, just above the canal surface | While broken | Shows the gap as the place planks go | none |
| existing `dock-sign` (interactable) | `signpost` | (1.1, 3.6), unchanged | Always | Identity at spawn | `harbor.sign.welcome`: "Welcome Harbor" |

Copy fix in `worldObjects.ts` (`dock-sign` tap message, LAI 05 matrix item M-WH-2): the message
had an em dash and an all-caps title. Proposed: "Welcome Harbor. The bridge is east. The forest is
west. The castle is north."

## Pirate Builder Bay (3D scene, `runtime/manifests/pirateBuilderBay.ts`, LAI 01 owns)

The spawn checkpoint is at (-8, 0) on the dock path; the channel is x -3 to 3; the bridge deck
z -1.5 to 1.5; Pip at (-5, 3); the existing `bay-signpost` stands in the harbor exit zone (about
x -15, z 0).

| Scenery id | Asset | Position (x, z) | Shown | Purpose | Sign text key and copy |
|---|---|---|---|---|---|
| `bay-welcome-signpost` | `signpost` | (-7.2, -1.6), beside the path at the spawn | Always | Destination identity on arrival | `bay.sign.welcome`: "Pirate Builder Bay" |
| `bay-bridge-signpost` | `signpost` | (-3.6, -2.0), dock bank, south of the approach zone | While broken | Points at the bridge job | `bay.sign.bridge`: "Fix the bridge here" |
| `bay-missing-plank-w25` to `-e25` | `BOX` `0xffd75e` | Six strips at the tide trial's `deckPlankXs` (-2.5 to 2.5), z -1.25 to 1.25, at the water surface | While broken | One marker per plank slot the tide trial fills | none |
| existing `bay-signpost` | `signpost` | Harbor exit zone, unchanged | Always | Return path | `bay.sign.toHarbor`: "Back to Welcome Harbor" |

The tide trial draws its own deck planks above the water from the same `deckPlankXs`, so the
markers sit under them and are covered as planks arrive. LAI 01 confirmed on 2026-12-06 that its
bridge-activity changes leave `deckPlankXs`, the approach zone and the 3D bridge unchanged.

## Panel adventures (Sprout direct route and Pathfinder panel)

"Three Planks for the Bridge" and "Repair the Moonlight Bridge" are panel adventures. LAI 01 adds
a code-drawn inline SVG of the bridge on `fix/LAI-NAV-01-pbb-direct-entry`. No 2D bridge, plank or
missing-plank image exists in the repository, and none is acquired. The SVG matches the 3D bay:

| Element | Colour |
|---|---|
| Old or broken plank | `#8a6a45` (`bridge-plank` base colour) |
| Fixed plank | `#caa768` (`bridge-plank-repaired` base colour) |
| Water | `var(--color-sky)` `#6cc3e8`, deeper band `var(--color-primary)` `#0b5a85` |
| Missing-plank outline | dashed `var(--color-primary-deep)` `#06344f` |
| Missing-plank marker | `var(--color-sun)` `#ffd75e` fill, `#06344f` stroke (same colour as the 3D markers) |

"Missing" is never shown by colour alone: the dash pattern and the marker shape carry it. The
picture is decorative (`aria-hidden`); the prompt text carries the meaning. LAI 01 leaves an
optional `assetId` on the scene so an approved 2D asset can replace the SVG later; any such
asset is a future owner decision.

## Interaction highlights

The manifest schema has no highlight or beacon primitive. The signs and markers above give
static guidance. A pulsing highlight on the next interactable (Pip, the bridge approach) is engine
work for LAI 04 and is not proposed as an asset.

## Gaps (owner decisions, nothing acquired)

| Gap | Status |
|---|---|
| Readable sign text | D24 decided: code canvas texture, LAI 04. The manifest field shape is agreed with LAI 04. |
| Art upgrade of WH and PBB primitives | Q1 decided: not in this P0 |
| Approved 2D bridge or plank image for the panel | None needed now; the SVG stands. A future asset is a new owner decision. |
| Animated highlight | Engine feature (LAI 04), not an asset |
| Realm audio for WH and PBB | Unchanged: `ASSET_REALM_MANIFESTS.md` row 36 |

## Verification

Checked on `fix/LAI-NAV-07-destination-visual-guidance` (base `125d95dc`), through
`scripts/dev/test_gate.py`:

- 21 targeted Vitest files, 211 tests passed. They cover the Welcome Harbor hub and both
  manifests and locations, walkability, colliders, bindings, scene layout, the asset index, asset
  usage, missing-model placeholders, collision profiles, bridge fall recovery, Phaser parity, the
  tide trial config and the content export.
- `npm run typecheck`, `npm run content:check` and `npm run golden:check` exit 0.
- The scene asset index lists asset ids in first-use order, so the new scenery signs move
  `signpost` earlier for both regions. `content/derived/scene-asset-index.json`, the content
  export and the golden `contentDigest` were regenerated with `npm run content:export` and
  `npm run golden:generate`. The dock-sign copy change also reaches `interactions.json`.

Deferred to LAI 05's integration candidate: browser and WebGL visual checks, full suites, lint.
