# Treasure Rush 2.0: shared engine requirements (LAI 04 handoff)

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented. LAI 04 owns every interface named here and may change them (#134).
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-020, ADR-056, ADR-058, ADR-059, ADR-060, ADR-063 (existing). Possible new ADRs in Phase 1: scripted movers and swings without a physics library; per-child platforming settings
- **Related tickets:** Trello #287 (TR2-01), #108 (Jumping and Platforming subproject), LAI-JMP-04, LAI-JMP-06, LAI-JMP-14, LAI-2104S (PR #129), GE-076; GitHub #128, #112
- **Canonical sources:** [jumping standard](adventures/jumping-standard.md); [PLATFORMING.md](PLATFORMING.md); [PLAYER_MOVEMENT_AND_JUMPING.md](PLAYER_MOVEMENT_AND_JUMPING.md); [game engine docs](engineering/game-engine/README.md); [gameplay UI contract](engineering/game-engine/gameplay-ui-contract.md)

Rules for this work: one engine (Three.js), no second platforming system, no physics dependency
without an owner-approved ADR, the engine stays realm-independent (no Treasure Rush names in
`game/`), `game/` imports only `three` (`game/src/boundary.test.ts`), and the engine emits typed
events while React and Django decide what they mean.

## 1. Audit summary (main f748db2d)

**Two platform systems exist.** The live system (`react/src/features/island-map/three/platforms/`)
runs in `createLocationEngine`; the engine system (`game/src/components/`) reaches realms through
the engine bridge (`react/src/features/game-engine/bridge/engineBridge.ts`, `scene.engineBridge`).
Pirate's Leap runs entirely on the engine bridge (GE-071). Merging them is open (GE-076 item 3).
**Treasure Rush 2.0 targets only the engine bridge** and asks LAI 04 not to extend the live
system.

| # | Capability | Status | Main source | Tests |
|---|---|---|---|---|
| 1 | Acceleration, braking, walk, run, sprint | COMPLETE | `game/src/movement/firstPersonController.ts` (FPC) :568, :630; `movement/locomotionConfiguration.ts` | `firstPersonController.test.ts`, `.running.test.ts`, `runningIntegration.engine.test.ts` |
| 2 | Jump, gravity, air control, coyote time, jump buffer, optional air jump | COMPLETE except variable height | FPC :972 `tryJump`, :924 `launch`; `movement/jumpConfiguration.ts` | `firstPersonController.jump.test.ts`, `jumpConfiguration.test.ts`, `jumpIntegration.engine.test.ts` |
| 3 | Collision: AABB solids, jumpable boxes, triggers, cylinder footprint, raised-solid clearance | PARTIAL (no slopes, no rotated boxes, no one-way platforms, flat ground) | `contracts/physics.ts`, `physics/aabbProvider.ts`, `movement/playerCollision.ts`, `movement/clearance.ts` | `playerFootprint.test.ts`, `clearance.test.ts`, `raisedSolid.test.ts` |
| 4 | Third- and first-person camera, boom collision, reduced motion | COMPLETE; no recentre or look-ahead on `main` (assisted yaw only in PR #129) | `camera/cameraRig.ts`, `camera/playerCamera.ts` | `cameraRig.test.ts`, `playerCamera.test.ts`, `thirdPerson.engine.test.ts` |
| 5 | Moving, waypoint, spinning, falling, appearing platforms; lifts; rider carried | COMPLETE | `components/platforms.ts`, `pathMotion.ts`; FPC :899 `carry` | `platformsHazards.test.ts`, `turntable.test.ts`, `platformCarrySync.test.ts` |
| 6 | Bounce pads (0.5 to 4 m) | COMPLETE | `bounceHeight` → FPC `launch` | platform tests |
| 7 | Breakable objects | NOT STARTED | | |
| 8 | Hazards: static water, lava, pit; telegraphed scheduled strikes (warning ≥ 1.5 s) | PARTIAL (no moving or rolling hazard) | `components/hazards.ts:50` | `platformsHazards.test.ts` |
| 9 | Checkpoints, recovery, kind messages | COMPLETE | `components/checkpoints.ts`, `hazards.ts`; FPC :939 `recover` | `checkpointState.test.ts`, `bridgeFallRecovery.engine.test.ts` |
| 10 | Collectibles (`collectible.collected`) | PARTIAL (no magnet, no trail tooling) | `components/collectibles.ts:84` | `interactables.test.ts`, `pickups.engine.test.ts` |
| 11 | Carry and deposit | PARTIAL (SOCKETS puzzle; no hold on the avatar) | `components/puzzles.ts`, `triggers.ts` | `puzzlesChallenges.test.ts` |
| 12 | Ladders | PARTIAL (built, none authored) | `environment/volumes.ts:74` | `firstPersonController.environment.test.ts` |
| 12b | Ropes, vines, swinging | NOT STARTED (excluded by ADR-059 pending a physics ADR) | | |
| 13 | Power-ups | NOT STARTED | | |
| 14 | Plates, switches, signals, zones, world-state platforms, forces (wind, current, conveyor, updraft), surfaces | COMPLETE | `components/triggers.ts`, `puzzles.ts`, `doors.ts`; `runtime/worldTriggerTracker.ts` | `puzzlesChallenges.test.ts`, `worldTriggerTracker.test.ts` |
| 15 | Rails, vehicles, cinematics, scripted cameras | NOT STARTED (rides exist only as moving platforms) | | |
| 16 | Keyboard, touch (drag move and look, Jump button), gamepad (rebindable) | PARTIAL (no drawn joystick, no remap UI, no one-switch mode); tap-to-move in PR #129 | `input/pointerControls.ts`, `input/gamepadInput.ts`, `WorldHud.tsx` | `pointerControls.test.ts`, `gamepadInput.test.ts`, `worldHudAccessibility.test.tsx` |
| 17 | Typed events: gameplay claims and presentation events | COMPLETE; no "landed on entity" event | `game/src/contracts/gameplayEvents.ts`, `contracts/engineEvents.ts` | `gameplayEvents.test.ts`, `engineEventParity.test.ts` |
| 18 | Area puzzle layer: focus plus action button submits | COMPLETE; a landing cannot submit | `react/.../extensions/regionPlay/AreaPuzzleLayer.tsx` | `AreaPuzzleLayer.test.tsx` |
| 19 | Particles with tier budgets and reduced-motion scaling | COMPLETE; no confetti, no screen shake (none wanted) | `game/src/environment/particles.ts` | particle tests |
| 20 | Performance budgets | PARTIAL (provisional: 30 FPS tablet, about 150 draw calls, 4 s to walkable) | `docs/THREEJS_ENGINE_CONVERSION.md` §4.4 | LAI-2105 harness pending |

## 2. Requirements

Priority: **S** = needed for the Crocodile Creek slice (Phase 1); **L** = later courses.

| Id | Capability | Why | Priority | Proposed shape (LAI 04 decides) | Acceptance |
|---|---|---|---|---|---|
| ER-01 | Target-commit events | A landing, bounce or head bump on a learning target must commit a choice, and a miss must not (learning design §3) | S | New presentation events `PlayerLandedOn{entityId, platformId}` after the dwell, `PlayerBouncedFrom{entityId}`, `PlayerBumpedHead{entityId}`; a `commitDwellSeconds` per manifest or per setting; carried arrivals, respawns and mid-air brushes emit nothing | Unit tests for each non-commit case; events typed in `engineEvents.ts`; no grading in the engine |
| ER-02 | Breakable objects | Crates with doubloons; crates hiding a tunnel | S | `gameplay.breakables`: a box broken by a landing from above (a stomp) or by an action on it; emits `BreakableBroken{id}`; optionally removes named colliders (to open a passage) and reveals named collectibles; a broken state persists for the visit; never on a required gate | Tests: break by stomp, by action; collider removal; no break from the side |
| ER-03 | Rolling telegraphed movers (approved, O-6: scripted, no physics library; LAI 04 coordinates the ADR-059 amendment or successor) | Rolling logs, barrels; slow boulders | S | Extend `TelegraphedHazardSpec` with a lane path, speed and spacing: REST, WARN (≥ 1.5 s), ROLL, despawn at the lane end; contact triggers the existing recovery to the nearest authored safe point; safe alcoves are `safeLane` areas; scripted kinematics, **no physics library** | Deterministic tests; warning ≥ 1.5 s enforced in validation; Relaxed may set `enabled: false` |
| ER-04 | Zone-scoped movement modifiers (power-ups) | The Bouncing Coconut; later boots, compass | S | `gameplay.abilities`: a pickup grants an ability id; while the player is inside the ability's zones, a movement override applies (jump height within 0.2 to 2.5 m; later speed or pickup radius); leaving the zones fades it; **no timer**; emits `AbilityGained` and `AbilityEnded` | Tests: override inside, restore outside; limits validated; no countdown exposed |
| ER-05 | Variable-height jump | Precise, satisfying jumps | S | Release Jump early to cut the upward velocity (jump cut), with a minimum hop; optional higher fall gravity; a per-location toggle, off by default so existing realms do not change | Tests: tap gives a short hop, hold gives the full jump; Pirate's Leap and Firepeak unchanged with the default |
| ER-06 | Platforming settings by child | Relaxed, Standard, Challenge independent of band | S | `platformingBySetting` alongside `platformingByBand` in `manifestForBand.ts`, chosen from a setting the host passes in (`createLocationEngine` option; default Standard, O-3); a setting may override coyote, buffer, commit dwell, platform speed scale, hazard `enabled` and which optional platforms exist | Tests: each setting applied; band variants unaffected |
| ER-07 | Course collectibles at scale | About 20 doubloons per course | S | Instanced rendering for many identical pickups; a spline or arc helper for authoring trails in seeds (data, not engine); pickup radius unchanged | 20 to 60 pickups within the draw-call budget |
| ER-08 | Camera assist for platforming | Children lose the camera on vertical routes | S | Gentle auto-recentre behind the direction of travel when the right stick or look drag is idle; optional look-ahead on ledges; off under reduced motion where it moves the view; reuse PR #129's `assistedYaw` | Tests; owner QA |
| ER-09 | Water entry and exit feedback | Gentle creek recovery | S | Presentation events for entering a water hazard (splash) and recovery (already `PlayerRecovered`); nearest-recovery-point selection among authored points (not only the latest checkpoint) | Tests: nearest safe point chosen; never a moving platform |
| ER-10 | Carry and deposit on the avatar | Shipwreck cargo | L | Pick up a carryable object (action), hold it (slower move, jump allowed or reduced per content), drop it into a deposit zone (emits `ObjectDeposited{objectId, zoneId}`); drop on recovery returns it to its spawn | Tests: deposit counts once; recovery never loses the object |
| ER-11 | Rotating mechanisms | Temple shape blocks | L | A switch-driven 90° rotation of a prop with state (`MechanismRotated{id, step}`); collision follows only for axis-aligned results | Tests |
| ER-12 | Scripted swings and rope bridges with sway | Vines, Jungle Dash | L | A scripted pendulum the child attaches to with Jump and leaves with Jump; no physics library; visual sway on static bridge planks | Swings are **not** covered by O-6 (rolling obstacles only): returned to the owner before Phase 3 |
| ER-13 | Guided vehicles on rails | Minecart Madness, Raft Rapids | L | A path-following ride with branch points chosen by a submission | Phase 5 |
| ER-14 | Multi-phase encounters | Sunstone Cavern | L | Phase checkpoints and signals already exist; a phase controller in content, not engine code | Phase 4 |
| ER-15 | Short scripted camera moves | A gate opening, the waterfall parting | L | Optional, skippable, one to two seconds, disabled under reduced motion; the controller doc rules out forced cinematic camera motion today, so this needs LAI 04's agreement | Phase 3 |
| ER-16 | Platform budget per Area | The hub keeps Pirate's Leap (30) plus new routes | L | Confirm 64 is right or raise it with a performance test | Measured on the target tablet |

## 3. Event contract additions (proposed)

Presentation events (not claims; React reads them, Django never sees them):

| Event | Payload | Emitted when |
|---|---|---|
| `PlayerLandedOn` | `entityId`, `platformId`, `commitMethod: 'LAND'` | Grounded on a learning target for `commitDwellSeconds` after a landing or step |
| `PlayerBouncedFrom` | `entityId`, `platformId` | A launch from a target's bounce pad |
| `PlayerBumpedHead` | `entityId` | An upward collision with a target's underside |
| `BreakableBroken` | `breakableId`, `by: 'STOMP' \| 'ACTION'` | A breakable breaks |
| `HazardMoverTelegraph` | `hazardId`, `laneId` | A mover's warning starts |
| `AbilityGained`, `AbilityEnded` | `abilityId` | Power-up state changes |
| `ObjectPickedUp`, `ObjectDeposited` (L) | `objectId`, `zoneId` | Carry |

Gameplay claims that reach Django stay as they are (`learning.answer.submitted` with the
`hintsUsed` field of PR #114, `collectible.collected`, `course.checkpoint.reached`,
`course.completed`, `exploration.discovery.found`). Optional addition for analytics only:
`commitMethod` on `learning.answer.submitted` (LAI 06 decides).

## 4. Collision requirements

- Learning targets (stones, pads, bells) are ordinary engine platforms or props with an entity id;
  tops at least 0.8 m (stones on Challenge 1.0 m).
- Gates stay solid and never jumpable; the slice's waterfall gate is a world-state collider.
- Breakables are solid until broken, then removed; they never sit on a required gate.
- Rolling movers never push the child through a wall: contact triggers recovery instead.
- The canopy route sits over walkable ground, so a fall from it is not a hazard.
- Water is a hazard volume (recovery), not a solid.

## 5. Movement and camera requirements

- Keep the controller defaults for existing realms. Every new behaviour is opt-in per manifest or
  per setting.
- A platformer movement profile for Treasure Rush 2.0 (proposed starting values, to tune in
  playtests): run 5.5 m/s, sprint 6.5 m/s, acceleration 26, deceleration 30, jump 1.2 m with jump
  cut on, coyote 120 ms (Relaxed 200), buffer 150 ms (Relaxed 250).
- Third-person camera by default, with recentre assist (ER-08); first-person stays available.
- Reduced motion: no landing dip, no FOV boost, slower platforms (existing 60%), recentre without
  camera swings.

## 6. Input requirements

- Keyboard (WASD or arrows, Space jump, E or Enter action), touch (drag move and look, Jump and
  action buttons that never cover other controls), gamepad (left stick, A or Cross jump, X or
  Square action): existing.
- New: the action button commits on any learning target (the accessible route), already the case
  for puzzle entities.
- Sprouts: guided tap-to-move (PR #129). Courses must keep their walking routes authored so its
  reachability check can verify them.

## 7. Dependencies

```mermaid
flowchart LR
    PR113[PR #113 checkpoints never move back] --> ER09
    PR129[PR #129 Sprouts tap-to-move, assisted yaw] --> ER08
    PR114[PR #114 hintsUsed on answer event] --> ER01
    ER01[ER-01 target commits] --> SLICE[Crocodile Creek slice]
    ER02[ER-02 breakables] --> SLICE
    ER03[ER-03 rolling movers] --> SLICE
    ER04[ER-04 abilities] --> SLICE
    ER05[ER-05 jump cut] --> SLICE
    ER06[ER-06 platforming settings] --> SLICE
    ER07[ER-07 many pickups] --> SLICE
    ER08[ER-08 camera assist] --> SLICE
    ER09[ER-09 water recovery] --> SLICE
    GE076[GE-076 one platform system] -. not blocking .-> SLICE
```

The slice does not wait for GE-076 because it uses only the engine bridge.

## 8. Ownership

| Area | Owner |
|---|---|
| ER-01 to ER-16 implementation, interfaces, engine tests | LAI 04 |
| Using the new events in the area puzzle layer; the slice's seed, layout and content | LAI 01 |
| Grading, evidence, the setting's storage and API | LAI 06 |
| Models, animation and audio for the new objects | LAI 07 |

LAI 01 does not edit shared engine files LAI 04 owns.
