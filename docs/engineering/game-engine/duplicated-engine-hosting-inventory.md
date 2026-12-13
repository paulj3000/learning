# Duplicated engine-hosting code: integration-side inventory (OD-4)

Status: **Input for LAI-11's post-release migration tickets.** Written by LAI-14 (integration and
quality) on 2026-12-12, at `main` `59c022bd`. This is an inventory, not a plan, and it changes no
code. Owner decision OD-4 (`docs/engineering/owner-decisions-2026-12-12-four-engine.md`, commit `75fe1209`, not yet on `main`) keeps the D-GE-4
deferral: there is no realm platform, checkpoint or hazard migration before the first production
release. A pre-release exception needs a demonstrated release-blocking defect and separate owner
approval. The owning plan stays [legacy-retirement-plan.md](legacy-retirement-plan.md) (LAI-11).
This document lists what the integration side sees today, so each row can become a ticket.

Line counts are `wc -l` at `59c022bd`. "Production importers" excludes tests.

## 1. Duplicated modules

| # | Concern | Live (React host) | Engine (`game/src`) | Production importers of the live module | Who still runs the live path | Release-critical? |
|---|---|---|---|---|---|---|
| D1 | Platform motion maths | `platforms/platformMotion.ts` (173) | `components/pathMotion.ts` | `platformSystem.ts`, `platformPresentation.ts` | Every live platform below | No. **Draft PR #384** removes it, with golden-trajectory parity for 11 realm platforms and 8 synthetic specs. #384 is parked post-release (manager ruling 2026-12-13, label `post-release`, GE-MIG-04). |
| D2 | Platform system: static, moving, plates, switches, appearing, vanishing, bounce | `platforms/platformSystem.ts` (623), `platforms/platformPresentation.ts` (230) | `components/platforms.ts`, `components/triggers.ts` | `runtime/createLocationEngine.ts`, `runtime/ThreeLocationWorldView.tsx` | North Pole `north_pole_layout._platforming` (platforms incl. `np-sleigh`, `np-conveyor`, the lake floe ride); the Heart `firepeak_heart_layout.platforming` (platforms incl. `fh-forge-lift`, `fh-summit-shuttle`, recovery leads); castle `castleRooms/castlePlatforms.ts`, `castleWritingRoom.ts` | No (works; covered by the cross-realm validator and checkpoint tests) |
| D3 | Platform manifest types | `platforms/platformSpec.ts` (662) | the spec types in `components/platforms.ts` and `components/checkpoints.ts` (no `contracts/` file yet) | 11: `locationManifest.ts`, `validateLocationManifest.ts`, `manifestWalkability.ts`, `manifestForSetting.ts`, `region-play/regionManifest.ts`, `castlePlatforms.ts`, `castleWritingRoom.ts`, `platformCopy.ts`, plus D1 and D2 modules. The test-side `test/crossRealm/navigationScene.ts` imports it too. | Every manifest | No. It moves last, after D2, because the manifest validators use it. |
| D4 | Course checkpoints and hazards (region-play effects) | `extensions/regionPlay/areaEffectsScene.ts` (362): lava that returns the child, safe checkpoints, passages, the safe way back, all from `scene.effects` | `components/checkpoints.ts`, `components/hazards.ts`, via the bridge (`gameplay.checkpoints`, `gameplay.hazards`) | the region-play scene | **Firepeak Volcano** (`firepeak_seed.py` `effects.checkpoints`, lava). This is the migration on HOLD under D-GE-4 and OD-4. | No |
| D5 | Course checkpoints in live platforming | `platformSystem.ts` checkpoints and hazards (`scene.platforming`) | same as D4 | as D2 | castle rooms (pending). Done: Firepeak Heart (`d97f20c4`), North Pole (layout v5), Pirate's Leap (course v4), Crocodile Creek (on the bridge; its live block is zones only) | No |
| D6 | Atmosphere (fog, snow, sky) | `runtime/visual/atmosphere.ts` (261) | `environment/weather`, `lighting`, `particles` | `createLocationEngine.ts`, `region-play/regionManifest.ts` | Every Area still using `scene.atmosphere` (North Pole snow is done on the bridge) | No |
| D7 | Avatar and animation | `playerAvatar.ts` (434), `playerAnimation.ts` (361) | `character/avatar.ts`, `animation/*` | `createLocationEngine.ts` (and `playerAvatar.ts` imports `playerAnimation.ts`) | Every live location view | No. OD-8 (shared humanoid skeleton) affects the target. |
| D8 | Event bus and presentation events | `worldEngineEvents.ts` (210) | `core/eventBus.ts`, `contracts/engineEvents.ts` | 23 | Every live host; a parity test keeps the payloads equal | No. This is the widest fan-out, so it should be its own ticket. |
| D9 | Location runtime | `runtime/createLocationEngine.ts` (**2,524**; the retirement plan still says about 1,770) | `createEngineRuntime` + capabilities + the bridge | `ThreeLocationWorldView.tsx`, `region-play/regionAssets.ts`, `runtime/testing/engineHarness.ts` | Every location not yet runtime-swapped (GE-075, GE-076 step 3) | No. It retires last. Its `addMissingModel` is out of bounds for realm and integration agents. |

