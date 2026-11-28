# Treasure Rush 2.0: audit, reconciliation and implementation plan

- **Status:** Proposed (Phase 0, LAI 01, 2026-11-28). The audit is a record of `main` at `f748db2d`; the plan needs owner approval before Phase 1.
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
| `hintsUsed` from the client | Server side on `main` | PR #127 (React), PR #114 (event) | in the PRs | #102 | IN DEVELOPMENT | Merge | LAI 06, LAI 04 | none | P0 |
| Rewards, keepsakes, idempotency | `GrantedRule`, `InventoryItem`, reward rules | `inventory/services.py`; `treasureRushContent.ts` | `test_grants.py` | TR-5 | COMPLETE | none | LAI 06 | none | P0 |
| Scoring ledger and stars | Append-only ledger; stars by goals | `lai/apps/scoring/` | `test_interactive_learning.py`, `test_engine_events.py` | GE-100, #111 | COMPLETE | Doubloon exclusion | LAI 06 | #135 | P0 |
| Platforming setting per child | Motor assist by band only (client) | `game/src/sdk/profiles.ts` | profile tests | LAI-JMP-01d | NOT STARTED | Setting, storage, selection (ER-06) | LAI 06, LAI 04 | Owner O-3, ADR | P0 |
| World-change protection for cove keys | Protected registry for quest, story, discovery, castle keys | `progression/protected_changes.py` | progression tests | | PARTIAL (unverified for chest and pickup keys) | A test | LAI 06 | none | P0 |
| NPC Manager (Pip at story points) | Stationary Pip, spawn conditions | `lai/apps/npcs/`, `pip_content.py` | npc tests | LAI-NPC-* | COMPLETE | Story-point placements, `puzzleLine` nodes | LAI 01 | none | P0 |
| Companion follow | `FOLLOW` exists (Firepeak's Kindle) | `npcs/vocabulary.py`, `npc-manager/behavior/` | npc tests | | COMPLETE elsewhere; **not to be used** in Treasure Rush | none | none | none | n/a |
| Asset Library | Versions, publishing, delivery, stand-ins, fallbacks | `lai/apps/assets/`; `areaStandIns.ts` | asset tests | LAI-07 | COMPLETE | The 2.0 models | LAI 07 | #137 | P0 |
| Sound Manager | Cues, releases, per-child mix | `lai/apps/audio/`, `react/src/audio/` | audio tests | #252 | BLOCKED (no audio files) | All files | LAI 07 | Licensed audio | P0 |
| Environment surfaces | Contract `env-assets/1` (ADR-074) | PR #116 | asset tests | #279 (LAI-ENV-07) | PARTIAL (no files) | Sourced images | LAI 01, LAI 07 | LAI-ENV-02 to 05 | P1 |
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

## 6. Owner decisions required

| Id | Decision | Recommendation |
|---|---|---|
| O-1 | Hub-and-course architecture: the cove stays the hub; each course is a new Place with its own 3D Area | Approve (section 4 of the game design) |
| O-2 | Story and rival: "The Legend of the Sunstone", Captain Grumblebeard, the Clatter Crabs, Snappy | Approve the names and tone, or rename |
| O-3 | Platforming settings Relaxed, Standard, Challenge: who sets them (parent, child, both), defaults, storage | Parent sets in the dashboard; child may choose "easier" in game; Relaxed for Sprouts by default |
| O-4 | Gameplay submissions (land, bounce, bump, carry) as a sanctioned way to answer, fulfilling the jumping standard's "Proposed" patterns | Approve, with the action button always available |
| O-5 | Doubloons as a per-course "found N of M" record that pays no COINS and is not a star goal | Approve |
| O-6 | Scripted swings and rolling movers without a physics library (ADR-059 currently excludes rolling and ropes) | Approve rolling movers for the slice; defer swings to Phase 3 |
| O-7 | Short, skippable scripted camera moves for big world changes | Defer to Phase 3 |
| O-8 | The slice's chest reward: a new course keepsake, or the Palm Grove Pearl when the slice replaces cove stage 2 | A new keepsake for the slice; decide replacement at the gate |
| O-9 | Whether #128 closes in favour of #136 | Close when Phase 2 starts |
| O-10 | The Parrot Feather glide clash | No glide in the slice; a glide later under a different name |
| O-11 | Accepting `GAMEPLAY_DESIGN_PRINCIPLES.md` as Guidance (or a standards amendment) after the slice | Decide at the slice gate |
| O-12 | Platform budget per Area (64) for the hub's new vertical routes | LAI 04 measures; decide in Phase 3 |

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
