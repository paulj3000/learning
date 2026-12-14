# Game Engine v1.0: completion evidence

- **Status:** Proposed (evidence for the owner; the owner alone records acceptance)
- **Owner:** LAI-11 (Game Engine core); acceptance by the project owner
- **Last reviewed:** 2026-12-14, against `main` `8e62965e` (first written against `66d91987`)
- **Related tickets:** GE-V1-EVID-01, GE-090, GE-SPAWN-01, GE-ZONE-01, GE-PHYS-01, GE-ER-10, GE-ER-11, GE-NAV-VAL-01, GE-HOST-DUP-01
- **Canonical sources:** [public-contracts.md](public-contracts.md) (the contracts), [engine-1.0-acceptance.md](engine-1.0-acceptance.md) (GE-090 acceptance record), `game/src/**` (the code is the contract)

This page collects, in one place, the evidence for the v1.0 capability list in the Engine
Completion Directive (2026-12-13). For each capability it gives the code, the tests that cover it
and the count that ran. It also records how the public contracts and SDK docs compare with the code.
It does not change behaviour. Owner decisions D-GE-4 and OD-4 stand: no realm migration before
release. GE-MIG-01 to GE-MIG-08 stay in the post-release backlog
(duplicated-hosting register `duplicated-hosting-register.md`, merged in #408; LAI-14's
`duplicated-engine-hosting-inventory.md`, merged in #410, overlaps its sections 6 to 8).

## 1. Versions

| Interface | On `main` `8e62965e` | Note |
|---|---|---|
| Package API | `ENGINE_API_VERSION` `0.2.0`, `game/package.json` `0.2.0` | The 1.0.0 freeze in [engine-1.0-acceptance.md](engine-1.0-acceptance.md) section 4 has not been done |
| Gameplay claims | `lai.gameplay-event` v1 | Golden vectors `tests/contracts/gameplay-events-v1.json`, shared with the Django intake `lai/apps/scoring/engine_events.py` |
| Capability configs | `1.0.0` each | Per definition |

**The 1.0.0 freeze would break content.** Nine content definitions on `main`
(`clockworkHarbor`, `dragonsSanctuary`, `fossilRidgeCamp`, `pirateBuilderBay`, `sandbox`,
`storykeeperCastle`, `welcomeHarbor` `.location.ts`, `heartAdventureDefinition.ts` and
`northPoleEngineDefinition.ts`) declare
`engineApi: '>=0.1.0 <1.0.0'`, and `scaffoldAdventure` writes `'>=0.2.0 <1.0.0'`. Version
`1.0.0` satisfies none of them, so the bump would make `validateAdventure` and
`validateLocation` reject all of them. If the owner wants the freeze, the same pull request must
widen every range (for example to `>=0.1.0 <2.0.0`) and update the scaffold, as section 4 of the
acceptance plan already requires. This page recommends no bump before release, and the
recommendation is not implemented.

## 2. v1.0 capability list: code and tests

Counts are from targeted runs on 2026-12-14 (`npx vitest run <files>` in `game/` or `react/`,
`pytest <files>` with `POSTGRES_DB=lai_lai11`), all on `main` `8e62965e`, after the six engine
PRs merged.

| # | Capability | Code | Tests (file: tests passed) | Where |
|---|---|---|---|---|
| 1 | Movement and jump | `movement/firstPersonController.ts`, `movement/movementSystem.ts`, `movement/jumpConfiguration.ts` | `movement/firstPersonController.test.ts` 16; `firstPersonController.jump.test.ts` 35; `firstPersonController.jumpCut.test.ts` 18; `jumpConfiguration.test.ts` 16; `movementSystem.test.ts` 11 | Main |
| 2 | First- and third-person camera | `camera/cameraRig.ts`, `camera/playerCamera.ts` | `camera/cameraRig.test.ts` 19 (third-person default, first-person eye height hides the avatar, stored preference, no switch where it is not allowed); `camera/playerCamera.test.ts` 21; `stabilization/cameraAvatarSync.test.ts` 13 | Main |
| 3 | Obstruction and clipping | `camera/playerCamera.ts` (GE-CAM-01 clearance), `movement/clearance.ts` | `camera/playerCameraClearance.test.ts` 12; `movement/clearance.test.ts` 13; `movement/firstPersonController.clearance.test.ts` 20; `stabilization/raisedSolid.test.ts` 2 | Main |
| 4 | Named spawns | `components/spawn.ts` (`gameplay.spawn`), `engine/standardEngine.ts` (`startSpawnId`) | `components/spawn.test.ts` 6; `engine/spawn.engine.test.ts` 6 | Main |
| 5 | Safe respawn | `components/hazards.ts` (hazard and water recovery, `pointOnUnstablePlatform`), `components/checkpoints.ts`, `handle.respawn(id?)` | `components/platformsHazards.test.ts` 25 (static hazards ask for recovery to the latest checkpoint, no damage); `components/waterRecovery.test.ts` 17; `engine/waterRecovery.engine.test.ts` 2; `engine/spawn.engine.test.ts` (respawn); react `runtime/bridgeFallRecovery.engine.test.ts` 2 | Main |
| 6 | Checkpoint recovery | `components/checkpoints.ts` (`gameplay.checkpoints`), bridge `api.resume` | `stabilization/checkpointState.test.ts` 13 (furthest checkpoint kept, silent resume never claimed); react `game-engine/bridge/engineBridge.test.ts` 16; `game-engine/stabilization/bridgeStabilization.test.tsx` 24 | Main |
| 7 | Collision queries | `PhysicsProvider` in `contracts/physics.ts`, `physics/aabbProvider.ts` (`raycast`, `overlaps`) | `physics/aabbProvider.test.ts` 6 (slab raycast that skips triggers and filtered colliders; overlaps of every kind). `adoptBox` for host-owned boxes: `physics/aabbProviderAdopt.test.ts` 8 | Main (`adoptBox` from #388) |
| 8 | Moving platforms | `components/platforms.ts`, carry in `movement/movementSystem.ts` | `components/platformsHazards.test.ts` (moving, rotating, falling, bounce, appearing); `stabilization/platformCarrySync.test.ts` 5; `stabilization/turntable.test.ts` 5 | Main |
| 9 | Hazards | `components/hazards.ts` (`gameplay.hazards`) | `components/platformsHazards.test.ts` (static and telegraphed: REST, WARN, ACTIVE; 1.5 s minimum warning; safe lane; `inactiveWhenSignalId`) | Main |
| 10 | Zone events | `components/zoneEvents.ts` (`gameplay.zones`) | `components/zoneEvents.test.ts` 12; `components/registration.test.ts` 6 | Main (from #369) |
| 11 | Mechanism interfaces | `components/doors.ts`, `components/triggers.ts` (switches, pressure plates), `components/puzzles.ts`; `components/mechanisms.ts` (`gameplay.mechanisms`) | `components/interactables.test.ts` 19; `components/puzzlesChallenges.test.ts` 12; `components/mechanisms.test.ts` 16 | Main (`gameplay.mechanisms` from #315) |
| 12 | Server-authoritative progression events | `contracts/gameplayEvents.ts` (claims, never awards); Django `lai/apps/scoring/engine_events.py` | `contracts/gameplayEvents.test.ts` 59 (golden vectors, strict envelope, no free text); `stabilization/duplicateClaims.test.ts` 10 (one claim per source record per visit); react `scoring/useScoringClaims.test.ts` 6; `regionPlay/piratesLeap.claims.engine.test.ts` 7; Django `scoring/tests/test_engine_events.py` 77 and `game_sessions/tests/test_gameplay_submissions.py` 30 | Main |
| 13 | Disposal | `core/runtime.ts`, `core/resources.ts`, every capability's uninstall | `stabilization/resourceDisposal.test.ts` 11 (zero resources, entities, systems, listeners, services and scene children; idempotent; 20 cycles without growth; dispose during start); `core/runtime.test.ts` 9; `core/resources.test.ts` 4 | Main |

Runs behind the table, all on `main` `8e62965e`:

- `game/`: the 32 files named, 447 tests passed.
- `react/`: the 5 files listed, 55 tests passed.
- Django, `POSTGRES_DB=lai_lai11 LAI_REQUIRE_POSTGRES=1`: 2 files, 107 passed.

The first runs (2026-12-13) were on `main` `66d91987` and on the open PR heads. They counted
`zoneEvents.test.ts` 10 and `mechanisms.test.ts` 13; the review fixes on #369 and #315 added two
and three tests.

**Gaps.** None on `main`. Zone events (`gameplay.zones`), carry and deposit (`gameplay.carry`) and
`gameplay.mechanisms` are merged engine capabilities. The live host's `WorldTriggerTracker` still
runs zone triggers for the realms; moving realms onto the engine capability is post-release
(D-GE-4, OD-4). No new fix PR was needed.

**Not verified here.** Browser, WebGL, touch and per-age-band checks are owner QA
([engine-1.0-acceptance.md](engine-1.0-acceptance.md) section 3). This includes the Sprouts guided
stairs walk recorded on #399. Performance against the ADR-020 targets has not been measured.

## 3. Public contracts and SDK docs against the code

Checked [public-contracts.md](public-contracts.md) against `game/src` on `main` `66d91987`, and
re-checked on `main` `8e62965e`. The table lists what was found and how this PR resolves it.

| Section | Doc said | Code on `main` | Resolution |
|---|---|---|---|
| 2 Claims | Django intake "on `core/ge-scoring`" | `lai/apps/scoring/engine_events.py` is on `main`, with `scoring/tests/test_engine_events.py` | Corrected in this PR |
| 3 Presentation events | Lists the 12 parity events plus the targets, spawn and platform sound events | `EnginePresentationEventMap` also has `HazardTelegraph`, `PlatformPhaseChanged` and `SurfaceFootstep` | Named in this PR |
| 6 Capability catalogue | No rows for `gameplay.abilities`, `gameplay.breakables`, `gameplay.rollers`, `gameplay.targets` | All four are registered capabilities (`components/abilities.ts`, `breakables.ts`, `rollers.ts`, `targetCommits.ts`) | Rows added in this PR, each pointing to its own page |
| 7 SDK | No `defineLocation`, `validateLocation`, `capabilityRequestsFromManifest` (GE-075), and no semver helpers | Exported from `@lai/game-engine/sdk` (`sdk/location.ts`, `sdk/semver.ts`) | Rows added in this PR |
| Package entry points | Not listed | `game/package.json` exports `.`, `contracts`, `core`, `debug`, `sdk`, `services`, `components`, `environment`, `camera`, `animation`, `character`, `movement`, `input`, `physics`, `navigation`, `engine` | Listed in this PR |

The engine PRs added their own rows when they merged, and on `main` `8e62965e` they match the code:
the `gameplay.zones` row (#369), the `MechanismRotated` and `MechanismMoved` paragraph (#315) and
the `adoptBox` row (#388). Every change is additive, so none needs a new contract version.

## 4. Engine PRs and merge order

**Status: all six are merged to `main`** (2026-12-13 and 2026-12-14), each at a peer-approved head
with green CI. Not owner-accepted. None was rebased. Only #306 and #315 had `main` merged in,
for the one-line capability-list conflict, and each was re-approved at the merge head. Section 2's
counts were re-taken on `main` `8e62965e`, after all six merged.

| Order | PR | Head | Review | Note |
|---|---|---|---|---|
| 1 | #388 GE-PHYS-01 provider collision | `3434a796` | **Merged** 2026-12-13 as `e1afb1cf`, at the approved head (LAI-14 and LAI-12; three non-blocking nits for a follow-up) | Done |
| 2 | #399 GE-NAV-VAL-01 stairs reach | `1903dd89` | **Merged** 2026-12-13 as `e84fb472`, at the approved head (LAI-14 and LAI-12; `footprintAt` nit for a follow-up) | Done |
| 3 | #369 GE-ZONE-01 zone events | `4ced0e9e` | **Merged** 2026-12-14 as `8a1f6a9c`, at the approved head (LAI-14) | Done |
| 4 | #306 GE-ER-10 carry and deposit | `cd175c86` | **Merged** 2026-12-14 as `eec07fbd`, at the approved head (LAI-14; main merged into the approved `2747b4eb` for the one-line `registration.test.ts` conflict, re-approved) | Done |
| 5 | #315 GE-ER-11 mechanisms | `22aff56b` | **Merged** 2026-12-14 as `6ad10413`, at the approved head (LAI-14; main merged into the approved `77084e9c` for the same conflict, re-approved) | Done |
| 6 | #408 GE-HOST-DUP-01 register (docs) | `1b641974` | **Merged** 2026-12-14 as `4fa1fcf0`, at the approved head (LAI-14) | Done |

GE-TIDY-01 (#428) and this PR are independent of the six.

Follow-up: LAI-14's `duplicated-engine-hosting-inventory.md` (#410) and sections 6 to 8 of
`duplicated-hosting-register.md` (#408) repeat each other. One should point to the other (a docs
follow-up).
