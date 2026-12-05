# Treasure Rush 2.0: audit, reconciliation and implementation plan

- **Status:** Design direction approved by the owner on 2026-11-28; Phase 1 authorized (section 6). The audit is a record of `main` at `f748db2d`; live PR states in sections 11 and 13 were rechecked on `main` `395ed1d1`.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-020, ADR-028, ADR-033, ADR-041, ADR-047, ADR-053, ADR-056, ADR-058, ADR-059, ADR-060, ADR-063, ADR-072, ADR-073
- **Related tickets:** GitHub #133 (epic), #134, #135, #136, #137, #102, #112, #128; Trello #285, #286 to #295, #108, #113, #252, #258, #260, #279, #284
- **Canonical sources:** [TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md); [development workflow](engineering/development-workflow.md); [integration policy](engineering/integration-policy.md); [definition of done](engineering/definition-of-done.md)

## 1. Baseline

| Item | Value |
|---|---|
| `main` | `f748db2d` (2026-11-28, after #132) |
| Design branch | `feature/treasure-rush-2-gameplay-first` (new; no equivalent branch or workstream existed) |
| Worktree | `treasure-rush` (LAI 01) |
| Recently merged | #109 (five-stage cove), #111 (interactive scoring), #124 (`position-and-direction`), #132 (Pirate Builder Bay 3D front door) |
| Open PRs that matter | #113 (checkpoints never move back), #114 and #127 (`hintsUsed`), #129 (Sprouts tap-to-move), #119 (child sign-in, draft) |
| Audit method | Read-only review of the repository on `main`, the open PRs and Trello; no tests run for the audit (Phase 0 changes documents only) |

## 2. Current Treasure Rush architecture

```mermaid
flowchart TB
    subgraph Django[lai/ Django, authoritative]
        SEED[treasure_rush_seed, treasure_cove_layout v10, treasure_cove_stages, pirates_leap_seed v4, pips_treasure_seed v2]
        REG[regions: WorldRegion, placements, chests, AreaPuzzle revisions]
        PLAY[game_sessions: play API, solve, pickups, chest_lock]
        EDU[education: SkillEvidence, mastery]
        INV[inventory: GrantedRule, items]
        PROG[progression: WorldChange]
        SCORE[scoring: ledger, stars]
        NPC[npcs: Pip releases]
        AUD[audio: cues, releases]
        AST[assets: Asset Library]
    end
    subgraph Client[react/ and game/]
        RP[region-play host and AreaPuzzleLayer]
        BR[engine bridge: game/src components, Pirate's Leap]
        LIVE[createLocationEngine, live platforms]
        HUD[WorldHud, panels]
    end
    SEED --> REG
    REG -->|scene, layout, puzzles| RP
    RP --> LIVE
    RP --> BR
    RP -->|solve, pickups, chests| PLAY
    PLAY --> EDU
    PLAY --> INV
    PLAY --> PROG
    PLAY --> SCORE
    NPC --> RP
    AUD --> RP
    AST --> RP
```

- Treasure Cove is one Place with one 3D Area (72 x 88 m, four zones, the lookout, Pirate's Leap in
  the south-west). Layout is seed-owned (`treasure_cove_layout.py`, version 10); puzzles are
  Django-authored revisions (ADR-047); placements and chests are seed-owned (LAI-0805 still open).
- Pip's Missing Treasure runs as five stages built from 11 Area puzzles (#109). Each stage opens an
  existing chest; Pip's quest completes on the four chest keys plus talking to Pip, which opens the
  TR-17 bridge to Lookout Point.
- Pirate's Leap is an optional platforming course on the engine bridge (30 platforms, 4
  checkpoints, 3 water hazards, 4 jump challenges, 1 plate).

## 3. Capability matrix

Status values: COMPLETE, PARTIAL, NOT STARTED, IN DEVELOPMENT, BLOCKED, NEEDS OWNER QA. "NEEDS
OWNER QA" means the code is on `main` and Development Complete but the owner has not accepted it.
Priority is for Treasure Rush 2.0: P0 slice, P1 main story, P2 later.

