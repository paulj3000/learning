# Game Engine Core: implementation status

- **Status:** Accepted for Engine 1.0 (GE-090 owner-accepted 2026-11-22 on candidate `60ab15a4`, merged to `main`); every other item's acceptance is as listed below
- **Owner:** Project owner
- **Last reviewed:** 2026-12-07 (GE-STAB-01 reconciliation against `main` `5c53ef9a`)
- **Related ADRs:** ADR-020, ADR-063
- **Related tickets:** GE-001 to GE-090, GE-STAB-01
- **Canonical sources:** `git log --first-parent main`, the GE cards on Trello, [acceptance-requirements.md](acceptance-requirements.md), the GE-090 section of [IMPLEMENTATION_STATUS](../../IMPLEMENTATION_STATUS.md)

States: **Built** (code and unit tests, first on the retired `core/gameengine` branch, now on
`main`), **Development Complete**, **Complete**, **Planned**. Only GE-090 (Engine 1.0) and the
cards marked Accepted in section 3.1 are owner-accepted; no other item is.

### How the engine reached `main` (merge SHAs, first parent of `main`)

| Step | Merge on `main` | Date |
|---|---|---|
| Engine core integration (`integration/20261119-game-engine-core`, which carried `core/gameengine` and every GE workstream) | PR #44, `09bf988e` | 2026-11-20 |
| GE-090 D6 CI baseline (with #53, #54, #57) | PR #50, `daac25fc` | 2026-11-22 |
| GE-090 remaining PRs, in order | #49 `ff64cf3e`, #46 `7d0d5960`, #47 `92e55903`, #52 `556a4308`, #48 `4448cd9d`, #55 `e31e2274`, #58 `ed6b0afc` | 2026-11-22 |
| GE-L16 raised Solid clearance | PR #59, `4b949994` | 2026-11-23 |
| GE-090-D7 browser acceptance defects | PR #63, `1b0a50a3` | 2026-11-23 |
| GE-090-D8 adult exit | PR #67, `2319af54` | 2026-11-24 |
| GE-247 engine follow-ups | PR #92, `1c1c34e1` | 2026-11-25 |
| GE-D5 and GE-D8 engine defects | PR #95, `bdfefa3a` | 2026-11-25 |
| GE-L17 archway passages | PR #94, `42c0239b` | 2026-11-25 |

The `core/gameengine` branch is retired: its history is on `main` through `09bf988e`. The
commits in the table in section 1 are reachable from `main`.

## 1. Work packages

| Card | Item | State | Commit | Evidence |
|---|---|---|---|---|
| GE-002 | `game/` package, workspace, boundary guard | Built | `f10e3a1e`, `0b4c68c3` | Engine suite; LAI-ENG-002 workspace check passes (2 packages, engine first) |
| GE-003 | Core runtime | Built | `f10e3a1e` | `core/*.test.ts` |
| GE-004 | Gameplay claims v1 and contract vectors | Built | `f10e3a1e`, this branch's vector move | 24 valid and 19 invalid vectors (optional `pickupKey` added in v1); Django parity tests pass on `core/ge-scoring` (reported by the scoring lead) |
| GE-005 | Player, physics, environment contracts | Built | `8e5bcb9b` | `contracts/player.test.ts` |
| GE-006 | Owner decisions | Open | | [decisions.md](decisions.md) section 3 |
| GE-007 | Presentation event parity | Built | `8e5bcb9b` | Type-level parity test, `react tsc` clean |
| GE-020 to GE-028 | Movement extraction (git mv + shims), AABB physics provider, surfaces and ice, external forces, swimming, climbing, slope limit, movement capabilities and system | Built | `c8385700`, `3f9fc423` | Moved tests pass unchanged apart from imports; ice stop under 0.9 m at 30, 60 and 144 fps; neutral environment frame-identical to none; island-map/three 1717 passed in the workstream, 1753 after integration |
| GE-030 to GE-035 | Camera extraction (git mv + shims), camera rig and collision avoidance, animation state machine and blending, root-motion correction, avatar and equipment sockets | Built | `aa502cb8`, `1ad00461`, `3f9fc423` | Camera never ends inside a collider (bisect test); root motion stripped on a Mixamo-style rig; Sprouts tap-to-move (GE-035) not built (LAI-2104) |
| GE-040 to GE-046 | Collectibles, chests, doors, portals, plates, switches, platforms (moving, rotating, crumble-then-fall, bounce), hazards (static, telegraphed), puzzles, jump challenges, environment volumes, lighting, weather, particles | Built | `3bc5e63c`, `9c8133d3`, `3f9fc423` | Telegraph at least 1.5 s validated; forces never push into a hazard (definition and query time); accessible route claim equals jump route claim; claims validated |
| GE-050 to GE-056 | Realm and Adventure definitions, age-band profiles, lifecycle, component registry, content compatibility validator, scaffold and validate CLIs, service ports and fakes | Built | `df3545a4`, `2358196c`, `3f9fc423` | Scaffold dry run writes 3 files; validator rejects missing accessible routes, jumpable gates, checkpoints on moving platforms, timer fields, over 64 platforms |
| GE-060 to GE-063 | GameHost, dev-only Playground at `/dev/game-engine`, debug overlay, event log, collision visualization, renderer stats | Built | `297bc29b`, `b475c41c` | GameHost: mount, tick, pause on hidden and blur, dispose, StrictMode, error and retry, invalid claims dropped |
| GE-064 | Standard engine assembly: `createStandardCapabilityRegistry`, `createStandardEngine`, `wireStandardGameplay`, host contract (`engine/host.ts`); Playground runs the real engine | Built | `12c1750f`, `57b3c32f` | 13 assembly tests: wall stop without penetration, jump only with `movement.jump`, ice stops within 1.05 m, accessible route claim, one `PlayerRecovered` with `hazardId`, platform carry, input reset, clean dispose. Avatar and animation wired in `a4d1ebf0` (7 tests: root on the transform, idle outweighs walk at a wall, root motion stripped, clean dispose) |
| GE-065 | Location engine bridge: a `WorldExtension` that runs engine gameplay and environment components inside the live `createLocationEngine`; `FirstPersonController.setEnvironment` | Built | `abd19792`, `8cd84bfe` | 9 bridge tests (degraded mount on today's host, hazard recovery with one `PlayerRecovered` carrying `hazardId`, claim sink, ice reaching `setEnvironment`, collider ids, clean dispose); 3 controller tests. Host-side members land in GE-070 |
| GE-070 | Treasure Rush reference migration | Development Complete; on `main` (Engine 1.0, GE-090) | `cd0cbf01` (`feature/GE-070-treasure-rush-engine-migration`) | Reported by the Treasure Rush session: Vitest 3,058 (3 load timeouts, each passing alone), game 578, pytest 1,094, typecheck and docs-check clean. Owner gameplay acceptance pending (Trello) |
| GE-075 | Six locations as validated engine data: Welcome Harbor, Pirate Builder Bay, Clockwork Harbor, Dragon's Sanctuary (from manifests), Explorer Cove (test-only, defined in its test), Sandbox (declared; no manifest) | Built (definitions); runtime swap is GE-076 | `7a549f0a`, `5d22c7d7`, `abe0d429`, `4341bcf0`, `16acf30b`, `dab68c00` | 26 parity tests: nothing lost from each manifest; resolved jump, locomotion, camera and avatar equal today's |
| GE-065 (hooks) | Companion bridge hooks merged from Firepeak's split branch | Built | merge of `70cd5781` | Region-play suites green; ungated checkpoints never resume targets |
| GE-066 part 1 | Forwarded HazardTelegraph, PlatformPhaseChanged, SurfaceFootstep; `inactiveWhenSignalId`; host PlayerFootstep relayed into the engine | Built | `b1478a85`, `8b7fd7fb` | Engine 588; parity test holds; relay test (no loop) |
| GE-066 (recovery, saving) | Live fall recovery falls back to the bridge's latest checkpoint; a bridge checkpoint that is a saved region checkpoint is saved and toasted like a manifest one | Built | `4b63f9ca`, `2dafd285` | Real createLocationEngine + bridge test on Welcome Harbor; Explorer Cove host tests (gated) |
| GE-066 part 2 | Bridge presentation layer (engine platforms with crumble blink or steady dim, telegraph rectangle with falling object, weather, lighting and particle views) and live carry and launch (`carryPlayer`, `launchPlayer` host members) | Built | merge of `19f4fe17` (`80b8785f`, `19f4fe17`) | 9 presentation tests and 2 host contract tests; root `npm run typecheck` clean; engine 644 (+1 expected fail); gated React set 2181 passed, 1 failed (treasureRushAudio zone ambience, which passed 3 of 3 gated alone; see GE-D9) |
| GE-068 | Engine platform parity for region play: staff `scene.platformTuning` applied to engine platforms (`applyPlatformTuning`, same limits as the live `applyTuning`) and accepted by Django `tuning_problems` for `scene.engineBridge` gameplay.platforms ids; `color` and `assetId` on PlatformSpec, drawn through host `loadModel` with a coloured-box fallback; bridge `isSafeGround` combined with `platformSystem.isSafeGround` in createLocationEngine; bridge `platforms()` inspection | Built | merge `21c57363` (`c072fe08`, `ecc56a75`, `e902ea5f`, `c17f51e4`) | Engine 644 (+1 expected fail); root `npm run typecheck` clean; pytest regions 172 passed; gated React set 1191 passed, 1 failed (`clockworkHarborParity` adaptive entrance, 5 s timeout at peak load 11; passed 3 of 3 gated alone; GE-D9) |
| GE-069 | Engine moving platforms emit the live platform system's `PlatformActivated` (activation turns on; at start with no `activeSignalId`), `PlatformMoving` (leaves a pause or the start) and `PlatformStopped` (arrives and pauses or stops), `{ platformId, cue? }`, with per-platform `sounds` cues; added to both presentation maps and forwarded by the bridge | Built | see `git log --grep GE-069` | Engine 649 (+1 expected fail); 5 engine tests and 1 bridge forwarding test; event parity test holds; root `npm run typecheck` clean; gated React set 1228 passed, 0 failed |
| GE-L14 (weather) and mixed platforms | Weather `area` with `FOLLOW_PLAYER` (North Pole snow parity); live and engine platforms in one Area, one id per system (Django check) | Built | see `git log --grep GE-L14` | Engine 651 (+1 expected fail); 3 bridge weather tests, 2 engine validation tests; pytest regions 173; gated React set 1231 passed, 0 failed (after cutting the remount test to 6 cycles) |
| Engine 1.0 stabilization: GE-L10, GE-L15, GE-L14 telegraph | Carry in the canonical transform the same step (`syncTransform()`); turntable `yawOf` turns the mesh and the carry is an exact rotation (fixes about 1 m a minute of outward drift); terrain-draped telegraphs through optional host `groundHeightAt`, flat fallback unchanged | Built | see `git log --grep GE-L10` | Engine 670 passed, 0 expected fails (GE-L10 pin now a normal test; +10 tests); bridge 51 passed (+7); game-engine React 133 passed, 1 expected fail (GE-S1); root `npm run typecheck` clean |
| GE-S1 (GE-076 item 2) | Removed the last 8 island-map engine re-export shims; 20 importers use the listed `./camera`, `./movement` and `./input` entry points; GE-S1 pin is a normal test; retired shim paths guarded | Development Complete | `fix/GE-S1-import-shims` | importBoundaries 10 passed, 0 expected fails; engine 670 passed; `vitest related` 1,548 passed; root `npm run typecheck` clean |
| GE-L16 raised Solid clearance | Raised Solid parts keep their height and leave a walk-under gap only with clearance (`bodyHeight` + `clearanceMargin`), otherwise block at every height; elevation never makes a part jumpable; overhead tops hold a child placed above; Django help text, admin readout and read-only `collision_clearance_audit` | Development Complete; merged (PR #59, `4b949994`), verified on `main` `f0de1087`; not owner-accepted | `feature/ge-raised-solid-clearance` | Trello #245 |
| GE-T2 investigation and GE-076 audit | GE-T2 classified environmental (lifecycle audited, isolated runs pass with recorded stalls); GE-076 dependency audit over core, integration `568dd278`, every branch and every worktree: nothing removable yet, checklist recorded | Docs | see `git log --grep GE-076` | No code removed |
| GE-067 | The shared host claims discoveries (FOUND_NOW) and NPC talks for every location; region play opts out | Built | `dc8c3903` | 5 tests; NPC Manager 357, region play and castle 318 single-worker |
| GE-100 to GE-110 | Scoring and progression integrated into core (economy off by default; nothing activated) | Integrated | merge `ab91d191` (core/ge-scoring @ `49790ce6`) | pytest 1132 passed, 4 skipped on PostgreSQL 16; engine 610; scoring and affected Vitest 297 + 45 |
| Phase 5 (part 1) | Stabilization: disposal, fixed timestep | Built | `ce4974b5` | 22 passed, 1 expected fail (GE-L10) |
| Phase 5 (part 2) | Stabilization: scene transitions, camera/avatar sync, checkpoint restoration, accessibility, event delivery, duplicate claims, import boundaries | Built (tests only) | merge of `4ead4dd2` | Engine 644 (+1 expected fail); game-engine React 98 (+1 expected fail, GE-S1) through the gate; typecheck clean. No new correctness defect; GE-S1, GE-L12, GE-L13, GE-T1 recorded |
| GE-070 to GE-076 | Realm migrations, legacy retirement | GE-070, GE-071, GE-075: Development Complete. GE-072, GE-073, GE-074: Complete. All on `main`. GE-076: In Development (section 3) | | Trello |
| GE-090 | Integration and merge readiness | Complete; owner-accepted 2026-11-22 (Engine 1.0 on `60ab15a4`) | merges `daac25fc` (#50) to `ed6b0afc` (#58) | EC2 run 45022991853; CI 45022996622 |

## 2. Checks run (development cadence)

| Check | Result |
|---|---|
| `npm run test:engine` (`game/`, Vitest, Node) | 578 passed (45 files) |
| `npm run typecheck -w @lai/game-engine` | Clean |
| `npx tsc --noEmit -p tsconfig.app.json` in `react/` | Clean |
| `npx vitest run src/features/island-map/three/` in `react/` (baseline after the stack merge) | 1847 passed, 1 failed once then passed on rerun (GE-D1, flaky) |
| `npx vitest run src/test/golden/` in `react/` | 6 passed |
| `react/`: island-map/three, game-engine, engine boundary, golden, app (after all merges) | 1764 of 1765 passed (142 files); the one failure is the GE-D9 flake, reproduced without engine changes |
| LAI-ENG-002 `check_workspace_packages.py` (from `integration/multi-agent-dev`) | 2 packages OK, engine first |
| `npm run golden:check`, `npm run engine:vectors:check` | Up to date |
| `npm run adr:check` | Passed after the `DECISIONS.md` merge resolution |
| `npx tsc --noEmit -p scripts/tsconfig.json` | Clean |
| `make docs-check` equivalent (`python3 scripts/check_engineering_docs.py`) | Run after each docs change |

Deferred to merge readiness (GE-090): full suites, lint, format, build, Playwright, owner QA.

## 3. Final engine audit (2026-11-25, `main` `05b54d8a`)

Every open Game Engine Core card was checked against `main` (Trello search "Game Engine Core",
"Agent 4" and `GE-`; ancestry and `git log --grep` per ticket). This audit separates **development
completion** (code on `main`, unit and regression tests pass) from **manual gameplay acceptance**
(the owner playing on desktop, touch and tablet, which no agent records).

### 3.1 Development status

| Group | Cards | Development | Manual / owner acceptance |
|---|---|---|---|
| Engine 1.0 | GE-090 (and D1, D2, D4, D6) | Complete, on `main` | Accepted 2026-11-22 |
| Realm migrations | GE-072 Storykeeper, GE-073 Firepeak, GE-074 North Pole | Complete, on `main` | Accepted (cards Complete) |
| Foundation and systems | GE-002 to GE-007, GE-020 to GE-028, GE-030 to GE-035, GE-040 to GE-046, GE-050 to GE-056, GE-060 to GE-063 | Development Complete, on `main` | Pending. GE-006 owner decisions are still open (`decisions.md` section 3) |
| Bridge and parity | GE-065 to GE-069, GE-073F, GE-L14 | Development Complete, on `main` | Pending |
| Realm migrations | GE-070 Treasure Rush, GE-071 Pirate's Leap, GE-075 remaining locations | Development Complete, on `main` | Pending (owner playthroughs) |
| Collision | GE-L16 raised Solid clearance (#59) | Development Complete, on `main` | Pending |
| Asset Library engine side | GE-247 (#70, #75, #77, #78); follow-ups PR #92 (merged after this audit, `1c1c34e1`) | Development Complete, on `main` | Pending |
| Archways | GE-L17 (PR #94) | Development Complete; merged after this audit (`42c0239b`, 2026-11-25) | Pending |
| Browser defects | GE-090-D7 (#63), GE-090-D8 (#67) | Development Complete, on `main` | Pending: confirm the Treasure Rush camera button; no browser rerun since #67 |
| Scoring | GE-100 to GE-110 (LAI 06) | Development Complete, on `main`; economy off | Pending (LAI 06's cards) |
| Parent | GE-001 | In Development until GE-076 closes | n/a |

### 3.2 Remaining engine work

| Item | State | Blocked by |
|---|---|---|
| GE-076 items 3 to 7 (live platforms onto `gameplay.platforms`, castle checkpoints, platform types into contracts, atmosphere retirement, runtime swap) | Open | The realm leads' migrations (items 3, 4), then engine follow-through (5 to 7) |
| GE-076 item 8 / GE-D8 | `SANDBOX_NPC_ID` moved (PR #95); `ASSET_FOOTPRINTS` kept by design | `ADVENTURE_COMPLETE_CHANGE_KEYS`: the NPC Manager owner |
| GE-076 item 9 (live `groundHeightAt` for terrain Areas) | Open enhancement | Not a defect; no Area needs it today |
| GE-D5 | Open (Low) | One shared typed fake engine for 10 view tests (LAI 02 and Treasure Rush own some of them) |
| GE-D1, GE-D9 (flaky tests) | Open (Low) | Host timer latency (GE-T2); D9's region-play hint test belongs to Treasure Rush |
| 5 s timeouts under load (React panels, parity tests) | Environmental, reproduces on `main` | Infrastructure (`test_gate` admission); the walls test is split per door in GE-L17 |
| Engine-side Asset Library help text | LAI 07, `docs/asset-library-archway-help` (owner-confirmed) | Review by Agent 4 |

**No engine defect blocks development close-out.** Every remaining item is blocked by another
owner, is an enhancement, or is a flaky test caused by the environment.

### 3.3 Readiness for final acceptance

- Ready for the owner's final acceptance at the development level. PR #92 has since merged
  (`1c1c34e1`), as has PR #95 (`bdfefa3a`).
- GE-L17 (PR #94) has since merged (`42c0239b`, 2026-11-25), so archway passages are on `main`.
  Its owner acceptance is not recorded.
- Manual gameplay acceptance is still required and is not something an agent can record:
  - owner playthroughs: Treasure Rush and Pirate's Leap, Storykeeper Castle (SC-R12 P-1 to P-16,
    Q-1 to Q-18), Heart of Firepeak (FPV-24), North Pole (SEA-04);
  - desktop, touch, tablet and gamepad;
  - a browser acceptance rerun after #67;
  - the first DEV deployment's `collision_clearance_audit`.

