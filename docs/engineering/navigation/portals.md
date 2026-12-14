# Typed portals, exit anchors and spawn bindings (NAV-ENGINE-04)

Status: In Development (NAV-ENGINE-04, [card j1KPzXEV](https://trello.com/c/j1KPzXEV), parent
NAV-ENGINE [TQhTRsNP](https://trello.com/c/TQhTRsNP)). Owner: LAI 12. Started under the owner's
dependency waiver OD-2 (2026-12-12, `docs/engineering/owner-decisions-2026-12-12-four-engine.md`):
NAV-ENGINE-01, NAV-ENGINE-02 and ASSET-NAV-01 are merged and stay open for Owner QA. Not
owner-accepted.

## Why

A way out of a 3D scene used to be a bare string: a NAVIGATE `to` such as `world`,
`world/castle-writing-room` or `locations/pirate-builder-bay`, read differently by each caller
(GE-077 redirects, the band's entry for a registered Place, the harbor resolver). Nothing checked
that a string led anywhere, and the same `locations/<slug>` meant the band's 3D entry on an
interaction but the plain Place page on the "prefer not to walk" link. Portals make each way out
one typed, named, validated thing.

## The words (`game/src/navigation/portals.ts`, `@lai/game-engine/navigation`)

| Type | Meaning |
|---|---|
| `PortalTarget` | Where a portal leads: `standard-exit` (`harbor`, `leave-island`), `destination` (a world graph `DestinationNode.id`), `area` (a 3D region with no destination of its own), `place-page` (a Place's own page) or `route` (an authored relative path the standard set does not cover, door rule 5). |
| `PortalId` | Always `portalIdFor(target)`: `harbor`, `leave-island`, `destination:<id>`, `area:<region>`, `place-page:<slug>`, `route:<path with . for />`. A semantic id, so one target has one id. |
| `PortalDefinition` | `{ id, target, legacyTo? }`; `legacyTo` lists the strings the portal replaces. |
| `ExitAnchor` | `{ anchorId, portalId }`: a thing in a scene (an interaction id, or `copy.altNav`) bound to a portal. |
| `SpawnBinding` | `{ regionId, checkpointId }`: the authored checkpoint a child first stands on. A saved checkpoint still wins on return. |

`LocationDefinition` (the SDK, GE-075) gains two optional, additive fields: `exits`
(`ExitAnchor[]`, anchors unique) and `entrySpawn` (a checkpoint id). Existing definitions are
unchanged and still valid.

Checks, pure and host-agnostic:

- `validatePortalTable`: canonical ids, no portal twice, no legacy key claimed by two portals,
  every target known to the host's catalogues, and every route a plain relative path (lowercase
  slug segments; no `..`, scheme, query or `//`).
- `validateExitAnchors`: every anchor names a declared portal (`ORPHANED_EXIT`).
- `validateSpawnBindings`: every binding names an authored checkpoint of its own region.
  Walkability stays the graph validator's rule (`buildWalkGrid`), never a copy.

## The 3D runtime (`react/src/features/island-map/three/runtime/portals.ts`)

The shared interaction tables keep their `to` strings: the Phaser worlds, `phaserParity.test.ts`,
the content export and Django's imported content all read them. The runtime reads each one as a
portal in one place, and every href out of a 3D scene is built from the portal:

| `to` | As a NAVIGATE | As `copy.altNav` (key `altNav:<to>`) |
|---|---|---|
| `world` | `harbor`, through `harborHref` (D-NAV-16b) | `route:world` |
| `world/<slug>` with a 3D manifest | `area:<slug>` (GE-077) | `route` |
| `locations/<slug>`, a registered destination | `destination:<id>`, the band's entry, returning to this scene | `place-page:<slug>` (R6) |
| `locations/<slug>`, no destination | `place-page:<slug>` | `place-page:<slug>` |
| `explore/<region>` (Django scenes, #194) | `area:<region>` | `area:<region>` |
| anything else | `route:<path>` | `route:<path>` |
| `''` | none | none |

`WorldActionPanel` (NAVIGATE) and `sceneExit` (`copy.altNav`) now go through `navigateTarget`
or `altNavTarget` and `portalHref`. `portals.ts` is an engine file (engine boundary), so it never
imports the destination registry: the registry's answers (`destinationForPlace`, the band's entry
href) are injected as a `PortalRegistry`, bound in `portal/destinations/portalRegistry.ts`. No href changes: `portalGate.test.ts` holds every shipped
link to the href it opened on `main` `59c022bd`.

## The gate (`portalGate.test.ts`, unit tests, CI)

Over every shipped 3D manifest:

1. The portal table is exactly the reviewed list (15 portals today), each with the strings it
   replaces. A new way out shows up as a diff here.
2. The table validates clean against the destination registry, the shipped regions, the Place
   catalogue and the route table read from `AppRoutes.tsx`. A NAVIGATE to nowhere fails as
   `UNKNOWN_PORTAL_TARGET`.
3. No orphaned exit: every NAVIGATE and `altNav` is a declared portal.
4. Parity: each portal's href equals the href before portals.
5. Spawn bindings (the registry's `scene.spawnId`, else the region's first checkpoint) are
   authored checkpoints of their own region, on walkable ground in the start state, and are the
   checkpoint the scene really falls back to.

This sits beside the NAV-ENGINE-01 validator's gate (`navigationGraphValidation.test.ts`,
orphaned NAVIGATE targets, spawns and checkpoints off walkable ground, unreachable required
interactions), which already runs in CI unit tests. Its open findings are LAI-NAV-02c's and
NAV-ENGINE-01's, fixed in #314 (pending), not waived here.

## Arrival (04b): `game/src/navigation/arrival.ts`, `runtime/arrival.ts`, `runtime/arrivalLink.ts`

A child has one saved checkpoint across the whole island (`ChildWorldState.lastCheckpointId`).
A scene uses it only when it is that scene's own, else its first checkpoint. So walking back out
of the Writing Room put the child at the castle doors (`storykeeper-castle:entrance`) instead of
the Great Library beside the Writing Room door.

**The rule** (`resolveArrival`, pure, in the engine package):

1. `portal`: the child came through a portal from another scene. They arrive at this scene's
   authored checkpoint nearest its exit anchors that lead back to that scene (an Area portal to
   it, or the standard harbor exit when they came from the harbor). Ties go to the earlier
   authored checkpoint.
2. `saved`: the saved checkpoint, when it is this scene's.
3. `first`: the scene's first authored checkpoint.

**The link contract.** A scene-to-scene portal's href carries `?from=<regionId>`, the scene the
child left: an Area portal, and (BR20) a destination portal whose entry for the child's band opens
another 3D scene, such as the mended bridge from Welcome Harbor to Pirate Builder Bay. A
destination that opens a page (a Sprout's bridge adventure) or the standard harbor exit gets
nothing. Nothing else is added and nothing else is read:

- `from` is a region id, checked as a lowercase slug of at most 64 characters, and ignored when
  it names this scene. A `from` the scene has no door back to gives no anchors, so rule 2 or 3
  applies: a hand-edited address can only choose among the scene's own authored checkpoints.
- A position never comes from the address or from saved data; only authored checkpoint ids.
- On arrival the view saves the arrival checkpoint (the existing `saveCheckpoint`, the same
  PATCH a walked-through checkpoint makes) and then drops `from` with a history replace. Until
  that save succeeds `from` stays, so a refresh in the middle of the transition arrives at the
  same checkpoint; after it, a refresh uses the saved checkpoint, which is the same one.
- Nothing is persisted in a new form: no stored `to` string, content format or Django field
  changes. The only child-visible change is the `?from=` on the Writing Room's way back and on
  the harbor's mended bridge to the bay.

The gate checks every shipped scene-to-scene portal has a way back in the arriving scene, and
that the arrival checkpoint stands on walkable ground in the start state (`arrival.test.ts`).

## Transition preload (NAV-ENGINE-PRELOAD-01): `runtime/sceneHandoff.ts`

The Asset Engine's transition pattern is `await preloadScene(nextId, nextScope)`, then
`previousScope.dispose()` (`assets/scenePreload.ts`). A route change unmounts the old scene
before the next one has built its own `location-assets` scope, so navigation bridges the gap:

- Following a portal ("Go there") whose href opens a source 3D scene (`sceneIdForHref`: an
  Area, the harbor, or a destination that opens in 3D for this band) starts a handoff: a
  `location-assets` scope preloads the next scene through the scene's own
  `LocationEngineAssets.preloadScene`.
- The next scene, once its entry preload settles, frees the handoff (`createLocationEngine`). A
  scene without a preload frees it at once; a handoff for another scene is replaced; an
  unsettled handoff is freed after 30 s.
- Navigation decides when; the Asset Engine decides what and how. No new loader, cache or
  eviction policy (`evictUnused` stays `'never'`). Shared with LAI-13 (asset engine).

## Slices

| Slice | What | State |
|---|---|---|
| 04a | Portal, exit-anchor and spawn-binding schema; `LocationDefinition.exits` and `entrySpawn`; the runtime portal table; NAVIGATE and altNav hrefs through portals; the gate | In development (this PR) |
| 04b | Arrival across scene transitions (`returnToCheckpoint`), and resume after a refresh mid-transition | In development (stacked on 04a) |
| 04c | Named DOOR anchors from ASSET-NAV-01 metadata (D-ASSET-1) bound to portals and spawns | Not started |

## Not in this card without an owner decision

- **Rewriting the `to` strings in the shared tables as portal ids.** They are also read by the
  Phaser worlds (bug fixes only, ADR-020), the content export schema and Django's imported
  content (ADR-047: an import never silently overwrites). Changing the stored form is a content
  schema change across those, so 04a reads them as portals instead. Raised with the manager.
- Recast/Detour and navigation meshes: Phase 2 only, with an ADR and owner approval.