| Capability | Existing implementation | Source files | Tests | Tickets | Status | Missing | Agent | Dependencies | Priority |
|---|---|---|---|---|---|---|---|---|---|
| Acceleration, braking, run, sprint | Shared controller gaits | `game/src/movement/firstPersonController.ts`, `locomotionConfiguration.ts` | `firstPersonController.running.test.ts`, `runningIntegration.engine.test.ts` | LAI-JMP-01, ADR-058 | NEEDS OWNER QA | Platformer tuning profile, skid feel | LAI 04 | none | P0 |
| Jumping, coyote time, buffering | Shared controller | `firstPersonController.ts` `tryJump`, `jumpConfiguration.ts` | `firstPersonController.jump.test.ts`, `jumpConfiguration.test.ts` | LAI-JMP-01, ADR-063 | NEEDS OWNER QA | Variable height (ER-05) | LAI 04 | none | P0 |
| Collision and footprint | AABB solids, jumpable boxes, triggers, cylinder footprint, raised-solid clearance | `contracts/physics.ts`, `physics/aabbProvider.ts`, `playerCollision.ts`, `clearance.ts` | `playerFootprint.test.ts`, `clearance.test.ts` | ADR-060, GE-L16 | PARTIAL | Slopes, rotated boxes, one-way platforms | LAI 04 | none | P2 |
| Camera (third and first person) | Boom collision, preference, reduced motion | `camera/cameraRig.ts`, `playerCamera.ts` | `cameraRig.test.ts`, `thirdPerson.engine.test.ts` | LAI-JMP-01a, ADR-056 | NEEDS OWNER QA | Recentre assist (ER-08) | LAI 04 | PR #129 | P0 |
| Moving, rotating, falling, appearing platforms, lifts | Engine bridge platforms; rider carried | `game/src/components/platforms.ts`, `pathMotion.ts` | `platformsHazards.test.ts`, `turntable.test.ts` | LAI-JMP-04, ADR-059 | NEEDS OWNER QA | none for the slice | LAI 04 | none | P0 |
| Bounce pads | `bounceHeight` launch | `components/platforms.ts`, FPC `launch` | platform tests | LAI-JMP-04 | NEEDS OWNER QA | none | LAI 04 | none | P0 |
| Breakable objects | none | | | | NOT STARTED | All (ER-02) | LAI 04 | #134 | P0 |
| Rolling or moving hazards | Static and telegraphed strike hazards | `components/hazards.ts` | `platformsHazards.test.ts` | GE-042, FPV-17 | PARTIAL | Rolling movers (ER-03) | LAI 04 | #134 | P0 |
| Checkpoints and safe respawn | Engine checkpoints, kind recovery copy | `components/checkpoints.ts`, `hazards.ts`, `platforms/platformCopy.ts` | `checkpointState.test.ts`, `bridgeFallRecovery.engine.test.ts` | LAI-JMP-02; PR #113 | NEEDS OWNER QA | Nearest-point selection (ER-09) | LAI 04 | PR #113 | P0 |
| Water recovery in the creek | Creek is decoration (no hazard) | `treasure_cove_layout.py` `CREEK` | | #128 | NOT STARTED | Hazard volume and recovery in the slice | LAI 01, LAI 04 | #134 | P0 |
| Collectible pickups | Engine collectibles; server pickups recorded once | `components/collectibles.ts`; `game_sessions/play.py` `collect_pickup` | `pickups.engine.test.ts`; `test_play_api.py` | North Pole bells | COMPLETE | Course counter, instancing (ER-07), COINS and star exclusion | LAI 04, LAI 06 | #134, #135 | P0 |
| Collectible magnet | none | | | | NOT STARTED | Pickup radius modifier | LAI 04 | ER-04 | P2 |
| Carry and deposit | SOCKETS puzzle; tap or panel carrying | `components/puzzles.ts`; `AreaPuzzleLayer.tsx` | `puzzlesChallenges.test.ts` | #112 | PARTIAL | Hold on the avatar (ER-10) | LAI 04 | #134 | P1 |
| Climbing (ladders) | Ladder volumes | `environment/volumes.ts` | `firstPersonController.environment.test.ts` | GE-043 | PARTIAL | None authored yet | LAI 01 | none | P1 |
| Ropes, vines, swinging | none (excluded by ADR-059 pending a physics ADR) | | | | BLOCKED | Owner decision on scripted swings (ER-12) | LAI 04 | Owner O-6 | P2 |
| Power-ups | none | | | | NOT STARTED | Zone-scoped abilities (ER-04) | LAI 04 | #134 | P0 |
| Pressure plates, switches, signals, zones | Engine triggers and signals; live activations | `components/triggers.ts`, `puzzles.ts`, `doors.ts`; `worldTriggerTracker.ts` | `puzzlesChallenges.test.ts`, `worldTriggerTracker.test.ts` | GE-040, GE-044 | COMPLETE | none | LAI 04 | none | P1 |
| Environmental transformations (world state) | World-state platforms, `hiddenUntilActive`, unlock collider swaps | `components/platforms.ts`; `treasure_cove_layout.py` `UNLOCK` | layout and platform tests | TR-17 | COMPLETE | none | LAI 01 | none | P0 |
| Secret-area triggers | Zones plus optional jump challenges; discoveries | `worldTriggerTracker.ts`; `exploration.discovery.found` | trigger tests | ADR-051 | COMPLETE | none | LAI 01 | none | P0 |
| Rotating mechanisms | none | | | | NOT STARTED | ER-11 | LAI 04 | #134 | P1 |
| Guided vehicles, rails | none | | | | NOT STARTED | ER-13 | LAI 04 | Phase 5 | P2 |
| Cinematics and scripted cameras | none (forced camera motion ruled out today) | | | | NOT STARTED | ER-15 | LAI 04 | Owner O-7 | P2 |
| Multi-stage encounters | Server-staged puzzles; phase checkpoints possible | `treasure_cove_stages.py` | `test_treasure_cove_stages.py` | #102 | PARTIAL | A phase controller in content | LAI 01 | ER-14 | P1 |
| Keyboard, touch, gamepad input | Shared input; rebindable gamepad | `input/pointerControls.ts`, `gamepadInput.ts`, `WorldHud.tsx` | `pointerControls.test.ts`, `gamepadInput.test.ts` | LAI-JMP-06 | NEEDS OWNER QA | Remap UI, one-switch mode | LAI 04 | none | P1 |
| Sprouts guided tap-to-move | Walk grid, A*, reachability, assisted yaw | PR #129 `game/src/navigation/` | in PR #129 | LAI-2104S | IN DEVELOPMENT | Merge; bridge hazards in its grid | LAI 04 | PR #113 | P0 |
| Typed gameplay events | Claims and presentation events | `game/src/contracts/gameplayEvents.ts`, `engineEvents.ts` | `gameplayEvents.test.ts`, `engineEventParity.test.ts` | GE-100 | COMPLETE | Target commits (ER-01) | LAI 04 | none | P0 |
| Area puzzle kinds and grading | 10 kinds, per-band variants, hints, practice | `lai/apps/regions/puzzles.py`; `game_sessions/play.py` | `test_puzzles.py`, `test_interactive_puzzle_kinds.py` | #102, #111 | COMPLETE | none | LAI 06 | none | P0 |
| Gameplay submissions (land, bounce, bump, carry) | Action button only | `AreaPuzzleLayer.tsx` | `AreaPuzzleLayer.test.tsx` | #128, #113 (LAI-JMP-05) | NOT STARTED | The commit contract | LAI 01, LAI 04, LAI 06 | #134, #135 | P0 |
| 3D scenes for route, sort, share, map pieces | Panels only | | | #112, Trello #260 | NOT STARTED | Scenes | LAI 01, LAI 04 | #134 | P1 |
| Skill evidence and mastery | `record_puzzle_evidence`, `SkillProgress` | `education/services.py`, `mastery.py` | `test_puzzle_evidence.py` | #111 | COMPLETE | none | LAI 06 | none | P0 |
| `hintsUsed` from the client | Server side and the puzzle host on `main` (#127 merged 2026-11-28); the event field is PR #114 | `AreaPuzzleLayer.tsx`, `useRegionPlay.ts`; PR #114 | `areaPuzzleHints.test.ts`; in #114 | #102 | IN DEVELOPMENT (#114 open) | Merge #114 | LAI 04 | none | P0 |
| Rewards, keepsakes, idempotency | `GrantedRule`, `InventoryItem`, reward rules | `inventory/services.py`; `treasureRushContent.ts` | `test_grants.py` | TR-5 | COMPLETE | none | LAI 06 | none | P0 |
| Scoring ledger and stars | Append-only ledger; stars by goals | `lai/apps/scoring/` | `test_interactive_learning.py`, `test_engine_events.py` | GE-100, #111 | COMPLETE | Doubloon exclusion | LAI 06 | #135 | P0 |
| Platforming setting per child | Motor assist by band only (client) | `game/src/sdk/profiles.ts` | profile tests | LAI-JMP-01d | NOT STARTED | Setting, storage, selection (ER-06) | LAI 06, LAI 04 | Owner O-3, ADR | P0 |
| World-change protection for cove keys | Protected registry for quest, story, discovery, castle keys | `progression/protected_changes.py` | progression tests | | PARTIAL (unverified for chest and pickup keys) | A test | LAI 06 | none | P0 |
| NPC Manager (Pip at story points) | Stationary Pip, spawn conditions | `lai/apps/npcs/`, `pip_content.py` | npc tests | LAI-NPC-* | COMPLETE | Story-point placements, `puzzleLine` nodes | LAI 01 | none | P0 |
| Companion follow | `FOLLOW` exists (Firepeak's Kindle) | `npcs/vocabulary.py`, `npc-manager/behavior/` | npc tests | | COMPLETE elsewhere; **not to be used** in Treasure Rush | none | none | none | n/a |
| Asset Library | Versions, publishing, delivery, stand-ins, fallbacks | `lai/apps/assets/`; `areaStandIns.ts` | asset tests | LAI-07 | COMPLETE | The 2.0 models | LAI 07 | #137 | P0 |
| Sound Manager | Cues, releases, per-child mix | `lai/apps/audio/`, `react/src/audio/` | audio tests | #252 | BLOCKED (no audio files) | All files | LAI 07 | Licensed audio | P0 |
| Environment surfaces | Contract `env-assets/1` (ADR-074) | PR #116 (merged `76eb7f7f`) | asset tests | #279 (LAI-ENV-07) | PARTIAL (Django side on `main`; no rendering, no pilot files) | Sourced images | LAI 01, LAI 07 | LAI-ENV-02 to 05 | P1 |
| Player avatar models | Procedural explorer | `playerAvatar.ts` | avatar tests | LAI-JMP-01e | NOT STARTED (art) | Six models | LAI 07 | none | P1 |
| Django authoring of courses | Puzzles and copy as revisions; layout seed-owned | `authoring_kinds.py`; LAI-0805 | authoring tests | LAI-JMP-14, LAI-0805 | PARTIAL | Course builder (later) | LAI 01, owner | LAI-0805 ADR | P2 |
| Pirate's Leap | Optional course on the engine bridge | `pirates_leap_seed.py` | `piratesLeap*.engine.test.ts`, `test_pirates_leap.py` | LAI-JMP-03 | NEEDS OWNER QA | Expanded routes (bonus) | LAI 01 | none | P2 |
| Five-stage cove (#102) | 11 Area puzzles, chests open by themselves | `treasure_cove_stages.py` | `test_treasure_cove_stages.py` | #102, Trello #258 | NEEDS OWNER QA | Owner playthrough | owner | none | P0 (baseline) |
| Performance budgets | Provisional targets; quality tiers | `renderQuality.ts`; `THREEJS_ENGINE_CONVERSION.md` | castle budget tests | LAI-2105 | PARTIAL | Device harness | LAI 04, LAI 05 | LAI-2302 | P1 |

## 4. Ticket reconciliation

| Existing ticket | State (verified 2026-11-28) | Relation to 2.0 | Action taken |
|---|---|---|---|
| GitHub #102 / Trello #258 | Open; #109 and #111 merged; owner QA pending | Baseline; not reopened | Comment on #102: 2.0 builds next to it |
| GitHub #112 / Trello #260 | Open, not started | Reused for the Stolen Map and Shipwreck Run | Comment on #112 |
| GitHub #128 / Trello #284 | Open, not started | Absorbed into the slice (#136) | Comment on #128; kept open for the owner to close |
| PR #109, #111 | Merged | Reused (stages, kinds, scoring) | none |
| Trello #108 (Jumping and Platforming subproject) | Ready for Development (parent) | 2.0's engine work is its next consumer | Comment on #108 |
| Trello #113 (LAI-JMP-05, education-driven platforming) | Backlog | Fulfilled by the gameplay submission contract (#135) | Comment on #113 |
| LAI-JMP-01, -01a, -02, -03, -04 | Development Complete, owner QA pending | Reused | none |
| LAI-JMP-01d (camera preference sync) | Backlog | Shares storage with the platforming setting | Noted in #135 |
| LAI-JMP-01e (avatar models) | Backlog | P1 for the slice | Noted in #137 |
| LAI-JMP-06 (platforming audio, accessibility) | Backlog | Overlaps the slice's cues and QA | Noted in #137 and the playtest |
| LAI-JMP-14 (course builder) | Backlog | Later; layouts stay seed-owned | none |
| Trello #252 (16 cove cues) | Backlog | Still required | Noted in #137 |
| Trello #279 (LAI-ENV-07) | Backlog | The hub and the creek share surfaces | Noted in #137 |
| Trello #124 (Treasure Rush expansion) | Backlog | Pip clips carried into #137 | none |
| Trello #257 / GitHub #101 (fullscreen) | #108 merged; owner QA | The 2.0 HUD follows the gameplay UI contract | none |
| LAI-2202 (Pirate Builder Bay, LAI 01) | 3D front door merged in #132; parity, jumping decision and Sprouts route open | Separate from 2.0 | none |
| New: #133 epic, #134 (TR2-01), #135 (TR2-06), #136 (TR2-02), #137 (TR2-07) | Created 2026-11-28 | 2.0 work | Linked on Trello |

## 5. Phases and exact development sequence

```mermaid
flowchart LR
    P0[Phase 0: design PR, owner review] --> PRE[In-flight PRs #113 #129 #114 #127]
    P0 --> ADR[Reserve and write ADRs]
    ADR --> ER1[LAI 04: ER-01 target commits]
    ADR --> ER2[LAI 04: ER-02 to ER-05]
    ADR --> S1[LAI 06: #135 contract, settings, doubloons]
    P0 --> M1[LAI 07: #137 P0 models and cues]
    ER1 --> ER3[LAI 04: ER-06 to ER-09]
    PRE --> ER3
    ER2 --> SLICE[LAI 01: #136 slice]
    ER3 --> SLICE
    S1 --> SLICE
    M1 -. stand-ins until ready .-> SLICE
    SLICE --> INT[LAI 05: integration candidate]
    INT --> GATE{{Owner slice playtest}}
    GATE -->|accepted| P3[Phase 3: hub and Shipwreck Run]
    P3 --> P4[Phase 4: Temple and Sunstone Cavern]
    P4 --> P5[Phase 5: secrets, abilities, bonus courses]
```

Exact sequence (each step is its own branch and PR; nothing merges without the owner):

1. **Owner reviews this design PR** and answers the decisions in section 6.
2. **Merge the prerequisites already in flight:** PR #113, PR #129 (Sprouts), PR #114 and PR #127
   (`hintsUsed`). LAI 04 and LAI 06 own them.
3. **Reserve ADR numbers on `main`** (multi-agent workflow procedure) for: (a) gameplay
   submissions (learning design §3); (b) per-child platforming settings (§4); (c) if approved,
   scripted swings and movers without a physics library (amends ADR-059's exclusion).
4. **LAI 04, ER-01** (target-commit events): the critical path.
5. **LAI 04, ER-02 to ER-05** in parallel (breakables, rolling movers, abilities, jump cut).
6. **LAI 06, #135:** the submission contract tests, `ChildGameplaySettings` (migration, API,
   authorization tests), doubloon exclusion from COINS and stars, the protected-key test.
7. **LAI 04, ER-06 to ER-09** (settings selection, many pickups, camera assist, recovery points).
8. **LAI 07, #137:** P0 models and cues in parallel from step 1 (stand-ins cover any gap).
9. **LAI 01, #136:** the Crocodile Creek Place (catalog export, `load_content`), its seed and
   layout (engine bridge capabilities), its three Area puzzles with variants and hints, the trail
   portals, Pip's story point, the puzzle layer consuming target commits, unit and engine tests.
10. **LAI 05:** an integration candidate with steps 2 to 9; full gates at merge readiness.
11. **Owner playtest** with [TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md](TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md).
12. Only after acceptance: TR2-03 (hub, Stolen Map), TR2-04 (Shipwreck Run), then TR2-05 (Temple,
    Sunstone Cavern), then TR2-08 (secrets, abilities, bonus courses).

## 6. Owner decisions

The owner reviewed Phase 0 on 2026-11-28, approved the design direction and authorized Phase 1.

| Id | Decision | Owner outcome (2026-11-28) | Where recorded |
|---|---|---|---|
| O-1 | Hub-and-course architecture | **Approved.** Treasure Cove stays the hub; courses may use separate Places and Areas (ADR-073); do not raise the platform limit just to fit everything into one Area; transitions intuitive and progress-preserving | Game design §4; Creek design §2 |
| O-2 | Story and Captain Grumblebeard | **Approved.** The Legend of the Sunstone; Grumblebeard is an original, comical antagonist; Pip stays a stationary or scripted guide and never follows | Game design §5, §6 |
| O-3 | Platforming settings | **Approved.** Relaxed, Standard and Challenge; **default Standard**; independent of age bands and mastery; the parent controls the persistent setting; evaluate a child's temporary easier choice within parent-approved limits; an easier setting never reduces educational achievement | Learning design §4; Creek design §9; ER-06 |
| O-4 | Gameplay-integrated answers | **Approved.** Deliberate landings, bouncing, head bumps, carrying, depositing and activating; no mandatory conventional quizzes where gameplay can show the objective; accidental collisions, missed jumps, falls, recoveries and incidental contact are never graded | Learning design §3; principles C2 |
| O-5 | Doubloons | **Approved.** Exploration collectibles; no COINS; never mandatory star goals; a course-level count with persistence; no duplicate permanent rewards; no monetization, paid rewards, loot boxes, leaderboards or streaks | Learning design §5 |
| O-6 | Scripted rolling obstacles | **Approved.** Scripted rolling logs, barrels and other telegraphed obstacles without a new physics library; LAI 04 coordinates the ADR-059 amendment or successor; no new physics dependency | ER-03; principles C3 |
| O-7 | Short, skippable scripted camera moves for big world changes (ER-15) | **Not reported by the owner: returned for review.** It is material (the movement documentation rules out forced cinematic camera motion today), so it is not assumed approved. Nothing in Phase 1 or the slice depends on it | ER-15 |
| O-8 | The slice's chest reward | **Approved with conditions.** Prefer the existing Palm Grove Pearl; preserve existing achievements; no duplicate permanent rewards; replay defined separately from the first-time reward | Creek design §11; learning design §5 |
| O-9 | GitHub #128 | **Approved.** Consolidate into #136 with every requirement, acceptance criterion, history link and cross-reference; close #128 as superseded only after confirming; update Trello | Done: see section 13 |
| O-10 | Parrot Feather and gliding | **Approved with modification.** The Parrot Feather keepsake is preserved; the glide ability is named **Windwing Feather**; collectible and ability identities stay distinct | Game design §9 |
| O-11 | Accept `GAMEPLAY_DESIGN_PRINCIPLES.md` as Guidance for other Realms after the slice | **Not reported: returned for review** at the slice gate | Principles header |
| O-12 | Platform budget per Area for the hub's new vertical routes | **Not reported: returned for review.** O-1's "do not raise the limit just to fit everything" is followed; LAI 04 measures before any change | ER-16 |
| (new) | Scripted swings and vines (ER-12) | Not covered by O-6 (rolling obstacles only): returned for review before Phase 3 | ER-12 |

## 7. Blockers and risks

| Risk | Impact | Mitigation |
|---|---|---|
| Two platform systems on `main` (GE-076 open) | New work could land on the wrong one | 2.0 uses only the engine bridge (stated in #134) |
| The server cannot tell a motor error from a wrong answer | A missed jump becomes INCORRECT evidence | Client-side commit contract plus tests on both sides (#134, #135) |
| No audio files exist (#252) | The slice feels flat; jump feel suffers | Cues prioritised P0 in #137; silence is safe |
| No production avatar or Snappy model | Weak first impression | Stand-ins are playable; P0 and P1 art in #137 |
| Possible unprotected cove world change keys (unverified) | A client might record a chest or doubloon key without playing | Test in #135 before new pickup keys |
| ADR-059 excludes rolling and ropes | Rolling logs need an owner decision | O-6; scripted movers only |
| Open owner QA on the current cove (#258) and on the movement stack | 2.0 builds on unaccepted foundations | 2.0 changes no accepted file of the cove; the slice is a new Place |
| Stale "pending merge" text in `docs/adventures/jumping-standard.md` (the branches are on `main`) | Confusing guidance | Reported here; correcting a Mandatory standard needs the owner (not done silently) |
| `docs/PIRATES_LEAP.md` "Content and authoring" predates the engine bridge | Confusing guidance | Reported; LAI 01 can correct it in a follow-up |
| Many agents in shared engine files | Merge conflicts | LAI 05 sequencing; LAI 01 does not edit LAI 04's files |
| Performance on tablets with 20 or more pickups and particles | Frame drops | Instancing (ER-07); measured budget per course |

## 8. Integration requirements (LAI 05 handoff)

| Requirement | Detail |
|---|---|
| Wave gates | Phase 1 engine PRs, then #135, then the slice (#136). Each PR merges only with owner authorization |
| Candidate | An integration branch with #113, #129, #114, #127, #134's PRs, #135's PRs and #136 |
| Regression scope | Every realm on the engine bridge: Treasure Cove (current stages and Pirate's Leap), Firepeak, Heart of Firepeak, North Pole, Storykeeper Castle, Welcome Harbor; existing children's progress (old-way chests, stage progress, Pirate's Leap) |
| Django | Every changed app on PostgreSQL 18 (`regions`, `game_sessions`, `education`, `scoring`, `inventory`, `progression`, `users` if settings land) |
| Client | `npm run typecheck`, Vitest for `game/`, `island-map/three`, `region-play`, `src/test` (engine boundary), `npm run content:check` and `golden:check` when the export changes |
| Browser (at merge readiness only) | Desktop, tablet touch, gamepad, keyboard only, reduced motion, muted; the slice playtest checklist |
| Security | Child-scoped authorization on any new setting endpoint (401, cross-family 404); no child data in logs |
| Evidence | SHA, PRs, defects and owner acceptance recorded separately; no claim of "fun" without an observed playtest |

## 9. Handoff summaries

- **LAI 04:** [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md), GitHub #134.
- **LAI 06:** [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md), GitHub #135.
- **LAI 07:** [TREASURE_RUSH_2_ASSET_REQUIREMENTS.md](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md), GitHub #137.
- **LAI 05:** section 8 above; Trello TR2-09.
- **LAI 02, LAI 03:** no requests (owner direction). **LAI 08:** independent; any new child setting
  endpoint follows the child sign-in model of PR #119 once it lands.

## 10. Revised sprint plan

Assumption: two-week sprints with the current agents (LAI 01, 04, 05, 06, 07) working in parallel,
and owner QA within a week of each gate. The preliminary target was 9 to 12 sprints. The audit
found that most of the movement, course and grading infrastructure already exists (section 3), so
the estimate is **8 to 9 sprints**, with 10 as the risk case.

| Sprint | LAI 04 (engine) | LAI 06 (scoring) | LAI 07 (assets) | LAI 01 (content) | LAI 05 | Milestone |
|---|---|---|---|---|---|---|
| 1 | ER-01 target commits; ER-05 jump cut; ADR-059 amendment draft | **P0: world-change protection tests, and a fix if needed**; settings and submission ADR drafts | P0 models and cues sourced against stand-ins | Creek Place, Area, layout, learning targets, three puzzles, checkpoints, water, accessible route on existing components (section 13) | In-flight PR sequence (#113, #114, #129) | |
| 2 | ER-02 breakables; ER-03 rolling movers; ER-04 abilities; ER-06 settings selection | Submission contract; `ChildGameplaySettings` (migration, API, tests); doubloon exclusion from COINS and stars | P0 delivered; P1 started | Consume ER-01 commits in the puzzle layer; crates, logs, the Coconut; doubloon placements once #135 lands | Candidate 1 | |
| 3 | ER-07 instanced pickups; ER-08 camera assist; ER-09 recovery points | Course counter summary; Pearl and ledger idempotency test; compatibility rule draft | P1 delivered | Polish, tuning per setting and band, tests; playtest build | Slice candidate; full gates | **Alpha: owner slice playtest** |
| 4 | ER-10 carry; #112 scenes (route, map pieces) with LAI 01 | Carry submissions (`SHARE_ITEMS`, `SORT_ITEMS`) | Hub and wreck assets | Alpha fixes; Pirate Landing hub and the Stolen Map (TR2-03) | Regression | |
| 5 | #112 scenes (sort, share) | Shipwreck evidence | Wreck, boat, cargo | Shipwreck Run (TR2-04) | Candidate | |
| 6 | ER-11 rotating mechanisms; ER-14 phase support | Temple evidence | Temple kit | Temple Trials (TR2-05) | Candidate | |
| 7 | Encounter support; performance pass | Compatibility rules for replaced cove stages | Machine, lighthouse, Grumblebeard | Sunstone Cavern and the lighthouse (TR2-05) | Beta candidate | **Beta: five-chapter main story** |
| 8 | Bonus support (cannon launches; guided vehicles if chosen) | Bonus evidence | Bonus assets, audio polish | Selected bonus adventures and secrets (TR2-08), the Windwing Feather if chosen | Release candidate | |
| 9 | Hardening | Hardening | Final art and audio | Release polish | Full acceptance (TR2-09) | **Release** |

What could move the estimate:

| Risk | Effect |
|---|---|
| Audio and production models arrive late | Alpha can still be judged on stand-ins, but feel suffers; Release slips |
| The world-change security check finds a vulnerability | A focused fix comes first in Sprint 1; doubloons wait for it |
| Engine conflicts with Phaser-retirement work in flight | LAI 05 sequencing; possible one-sprint slip |
| Swings or vehicles chosen for Release | Adds about one sprint |
| Owner QA turnaround at each gate | Each week of waiting moves every later milestone |

Remaining courses do not start before the owner accepts the slice (Alpha).

## 11. Dependency matrix (Phase 1 and the slice)

| Work item | Owner | Depends on | Blocks | State (2026-11-28) |
|---|---|---|---|---|
| PR #113 (checkpoints never move back) | LAI 04 | none | ER-09 | Open, mergeable |
| PR #114 (`hintsUsed` on the answer event) | LAI 04 | none | Commit analytics | Open, mergeable |
| PR #127 (`hintsUsed` from the puzzle host) | LAI 06 | none | none | **Merged** (`395ed1d1`) |
| PR #129 (Sprouts tap-to-move) | LAI 04 | #113 | ER-08, Sprouts route checks | Open, **conflicts with main** |
| ADR reservations: gameplay submissions; platforming settings; ADR-059 amendment or successor | LAI 06, LAI 04 | Owner approval (given) | ER-01, ER-03, ER-06, #135 settings | Not started |
| #135 P0: world-change protection tests | LAI 06 | PostgreSQL | **Doubloon release**, new pickup keys | Not started |
| ER-01 target commits | LAI 04 | ADR (submissions) | Landing, bounce and bump answers | Not started |
| ER-02 breakables | LAI 04 | none | Crates, the secret tunnel | Not started |
| ER-03 rolling movers | LAI 04 | ADR-059 amendment | Rolling logs | Not started |
| ER-04 abilities | LAI 04 | none | The Bouncing Coconut | Not started |
| ER-05 jump cut | LAI 04 | none | Game feel | Not started |
| ER-06 settings selection | LAI 04 | #135 settings storage | Relaxed and Challenge tuning | Not started |
| ER-07 to ER-09 | LAI 04 | #113 (ER-09), #129 (ER-08) | Slice polish | Not started |
| #135 submission contract, settings, doubloons | LAI 06 | ADRs | ER-06; doubloons | Not started |
| #137 P0 assets and cues | LAI 07 | none (stand-ins first) | Feel, not function | Not started |
| #136 slice content on existing components | LAI 01 | none | Everything above plugs into it | **In development** (section 13) |
| #136 landing, bounce and bump answers | LAI 01 | ER-01 | Alpha | Waiting |
| #136 crates, logs, Coconut | LAI 01 | ER-02, ER-03, ER-04 | Alpha | Waiting |
| #136 doubloons | LAI 01 | #135 P0 security check, doubloon exclusion | Alpha | Waiting |
| Cove-to-course portal | LAI 01 | A small cove layout change (version 11) | Alpha | Designed, not built |
| Slice candidate and gates | LAI 05 | All of the above | Alpha | Waiting |

## 12. Active agent assignments

| Agent | Assignment | GitHub | Trello |
|---|---|---|---|
| LAI 01 | Functional lead; Crocodile Creek content (#136); design PR #138 | #133, #136, #138 | #285, #286, #288 |
| LAI 04 | Engine requirements ER-01 to ER-09 first; ADR-059 amendment; in-flight #113, #114, #129 | #134 | #287 |
| LAI 06 | P0 world-change protection; submission contract; settings; doubloons; reward idempotency | #135 | #292 |
| LAI 07 | P0 slice assets and cues; coordinates #252, #279, #124 | #137 | #293 |
| LAI 05 | Integration sequence and gates; verifies live PR state before scheduling | none | #295 |
| LAI 02, LAI 03 | No requests (owner direction) | | |
| LAI 08 | Independent; any new child-settings endpoint follows its child sign-in model | | |

## 13. Implementation status

| Item | Status |
|---|---|
| Phase 0 design PR #138 | Documentation only; CI green on `c2cfd0a7`; `main` `395ed1d1` merged in; owner decisions recorded. Merge is the owner's (with LAI 05) |
| #128 consolidated into #136 | Done 2026-11-28: every #128 requirement and acceptance criterion copied into #136; #128 closed as superseded; Trello #284 updated |
| LAI 01 slice work (unblocked parts) | Started on `feature/tr2-crocodile-creek-slice` (separate from the docs PR): the Place, the 3D Area, layout and engine-bridge capabilities from existing components, learning targets with action-button commits, the three puzzles, checkpoints, water recovery and the accessible route. Landing answers, breakables, rolling logs, the Coconut and doubloons wait for their dependencies (section 11) |
| Owner playtest | Not possible yet. Nothing is claimed as fun or accepted |
