# Engine capability matrix: Treasure Rush 2.0, Storykeeper Castle 2.0, Firepeak 2.0, North Pole 2.0, Pirate Builder Bay

- **Status:** Proposed (LAI 04, 2026-12-01). An audit and a recommendation; nothing here is an
  approval. Owner decisions and ADRs named below are still needed where marked.
- **Refreshed 2026-12-04** on `main` `919360d8`: the Creek set (#164, #166, #167, #181, #183,
  #185, #188, #189, #192) merged through #223. See "2026-12-04 verification" below.
- **Original baseline:** `main` `d17b530f`. Claims were checked with `git grep` and `git show` on `main`
  unless a PR is cited. Engine code checked: `game/src` (`@lai/game-engine`),
  `react/src/features/island-map/three/runtime`, `react/src/features/game-engine/bridge`,
  `react/src/features/island-map/three/extensions/regionPlay`.
- **Related:** [platforming-settings.md](platforming-settings.md),
  [target-commits.md](target-commits.md), [rolling-movers.md](rolling-movers.md),
  [abilities.md](abilities.md), [breakables.md](breakables.md),
  [water-recovery.md](water-recovery.md), [instanced-pickups.md](instanced-pickups.md),
  [camera-assist.md](camera-assist.md), `debug-mode.md` (PR #200), and the ER-01
  to ER-09 matrix in `docs/status/2026-11-30-tr2-01-er-completion-matrix.md` (PR #189).

## Source status

| Source | Ref | Status |
|---|---|---|
| TR2 `TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md` (ER-01..ER-16), `TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md` | main | **Approved direction** (owner 2026-11-28: O-1..O-6, O-8..O-10). O-7 (ER-15), O-11, O-12 (ER-16) and ER-12 swings returned for review |
| Pirate Builder Bay `PIRATE_BUILDER_BAY_REDESIGN.md` | main (#162) | **Merged but not approved**: "Proposed design"; PBB-1..PBB-5 open |
| Storykeeper Castle 2.0 `STORYKEEPER_CASTLE_2_ENGINE_REQUIREMENTS.md` (CR-1..CR-8) + VERTICAL_SLICE, IMPLEMENTATION_PLAN | `feature/storykeeper-castle-2-gameplay-first` `dfe1f751` (PR #177) | Proposed, open PR, D1 in review |
| Firepeak 2.0 `FIREPEAK_2_ENGINE_REQUIREMENTS.md` (FP-N1..FP-N3) | `feature/firepeak-2-gameplay-first` `7852887c` (PR #182) | Proposed, open PR |
| North Pole 2.0 `NORTH_POLE_2_ENGINE_REQUIREMENTS.md` (NP-N1, NP-N2, NP-N3, NP-N5; **no NP-N4**) | `feature/north-pole-2-gameplay-first` `39061a07` (PR #170) | Proposed, open PR |
| `REALM_REDESIGN_ROADMAP.md` | `docs/realm-redesign-coordination` `8f2a33cd` (PR #165) | Coordination record, open PR |

## 1. Existing (merged on main)

| Capability | Requirement IDs (by realm) | Evidence | Notes |
|---|---|---|---|
| Target commits: land after dwell, bounce, head bump (engine side) | TR2 ER-01; Castle ER-01 (slice); FP ER-01; NP ER-01; PBB J4/J5 `LAND` | `game/src/components/targetCommits.ts` (`PlayerLandedOn`, `PlayerBouncedFrom`, `PlayerBumpedHead`, `commitDwellSeconds`) | Bridge head bump and live relay are class 2 (#164, #167). Engine emits only; grading in Django (ADR-076) |
| Breakables (stomp/action, collider removal, reveal) | TR2 ER-02; Castle ER-02 (ink barrels, wax plugs, glyph tiles); FP ER-02 (rock walls, tubes); NP ER-02 (iced crates, snow piles) | `game/src/components/breakables.ts` (`BreakableBroken`, `removesColliders`, `reveals`) | Bridge views and ACTION route class 2 (#185) |
| Rolling telegraphed movers (scripted, no physics lib) | TR2 ER-03; FP ER-03 (rolling rocks); NP ER-03 (snowballs); PBB J4 barrels (optional); Castle: not needed | `game/src/components/rollers.ts`, `MIN_TELEGRAPH_SECONDS` in `hazards.ts`, `enabled:false` | **ADR-078 still Proposed** on main (DECISIONS.md:5051): owner ratification outstanding. Contact = recovery only |
| Zone-scoped abilities, no timer (jumpHeight override 0.2..2.5 m) | TR2 ER-04 (Bouncing Coconut); Castle ER-04 (Dandelion Puff, Quill Glide); FP ER-04 (Pumice Boots); NP ER-04 (Spring Boots) | `game/src/components/abilities.ts` (`AbilityGained`/`AbilityEnded`, `OVERRIDE_KEYS = ['jumpHeight']`) | Only `jumpHeight`. Speed / pickup radius / presentation abilities are class 3. Live-controller override class 2 (#167) |
| Named trigger zones in the engine (`PlayerEnteredZone`/`PlayerLeftZone`, optional `exploration.area.entered`) | Every realm that tracks zones today through the React `WorldTriggerTracker` (adoption: LAI-14) | `game/src/components/zoneEvents.ts` (GE-ZONE-01, `gameplay.zones`; same containment rule as the tracker; `TRIGGER` colliders `zone.<id>`) | Engine side only; the React runtime still uses its own tracker until a realm adopts the component |
| Variable-height jump (jump cut, min hop, fall gravity) | TR2 ER-05; Castle ER-05; FP ER-05; NP ER-05 | `game/src/movement/jumpConfiguration.ts` (`jumpCut`, `minHopMetres`, `fallGravityScale`), FPC `jumpCuttable` | Opt-in, default off |
| Platforming setting variants (Relaxed/Standard/Challenge) | TR2 ER-06; Castle, FP, NP ER-06; PBB §4 | `runtime/manifestForSetting.ts`, `locationManifest.ts:626` `PlatformingSettingVariant`, `createLocationEngine.ts:361` | Host wiring class 2 (#183); rollers off per setting (#192). Settings UI GitHub #187 unassigned (not engine) |
| Instanced pickups | TR2 ER-07; Castle ER-07 (Lost Letters); FP ER-07 (Ember Samples); NP ER-07 (gift bows); PBB doubloons | `island-map/three/extensions/regionPlay/instancedPickups.ts` (opt-in `instancedPickups` flag); trail helper `lai/apps/regions/trail_points.py` | Rendering is in the React Three region-play layer, not `game/` (correct) |
| Camera recentre assist | TR2 ER-08; Castle ER-08; FP ER-08 (Phase 4); NP ER-08 (Phase 4) | `game/src/camera/cameraAssist.ts`, `playerPresentation.ts:55` | Optional look-ahead not built (grep: none). Owner QA of feel outstanding |
| Water entry event, nearest recovery point | TR2 ER-09; Castle ER-09 (pond); FP ER-09; NP ER-09 | `game/src/components/hazards.ts:41,60,158` (`PlayerEnteredWater`, nearest candidate) | Splash on bridge class 2 (#188) |
| Portals (engine request event) | Castle CR-5 (engine part) | `game/src/components/portals.ts` (`PortalRequested{portalId,targetAreaId}`) | Host navigation and return spawn are LAI 01 / content (class 4). Waits on owner cove v11 decision |
| Signal-started lifts | Castle CR-8 (bubble lifts) | `platforms.ts` `MovingSpec.activeSignalId`, `mode: 'ONCE'`, `returnWhenInactive`; plates in `triggers.ts` | "Start on rider" = plate under the lift raising the signal. **Caveat:** moving platforms are `route: 'OPTIONAL'` only (`platforms.ts:6-8`); a lift on a required route needs a walk alternative |
| Surfaces and forces (friction, speed multiplier, WIND/CURRENT/CONVEYOR/UPDRAFT, signal-gated, never push into hazard) | FP: ash slowing, ledge wind; NP: belts as CONVEYOR; NP ice | `game/src/environment/volumes.ts`, `contracts/physics.ts:91-104`, `inactiveWhenSignalId` | Timed cycling is class 3 (FP-N2) |
| Water volumes with depth (wading) | PBB J5 tide tunnel | `game/src/environment/volumes.ts:68` `WaterVolumeSpec.depth` | |
| Weather as data, per location | NP interiors without weather; FP ASH kind | `game/src/environment/weather.ts` (realm may add kinds as data) | |
| Camera ceiling and boom collision | Castle CR-7 (partial) | `camera/capabilities.ts:42` `maxHeight`, `playerCamera.ts:86` `CEILING_MARGIN` | Location-wide only; per-room cap is class 3 |
| Guided tap-to-move and reachability (Sprouts) | TR2 §6; Castle §6; FP §6; NP §6 | `game/src/navigation/*` (`guidedMode`, `reachability`, `walkGrid`), `runtime/manifestWalkability.ts` | Per-Area reachability tests are content (class 4) |
| Platform limits (64/area, 0.8 m tops, 0.2..4 m/s) | TR2 ER-16 (baseline) | `platforms.ts:63` `maxPlatforms: 64` | Raising/measuring is class 3 |

## 2. Implemented, not merged (LAI 04 open PRs, 2026-12-04)

The 2026-12-01 rows (#164, #167, #181, #183, #185, #188, #192) are **merged** (#223, 2026-12-04)
and count as section 1 now.

| Capability | Requirement IDs (by realm) | PR | Notes |
|---|---|---|---|
| The child's per-visit easier choice: range resolver, served range, scene rebuild at the latest checkpoint | ER-06 (ADR-077 decision 5, GitHub #187); every realm with platforming | #201 | Now on main as its base |
| The child's in-world "How tricky?" control | ER-06, #187 (LAI 05 assigned it to LAI 04) | #208 (stacked on #201) | Creek control-column browser check at merge readiness. The parent dashboard control is an owner decision |
| One `?debug` switch: coordinates, collision boundaries, trigger zones, event log, diagnostics | Developer tooling for every realm | #200 | Development builds only; `renderer.info` follow-up promised to LAI 07 (#226 budgets) |
| Asset Library materials and surface textures on planes, boxes and built surfaces (`materialAssetId`) | LAI-ENV-04 (Trello #276, ADR-074); TR2 pilot #279, then Castle, FP, NP | #227 | Browser spec with LAI 07's `seed_environment_fixture` (#231) |
| Asset Library sprites and ground decals (`SPRITES`, `DECALS`) | LAI-ENV-05 (Trello #277) | #232 (stacked on #227) | Decorative only: no collider, never raycast |
| Asset Library skies and particle images (`skyAssetId`, `MOTES.particleAssetId`, `riseSpeed`) | LAI-ENV-06 (Trello #278) | #233 (stacked on #232) | Terrain blending deferred (no blend-map role in env-assets/1) |
| Next-activity guidance: engine marker, edge arrow, pulse, region-play wiring | GitHub #221 (FP P0 #100); any realm whose companion opts in | #234 | Opt-in `guidance.nextActivity`; LAI 03 turns it on for Firepeak |
| CONVEYOR force test (audit gap) | NP-N3 belts, FP | #235 | Test only. Finding: belts move a grounded child gently (≤ ~0.5 m/s) |

## 3. Missing reusable capability (shared engine work)

| Capability | Requirement IDs (by realm) | Reason / what exists | Notes |
|---|---|---|---|
| Carry and deposit on the avatar (pick up, hold, drop into zone, `ObjectPickedUp`/`ObjectDeposited`, return to spawn on recovery) | TR2 ER-10 (Shipwreck, L); PBB J2/J3 `CARRY` + "carried crate as a platform" (to confirm); Castle ER-10 (word blocks, signs, Word Shelves, Phase 3); FP ER-10 (moulds, slabs, tuning key, Phase 4); NP ER-10 (Gingerbread pieces; socket = deposit target, Phase 4) | Exists: `SOCKETS` puzzle + `WorldObjectComponent` (`puzzles.ts`, `triggers.ts`, positions set by host); `PLACE_PLATFORMS` carry is React puzzle-layer only (`areaPuzzleScene.ts`). No hold-on-avatar in `game/`. **First slice implemented (GE-ER-10, 2026-12-07, awaiting integration review):** opt-in `gameplay.carry`, see [carry-deposit.md](carry-deposit.md); host bridge forwarding still to do in `react/` | Most-shared gap (5 realms). First slice agreed with LAI 01 (2026-12-01): pick up, hold, deposit into a zone (`ObjectDeposited` once), return to spawn on recovery, plus a host-requested `returnToSpawn(objectId)` emitting `ObjectReturned` (PBB J3: Django rules a plank does not fit; the engine never decides). "Stand on a carried crate" = a collider that moves with a held object: collision-model change, decide separately (PBB fallback: carry without standing) |
| Discrete-state mechanisms: switch-driven 90° rotation / slide with per-state colliders, swept-space safe push-out, `MechanismRotated`/`MechanismMoved` | TR2 ER-11 (temple blocks, L); Castle ER-11 + CR-1 (bookcases, shelf doors, clock hands, Phase 3); FP ER-11 (crystal mirrors, Phase 3, fallback exists) + FP-N3 (beam visual between linked mechanisms, optional); NP ER-11 (observatory mirrors, Phase 5, fallback) | Exists: signals, `doors.ts` collider swap that never traps, turntables (continuous spin only), `appearSignalId`. No stateful rotation. Axis-aligned results only (no rotated boxes) | FP-N3 beam = presentation over ER-11 signal state (colour + symbol). CR-1 "act as lifts" inherits the OPTIONAL-route rule |
| Guided rides: path-following ride mode (rails, rafts, sleds), branch points, lane steering, on-foot spline slides | TR2 ER-13 (Minecart, Raft, Phase 5); Castle ER-13 (Story Express, after release); FP ER-13 (Lava Tube Run, rail-car, Phase 6); NP ER-13 (Candy Cane Express Phase 3, sleigh finale Phase 5) + NP-N2 slides + NP-N5 lane steering | Nothing beyond moving platforms (`pathMotion.ts` reusable for the spline) | One ride system (roadmap §5). Branch "chosen by a submission" must be a host-supplied branch id: engine never grades. Slides on real slopes need terrain height (GE-L14), not on main: spline-only |
| Scripted swings and swaying rope bridges | TR2 ER-12 (Jungle Dash, L); **PBB J2 "crane swing" optional shortcut (undeclared dependency in PBB §7)**; Castle, FP, NP: not needed | None. ADR-078 explicitly keeps swings excluded; O-6 covers rollers only | Owner decision + ADR required |
| Short skippable scripted camera moves | TR2 ER-15 (L); Castle ER-15 (optional reveals, Phase 4) | None. FPC header (`firstPersonController.ts:32`) rules out forced cinematic camera motion | Owner O-7 not approved |
| Platform budget per Area (measure on target tablet, maybe raise 64) | TR2 ER-16 (hub); Castle ER-16 (Clock Tower, Star Stair, Phase 4); FP ER-16 (Basecamp hub, Phase 4); NP ER-16 (2.0 hub, Phase 4) | Hard cap `platforms.ts:63`; LAI-2105 perf harness pending | Owner O-12 open. Measurement work, not a feature |
| Mover contact modes: harmless / gentle push, looping path props, instanced | NP-N3 (belts, parcels, train cars, M, slice optional); PBB J4 barrels down a chute (harmless reading) | `rollers.ts` contact is always `HazardRecoveryRequested` | Extension of ER-03; needs ADR-078 accepted (scope is "kinematic movers"; harmless props fit). Alternatives today: LOOP moving platforms, CONVEYOR volumes |
| Time-cycled force volumes (REST / TELEGRAPH ≥1.5 s / ACTIVE) | FP-N2 (geysers, steam vents, L) | Forces are signal-gated only; telegraph cycle exists for strikes (`hazards.ts`) and rollers | Small extension; keep `neverPushIntoHazard`; Relaxed "always on" via ER-06 variant |
| Reveal / presentation abilities: tagged entities visible in a zone or while scan is held (`EntityScanned`) | Castle CR-6 (Lantern Light, Phase 6); FP-N1 (Scanner, Phase 3, optional on Expedition Trail) | ER-04 has only `jumpHeight` and no presentation effect; no hold input | One capability for both. FP-N1 adds a hold input + "scan nearby" button: input-contract change. Owner FP2-O6 (shared?). Must never hide required content; `EntityScanned` never evidence |
| More ER-04 override keys (speed, pickup radius) and ice momentum keep | TR2 (collectible magnet, P2 in plan); NP-N1 skating glide (L, optional; Ice Skates) | `abilities.ts:50` "Only jumpHeight exists"; surfaces have friction + speedMultiplier, no momentum term | Opt-in per surface/ability; default unchanged |
| Scripted NPC encounter walk (non-colliding path mover, clip per segment, skippable, `EncounterStarted`/`EncounterEnded`) | Castle CR-2 (Inkling sighting, slice optional; Mo Bramble, Tilly Tock) | `services/npcManager.ts` is a data port only; no NPC movement. `pathMotion.ts` reusable | Static appear/disappear fallback exists per Castle doc. Never moves camera |
| Region transformation with fade / material preset swap keyed by world change | Castle CR-3 (garden bloom slice; every restored page) | Exists: instant show/hide by world change (`regionPlay/areaEffectsScene.ts` `shownWhenChangeKey`/`hiddenWhenChangeKey`), state-pair assets (`flower-patch-bare`/`-bloomed`), `MaterialPresetSpec` (static). Missing: fade, material swap on signal, `RegionTransformed` | Castle plan: "state pairs suffice" for slice. Presentation layer (React Three host), not `game/` |
| Zone-scoped camera ceiling (per-room `maxHeight`) | Castle CR-7 (Clock Tower, Star Stair, Phase 4) | `maxHeight` is location-wide | Small; owner QA of feel |
| Ride/slide on slopes; slopes, rotated boxes, one-way platforms | Not required by any 2.0 doc (FP §4, NP §4 avoid them; FP Mountain Rescue "would help"); implied by **PBB J2 gangplank** | `contracts/physics.ts` AABB only; terrain height GE-L14 / LAI-2104S B2 | Listed for completeness; author stair stacks/steps instead |

## 4. Realm-specific content (manifest / layout / seed / puzzle layer, not engine)

| Capability | Requirement IDs (by realm) | Reason | Notes |
|---|---|---|---|
| Multi-phase encounters | TR2 ER-14; Castle ER-14 (Riddle Vault); FP ER-14 (Heart finale); NP ER-14 (sleigh finale) | TR2 doc: "a phase controller in content, not engine code" using existing checkpoints + signals | If several realms build the same controller, revisit as a shared helper |
| Glyph faces on learning targets | Castle CR-4 | Castle doc: "Not engine code"; LAI 01 puzzle layer draws `label`; LAI 06 schema | Shared puzzle-layer work, slice-blocking for literacy |
| Wing door host handling and return spawn | Castle CR-5 (non-engine part) | Region-play navigation (LAI 01, creek trail portal) + castle opt-in to `gameplay.portals` | Waits on owner cove v11 |
| Movement profiles (TR2 run 5.5/sprint 6.5/jump 1.2 m; castle wing 1.1 m + jump cut) | TR2 §5; Castle §6 | Per-manifest values on existing locomotion/jump config | |
| Collision layout rules (railings >0.5 m, target top widths, word blocks at 2.2 m, solid gates, belts as conveyor floors) | TR2 §4; Castle §5; NP §4 | Layout authoring validated by existing platform limits | |
| Trail placement (doubloons, Lost Letters, Ember Samples, gift bows) | TR2 ER-07 (authoring half); all realms | Seed data via `trail_points.py` | |
| Hazard-free Sprout routes + per-Area reachability tests | FP §6; NP §6; Castle §6; PBB §4 | Content tests on existing `manifestWalkability` | |
| Environment dressing: lava, steam, ash, ledge wind, dark caverns, interiors without weather | FP §2.2/§5; NP §5 | Existing volumes, lighting, weather data | |
| PBB J1 rocking dinghy | PBB J1 | Visual rocking on a static/moving box (no rotated colliders) | Flag if it must tilt the collider |
| NP assembly into sockets | NP §2.2 note | ER-10 deposit-target config | |
| Relaxed variants (logs off, vents always on, optional platforms) | TR2 ER-06; FP-N2 | `platformingBySetting` data | |

## Shared gameplay quality audit (Priority 3)

Every item is opt-in or already shipped; nothing below changes movement in an existing realm.
"Covered" means tests on `main` or in the cited PR pin the behaviour.

| Area | State | Evidence | Gap or follow-up |
|---|---|---|---|
| Jump responsiveness | Covered | Coyote 120 ms and buffer 150 ms (`DEFAULT_JUMP_CONFIGURATION`), per setting through ER-06; `firstPersonController.jump.test.ts` | A running jump from the Creek bank (about 4 m/s, 2.7 m, 1.17 m apex) overshoots the 1.2 m stones (LAI 05 browser run). After the Creek gate the owner chooses between stone spacing (LAI 01) and an opt-in, per-setting landing aid. No global change |
| Landing detection | Covered | `targetCommits*` tests; the straight-down landing defect (GitHub #128) is fixed by #167 and browser-verified on the Creek candidate | None |
| Bounce events | Covered | `PlayerBouncedFrom` tests; live pads relayed by #167 | None |
| Head-bump events | Covered | `PlayerBumpedHead` tests; on the bridge by #164 | None |
| Camera recentre | Covered, owner feel QA open | `cameraAssist` tests (ER-08), never for Sprouts, off under reduced motion | Owner QA |
| Camera collision | Covered | `playerCamera.test.ts` (stops in front of a wall at once, also at sprint speed; ceiling margin) | Per-room ceiling is CR-7 (missing, above) |
| Character collision | Covered | Collision skin and push-out tests (13 files), GE-L16 raised-solid clearance | Collision stays axis-aligned boxes: no slopes or rotated boxes (flags above) |
| Moving platforms | Covered | Platform carry and rider tests (21 files), GE-L10 same-step carry | Moving platforms stay optional-route only |
| Recovery checkpoints | Covered | Checkpoint tests (84 files); bridge and live recovery to the same checkpoint (GE-066); nearest point (ER-09) | None |
| Breakable objects | Covered | `breakables*` tests; bridge views and action route in #185 | None |
| Environmental hazards | Covered | Telegraph tests (8 files), `MIN_TELEGRAPH_SECONDS`; rollers recover on contact | ADR-078 owner acceptance; timed force cycles are FP-N2 (missing, above) |
| Collectible performance | Covered | Instanced pickups (ER-07), `InstancedMesh` tests (11 files); 20 Creek doubloons browser-verified | ER-16 budget measurement on the target tablet (LAI-2105) |
| Gameplay event reliability | Covered by #167, #181 | Event parity tests (`engineEventParity`, gameplay parity); the relay of live landings, bounces and recoveries; `RollerEnded` with no rest | None once merged |
| Mobile and touch controls | Covered | `WorldHud.test.tsx` (the Jump button on a coarse pointer, release for jump cut), pointer control tests (24 files); LAI 05's 375 px phone and tablet browser runs | A gamepad is not browser-tested (owner play-through) |

## Dependencies and recommended development order

1. **Done 2026-12-04:** class 2 (#164, #167, #181, #183, #185, #188, #192) merged through #223. Every Priority 2 slice (Castle garden, FP Lava River Crossing, NP Toy Workshop) needs only merged ER items + #164 + ER-06 host wiring (#183). **No missing capability blocks any Priority 2 slice**: CR-2 and CR-3 are optional with fallbacks; CR-4 is puzzle-layer work.
2. **ADR-078 acceptance (owner).** Prerequisite for the ER-03 extensions (NP-N3 contact modes, FP-N2 cycling forces, PBB J4 chute barrels).
3. **ER-10 carry/deposit**: highest reuse (TR2, PBB, Castle, FP, NP). First consumer is likely **PBB J2/J3** (Priority 1 after #112) if PBB-1 is decided; otherwise Castle Phase 3. Split "carried crate as a platform" into a separate decision (collision-model change; engine decision record, ADR if it adds dynamic colliders tied to the player).
4. **ER-11 + CR-1 (+ FP-N3 view)**: Castle Phase 3 Clockwork Library is blocking; FP Phase 3 and NP Phase 5 have fallbacks. Can run in parallel with ER-10 (independent files: new component, reuse `doors.ts` no-trap rule).
5. **Small, optional extensions** after the creek, any order: CR-2 encounter walk (Castle slice optional), CR-3 fade/swap, FP-N2 cycling forces, NP-N3 contact mode, NP-N1 ice momentum / extra ER-04 keys.
6. **Reveal abilities (CR-6, FP-N1)**: needs owner FP2-O6 first; adds a hold input (input contract + accessible button). FP Phase 3 is first consumer; Castle Phase 6.
7. **CR-7 + ER-16**: Phase 4 for Castle, FP, NP hubs. ER-16 blocked on LAI-2105 perf harness and target-tablet measurement; owner O-12.
8. **ER-13 ride system (+ NP-N2, NP-N5)**: new engine subsystem (ride mode taking over the controller): **needs an ADR**. First consumer NP Phase 3 (Candy Cane Express); TR2 Phase 5, FP Phase 6, Castle after release. One system for rails, rafts, sleds and on-foot slides.
9. **ER-12 swings**: **owner decision + ADR** (ADR-059 and ADR-078 exclude swings). TR2 before Phase 3; PBB crane swing should be redesigned (e.g. crane as signal lift) or declared.
10. **ER-15 scripted camera**: **owner O-7**; conflicts with the current controller rule. Optional for Castle only; lowest priority.

GE-076 (merge the two platform systems) does not block any of the above: all 2.0 work targets the engine bridge only.

## Flags (rules, conflicts, doc issues)

- **PBB (merged, not approved):** J2 crane swing needs ER-12 (excluded, not listed in PBB §7); J2 gangplank implies a slope (AABB only); J2 "stand on carried crate" is a collision-model change; J4 rolling barrels as harmless props conflict with ER-03's recovery-only contact.
- **CR-8 / CR-1 lifts:** moving platforms are OPTIONAL-route only (jumping standard); required routes need a walk alternative.
- **ER-13 branch by submission:** engine must take a host-supplied branch id, never evaluate the answer.
- **FP-N1 / CR-6:** presentation only; `EntityScanned` must never become evidence; never hide required content.
- **Speculative:** ER-15 (unapproved, conflicts with controller doc), ER-12 (unapproved), ER-13 (Phase 5+, after release for Castle), NP-N2 slides on slopes (terrain height not planned), FP-N3 beams (optional, fallback exists).
- **No requirement asks for** a physics library, Phaser, or React/Django/AWS in `game/`; ER-07 instancing correctly lives in the React Three layer.
- **Doc issues:** `instanced-pickups.md`'s status header said "not merged" (it is on `main`; corrected in this change); `gameplay-ui-contract.md` line 93 says the castle has "no jump or sprint" (manifest enables 0.9 m jump, 5.6 m/s sprint; reported by Castle doc); NP numbering skips NP-N4; roadmap register lists ER-06 "host wiring open" (correct until #183 merges).

## 2026-12-04 verification (owner brief, Phases 1 and 2)

Checked on `main` `919360d8` by reading code and tests (a read-only audit; G = `game/src`,
T = `react/src/features/island-map/three`). Status is the code on main; PRs are listed where open.

| Capability | Status | Evidence (code; tests) |
|---|---|---|
| Shared movement and physics | Implemented | G/movement/firstPersonController.ts, G/physics/aabbProvider.ts (AABB only); fixedTimestepMovement, controller tests |
| First- and third-person cameras | Implemented | G/camera/playerPresentation.ts, cameraRig.ts; thirdPerson.engine.test.ts |
| Jumping, running, sprinting | Implemented | jumpConfiguration.ts, locomotionConfiguration.ts; jump, jumpCut, running tests |
| Character animation | Implemented | G/animation/animationStateMachine.ts; avatarSync.engine.test.ts |
| Collision profiles | Implemented | T/runtime/collisionProfile.ts; collisionProfiles.engine.test.ts |
| Raised solid clearance | Implemented | G/movement/clearance.ts; clearance, raisedSolid tests |
| Archway collision | Implemented | T/runtime/derivedColliders.ts `PASSAGE_OPENINGS`; storykeeperCastleArchways.engine.test.ts |
| Moving and bouncing platforms | Implemented | G/components/platforms.ts (moving, turntable, falling, bounce); platforms tests |
| **Sinking platforms** | **Missing** | No sinking kind (a platform that sinks under the child and rises again). Falling (crumble and drop) exists. Not in any approved 2.0 requirement: build only if a realm asks |
| Hazards and safe recovery | Implemented | G/components/hazards.ts (telegraph ≥ 1.5 s, latest or nearest point); waterRecovery, bridgeFallRecovery tests |
| NPC interactions | Implemented (static NPCs) | interact(), NPC animators; NPC movement is CR-2 (missing, section 3) |
| Shared gameplay events | Implemented | G/contracts/gameplayEvents.ts `lai.gameplay-event` v1 |
| Realm and Adventure SDK | Implemented | G/sdk (realm, adventure, location, profiles, scaffold, compatibility); sdk tests |
| Scoring integration | Implemented; the engine never grades | Claims through T/runtime/gameplayClaimSink.ts to Django; target commits to region play's puzzle API |
| Mobile and touch | Implemented | G/input/pointerControls.ts, WorldHud Jump (release cuts the jump), gamepad |
| Land, bounce and head-bump targets | Implemented (ER-01) | targetCommits.ts; bridge head bump and live relay |
| Breakables, rolling obstacles | Implemented (ER-02, ER-03) | breakables.ts, rollers.ts. ADR-078 still Proposed |
| Collectible trails | Implemented (ER-07) | regionPlay/instancedPickups.ts |
| Temporary abilities | Implemented, zone-scoped (ER-04) | abilities.ts (`jumpHeight`). **Timed power-ups are not built, by design**: ER-04 has no timer, and the product rules forbid time pressure. A timed ability would need an owner decision |
| Conveyors | Implemented; test added in #235 | G/environment/volumes.ts (shares WIND's force path) |
| Moving lifts | Implemented (signal-started, optional route) | platforms.ts `activeSignalId`, `ONCE` |
| Interactive mechanisms | Partial | Switches, plates, doors, turntables built; valves in the puzzle layer. ER-11 discrete rotate and slide (`gameplay.mechanisms`, [mechanisms.md](mechanisms.md)) implemented on `feature/lai-11-game-engine-mechanics` (2026-12-07), awaiting integration review |
| Friendly checkpoints and recovery | Implemented | checkpoints.ts, bridgeCheckpoints.ts |
| Reduced motion | Implemented | Platforms at 60 %, rollers, breakables, camera assist, particles; the 2026-12-04 PRs keep it (sheets hold, motes still, guide marker still) |
| Relaxed, Standard, Challenge | Implemented (ER-06) | manifestForSetting.ts; the per-visit choice and control in #201 and #208 |
| Sprouts guided movement and assisted camera | Implemented (B1) | G/navigation/guidedMode.ts, guidedCamera.ts. B2 (terrain height) open, card #262 |

**GitHub #219** (an open puzzle panel replays its press): already guarded on main. `areaEvent`
is memoized on the claim (from #198 through #223). #222 adds the PLACE_PLATFORMS regression test;
LAI 03 adds a VALVE_SEQUENCE re-render test in a follow-up. No engine change needed.

## Environmental rendering readiness (Phase 3)

| Item | Status |
|---|---|
| Ground, wall and building textures; material definitions | #227 (`materialAssetId` on planes, boxes and built surfaces) |
| Repetition, rotation, scaling; colour space; normal, roughness, metalness, occlusion, opacity maps | #227 (metre UVs, E-8 colour space, glTF packing, OpenGL normals) |
| Transparent sprites, camera-facing billboards, decals | #232 |
| Skyboxes, image particles | #233 |
| Texture caching and disposal; fallbacks; quality tiers; mobile | #227 to #233 (one library per scene; per-use clones; LOW draws base colour only and thins decor) |
| Terrain blending | **Not built**: needs a blend-map role in env-assets/1 (LAI 07 and owner) |
| KTX2 for environment images | Off by contract (ADR-070 gates); WebP |
| A LOW-tier 512² variant | Agreed as an additive `variants.low`; waits on an ADR-066 decision (LAI 07) |
| Reference implementation | Treasure Rush (#279, LAI 01) waits on the owner's art-direction decision; then Castle, Firepeak, North Pole |

