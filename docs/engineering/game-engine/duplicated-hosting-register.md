# Game Engine Core: duplicated engine-hosting register (OD-4)

- **Status:** Proposed (documentation only; nothing is migrated or removed by this document)
- **Owner:** Project owner
- **Last reviewed:** 2026-12-13 (LAI-14 review: the D6 importer count rechecked on `main` `fae774bd`; sections 6 to 8 added from LAI-14's #410). Measured on `main` `59c022bd` unless a row says otherwise
- **Related ADRs:** ADR-020, ADR-059
- **Related tickets:** GE-076 (Trello BWJzdJeg), ENG-V1-00 (m0zje5c0), GE-MIG-01 to GE-MIG-08 (post-release, Trello Backlog; linked in section 4)
- **Canonical sources:** owner decisions 2026-12-12, OD-4 (`docs/engineering/owner-decisions-2026-12-12-four-engine.md`, commit `75fe1209` on the manager branch `claude/happy-hopper-nfj7c3`, not yet on `main`);
  [legacy-retirement-plan.md](legacy-retirement-plan.md) (GE-076 checklist; this register updates its section 2 with per-location detail)

**Decision (OD-4, owner, 2026-12-12; D-GE-4, 2026-12-07):** the realm migrations stay deferred until
after the first production release. No broad migration of realm platform, checkpoint or hazard
code before then. A pre-release change needs a demonstrated release-blocking defect **and** a
separate owner approval. This register records where engine hosting is duplicated today, what each
copy duplicates and the risk, so the post-release tickets (section 4) start from facts.

## 1. The hosting paths

| Host | Where | Used by | Lines |
|---|---|---|---|
| Live location runtime | `react/src/features/island-map/three/runtime/createLocationEngine.ts`, mounted by `ThreeLocationWorldView.tsx` | Every shipped 3D location and every server-built realm Area | 2,524 (1,770 at the GE-076 audit, 2026-11-19) |
| Engine bridge inside the live runtime | `react/src/features/game-engine/bridge/engineBridge.ts` (a `WorldExtension`) | Server realms' `scene.engineBridge` capabilities; Storykeeper Castle | runs an `EngineRuntime` per visit, ticked by the live host |
| Engine runtime | `game/src` `createEngineRuntime`, `createStandardEngine` | Production: only through the bridge. Directly: the dev-only Game Engine Playground (`import.meta.env.DEV`) | — |
| Sandbox host | `react/src/features/island-map/three/sandboxScene.ts`, `sandboxTriggers.ts` | `/island/:childId/world/three-sandbox` | 217 + 36 |

The engine runtime is the target. The live runtime is the production host. The bridge is how
engine capabilities reach the live host without a second host (GE-065, decision 2026-11-19).

## 2. What is duplicated, by concern

| # | Concern | Live copy | Engine copy | Guard today | Risk |
|---|---|---|---|---|---|
| D1 | Platform motion maths | `platforms/platformMotion.ts` (173 lines) | `game/src/components/pathMotion.ts` | Port with source note; LAI-14's #384, parked post-release under GE-MIG-04, moves the live system onto `pathMotion` with a trajectory golden | A fix to one curve does not reach the other: platforms in different realms move differently |
| D2 | Platform system (static, moving, plates, switches, appearing, vanishing, bounce) | `platforms/platformSystem.ts` (623), `platformPresentation.ts` (230), types in `platformSpec.ts` (662, 12 non-test importers) | `components/platforms.ts`, `components/triggers.ts` via `gameplay.platforms` | Per-realm suites | Two behaviours for one authored concept; in the Heart both run **in one scene** (section 3) |
| D3 | Course checkpoints and hazards | `platforming` checkpoints and platform hazards in the live runtime; region-play `effects.checkpoints` | `gameplay.checkpoints`, `gameplay.hazards` via the bridge | Per-realm suites | Recovery (where the child returns, what they hear) can differ between locations |
| D4 | Atmosphere (fog, sky ribbons) | `runtime/visual/atmosphere.ts` (261), also read by `region-play/regionManifest.ts` | `environment/weather`, `lighting`, `particles` | North Pole snow parity (layout v5) | Visual drift; two quality and reduced-motion paths |
| D5 | Avatar and animation | `playerAvatar.ts` (434), `playerAnimation.ts` (361) | `character/avatar.ts`, `animation/*` | — | The OD-8 humanoid standard must be applied twice until the swap |
| D6 | Presentation event bus | `worldEngineEvents.ts` (`WorldEngineEventBus`, 210, 23 non-test importers on `fae774bd`) | `core/eventBus.ts`, `contracts/engineEvents.ts` | Payload parity test | Low while the parity test holds |
| D7 | Collision world | The live runtime's collider list (one provider after GE-PHYS-01, #388, open) | The bridge mirrors host colliders into its own provider (`createHostMirroredPhysics`) | #388 combines bridge queries with the host's | Before #388: a bridge raycast or overlap misses host-only colliders |
| D8 | Walkability input (scene → walk grid) | `liveWalkability` in `createLocationEngine.ts` (guided walk) | `manifestWalkability.ts` (154, source manifests); `test/crossRealm/navigationScene.ts` (334, server realms, LAI-14) | Validator tests; GE-NAV-VAL-01 (#399) | Three builders of one input: the validator can pass a scene the runtime walks differently |
| D9 | Location definitions | TypeScript manifests (`runtime/manifests/*`) | GE-075 `LocationDefinition`s (`runtime/locations/*.location.ts`) | 26 parity tests | Definitions exist for 6 of 8 source locations and run nowhere in production; they can drift silently |
| D10 | Sandbox host | `sandboxScene.ts` builds its own controller, pointer controls and triggers | The standard runtime | Sandbox tests | Engine fixes (controller, input) reach it only through the shared modules it imports |

## 3. By location

Counts are from `main` `59c022bd` (server scenes: `lai/apps/regions/*_scene.json`; source
manifests: `react/src/features/island-map/three/runtime/manifests/`).

| Location | Host | Live platforms | Bridge platforms | Checkpoints | Atmosphere | Other duplication | Risk before release |
|---|---|---|---|---|---|---|---|
| North Pole Village (server realm, three bands) | Live + bridge | **16** (`scene.platforming`, all) | 0 | Bridge (11) | Live `fog`, `skyRibbons`; snow on the bridge | D5, D6, D8 | Medium: every platform on the live system, fog live, snow engine |
| Heart of Firepeak (server realm) | Live + bridge | **32** | **1** | Bridge (8) | — | D5, D6, D8 | **Highest:** two platform systems in one scene (update order, presentation and recovery differ) |
| Firepeak Volcano (server realm) | Live (no `engineBridge` in `firepeak_seed.py`) | 0 | 0 | Live, region-play `effects.checkpoints` | — | D3, D5, D6, D8 | Low |
| Crocodile Creek (server realm) | Live + bridge | 0 | 42 | Bridge (6) | — | D5, D6, D8 | Low: fully on the bridge |
| Treasure Cove and Pirate's Leap | Live + bridge | 0 (course v4) | 30 | Bridge | — | D5, D6, D8 | Low |
| Storykeeper Castle | Live + bridge | **15** (`castleRooms/castlePlatforms.ts`, plus a Sprout variant) | 0 | **Live** (castle pending, GE-076 item 4) | Live (`scene.atmosphere`) | D5, D6, D9 | Medium: platforms, checkpoints and atmosphere all live |
| Castle Writing Room | Live | Reading steps (`castleWritingRoom.ts`, per band) | 0 | Live | — | D5, D6; no `LocationDefinition` | Low |
| Welcome Harbor, Pirate Builder Bay, Clockwork Harbor, Dragon's Sanctuary, Fossil Ridge Camp | Live | 0 | 0 | — | — | D5, D6, D9 (definitions exist) | Low |
| Wonderwild Forest | Live | 0 | 0 | — | — | D5, D6; no `LocationDefinition` | Low |
| Three.js sandbox | Sandbox host | 0 | 0 | — | — | D10 | Low |

No duplication found here is a demonstrated release-blocking defect today. If one is found, it goes
to the owner for the separate approval OD-4 requires; it is not fixed under these tickets.

## 4. Post-release tickets (v1.1)

Each ticket keeps the GE-076 rule: nothing is removed until all its consumers have migrated and
regression evidence exists. LAI-11 (engine) owns the engine side; LAI-14 (game integration)
contributes the integration side named in each row, and owns GE-MIG-08, which is the regression
gate for the rest.

| Ticket | Scope | Engine side (LAI-11) | Integration side (LAI-14) | Depends on |
|---|---|---|---|---|
| [GE-MIG-01](https://trello.com/c/lnIRIwfQ) | North Pole platforms (16) onto `gameplay.platforms` | Any missing platform capability; motion parity | Layout change through the realm owner; trajectory goldens; North Pole suites and cross-realm validator unchanged | GE-MIG-08 |
| [GE-MIG-02](https://trello.com/c/xgAAk7MS) | Heart of Firepeak live platforms (32) onto the bridge, ending the mixed scene | Same | Same, for the Heart; lava recovery unchanged | GE-MIG-08 |
| [GE-MIG-03](https://trello.com/c/wIERxAVf) | Storykeeper Castle and the Writing Room: platforms and checkpoints onto the bridge (GE-076 items 3 and 4) | Same; checkpoint parity | Castle suites, castle movement audit | GE-MIG-08 |
| [GE-MIG-04](https://trello.com/c/Foez6RZE) | Move `platformSpec` types to the engine contracts; retire `platformSystem`, `platformMotion`, `platformPresentation` and their wiring (item 5) | Owns | Every importer on the new types; realm suites | GE-MIG-01 to 03 |
| [GE-MIG-05](https://trello.com/c/gM3fhDsP) | Atmosphere: North Pole fog and sky ribbons, castle atmosphere onto environment capabilities; retire `atmosphere.ts` (item 6) | Owns | Visual parity per tier and band | GE-MIG-08 |
| [GE-MIG-06](https://trello.com/c/pMvO9Yiu) | Runtime swap per source location (eight manifests); add the missing Wonderwild and Writing Room definitions (item 7, first half) | Owns | Location suites and parity tests unchanged; browser QA steps | GE-MIG-04, 05 |
| [GE-MIG-07](https://trello.com/c/uVMOsBgx) | Retire the live host: avatar and animation (after OD-8), `WorldEngineEventBus`, the bridge's mirrored physics, `createLocationEngine`; move the sandbox onto the standard runtime (item 7, second half) | Owns | Every consumer migrated; full regression | GE-MIG-06 |
| [GE-MIG-08](https://trello.com/c/0ILf3uAC) | Integration harness: one scene-to-walk-input adapter shared by the guided walk, the source-manifest validator and the cross-realm validator (D8); a per-course regression gate (trajectory goldens, validator allowlist, realm suites) that every migration above must pass | Reviews the adapter as engine owner | **Owns** | — |

## 5. What this register does not change

- No code, manifest, layout or test is changed by it.
- Pre-release, the engine keeps fixing defects in the shared modules both hosts import (the
  controller, camera, input, physics provider, navigation), because a fix there reaches every
  location. That is not a migration.
- #384 (LAI-14) is parked post-release under GE-MIG-04 (OD-4); this register lists it under D1 only.

## 6. Python-side counterparts (from LAI-14's #410)

The server authors the live shape, so each realm migration also retires Python code. Checked on
`main` `fae774bd`.

| # | Where | What it duplicates | Retires with |
|---|---|---|---|
| P1 | `lai/apps/regions/platforming.py` (`layout_problems`) | Validation of the live `scene.platforming` shape. Crocodile Creek validates its whole course in the live shape (`authored_course`) although it plays on the bridge | D2 and D5 (GE-MIG-01 to 04) |
| P2 | `lai/apps/regions/engine_bridge.py` (`live_platform_ids`) | The cross-check between live platform ids and bridge ids | The last scene with live platforms (GE-MIG-04) |
| P3 | `north_pole_layout._platforming`, `firepeak_heart_layout.platforming`, `pirates_leap_seed.leap_platforming`, `crocodile_creek_layout.platforming` | Live blocks: zones everywhere, platforms only in the North Pole and the Heart | One ticket per realm, each with a `LAYOUT_VERSION` (or course version) bump and a parity test (GE-MIG-01, 02) |
| P4 | `firepeak_seed.py` (`effects`) | Volcano checkpoints and lava (D4) | The D4 ticket |

## 7. Stale entries in the retirement plan (from #410)

[legacy-retirement-plan.md](legacy-retirement-plan.md) is corrected under GE-076, not here:

- Section 1 lists eight re-export shims (`firstPersonController`, `playerPresentation`,
  `jumpConfiguration`, `locomotionConfiguration`, `playerCamera`, `pointerControls`,
  `cameraPreference`, `playerCollision`). None exists under `react/src/features/island-map/three/`
  on `fae774bd`; the engine modules stay in `game/src`. The rows can be marked removed.
- `createLocationEngine.ts` (D9 there) is 2,524 lines on `fae774bd`, not about 1,770.
- The platform motion row (D1) changes to retired when #384 merges post-release.

## 8. Guards each post-release ticket keeps green (from #410)

- `react/src/test/crossRealm/crossRealmNavigation.test.ts`: the navigation validator per realm,
  with no new findings.
- `react/src/test/crossRealm/checkpointRespawn.test.ts`: checkpoint publish and resume.
- `react/src/test/crossRealm/serverCompletion.test.tsx`: challenge completion and state
  restoration go through the server-authoritative path in every server-built realm.
- The golden platform trajectories from #384 (`platformEngineMotion.test.ts` with
  `fixtures/platformMotion.golden.json`), once it merges. New keys are added with
  `LAI_RECORD_PLATFORM_GOLDEN=1`; existing keys are never rewritten.
