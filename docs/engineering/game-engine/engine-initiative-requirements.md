# Engine needs handed to the Game Engine initiative

- **Status:** Proposed (requirements only; nothing here is built or authorized to build)
- **Owner:** Project owner (initiative lead to be named)
- **Last reviewed:** 2026-12-04 (LAI 04, on `main` `9c5d0a92`)
- **Related ADRs:** ADR-020, ADR-053 (no timers), ADR-074 (environment assets), ADR-078 (rolling movers, Proposed)
- **Related tickets:** Trello #112 (LAI-JMP-04); GitHub #134, #174, #112, #168, #169, #179, #180; Trello #287 (TR2-01), #320 (SC-R13-03), #260, #313, #328, #262 (LAI-2104S), #278 (LAI-ENV-06), #227 (GE-076), #270, #271
- **Canonical sources:** [TREASURE_RUSH_2_ENGINE_REQUIREMENTS](../../TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md) (ER register), [FIREPEAK_2_ENGINE_REQUIREMENTS](../../FIREPEAK_2_ENGINE_REQUIREMENTS.md), [NORTH_POLE_2_ENGINE_REQUIREMENTS](../../NORTH_POLE_2_ENGINE_REQUIREMENTS.md), `docs/STORYKEEPER_CASTLE_2_ENGINE_REQUIREMENTS.md` (PR #177, not on `main`), [legacy-retirement-plan.md](legacy-retirement-plan.md), [phaser-retirement-audit.md](phaser-retirement-audit.md)

On 2026-12-04 the owner moved new engine work to a separate Game Engine initiative. LAI 04 now
maintains, tests and documents the engine that exists. This page lists every engine need an
adventure is waiting on, so blocked adventure cards can point here instead of at LAI 04. Each row
names who asks, where it is tracked, how to accept it and which existing contract it should
extend (so nothing is built twice). The source documents above stay authoritative for design
detail; this page does not change their scope.

Rules that apply to every row (from `CLAUDE.md` and the jumping standard): opt-in per Area;
the engine emits typed events and never grades; no timers reach the child; a non-jump,
non-moving-platform route for anything required; reduced motion respected; no physics library
without an ADR; one asset registry (ADR-074). Before touching a shared runtime file, check the
[engine compatibility checklist](phaser-retirement-audit.md#01-readiness-for-the-game-engine-initiative-card-27-2026-12-04).

## 1. Treasure Rush 2.0 register (ER-10 to ER-16)

Requesting adventure: Treasure Rush 2.0 (LAI 01), reused by the castle, Firepeak, North Pole and
Pirate Builder Bay. Tracked on GitHub #134 and Trello #287 (TR2-01). ER-01 to ER-09 are merged.

| ID | Need | Also asked by | Acceptance tests | Extends |
|---|---|---|---|---|
| ER-10 | Carry and deposit: pick up an object, carry it, drop it into a zone (`ObjectDeposited{objectId, zoneId}`); recovery returns it to its spawn | Castle (later), Pirate Builder Bay 2.0 (#270, #207), North Pole | Deposit counts once; recovery never loses the object; a non-jump route exists while carrying | World objects and `SOCKETS` puzzles (`components/triggers.ts` `ensureWorldObject`, `components/puzzles.ts`); new event in `contracts/engineEvents.ts` with the parity test |
| ER-11 | Rotating mechanisms: a switch-driven 90° prop rotation with state (`MechanismRotated{id, step}`); collision only for axis-aligned results | Castle CR-1, Firepeak FP-N3, North Pole observatory | State steps deterministically; colliders follow the state; never closes on the child | Switches and signal board (`components/triggers.ts`, `components/common.ts` `SignalBoardService`); turntables in `components/platforms.ts`; door "never closes on the child" rule (`components/doors.ts`) |
| ER-12 | Scripted swings and rope-bridge sway, attach and leave with Jump | Treasure Rush vines | **Needs an owner decision and ADR first** (O-6 covers rolling obstacles only) | `components/pathMotion.ts`; host `carryPlayer`/`launchPlayer` (`bridge/bridgeHost.ts`) |
| ER-13 | Guided rides on rails with branch points | Treasure Rush minecart and raft; North Pole NP-N2, NP-N5 | **Needs an ADR first.** One ride system for rails, sleds, rafts, minecarts and on-foot slides; can always stop; a walking alternative | `components/pathMotion.ts`; `carryPlayer`; moving platforms (`route: 'OPTIONAL'`) |
| ER-14 | Multi-phase encounters | Treasure Rush Sunstone Cavern; castle later | Phase controller lives in content; confirm no engine code is needed | Signals and checkpoints only (`components/checkpoints.ts`) |
| ER-15 | Short scripted camera moves (1 to 2 s, skippable, off under reduced motion) | Treasure Rush gate and waterfall | **Owner decision O-7 open** | `camera/cameraAssist.ts`, `camera/playerCamera.ts` |
| ER-16 | Platform budget per Area: confirm 64 or raise it | Treasure Rush hub (Pirate's Leap's 30 plus new routes) | **Owner decision O-12 open**; measured on the target tablet (LAI-2302) | `sdk/contentCompatibility.ts` `MAX_PLATFORMS_PER_AREA`; `chooseRenderQuality` |

## 2. Storykeeper Castle 2.0 (CR-1 to CR-8)

Requesting adventure: Storykeeper Castle 2.0. Tracked on GitHub #174 and Trello #320. Design on PR #177.

| ID | Need | Acceptance tests | Extends |
|---|---|---|---|
| CR-1 | Bookshelves that slide or turn, carry colliders, reveal doors, act as lifts | Colliders follow the state; a child in the swept space is moved to a safe point, never trapped | ER-11; platform presence and `inactiveWhenSignalId` (`components/platforms.ts`) |
| CR-2 | Scripted NPC walk on an authored path with clips and an end mark (`EncounterStarted`/`EncounterEnded`) | Deterministic path; the player is never blocked; skip ends at the mark; never moves the camera | NPC Manager placement, or `components/pathMotion.ts` for a non-colliding character |
| CR-3 | Region transformation on a world change (material and prop state swap with a fade) | The swap follows the signal; no collider change unless authored; reduced motion uses an instant or slow fade | Asset Library materials on main (`runtime/visual/envMaterials.ts`, `materialAssetId`); world-change signals |
| CR-4 | Readable glyph faces on learning targets | **Not engine:** the puzzle layer draws the option `label` (`scene.answerMarks`, #128); readable at 6 m on a tablet | Puzzle layer (LAI 01, LAI 06) |
| CR-5 | Wing doors that open a wing's Place and return to the same door | Enter and leave return to the same door in 3D; no change to `portals.ts` expected | `components/portals.ts` (`PortalRequested`) and the region-play host handling (LAI 01) |
| CR-6 | Reveal ability: hidden props become visible inside a zone | Visible only inside the zone; nothing required is hidden | ER-04 `components/abilities.ts` (presentation only, no new override key) |
| CR-7 | Indoor vertical camera in tight spiral stairs and shafts | Owner QA of the feel | `camera/cameraRig.ts` (ceiling-aware boom), `camera/cameraAssist.ts` |
| CR-8 | Bubble lifts that start when the child steps on | Confirmation only: likely met by `MovingSpec.activeSignalId` plus a plate | `components/platforms.ts`, `components/triggers.ts` plates |

## 3. Firepeak 2.0 and North Pole 2.0

Requesting adventures: Firepeak 2.0 (GitHub #179, slice #180, Trello #328) and North Pole 2.0
(GitHub #168, slice #169, Trello #313), both LAI 03. There is no NP-N4.

| ID | Need | Acceptance tests | Extends |
|---|---|---|---|
| FP-N1 | Environmental scanning: hold Scan to reveal authored marks nearby (`EntityScanned`, presentation only) | Reveals only authored targets; never grades; touch, keyboard and gamepad; a "scan all nearby" button; no sweep under reduced motion | ER-04 `components/abilities.ts` |
| FP-N2 | Cycling force volumes (geysers, steam vents) | Always telegraphs (≥ 1.5 s); Relaxed lengthens the cycle or keeps lifts on; never pushes into a hazard | `environment/volumes.ts` forces; the telegraph schedule in `components/hazards.ts` (`telegraphPhaseAt`, `MIN_TELEGRAPH_SECONDS`) |
| FP-N3 | Light beams between mechanisms | The beam matches the signal state; colour paired with a symbol; a static fallback | ER-11 plus signals |
| NP-N1 | Skating feel on existing ice (momentum keep, arcs) | Off ice nothing changes; Relaxed lowers the glide; never used for required precision | Ice surface tuning in `environment/volumes.ts` and `movement/firstPersonController.ts` (`ICE_*`); optional ER-04 swap |
| NP-N2 | Slides: an on-foot ride down an authored spline | Rides top to bottom with lane steering; can stop; a stairs alternative; reduced motion lowers speed | ER-13 (slopes only after `groundHeightAt`, section 4) |
| NP-N3 | Harmless path movers (toys on belts, parcels) | Touching one never triggers recovery; instanced | ER-03 `components/rollers.ts` contact mode |
| NP-N5 | Lane steering on a ride | Missing a lane is forgiving; picture-menu lane choice for the accessible mode | ER-13 |

## 4. Cross-cutting needs

| Need | Requesting adventure and card | Acceptance tests | Extends |
|---|---|---|---|
| Puzzle-scene kinds: `NAVIGATE_ROUTE`, `SORT_ITEMS`, `SHARE_ITEMS`, `ORDER_SEQUENCE` map pieces | Treasure Rush (LAI 01); GitHub #112, Trello #260 | The scene emits typed events only and Django grades; an accessible non-jump route; age-band presentation; no time limits (full criteria on #112) | The region-play puzzle layer (React Three, LAI 01) over ER-01 target commits (`components/targetCommits.ts`) and `SOCKETS` puzzles. Mostly adventure code; the engine part is any new commit kind |
| Host terrain height (`groundHeightAt`) for guided movement B2 | Sprouts 3D routes for Wonderwild Forest and Fossil Ridge Camp (WF-10, #271; LAI-2104S, #262, Blocked); North Pole slides | Guided paths follow terrain; reachability helpers still pass on real manifests; flat Areas unchanged | `bridge/bridgeHost.ts:79` (optional `groundHeightAt`), `game/src/navigation` walk grid; `createLocationEngine` does not supply it yet. Critical path for Phaser retirement (LAI-2303) |
| Terrain blend-map role | LAI-ENV-06 (Trello #278); every realm's ground | A blended ground reads the right maps in the right colour space; LOW tier falls back; one registry | `env-assets/1` contract (`assets/envAssets.ts` `MATERIAL_SLOTS`), LAI 07 and owner decision first |
| Sinking platforms (slow-sinking barrels): a platform that sinks slowly under the child and rises again when they step off | LAI-JMP-04 (Trello #112, merged scope gap: the card promised them, `main` has none); Pirate's Leap's optional sinking barrel | Sinks only while stood on and returns when clear; never sinks into a hazard or below a safe landing; `route: 'OPTIONAL'` unless a non-sinking route exists; reduced motion slows it; deterministic in fixed-timestep tests | A new kind beside moving and falling platforms in `components/platforms.ts` (the falling model's stood-on detection, `isStandingOn`, and its respawn-when-clear rule); carry through `carryPlayer`. Build only if a realm asks (capability matrix, 2026-12-04) |
| GE-076 runtime swap (items 3 to 9) | Legacy retirement (Trello #227, Blocked) | Each step's gate in the plan; realm suites unchanged; the engine options and optional host members in use keep working across the swap (the `platformingSetting` option from ER-06; `LocationEngine.guide` from #234 if merged; the extension context's `carryPlayer`/`launchPlayer`) | [legacy-retirement-plan.md](legacy-retirement-plan.md) section 5; `createStandardEngine` (no production consumer yet); live `platformSystem`, `atmosphere`, `WorldEngineEventBus` |

## 5. Not engine work

CR-4 (glyph faces) and ER-14 (phase controller) are content or puzzle-layer work. #112's scenes
are mostly LAI 01's puzzle layer. They are listed so the cards can be closed against the right
owner, not to ask the initiative to build them.
