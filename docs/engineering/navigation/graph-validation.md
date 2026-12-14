# Navigation graph validation

Status: Development Complete (NAV-ENGINE-01, [card #381](https://trello.com/c/JphjTJM7), parent
NAV-ENGINE [#380](https://trello.com/c/TQhTRsNP)). Owner: LAI 12, World Navigation and Routing.
Not owner-accepted.

Before this check, owner QA found orphaned exits, unsafe spawns and unreachable required
interactions by hand. `game/src/navigation/reachability.ts` answers one scene at a time. The
navigation graph validator runs read-only checks over every shipped 3D scene in one test.

## Pieces

| Piece | Path | What it does |
|---|---|---|
| Validator | `game/src/navigation/graphValidation.ts` | Pure, typed checks over host-agnostic scene data. No React, Three.js, Django or AWS. |
| Validator unit tests | `game/src/navigation/graphValidation.test.ts` | Small synthetic scenes for every check. |
| Shipped-scene test | `react/src/features/island-map/three/runtime/navigationGraphValidation.test.ts` | Turns every manifest in `SOURCE_LOCATION_MANIFESTS` into validator scenes, runs the validator and compares the result with the allowlist. |

The validator does not re-implement any rule. It uses the existing ones:

- **Walkable ground** is `buildWalkGrid(...).isFreeAt` (`walkGrid.ts`). This covers wall
  inflation (agent radius + skin + clearance), the controller's step and clearance rules,
  hazard margins and bounds.
- **Reachable** means `unreachableTargets` (`reachability.ts`) over `floodReachable`
  (`pathSearch.ts`). This is the same grid and the same no-jump search a Sprouts child's tap
  uses. Walking links never include a jump, so here "reachable" also means "has a non-jump
  route".
- **Scene geometry** comes from `manifestWalkability` (`runtime/manifestWalkability.ts`). It
  reads colliders, fixed and non-fixed platforms, hazards, bounds and targets as the guided
  mode reads them. Grid options are the defaults, as in `guidedWalk.ts`.

## The checks

Each finding is typed data: `{ kind, sceneId, subjectId, detail }`. Its stable key is
`<kind>|<sceneId>|<subjectId>` (`navigationFindingKey`).

| Kind | Reported when |
|---|---|
| `ORPHANED_NAVIGATE_TARGET` | A NAVIGATE `to` resolves to no known route or region. |
| `SPAWN_OFF_WALKABLE` | The spawn point is not on walkable ground in the start state. |
| `CHECKPOINT_OFF_WALKABLE` | A region checkpoint or platforming course checkpoint is not on walkable ground in the start state. |
| `REQUIRED_INTERACTION_UNREACHABLE` | No walking path from the spawn reaches a required interaction in any of the scene's world states. |
| `REQUIRED_STEP_NO_WALK_ROUTE` | The scene enables jumping and a required adventure step has no non-jump route from the spawn in any world state ([jumping standard](../../adventures/jumping-standard.md) rule 3, [accessibility standard](../../adventures/accessibility-standard.md)). |

### How the shipped-scene test builds scenes

- **Scenes.** There is one scene per manifest (id = `regionId`). Where `platformingByBand`
  replaces a band's platforming, there is also one scene per such band (id =
  `<regionId>@<band>`, via `manifestForBand`). `platformingBySetting` variants are not
  checked yet.
- **World states.** `start` uses `NO_WORLD_STATE`. `progressed` has every world-change key,
  item and discovery that any `*_PRESENT` / `ITEM_OWNED` requirement in the manifest names. A
  target counts as reachable when either state reaches it: a mended bridge is progression,
  not a defect. Spawns and checkpoints are checked against `start`.
- **Spawn.** `resolveSpawnCheckpoint(regionId)` returns the region's first authored
  checkpoint. Other checkpoints are the manifest's `checkpoints.ids` (positions from
  `ALL_CHECKPOINTS`) plus `platforming.checkpoints` (as `course:<id>`).
- **Required interactions.** Every `manifest.interactions` id except
  `hiddenInteractionIds` (secrets). Targets are resolved as `walkTargetsOf` resolves them:
  the bound prop or NPC, otherwise the walk-in zone, otherwise the `targetId` entity.
- **Required steps.** Every `adventureBindings` entry, as
  `<templateSlug>:<stepId>:<optionId>` pointing at its `entityId`. An entity can be a walk-in
  zone (for example, the castle's tower windows), so the adapter adds every manifest zone as a
  rect target. Jumping counts as enabled unless `movement.jump.enabled` is `false`.
- **NAVIGATE links.** Every interaction whose action is `NAVIGATE`, plus `copy.altNav`. They
  are checked once per manifest (on the base scene, not on band scenes).
- **Known destinations.**
  - Routes: every `/island/:childId/...` route literal in `src/app/AppRoutes.tsx`, read as
    source text, plus `LOCATION_WORLD_ROUTE` (`explore/:regionId`).
  - Params with a catalogue must name a real entry: `locationSlug` (`ISLAND_LOCATIONS`),
    `worldSlug`, `storySlug`, `templateSlug` and `regionId` (shipped manifests). Other params
    match any segment.
  - `threeRegionForNavigation` runs first, so `world` and `world/<slug>` resolve to 3D
    regions as they do at runtime.
  - A query string or hash is ignored. `''` is the island root.

  There is no destination registry yet; that is LAI-NAV-04's contract and then NAV-ENGINE-02.
  When it lands, `destinations()` in the test should read it instead of `AppRoutes.tsx`.

## The allowlist

`KNOWN_FINDINGS` in the shipped-scene test lists findings that are known on `main`. The test
fails on any finding not in the list. It also fails on any listed entry that no longer occurs,
so the PR that fixes a finding removes its entry. Each entry needs a Trello card URL and a note.

The list is empty. #302 recorded four storykeeper-castle findings (three on `main` `5c53ef9a`
on 2026-12-07, and the Writing Room door, LAI-NAV-02c, on `main` `8c888709` on 2026-12-12).
#314 (LAI-NAV-02b and LAI-NAV-02c) fixes all four, and, merging after #302, removes them
(owner direction, recorded on #302 and the NAV-ENGINE-01 card on 2026-12-08):

| Key | Cause, fixed by #314 |
|---|---|
| `REQUIRED_INTERACTION_UNREACHABLE\|storykeeper-castle\|castle-painted-words` | Illustration Studio: the 0.3 m red, blue and yellow pads, with the easel and paint table, sealed the `castle-painted-wall` walk-in zone (Pathfinder platforming). |
| `REQUIRED_INTERACTION_UNREACHABLE\|storykeeper-castle\|castle-painted-words-again` | Same zone (the replay after `STUDIO_PAGE_MENDED`). |
| `REQUIRED_STEP_NO_WALK_ROUTE\|storykeeper-castle\|secret-door-chapter-1-three-clues:order-the-clues:clue-note` | Great Library: the 0.3 m `storybook-pathway` pads and the dais closed the strip along the north shelves, leaving `library-clue-note` beyond its approach range. |
| `REQUIRED_INTERACTION_UNREACHABLE\|storykeeper-castle\|castle-writing-room-door` | Great Library: the 0.3 m page stones sealed the corridor to the always-open Writing Room door (zone x 9.45 to 10.4, z -3.1 to -2.35) in the Pathfinder and Explorer variants. |

No orphaned NAVIGATE targets and no spawns or checkpoints off walkable ground were found.

## Limits

- Host terrain height is not modelled (walk grid step B2). Raised floors built from boxes are
  (GE-NAV-VAL-01): a route climbs authored stairs and ramps of steps when every rise is within the
  0.25 m step, drops off any edge, and never climbs a taller block or stands on a Solid box. One
  floor per point: no multi-storey layering. The controller's `maxWalkableSlope` applies to host
  terrain only, so it does not apply here yet.
- Reach to a target point inside a large solid object (a cottage, a big board) is the distance to
  the point less how deep the point sits in the object (its inset: the shortest distance to the
  edge of a blocking box that contains it), with the same approach range (2.5 m), not the distance
  to its centre (GE-NAV-VAL-01). The runtime's aim ray (4 m to the mesh) reaches it from there. A
  door in a long wall is therefore reached near the door only, never from anywhere along the wall
  (LAI-12 review of #399; the long-wall test in `raisedFloors.test.ts`).
  This assumes the blocking footprint sits close to the visible mesh. A collider padded well beyond
  the mesh could make a target look reachable that the 4 m aim ray cannot reach (no case today;
  LAI-14 review of #399).
- Reachability floods out from the spawn only. A required target on a lower floor reached by a
  drop, with no stairs back up, still passes, although the child could not walk back to the exit.
  No such one-way area exists in today's realms (LAI-14 round-trip check, 2026-12-13: 0 one-way
  cells in every scene and band). A reverse-flood guard is a proposed follow-up.
- Reach is horizontal: a target on a terrace counts when a reached cell is within range on the
  ground plane, at any height.
- A non-fixed platform's rest box always blocks (the existing `manifestWalkability` rule).
  This is conservative for a platform hidden until a signal fires.
- Two world states only (`start` and all gates open). Intermediate orders of progression are
  not enumerated.
- Grid options are the defaults. A manifest's `movement.collision` override is ignored, as it
  is in the guided mode.
- Course goals (`platforming.goals`) are not treated as required. Jump courses may be
  optional by the jumping standard.

## Running it

```bash
cd game && npx vitest run src/navigation/graphValidation.test.ts
cd react && npx vitest run src/features/island-map/three/runtime/navigationGraphValidation.test.ts
```

**In CI.** The shipped-scene test runs in the "Typecheck, lint, unit test, build" job through
`npm run test` (the React workspace's Vitest). That script does not run the `game/` workspace's
tests, so the job has its own "Game engine unit tests" step, `npm run test -w @lai/game-engine`,
which runs the whole engine suite, the validator's unit tests included.