## 2. Python-side counterparts (the server authors the live shape)

| # | Where | What it duplicates | Note for the ticket |
|---|---|---|---|
| P1 | `lai/apps/regions/platforming.py` (`layout_problems`) | Validation of the live `scene.platforming` shape | Retires with D2/D5. Crocodile Creek validates its whole course in the live shape (`authored_course`) even though it plays on the bridge. |
| P2 | `lai/apps/regions/engine_bridge.py` `live_platform_ids` | Cross-check between live platform ids and bridge ids | Delete when no scene has live platforms. |
| P3 | `north_pole_layout._platforming`, `firepeak_heart_layout.platforming`, `pirates_leap_seed.leap_platforming`, `crocodile_creek_layout.platforming` | Live blocks: zones everywhere; platforms only in the North Pole and the Heart | Each realm's migration is one ticket with a `LAYOUT_VERSION` (or course version) bump and a parity test. |
| P4 | `firepeak_seed.py` `effects` | Volcano checkpoints and lava (D4) | Same ticket as D4. |

## 3. Stale entries in the retirement plan

- Section 1 still lists eight re-export shims with importer counts: `firstPersonController`,
  `playerPresentation`, `jumpConfiguration`, `locomotionConfiguration`, `playerCamera`,
  `pointerControls`, `cameraPreference` and `playerCollision`. The react-side re-export files
  (under `react/src/features/island-map/three/`) no longer exist on `main` `59c022bd`; the
  engine modules they re-exported remain in `game/src`. The shim rows can be marked removed.
- The line count for `createLocationEngine.ts` (D9) has grown from about 1,770 to 2,524.
- Platform motion row (D1): #384, parked post-release (GE-MIG-04), updates it to retired when it merges.

## 4. Suggested ticket order (post-release, v1.1)

1. D1: #384, parked post-release (GE-MIG-04).
2. One ticket per realm for D2 and D5: North Pole, Heart, castle. Each removes that realm's live
   platforms, bumps its layout version, adds golden parity like #384's, and keeps the cross-realm
   validator green.
3. D4 and P4: Firepeak Volcano onto `gameplay.checkpoints` and `gameplay.hazards`, with checkpoint
   resume parity. The integration-side tests already exist in `checkpointRespawn.test.ts`.
4. D3 and P1/P2 after the last live platform is gone.
5. D6, D7 and D8 as separate tickets. D8 has the widest fan-out.
6. D9 last, after every location is runtime-swapped.

Every ticket keeps the Phaser retirement gates. None changes `addMissingModel` without the
manager's coordination.

## 5. Integration-side guards each ticket should keep green

- `react/src/test/crossRealm/crossRealmNavigation.test.ts`: the navigation validator per realm,
  with no new findings.
- `react/src/test/crossRealm/checkpointRespawn.test.ts`: checkpoint publish and resume.
- `react/src/test/crossRealm/serverCompletion.test.tsx`: challenge completion and state restoration go through the
  server-authoritative path in every server-built realm.
- Golden platform trajectories (#384, parked; on its branch until it merges): `platformEngineMotion.test.ts` with
  `fixtures/platformMotion.golden.json`. Add new keys with `LAI_RECORD_PLATFORM_GOLDEN=1`;
  existing keys are never rewritten.
