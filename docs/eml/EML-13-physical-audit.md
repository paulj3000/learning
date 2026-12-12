# EML-13: physical educational gameplay audit (LAI 03)

- **Status:** Audit, Phase 0 of LAI-EML. Proposed; nothing in it is an approval or an owner decision.
- **Owner:** Project owner
- **Author:** LAI 03 (physical mechanics and realm integration)
- **Last reviewed:** 2026-12-08, on `main` `7bb72bde`
- **Tickets:** GitHub #335 (child of epic #332), Trello [EML-13](https://trello.com/c/CZvv6D5E)
- **Related:** ADR-076 (gameplay-based learning, **Proposed**), `docs/TREASURE_RUSH_2_LEARNING_DESIGN.md`
  section 3.1, `docs/engineering/game-engine/target-commits.md`,
  `docs/engineering/game-engine/capability-matrix.md`, `docs/REALM_REDESIGN_ROADMAP.md`, GitHub #112,
  #315, #306
- **Method:** read-only. Every claim below was checked on `main` with `git grep` or by reading the
  file, or is cited to an open PR. "Unconfirmed" marks anything found by search alone.

## Summary

1. **The server side is ready for physical play.**
   - `lai/apps/regions/puzzles.py` grades ten puzzle kinds.
   - `PuzzleAttempt.commit_method` records how the child answered: `LAND`, `BOUNCE`, `BUMP`,
     `CARRY`, `PRESS` or `ACTION` (`lai/apps/game_sessions/models.py:60-73`, `:564-573`).
   - The method is analytics only. Grading, evidence, rewards and XP never read it, and tests pin
     that equal credit (section 4).
2. **Only three methods are wired end to end: `LAND`, `BOUNCE` and `BUMP`.** Only one Area configures
   them, Crocodile Creek. Every other realm finishes an answer in a React panel, or selects in the
   world and then submits in a panel.
3. **`PRESS`, `CARRY` and `ACTION` are defined but never sent.**
   - The engine has no `PRESS` or `CARRY` target.
   - Pressure plates exist, but only drive signals and audio.
   - The panel and action-button answers are stored with a blank method, so analytics cannot tell
     an accessible answer from a panel answer.
4. **Three graded kinds have no client at all: `NAVIGATE_ROUTE`, `SORT_ITEMS` and `SHARE_ITEMS`.**
   - They have validators and tests on the server.
   - The client parser drops them, and they exist only in an unseeded draft. GitHub #112 is that
     gap.
5. **Two engine mechanisms are in open drafts owned by LAI 11.** EML must reuse them, not rebuild
   them:
   - #315: rotate and slide;
   - #306: carry and deposit.
6. **NP2-02 and FP2-02 stay blocked.** Both slice PRs are parked. This audit proposes nothing that
   depends on them.

## 1. Physical, panel or hybrid, by mechanic

- **Panel:** the answer is chosen and submitted in a React dialog.
- **Hybrid:** chosen in the 3D world, submitted in a panel.
- **Physical:** chosen and submitted in the world by a commit method.

File references are relative to the repository root.
- `RP` = `react/src/features/island-map/three/extensions/regionPlay`.
- `REG` = `lai/apps/regions`.

| Mechanic (puzzle kind) | Child experience | Commit methods in use | Code | Tests | Realms on `main` | Status |
|---|---|---|---|---|---|---|
| Observation (`OBSERVE_FEATURES`) | **Panel** (telescope panel) | none | `RP/AreaPuzzleLayer.tsx:556-572`; `REG/puzzles.py:142` | `RP/AreaPuzzleLayer.test.tsx`; `REG/tests/test_puzzles.py`, `test_puzzle_kinds.py` | Firepeak Volcano, Heart of Firepeak, North Pole Village | Implemented and merged |
| Bridge and platform construction (`PLACE_PLATFORMS`) | **Hybrid**: carry and place stones with the action button, submit in the crossing panel | none (carrying sends no `CARRY`, `RP/AreaPuzzleLayer.tsx:592`) | `RP/AreaPuzzleLayer.tsx:374-381, 573-596`; `REG/puzzles.py:170-185` | `RP/AreaPuzzleLayer.test.tsx`; `REG/tests/test_interactive_puzzle_kinds.py`, `test_north_pole_puzzles.py` | Firepeak Volcano, North Pole Village | Partial (physical placement, panel submit) |
| Sequence: valves (`VALVE_SEQUENCE`) | **Hybrid**: turning valves in the world submits once the goal is reached; the panel can also turn them | none | `RP/AreaPuzzleLayer.tsx:382-383, 519-528, 597-617`; `REG/puzzles.py:215-246` | `RP/AreaPuzzleLayer.test.tsx`; `REG/tests/test_puzzles.py` | Firepeak Volcano | Implemented and merged |
| Sequence and route: order (`ORDER_SEQUENCE` PATH, SWITCHES) | **Physical** with `gameplay.targets` (the answer is sent the moment the sequence is complete); **hybrid** without | `LAND`, `BUMP` (Creek only) | `RP/AreaPuzzleLayer.tsx:304-309, 389-413, 429-471, 618-651`; `REG/puzzles.py:424` | `RP/AreaPuzzleLayerLanding.test.tsx`; `REG/tests/test_crocodile_creek_learning.py` | Physical: Crocodile Creek. Hybrid: Treasure Cove (3), Heart of Firepeak (4), North Pole Village (about 5) | Implemented and merged (physical in one Area) |
| Pattern and choice (`CHOOSE_ANSWER` CARDS, PATHS) | Same as order: **physical** with targets, **hybrid** without | `BOUNCE` (Creek only) | as above; `REG/puzzles.py:415` | `RP/AreaPuzzleLayerChoice.test.tsx`, `AreaPuzzleLayerCoveChoice.test.tsx`, `AreaPuzzleLayerLanding.test.tsx:199` | Physical: Crocodile Creek. Hybrid: Treasure Cove (2), Heart of Firepeak (7), North Pole Village (about 18) | Implemented and merged (physical in one Area) |
| Collection (`COLLECT_OBJECT`) | **Panel**: touch the object, then "collect" in the discovery panel | none | `RP/AreaPuzzleLayer.tsx:652-675`; `REG/puzzles.py:263-266` (always correct; order comes from `requiresChangeKeys`) | `RP/AreaPuzzleLayer.test.tsx` (multi-collect) | Treasure Cove (6), Firepeak Volcano, Heart of Firepeak, North Pole Village | Implemented and merged |
| Route (`NAVIGATE_ROUTE`) | none | none | server only: `REG/puzzles.py:541`; the client parser returns `null` (`react/src/features/region-play/areaPuzzles.ts:312-366`) | `REG/tests/test_interactive_puzzle_kinds.py`, `test_treasure_rush_112_drafts.py` | none (draft `REG/content_drafts/treasure_rush_112.json`, "Not seeded") | Not implemented on the client (#112) |
| Sorting (`SORT_ITEMS`) | none | none | server only: `REG/puzzles.py:587` | same | none (same draft) | Not implemented on the client (#112) |
| Distribution (`SHARE_ITEMS`) | none | none | server only: `REG/puzzles.py:628` | same | none (same draft) | Not implemented on the client (#112) |
| Return to an NPC (`RETURN_TO_NPC`) | NPC dialogue (not this layer) | none | `react/src/features/region-play/regionPlayInteractions.ts:165-173` | region play tests | Firepeak Volcano, Heart of Firepeak, North Pole Village | Implemented and merged |
| Castle answer pads (adventure steps, not `AreaPuzzle`) | **Physical**: standing on a `pad:*` zone answers the adventure step | none sent (the zone dwell submits the session step) | `react/src/features/castleTale/usePadAnswers.tsx:31-38` | `usePadAnswers.test.tsx` | Storykeeper Castle | Implemented and merged (separate path; LAI 02) |

The skill evidence rules matter for "learning by playing":
- The five quiz kinds (`CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `NAVIGATE_ROUTE`, `SORT_ITEMS`,
  `SHARE_ITEMS`) always record `SkillEvidence`, one row per graded attempt, right or wrong
  (`REG/puzzles.py:717-727`, `lai/apps/education/services.py`).
- `PLACE_PLATFORMS` and `VALVE_SEQUENCE` record evidence only when the band names a skill
  (`REG/puzzles.py:729-732`).
- `OBSERVE_FEATURES` and `COLLECT_OBJECT` never record evidence.
- A replay of a solved quiz kind is graded for feedback only (`lai/apps/game_sessions/play.py:722-724,
  764-773`).

## 2. Interaction (commit) methods: implemented or designed only

The source for all six methods is `docs/TREASURE_RUSH_2_LEARNING_DESIGN.md` section 3.1, which names
`ACTION` "the accessible route, available for every target". They are defined in the React type
`react/src/api/play/types.ts:23` and the server's `CommitMethod`, validated at
`lai/apps/game_sessions/serializers.py:73`.

| Method | Engine source | Sent by the client | Realms configured | Status |
|---|---|---|---|---|
| `LAND` | `game/src/components/targetCommits.ts` (`PlayerLandedOn`, dwell 0.2 to 2.0 s, per setting through ER-06) | yes, `RP/AreaPuzzleLayer.tsx:306` | Crocodile Creek number stones (`REG/crocodile_creek_layout.py:703-712`) | Implemented and merged |
| `BOUNCE` | `targetCommits.ts` (`PlayerBouncedFrom`); live pads relayed on the bridge | yes, `:307` | Crocodile Creek pattern drums (`:790-796`), #166 | Implemented and merged |
| `BUMP` | `targetCommits.ts` (`PlayerBumpedHead`), bridge head bump #164 | yes, `:308` | Crocodile Creek grotto bells (`:799-805`), #166 | Implemented and merged |
| `PRESS` | none as a commit. `PressurePlatePressed` exists (`game/src/components/triggers.ts:233`) but drives only signals and audio | no | none | Design only (NP2-02 sort and pattern, FP2-02 slab and valves) |
| `CARRY` | none on `main`. #306 adds carry and deposit (`ObjectPickedUp`, `ObjectDeposited`) | no | none | In an open PR (#306, LAI 11) |
| `ACTION` | the action button exists, but no commit sends `ACTION` | no (the panel and action-button answers are stored blank) | Creek's reed walk answers by the action button, stored blank | Partial: graded equally, method not recorded |
| Placement | `PLACE_PLATFORMS` carrying in the puzzle layer, not an engine capability | no method sent | Firepeak Volcano, North Pole Village | Partial (panel submit) |

Two related enums are not commit methods: breakables (`STOMP`, `ACTION`, `game/src/components/breakables.ts:44`,
merged with #185) and jump challenges (section 4).

## 3. Engine capabilities to reuse (providers, not rebuilt)

| Capability | Source | State | EML use |
|---|---|---|---|
| Target commits: land after dwell, bounce, head bump | #144, #164 (bridge head bump), #166 (Creek v3) | Merged | The physical commit for `CHOOSE_ANSWER` and `ORDER_SEQUENCE` today |
| Platforming setting (Relaxed, Standard, Challenge) reaches the engine | #183 | Merged | Dwell per setting (0.8, 0.5, 0.4 s); motor skill never decides mastery |
| Crate and roller views, the crate action route | #185 | Merged | Breakable reveals; an `ACTION` route already exists for crates |
| Rotate and slide mechanisms (`MechanismRotated`, `MechanismMoved`) | #315 (GE-ER-11) | Open draft, **conflicting**, LAI 11 | Rotating route tiles, slide puzzles, bookcases. Event wiring to the island bus is deferred "for when a realm adopts mechanisms" |
| Carry and deposit (`ObjectPickedUp`, `ObjectDeposited`) | #306 (GE-ER-10) | Open draft, LAI 11 | `SORT_ITEMS` and `SHARE_ITEMS` by `CARRY` into bins and containers; NP assembly into sockets |
| Switches, pressure plates, movable objects (`gameplay.triggers`) | #44 | Merged; only Pirate's Leap uses a plate (a lift) | A `PRESS` commit would build on the plate |
| Environmental puzzles `SEQUENCE`, `ALL_HELD`, `SOCKETS` (`gameplay.puzzles`) | #44 | Merged, **configured nowhere** (listed in the North Pole and Heart definitions only) | Candidate engine side for plate-driven sequences; overlaps with `AreaPuzzle` grading, so the boundary needs LAI 04 |
| Jump challenges with paired `JUMP` and `ACCESSIBLE` routes | `game/src/components/jumpChallenges.ts` | Merged; Creek, Pirate's Leap, Cove, North Pole, Heart of Firepeak | Accessible-route parity (section 4) |

## 4. Accessible routes and equal credit

- **Learning credit is equal, and tested.** Every commit method, including none (panel) and
  `ACTION`, grades, records evidence and earns exactly the same:
  - `REG/tests/test_crocodile_creek_learning.py:156`
    (`test_every_commit_method_earns_exactly_what_the_action_button_earns`);
  - `lai/apps/game_sessions/tests/test_gameplay_submissions.py:92`.
  An unknown method is refused (`test_gameplay_submissions.py:148`).
- **Every physical commit in Creek has a non-motor route.** The reed-walk posts and the action button
  answer the same puzzle (`REG/crocodile_creek_layout.py:808-812`).
- **Jump routes:** `jumpChallenges.ts:1-11` requires a `JUMP` and an `ACCESSIBLE` route for every
  required challenge. Both emit the same `jump.challenge.completed` claim; `jump.alternative.used` is
  informational. Neither claim is scored (`react/src/features/scoring/engineAdapter.ts:7-9`,
  `lai/apps/scoring/engine_events.py:10-17`), so parity holds because both earn nothing.
- **Routes by realm:**
  - Creek: reed walk, ravine stairs; the canopy is optional.
  - Pirate's Leap: four jump and four accessible routes.
  - North Pole: four optional jump and stair pairs.
  - Castle: Sprouts get floor plates instead of jumps.
- **Gap:** analytics cannot show how often the accessible route is used for answers, because panel
  and action-button commits are stored with a blank method (section 2, `ACTION`).

## 5. Blocked and in-flight work (not bypassed)

- **NP2-02, The Great Toy Workshop** (#169; `docs/NORTH_POLE_2_VERTICAL_SLICE.md:166-171`), one
  method per station:
  - counter: `CHOOSE_ANSWER` by `LAND`;
  - sort: `SORT_ITEMS` by `PRESS`, then `ACTION` on the lever;
  - pattern: `ORDER_SEQUENCE` by `BOUNCE`, then `PRESS`;
  - build: `ORDER_SEQUENCE` by `BUMP`, then `PRESS`.
- **FP2-02, Lava River Crossing** (#180; `docs/FIREPEAK_2_VERTICAL_SLICE.md:147-152`):
  - slab: `CHOOSE_ANSWER` by `PRESS`;
  - valves: `VALVE_SEQUENCE` by `BUMP`, then `PRESS`;
  - samples: `CHOOSE_ANSWER` by `BOUNCE`;
  - stones: `ORDER_SEQUENCE` by `LAND`, then `PRESS`.
- **Status of both:** the slice PRs #215 and #216 were closed as parked on 2026-12-05. Their CI was
  red on the current base, they need engine capabilities (NP-N1 to N5, FP-N1 to N3) now owned by the
  Game Engine initiative, and they wait on owner decisions NP2-O1 to O9 and FP2-O1 to O9. Both
  designs depend on `PRESS`, which does not exist.
- **Stale conditions:** both implementation plans still list "#164 and #166 merge" as an upgrade
  condition (`docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md:141-148`,
  `docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md:~170-178`). Those PRs are merged, so the condition is met;
  the docs should say so when the designs are next touched.
- **#112** (open): 3D scenes for `NAVIGATE_ROUTE`, `SORT_ITEMS`, `SHARE_ITEMS` and the
  `ORDER_SEQUENCE` map pieces. Each needs an accessible non-jump route, age-band presentation, no
  time limit and hint reporting. "Not started"; ownership is to be settled, and it is the natural
  first EML consumer (section 6).
- **#315 and #306:** providers for EML, owned by LAI 11 (section 3).

## 6. Proposal: the Phase 3 cross-realm demo

**Proposed:**
- **Mechanics:** `ORDER_SEQUENCE` by `LAND` (step on the answers in order) and `CHOOSE_ANSWER` by
  `BOUNCE` (bounce on the right answer). Each keeps its existing `ACTION` and reed-walk style
  accessible route.
- **Realms:** Crocodile Creek, where both already run as the reference, and Heart of Firepeak.

**Why these two mechanics:**
- They are the only physical commits that are merged, wired and tested end to end.
- They need no new engine code: `gameplay.targets` plus `targetCommits`.
- They need no new grading: `REG/puzzles.py:415, 424`.
- Equal credit is already tested.

**Why Heart of Firepeak:**
- It is merged on `main` and server-gated (`FIREPEAK_VOLCANO_AWAKENED`).
- It already seeds 7 `CHOOSE_ANSWER` and 4 `ORDER_SEQUENCE` puzzles
  (`REG/firepeak_heart_content.py:1125-1255`), all hybrid today.
- It already has engine platforms, hazards and checkpoints.
- It is LAI 03's realm.
- Moving an existing puzzle from hybrid to physical needs only:
  - a `gameplay.targets` entry per answer entity;
  - an `ACTION` route for each;
  - layout so every target is reachable without a jump.
- Content IDs, saved progress and rewards stay unchanged.
- This is not FP2-02. It uses the Heart's existing puzzles, not the parked Lava River Crossing, so it
  bypasses no FP2 gate. The owner should still confirm that (question 3).

**Alternative realm:** North Pole Village, with about 18 `CHOOSE_ANSWER` and 5 `ORDER_SEQUENCE`
puzzles, all hybrid. Like the Heart, it is outside the parked NP2-02 workshop.

**Assets:** reuse the Creek stone and drum kit, or the Heart's existing platforms. LAI 07 is
consulted before any new asset.

**Consumer after the demo:** #112, once its owner is settled.
- `SORT_ITEMS` and `SHARE_ITEMS` by `CARRY` (on #306).
- `NAVIGATE_ROUTE` by `LAND` on route tiles (with #315 for rotating tiles).

These show the library adding mechanics that do not exist anywhere today.

## 7. Gaps and missing capabilities

| # | Gap | Existing issue or PR | Owner |
|---|---|---|---|
| G1 | No client renderer for `NAVIGATE_ROUTE`, `SORT_ITEMS`, `SHARE_ITEMS` | #112 | to settle (likely EML consumer) |
| G2 | No `PRESS` commit (no engine target type; plates are signals only). Both parked 2.0 designs need it | none found; roadmap: "only if the owner asks" | LAI 04 (engine contract) |
| G3 | `CARRY` commit and carry and deposit | #306 (draft) | LAI 11 |
| G4 | Rotate and slide mechanisms | #315 (draft, conflicting) | LAI 11 |
| G5 | `ACTION`, panel and placement answers are stored with a blank `commit_method`; accessible use is invisible to analytics | none found | LAI 01 (EML core) with LAI 06 |
| G6 | No lever or button "submit" step for `ORDER_SEQUENCE` (both 2.0 designs end a sequence with one) | none found (roadmap) | LAI 04 |
| G7 | Environmental puzzles (`gameplay.puzzles`) are merged but configured nowhere; overlap with `AreaPuzzle` | none found | LAI 04 (boundary decision) |
| G8 | Treasure Cove stages (the EML reference realm) use no physical commits: 6 panel, 5 hybrid | none found | LAI 01 |
| G9 | `MAP_ENTITY_KEYS` in `REG/authoring_kinds.py:16` lists `optionEntities` and `itemEntities` but not `binEntities` or `containerEntities`. Admin edits to `SORT_ITEMS` and `SHARE_ITEMS` entity references may go unchecked. **Unconfirmed**: no test exercises it | none found | LAI 02 (authoring) |
| G10 | ADR-076, which governs commit methods and equal credit, is still Proposed though its code is merged | ADR-076 | owner |
| G11 | NP2 and FP2 plans carry stale "#164 and #166 merge" conditions | none | LAI 03 (when the designs reopen) |

## 8. Questions for owner decisions

1. **ADR-076:** accept it, so commit methods and equal credit are a decision and not only code?
2. **`PRESS`:** build a `PRESS` commit method (G2)? Both parked 2.0 designs need it; nothing on
   `main` does.
3. **Demo realm:** is the Phase 3 demo on Heart of Firepeak's existing puzzles acceptable while FP2
   stays parked, or should it be North Pole Village (also outside the parked NP2-02 workshop)?
4. **Recording accessible answers:** should panel and action-button answers record `ACTION` in
   `commit_method` (G5), so parents and analytics can see that accessible routes are used? Grading
   is unchanged either way.
5. **Treasure Cove:** as the EML reference realm, should its choice and order stages move from
   hybrid to physical commits, with the panel kept as the accessible route? This needs owner QA of
   feel.
6. **#112:** who owns the 3D scenes for route, sort and share, and do they wait for #306 and #315 to
   merge?
