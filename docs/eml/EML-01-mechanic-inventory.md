# EML-01: existing educational mechanic inventory and gap analysis

- **Status:** Draft for review, LAI 01 (EML Core), 2026-12-08.
  - Read-only audit of `main` at `7bb72bde`. No code was changed.
  - Nothing here is owner-accepted.
  - The draft ADR in section 10 has no number: ADR numbers are reserved in `main`'s registry.
- **Tickets:**
  - Epic: LAI-EML, GitHub #332, Trello `jDa4MPEm`.
  - This task: EML-01, GitHub #334, Trello `E3f6xXp7`.
  - Paired audit: EML-19, the engine and contract side (LAI 04, #336).
- **Method:**
  - Every claim cites a file and line on `7bb72bde`. Anything not read directly is marked
    *inferred*.
  - Puzzle counts come from each content module's own `puzzle_rows()` or `PUZZLES`.
  - Adventure and story counts come from `content/exported/*.json`.
  - Pull request states were read from GitHub on 2026-12-08.
  - Test counts are `def test_` or `it(` occurrences. Suites run as evidence are in section 12.

Paths are under `lai/apps/` (server) or `react/src/` (client) unless they start with `game/`,
`docs/`, `content/` or `tests/`.

## 1. Summary

- **A server mechanic registry already exists and is the right base for EML.**
  - `PuzzleRules` in `regions/puzzles.py:646-661` covers 10 kinds. Each kind has a band-parameter
    validator and a deterministic grader.
  - It is fed by the closed `PuzzleKind` enum (`regions/models.py:554-567`: "a new kind is a code
    change").
  - Around it, on `main`:
    - versioned content revisions, with publish, rollback and session pinning (ADR-047);
    - attempts, evidence, mastery, world changes, rewards and scoring;
    - golden vectors that keep the client's rule copies in step with the server.
- **Four realms reuse the same kinds.**
  - Treasure Cove, Crocodile Creek, North Pole Village and the Heart of Firepeak use
    CHOOSE_ANSWER and ORDER_SEQUENCE.
  - Firepeak Volcano and North Pole also use the movement kinds.
  - The epic's MVP item 5 (two or more mechanics across two or more realms) is already true for
    the existing kinds.
- **Three of the epic's five Phase 2 kinds are server-only.**
  - NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS have validators, graders, scoring and tests.
  - But no client renders them: `parsePuzzleParams` returns `null`
    (`features/region-play/areaPuzzles.ts:364`; comment at `api/play/types.ts:118-119`).
  - No shipped Area uses them. Their content exists only as an unseeded draft
    (`regions/content_drafts/treasure_rush_112.json`, PR #245).
  - GitHub #112 is the open ticket for their 3D scenes.
- **What is missing for EML:**
  - a declared descriptor per kind: id, config and submission schema versions, interaction
    methods, engine and asset needs, and objective mapping;
  - a client registry (dispatch is an `if` chain in `AreaPuzzleLayer.tsx:556-676`);
  - an idempotency key on puzzle submissions;
  - any adaptive difficulty inside a puzzle;
  - an Admin editor that knows each kind's shape.
- **Two other graded systems sit outside `PuzzleRules`:**
  - the adventure step engine (`adventures/engine.py`), with 29 adventures and 198 steps;
  - chest challenges (`education/challenges.py` and Question Studio).
  - EML must decide whether they are registered mechanics or adjacent systems (section 11, Q1).

## 2. The core: `PuzzleRules`, `AreaPuzzle` and the solve path

### 2.1 Registry and body

- **`PuzzleRules(band_problems, grade)` and `RULES`** (`regions/puzzles.py:646-661`).
  - `body_problems(kind, body)` (:674-709) checks the closed body keys `BODY_KEYS` (:663-671):
    `puzzleId`, `kind`, `title`, `requiresChangeKeys`, `worldChangeKey`, `rewardRuleId` and
    `ageBands`.
  - It refuses a change of `kind`: "must stay {kind} (the mechanic is code)" (:682-683).
  - It runs the kind's `band_problems` for each age band present.
- **Common band keys:** `hints` (0 to 4, `MAX_HINTS` :42) and `hintAfterAttempts` (1 to 5)
  (:90-105).
  - `intro`, `completeMessage` and `scienceNote` are refused (:87). They are NPC dialogue
    (LAI-0817), and the bootstrap merges them back in.
- **Skill classes** (:718-732):
  - `SKILL_KINDS` require a band `skill`, with an optional per-variant override (FPV-D10). They
    are CHOOSE_ANSWER, ORDER_SEQUENCE, NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS.
  - `OPTIONAL_SKILL_KINDS` may name a skill. They are PLACE_PLATFORMS and VALVE_SEQUENCE.
  - OBSERVE_FEATURES, COLLECT_OBJECT and RETURN_TO_NPC never record evidence.
  - `skill_for` (:735-747) picks the variant's skill, else the band's.
- **Quiz-style common keys** (`_quiz_common`, :319-343): `presentation` (per-kind set,
  `PRESENTATIONS` :270-276), `subject` (5 values, :277), `skill`, and `variants` (1 to 8, unique
  slug ids).

### 2.2 Storage and versioning

- **`AreaPuzzle(Authorable)`** (`regions/models.py:570-636`).
  - Seed-owned: `region`, `puzzle_id`, `kind`, `entity_ids` and `sort_order`.
  - Copied from the published revision: `title`, `parameters`, `requires_change_keys`,
    `world_change_key` (unique) and `reward_rule`.
  - Check constraint: `kind` is in `PuzzleKind.values`.
- **`ContentRevision`** (`catalog/models.py:142-256`, ADR-047): the only versioning.
  - Statuses: DRAFT, SUBMITTED, REJECTED, PUBLISHED, SUPERSEDED and DISCARDED.
  - At most one PUBLISHED revision per record. Rollback creates a new revision.
  - Sessions pin the revision they started with (`catalog/authoring.py:637`).
- **Authoring kind `area-puzzle`** (`regions/authoring_kinds.py:174-183`).
  - Its JSON schema is `None`, so the Admin editor edits "the shape of its current body"
    (`catalog/authoring_forms.py:1-14`). Raw JSON needs `catalog.edit_content_json`.
  - `_apply_puzzle` (:87-141) adds the database checks: the reward rule exists, the change key
    is unique, and entity ids are among the seed's `entity_ids`.
  - *Gap:* that last check covers only `stones`, `slots`, `valves`, `optionEntities` and
    `itemEntities` (:15-16). The SORT and SHARE `binEntities` and `containerEntities` are
    format-checked only.
- **Admin** (`regions/admin.py:292-349`): every field is read-only, add and delete are off, and
  content is edited as revisions. Publish and retire are actions.

### 2.3 Solve path

- **Route:** `POST …/sessions/<id>/puzzles/<puzzle_id>/solve/` (`game_sessions/urls.py:112`), to
  `PuzzleSolveView` (`play_views.py:262-303`), to `play.solve_puzzle` (`play.py:725-842`).
- **Request** (closed, `serializers.py:59-75`): `submission`, `hintsUsed?` (0 to 4) and
  `commitMethod?`.
- **What happens, in one transaction with the session row locked:**
  - Published-content and stage-lock checks (`requiresChangeKeys`; 409 when locked).
  - Grading against the pinned revision.
  - A `PuzzleAttempt` (`game_sessions/models.py:529-580`) and its `SkillEvidence` (one to one,
    `education/models.py:137`).
  - `apply_evidence`, which updates `SkillProgress` (`education/mastery.py:134-164`).
  - When correct: a `WorldChange` `PUZZLE_SOLVED`, the reward rule grant (claimed once by
    `GrantedRule`), and a quest refresh.
- **A solved puzzle records nothing again.** The quiz kinds are graded for feedback only, as
  `practice` (`play.py:768-778`, FPV-D6).
- **Hints:** `hintsUsed` is clamped to the band's hint count and only sets the evidence support
  level (`education/services.py:152`).
- **`commitMethod`** (ADR-076, Proposed) is stored on the attempt for analytics only (`LAND`,
  `BOUNCE`, `BUMP`, `CARRY`, `PRESS`, `ACTION`; `game_sessions/models.py:60-73`, :564-574).
- **No idempotency key.** A retried *wrong* submission creates a second attempt and a second
  evidence row. *Inferred* from the absence of any request id or unique constraint
  (`play.py:786-814`, `models.py:576-579`).
  - Adventure steps, by contrast, replay on `requestId` (`game_sessions/services.py`).
- **What the client receives** (`play_state.py:318-358`): the whole band parameter object from
  the pinned revision.
  - Answers are not withheld, by design ("nothing secret is sent"; `puzzles.py:11-14`). The
    client simulates the rules; the server stays the judge.
  - `worldChangeKey`, `requiresChangeKeys`, `rewardRuleId` and other bands are withheld.

### 2.4 Scoring

- `scoring/collectors.py:281-303` emits one `PUZZLE_SOLVED` fact per solved puzzle.
  - Trust is SERVER_GRADED; COLLECT_OBJECT and RETURN_TO_NPC are SERVER_BOUNDED (:65-66).
- Solved puzzles are star goals (:422-501).
- Mastery milestones come through `SkillProgress` (:140-158).
- `scoring/realms.py:110-126` uses puzzle change keys as proof.
- The reusable rules are in `docs/scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md` (PR #199).

### 2.5 Client

- **`PuzzleKind` union and `PuzzleState`** (`api/play/types.ts:110-140`).
  - `parameters` is an untyped `JsonObject` at the API layer. `solvePuzzle` sends
    `{submission, hintsUsed?, commitMethod?}` (`api/play/playApi.ts:149-161`).
- **Per-kind parsing:** `parsePuzzleParams` (`features/region-play/areaPuzzles.ts:306-367`).
  Malformed or unhandled kinds give `null`, and the puzzle is skipped.
- **Rule mirrors** for instant feedback (:394-499), kept in step by golden vectors:
  - writer: `test/golden/buildGoldenVectors.ts:1801-1808`, which writes
    `tests/golden/area-puzzles.json`;
  - checked by `tests/golden/test_area_puzzles_python.py` and
    `src/test/golden/goldenVectors.test.ts`.
- **Rendering:** `AreaPuzzleLayer.tsx` (`features/island-map/three/extensions/regionPlay/`).
  - Panels are in `ui/AreaPuzzlePanels.tsx`. Every kind can be completed with large buttons by
    keyboard, touch or switch (:29-31).
  - 3D cues are in `areaPuzzleScene.ts` ("draws, it never decides").
- **Gameplay commit:** the engine emits `PlayerLandedOn`, `PlayerBouncedFrom` and
  `PlayerBumpedHead` (`game/src/contracts/engineEvents.ts:39-43`), and
  `game/src/components/targetCommits.ts` decides when a landing counts ("the engine never
  grades").
  - Only CHOOSE_ANSWER and ORDER_SEQUENCE can be answered by landing, bouncing or bumping
    (`AreaPuzzleLayer.tsx:303-313`, 429-471).
- **Variant choice is on the client** (section 6.2).

## 3. Mechanic inventory (PuzzleRules kinds)

Abbreviations: S = Sprout, P = Pathfinder, E = Explorer.

### 3.1 Settings, answers and limits

| Kind | Band parameters | Submission (closed) | Variants | Difficulty knobs | Skill |
|---|---|---|---|---|---|
| OBSERVE_FEATURES | `features[1-6]{id,label,explanation}` (`puzzles.py:134-139`) | `{observed:[ids]}`, all features (:142) | no | feature count | none |
| PLACE_PLATFORMS | `stones[1-6]{size 1-4}`, `slots[1-5]{gap 1-4}`, `showOutlines`; solvability checked (:150-167) | `{placements:{slot:stone}}` (:170-182) | no | counts, sizes, outlines | optional |
| VALVE_SEQUENCE | `channels[2-6]`, `valves[2-5]{from,to}`, `start`, `goal`, `showSteamPath`; BFS solvable (:188-212) | `{sequence:[valve ids]}`, simulated (:239-243) | no | counts, steam path | optional |
| COLLECT_OBJECT | `discoveryMessage` (:249-253) | `{}` (:263) | no | none | none |
| RETURN_TO_NPC | `npcEntityId` (:256-260) | `{}` | no | none | none |
| CHOOSE_ANSWER | quiz keys; variant `{prompt, options[2-4]{id,label,symbol?}, answer, explanation, skill?}`; `optionEntities` (:359-376) | `{variantId, choice}` (:415-421) | 1-8 | option and variant count | required |
| ORDER_SEQUENCE | quiz keys; variant `{items[2-6], answer}`; `itemEntities` (:379-402) | `{variantId, order}` (:424-430) | 1-8 | item count | required |
| NAVIGATE_ROUTE | quiz keys; variant `{columns 2-6, rows 2-6, start, goal, blocked[], maxMoves 1-12}`; solvable within `maxMoves` (:487-538) | `{variantId, moves:[N,E,S,W]}` (:541-553) | 1-8 | grid size, blocked cells, `maxMoves` | required |
| SORT_ITEMS | quiz keys; variant `{bins[2-4], items[2-8]{bin}}`; `itemEntities`, `binEntities` (:556-584) | `{variantId, placements:{item:bin}}` (:587-600) | 1-8 | bin and item count | required |
| SHARE_ITEMS | quiz keys; variant `{total 2-20, containers[2-5]{target}}`, sum equals total; `containerEntities` (:603-625) | `{variantId, counts:{id:int}}` (:628-642) | 1-8 | total, container count | required |

### 3.2 Use, tests and status

| Kind | Presentations | Realms using it (puzzles) | Client | Server tests (files) | Status |
|---|---|---|---|---|---|
| OBSERVE_FEATURES | n/a | NP (1), Heart (1), Volcano (1) | `TelescopePanel` | test_puzzles, test_puzzle_kinds, realm suites | Implemented and merged |
| PLACE_PLATFORMS | n/a | Volcano (1), NP (1) | `CrossingPanel` plus 3D arrangement; one per Area (`areaPuzzles.ts:174-208`, *inferred* limit) | same | Implemented and merged |
| VALVE_SEQUENCE | n/a | Volcano (1) | `ValvePanel` plus 3D; auto-submits | same | Implemented and merged (one realm) |
| COLLECT_OBJECT | n/a | Cove (6), NP (1), Heart (1), Volcano (1) | `DiscoveryPanel` plus 3D | same | Implemented and merged |
| RETURN_TO_NPC | n/a | NP (1), Heart (1), Volcano (1) | NPC dialog button (`RegionPlayCompanion.tsx:735-818`) | same | Implemented and merged |
| CHOOSE_ANSWER | PLATFORMS, SAMPLES, SHAPES, PATHS, CRYSTALS, CARDS | Cove (2), Creek (1), NP (17), Heart (7) | panel plus land, bounce or bump commit | test_puzzle_kinds, realm suites | Implemented and merged |
| ORDER_SEQUENCE | SWITCHES, CRYSTALS, STORY, PATH, MAP_PIECES | Cove (3), Creek (2), NP (6), Heart (4) | panel plus commit; MAP_PIECES not rendered | same | Implemented and merged; MAP_PIECES **Partial** |
| NAVIGATE_ROUTE | MAP, GRID, TRAIL | none (draft only) | **not rendered** (`areaPuzzles.ts:364`) | test_interactive_puzzle_kinds (24), test_treasure_rush_112_drafts (4) | **Partial**: server merged (#111), no client, no content; 3D scenes in #112 |
| SORT_ITEMS | BINS, SHELVES, NESTS | none (draft only) | **not rendered** | same | **Partial** (as NAVIGATE_ROUTE) |
| SHARE_ITEMS | CHESTS, BASKETS, BARRELS | none (draft only) | **not rendered** | same | **Partial** (as NAVIGATE_ROUTE) |

Realm abbreviations:
- Cove: Treasure Cove (`treasure-rush-cove`, `regions/treasure_cove_stages.py:1057-1085`, seeded by
  `pips_treasure_seed.py:292`).
- Creek: Crocodile Creek (`crocodile_creek_content.py`).
- NP: North Pole Village (`north_pole_puzzles.py`, 27 puzzles).
- Heart: Heart of Firepeak (`firepeak_heart_content.py`, 14 puzzles, Pathfinder and Explorer
  only).
- Volcano: Firepeak Volcano (`firepeak_seed.py:613-680`, 5 puzzles, Pathfinder and Explorer only).

Pirate's Leap and the Treasure Rush base Area have no `AreaPuzzle`s; they use chests and
platforming.

Test counts, server (`def test_`):
- `regions/tests`: test_puzzles 20, test_puzzle_kinds 20, test_interactive_puzzle_kinds 24,
  test_north_pole_puzzles 23, test_crocodile_creek_learning 23, test_crocodile_creek_play 15,
  test_firepeak 20, test_firepeak_heart_play 8, test_firepeak_heart_seed 36,
  test_treasure_cove_stages_content 10, test_treasure_rush_112_drafts 4, test_publish 10.
- `education/tests/test_puzzle_evidence.py`: 15.
- `game_sessions/tests`: test_treasure_cove_stages 22, test_gameplay_submissions 10,
  test_pips_treasure 22.
- `scoring/tests`: test_interactive_learning 6, test_collectors_and_reconcile 43,
  test_realms 12.

Test counts, client (`it(`):
- `features/region-play`: areaPuzzleChoice 19, areaPuzzleHints 4, areaPuzzleObserve 5,
  gameplayCommits 9, crocodileCreekRegion 16, northPoleRegion 17, firepeakHeartRegion 8.
- `regionPlay`: AreaPuzzleLayer 17, AreaPuzzleLayerChoice 16, AreaPuzzleLayerLanding 14,
  `ui/AreaPuzzleChoicePanels` 12.
- `game/src/components/targetCommits.test.ts`: 19.
- The golden vector tests.
- No client test exercises NAVIGATE_ROUTE, SORT_ITEMS or SHARE_ITEMS beyond parsing.

### 3.3 Composite and named mechanics from the epic

| Epic name | What it is on `main` | Evidence | Status |
|---|---|---|---|
| Map assembly | Not a kind. Treasure Cove's three `cove-map-piece-*` are COLLECT_OBJECT, then `cove-treasure-map` is CHOOSE_ANSWER PATHS. The ORDER_SEQUENCE `MAP_PIECES` presentation is allowed but unused and unrendered | `treasure_cove_stages.py:1057-1062`, `puzzles.py:272`, draft `treasure_rush_112.json` | Composite; MAP_PIECES **Partial** |
| Pattern matching | A skill on CHOOSE or ORDER, not a kind: `cc-pattern-pads`, `np-workshop-pattern`, `fh-emberwood-pattern`, `cove-crocodile-creek`; one adventure, `secret-door-chapter-2-pattern-lock` | realm content modules | Implemented as content on existing kinds |
| Bridge construction | (a) The Pirate Builder Bay bridge adventures: choice, number-input and narrative steps with the display-only `scene` (schema 4, #286, #321). (b) PLACE_PLATFORMS (stones into gaps), the closest graded construction kind. (c) Pirate's Leap's bonus plank bridge, raised by solving a chest riddle (`pirates_leap_seed.py:12-22`). (d) `BRIDGE_BUILDER` is in the epic's expansion backlog | adventures JSON (13 bridge scenes in 3 adventures) | Adventure form implemented; no BRIDGE_BUILDER kind; carry-and-place construction needs #306 |
| Replay variants | Quiz kinds only, 1 to 8 authored variants per band; the client picks (section 6.2). More variants in #250 | `puzzles.py:279`, `areaPuzzles.ts:502-514` | Implemented and merged |
| Difficulty | Per age band parameters only; no adaptive choice inside a puzzle | section 6.3 | Partial |
| Number stones, pattern pads, grotto bells (Creek) | ORDER PATH, CHOOSE CARDS and ORDER SWITCHES answered by landing, bouncing and bumping; "nothing here is a new kind or a new grader" | `crocodile_creek_content.py:1-16` | Implemented and merged (#161, #166, #186) |

## 4. Graded mechanics outside `PuzzleRules`

### 4.1 Adventure step engine

**Where:** `adventures/engine.py:81-133` (the Python port of the TypeScript
`validateStepAnswer`), and `react/src/features/adventures/engine/types.ts:68-97`.

**Run by** the Django step runner (`game_sessions/services.py`), with `requestId` replay.

| Step kind | Grading | Shipped steps | Adventures |
|---|---|---|---|
| choice | `optionId == correctOptionId` (:88) | 44 | 22 |
| number-input | exact `correctValue` (:85) | 23 | 16 |
| ordering | exact `correctOrder` (:95) | 11 | 11 |
| matching | all pairs, else *partial* (:102-120) | 0 | 0 |
| short-response | `optionId` in `acceptedOptionIds` (:122) | 0 | 0 |
| creative-choice, reflection | not applicable, never graded | 11, 5 | 5, 5 |
| narrative, world-change, complete | no answer | 51, 29, 24 | n/a |

- **Hint ladder:** `hintPolicy.ladder`, with `MAX_HINT_LEVEL = 5`. At the top, the step is a
  guided completion and the adventure advances (`engine.py:21`, :168-187). 85 of the 198 steps
  have a hint policy.
- **Scene:** the only kind is the display-only `scene`, `BridgeStepScene` (schema 4,
  `docs/DATA_MODEL.md`).
- **Places using adventures:** Pirate Builder Bay, Storykeeper Castle, Wonderwild Forest, Ember
  Mountain, Fossil Ridge, Robot Repair Reef, Butterfly Garden, Castle Secret Passage, Cove Care
  Beach, Clockwork Harbor and the Castle Writing Room.
- **Storykeeper Castle:** its literacy mechanics (sequencing, vocabulary, comprehension) are these
  adventure steps, not `AreaPuzzle` kinds (EML-07 G2). The Castle has no `AreaPuzzle` rows.
  - Any EML treatment of literacy therefore depends on Q1.
- **Status:** Implemented and merged. It is a step-and-panel form, so it is the "stop play to
  answer" pattern the epic's principle moves away from, though it is still the main curriculum
  carrier.

### 4.2 Chest challenges

- **Models:** `TreasureChest` with a `ChallengeSpec`. Presentations are CHEST, HIDDEN, PUZZLE and
  REPLAY (`regions/models.py:273-279`).
- **Questions:** maths challenges generated on the server from a server seed.
  - Operations COUNT, ADD, SUBTRACT and MULTIPLY; answered by CHOICE or NUMBER_INPUT
    (`education/challenges.py:23-31`, :152-161; `game_sessions/play.py:314-324`).
  - A published Question Studio pool takes priority (`play.py:305`;
    `question_studio/selection.py:136-158`, which uses `secrets.choice`).
- **Used in:** Treasure Cove, Pirate's Leap, North Pole and Crocodile Creek.
- **Answers are server-only** (`public_challenge`), unlike puzzles.
- **Status:** Implemented and merged. The adaptive choice within a pool is **In an open PR**
  (#298).

### 4.3 Stories and the Writing Room

- **Stories** (`progression/stories.py`): 5 stories.
  - A CHOICE scene sets an authored flag.
  - A REFLECTION scene records not-applicable evidence once.
  - Chapters complete through their adventures.
- **Writing Room** (`education/written_story.py:1-22`).
  - Sprouts pick options, Pathfinders order word tiles, and Explorers type a paragraph that is
    safety-screened. Nothing is graded.
- **Status:** Implemented and merged. Not assessment mechanics; they are relevant to
  STORY_BUILDER (expansion backlog) and to LAI 02's EML-07.

### 4.4 Motor and presentation systems (not learning mechanics)

- **Platforming setting** (ADR-077, Proposed): RELAXED, STANDARD or CHALLENGE per child, set by
  the parent.
  - Model: `game_sessions/models.py:583-625`.
  - It is served in the bootstrap and changes the commit dwell (0.8, 0.5 or 0.4 seconds,
    `island-map/three/runtime/manifestForSetting.ts:44-45`).
  - It never changes grading or evidence (#253).
- **Platform tuning:** staff-editable `platformTuning` (`regions/platforming.py`).
- **Castle events** are atmosphere only (`castle_events.py:1-10`).
- **The Great Storybook** is a read-only derived view (`great_storybook.py:1-8`).

## 5. Epic field matrix

How each field the epic asks for (#332) maps to code that exists today. Key: **Yes** means it
exists as a declared field, **Code** means it is implied by code but not declared, **No** means
missing.

| Field | Today | Where |
|---|---|---|
| Mechanic id | Yes, the `PuzzleKind` value | `regions/models.py:554-567`, `api/play/types.ts:110-122` |
| Schema version | **No** per kind. Content revision numbers only; export schema 4 versions the whole export, not puzzles | `catalog/models.py:142-256` |
| Objectives | Partial: `skill` per band or variant maps to a learning objective code; nothing links to a world-graph objective | `puzzles.py:735-747`, `education/services.py:116-159` |
| Age bands | Yes: per-band parameters, closed to `AgeBand` | `puzzles.py:697-708` |
| Config schema | **Code**: `band_problems` validators; no exportable JSON Schema; Admin `schema=None` | `puzzles.py`, `authoring_kinds.py:178` |
| Submission schema | **Code**: `_closed(submission, keys)` inside each grader; client shapes are hand-built | `puzzles.py:125-131`, `AreaPuzzleLayer.tsx:486-663` |
| Difficulty | Partial: per-band knobs (counts, grid size, `maxMoves`, outlines); no level field; `SkillEvidence.difficulty` left null for puzzles | section 3.1, `education/services.py:145-155` |
| Variants | Yes for quiz kinds (1-8); none for the movement kinds | `puzzles.py:279`, :319-343 |
| Engine needs | **No** declaration. Implied by the client: choice kinds need target commits; PLACE and VALVE need 3D arrangement | `AreaPuzzleLayer.tsx`, `game/src/components/targetCommits.ts` |
| Asset needs | **No** declaration. Entity maps (`optionEntities`, `itemEntities`, …) bind to placements; asset ids come from the Area manifest | `puzzles.py:301-317`, `authoring_kinds.py:15-16` |
| Interaction methods | Partial: `CommitMethod` exists as analytics; only LAND, BOUNCE and BUMP are used; panels give every kind an equal-credit route | `game_sessions/models.py:60-73`, `AreaPuzzlePanels.tsx:29-31` |
| Validation | Yes: `body_problems`, plus the database reference checks; client parse guard | `puzzles.py:674`, `authoring_kinds.py:87-141`, `areaPuzzles.ts:306` |
| Assessment | Yes: `PuzzleAttempt`, `SkillEvidence`, `apply_evidence` and scoring facts; the assessment contract | sections 2.3 and 2.4 |
| Hints | Yes: `hints` 0-4, `hintAfterAttempts`, `hintsUsed` to support level; no server hint endpoint | `puzzles.py:90-105`, `areaPuzzles.ts:370-392` |
| Completion | Yes: `worldChangeKey`, once; `requiresChangeKeys` stage order | `play.py:819-841` |
| Replay | Yes: practice grading for solved quiz kinds, nothing recorded | `play.py:722`, :768-778 |
| Publication | Yes: ADR-047 revisions with publish, rollback and pinning | `catalog/authoring.py:343-662` |
| Back-compat | Partial: pinned revisions grade old sessions; optional request fields for older clients; no per-kind config migration path | `play.py:681-683`, `parse.ts:297-322` |

## 6. Cross-cutting findings

### 6.1 The kind dispatch is hard-coded on both sides

- **Server:** `RULES` is a dictionary, which is good. But skill classes, practice kinds and
  presentations are separate module-level sets.
- **Client:** dispatch is an `if` chain in `AreaPuzzleLayer.tsx:556-676`. There are hand-written
  switches in `parsePuzzleParams`, and `isChoiceKind` is defined twice (`AreaPuzzleLayer.tsx:111`
  and `gameplayCommits.ts:21`).
- **Consequence:** adding a kind touches about six files, with no single declaration.

### 6.2 Variant selection

- **The client picks:** the first variant is `FNV1a(sessionId + puzzleId) % count`; "Try a
  different one" moves to the next (`areaPuzzles.ts:502-514`, `areaPuzzleUi.ts:146-171`).
- **The server** grades whatever valid `variantId` is sent and does not check which one was
  served (`puzzles.py:405-412`, *inferred* from the code).
- **Chests** use a server random seed.
- **Consequence:** three selection rules exist.
  - Puzzles: client, deterministic.
  - Chests: server, random, adaptive in #298.
  - Adventure versions: client adaptive (`features/adaptive/selection.ts`, Clockwork Harbor
    only).
- #309 documents two of these; puzzles add a third.

### 6.3 Difficulty and adaptivity

- Puzzles, chests and adventures are chosen by age band.
- The only adaptive selectors are:
  - `react/src/features/adaptive/selection.ts`, for adventure versions (Clockwork Harbor);
  - `education/director.py`, which ranks next-adventure suggestions but never changes difficulty
    inside an activity;
  - #298 (open), for chest question choice by mastery.
- `learning_profile.adaptive_profile` is read only by the AI pipeline
  (`ai/services/learner.py:108`).
- No puzzle has a difficulty level or adaptive variant choice.

### 6.4 Idempotency

See section 2.3. Solve is safe on success (world change and reward claimed once). A retried
failure double-counts attempts and evidence. LAI 04's proposed `mechanic.submitted` client
attempt id would need a new field on `PuzzleAttempt`, which is a database schema change and an
owner decision (Q3).

### 6.5 Answers on the client

- Puzzle answers ship to the client by design, as stated in `puzzles.py:11-14`. Chest answers do
  not.
- The exposed paths are the CHOOSE, ORDER, SORT and SHARE answers, and the route goal
  (`play_state.py:320-356`; confirmed by LAI 04).
- For a registry that may include generated content (AI-07), this should be an explicit
  per-mechanic declaration (`secretFields`), not an implicit difference (Q4).

## 7. Adjacent work to reuse, not fork

| Work | State (GitHub, 2026-12-08) | Relation to EML |
|---|---|---|
| #298 LAI-AI-04 adaptive challenges (LAI 09) | Open draft, head `6138c522` | Server choice of chest questions by mastery, replay-stable. The model for adaptive variant choice in puzzles; reuse its difficulty mapping |
| #309 LAI-AI-21 adaptive selectors doc (LAI 10) | Open draft, `37ccef78` | Documents the React selector and `education.director`; EML should add the puzzle variant rule as a third and follow the AI-06 consolidation plan |
| LAI-AI-06 AI Game Director (LAI 10) | Blocked on AI-03, AI-04 and AI-05 | Future caller of the registry for "which mechanic next" |
| LAI-AI-07 dynamic quest generation (LAI 13), Trello `jGSNwmiy` | Ready; depends on AI-06 | **The natural consumer.** Its acceptance asks to "assemble approved mechanics, locations and objectives; validate reachability, assets, rewards and educational correctness before publication/use; seed/version and fallback". The descriptor in section 9 is shaped for that |
| #315 GE-ER-11 rotate and slide (LAI 11) | Open draft, `64605aa3` | Mechanism provider (engine, never grades), for VALVE-like and future CIRCUIT or MACHINE kinds |
| #306 GE-ER-10 carry and deposit (LAI 11) | Open draft, `d35c97dd` | Mechanism provider for SORT_ITEMS, SHARE_ITEMS, PLACE_PLATFORMS-style construction and BRIDGE_BUILDER |
| #112 Treasure Rush 3D scenes for route, sort, share and map pieces | Open issue | First EML consumer: makes the three Partial kinds playable through the registry instead of new `if` branches |
| NAV-ENGINE-02 world graph (LAI 12), Trello `88sXI9x0` | Backlog | EML objective ids should be the world graph's objective ids |
| ADR-076 (gameplay submissions) and ADR-077 (platforming setting) | Both Proposed | The interaction-method and motor-difficulty rules EML inherits |
| `docs/scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md` (#199) | Merged | The assessment rules a mechanic must satisfy; LAI 06 consults |
| #245 content drafts, #250 variants | Merged | Ready content for the three server-only kinds; more variants |

## 8. Classification of capabilities

| Capability | Classification | Evidence |
|---|---|---|
| Server registry of kinds (validate and grade) | Implemented and merged | `puzzles.py:646-661` (#44, #73, #111) |
| 7 kinds playable end to end | Implemented and merged | sections 3.1 and 3.2 |
| NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS playable | Partial (server only) | `areaPuzzles.ts:364`; #112 open |
| ORDER_SEQUENCE MAP_PIECES presentation | Partial (allowed, unrendered) | `puzzles.py:272` |
| Versioned authored config, publish and rollback | Implemented and merged | ADR-047, `catalog/authoring.py` |
| Per-kind config schema version | Not implemented | section 5 |
| Declared, exportable config and submission schemas | Not implemented (code only) | `authoring_kinds.py:178` |
| Kind-aware Admin editor | Partial (generic body-shape editor) | `catalog/authoring_forms.py:1-14` |
| Skill evidence and mastery from puzzles | Implemented and merged | #73, #79, `education/services.py:116` |
| Hint counting into evidence support | Implemented and merged | #114, #127, #146 |
| Gameplay commit (land, bounce, bump) for choice kinds | Implemented and merged | #145, #161, #166, `targetCommits.ts` |
| Gameplay commit for other kinds (carry, press) | Not implemented (declared values unused) | `models.py:60-73` |
| Carry and deposit mechanism | In an open PR | #306 |
| Rotate and slide mechanisms | In an open PR | #315 |
| Replay variants (quiz kinds) | Implemented and merged | #250 |
| Server-chosen or adaptive puzzle variants | Not implemented | section 6.2 |
| Adaptive chest question choice | In an open PR | #298 |
| Selector consolidation | Design only | #309, AI-06 (Blocked) |
| Platforming setting independent of learning | Implemented and merged; ADR-077 Proposed | #150, #157, #183, #253, #258 |
| Puzzle submission idempotency key | Not implemented | section 6.4 |
| Client mechanic registry | Not implemented | section 6.1 |
| Golden-vector parity, client and server rules | Implemented and merged | `tests/golden/area-puzzles.json` |
| Cross-realm reuse of 2 or more kinds in 2 or more realms | Implemented and merged | section 3.2 |
| Quest generation from mechanics | Blocked (AI-07 on AI-06) | Trello `jGSNwmiy` |
| World-graph objective ids | Design only (NAV-ENGINE-02 Backlog) | Trello `88sXI9x0` |
| Owner QA of the Creek and Cove mechanics | Owner QA required | `docs/scoring/TR2_CROCODILE_CREEK_LEARNING_MATRIX.md`, #259 checklist |

## 9. Proposal: the registry extends `PuzzleRules`

Principle: **one registry, keyed by the existing `PuzzleKind` values.** EML adds declarations
next to the code that already validates and grades. It adds no second grader, model or enum.
"Mechanic kind" is the EML name; `PuzzleKind` stays the storage name.

### 9.1 Server descriptor (Python, in `regions/puzzles.py` or a sibling module; Phase 1)

`PuzzleRules` gains fields, with defaults so every existing entry keeps working:

```python
@dataclass(frozen=True)
class PuzzleRules:
    band_problems: Callable[[dict, str], list[str]]  # unchanged
    grade: Callable[[dict, object], bool]  # unchanged
    # EML descriptor (new, declarative, read-only):
    config_version: int = 1  # bump when band parameters change shape
    submission_keys: frozenset[str] = frozenset()  # what _closed() already enforces
    skill: str = "none"  # "required" | "optional" | "none" (replaces the three sets)
    variants: bool = False  # quiz kinds
    presentations: frozenset[str] = frozenset()  # today's PRESENTATIONS
    interaction_methods: frozenset[str] = frozenset({"PANEL"})  # plus LAND, BOUNCE, BUMP, CARRY…
    engine_capabilities: frozenset[str] = frozenset()  # e.g. "gameplay.targetCommits", "gameplay.carry"
    entity_slots: tuple[str, ...] = ()  # optionEntities, itemEntities, binEntities, …
    secret_fields: tuple[str, ...] = ()  # band config paths the bootstrap must withhold (6.5)
    asset_slots: tuple[str, ...] = ()  # roles needing approved assets (LAI 07, #300)
    evidence: str = "skill"  # "skill" | "accomplishment"
```

**Reconciled with LAI 04's outline (EML-19, PR #339, section 6.1).** The exported names are
camelCase:
- `configSchemaVersion` for `config_version`;
- `commitMethods` for `interaction_methods`;
- `secretFields` and `assetSlots` (both added at LAI 04's suggestion).

Two corrections to that outline:
- **`configSchema`** cannot be *generated* from `band_problems`, which is imperative code. It is
  the declarative schema agreed with LAI 02 (section 9.2), and the validator stays for
  cross-field rules.
- **`objectiveIds`** belong to a configured puzzle (where it is placed in the world graph), not to
  the kind. The kind declares only its skill rule.

Two naming notes:
- `entity_slots` (placement bindings in an Area) and `assetSlots` (which approved assets fill a
  role) are different things and both are kept.
- `secretFields` is empty for every kind today (section 6.5). Making it non-empty changes the
  client's instant-feedback rule mirrors (Q4).

- `SKILL_KINDS`, `OPTIONAL_SKILL_KINDS`, `EVIDENCE_KINDS`, `PRACTICE_KINDS` and `PRESENTATIONS`
  become derived from `RULES`. That is a refactor with the same behaviour, pinned by the existing
  tests.
- `entity_slots` lets `authoring_kinds._apply_puzzle` check `binEntities` and `containerEntities`
  too, which closes the gap in section 2.2.
- **A read-only descriptor export,** `describe(kind)` returning a JSON-safe dictionary, generated
  from `RULES`. It is the contract that:
  - LAI 04's runtime adapters consume (EML-19);
  - the Admin editor renders (LAI 02, EML-07);
  - AI-07 validates against before it assembles a quest ("approved mechanics").
- **The config schema** is first the descriptor plus the existing validator, as the single
  source. A generated JSON Schema is a Phase 1 choice (Q2).

### 9.2 Config instance

- A `MechanicConfig` is the existing `AreaPuzzle` revision body. It needs no new model.
- It gains one optional body key, `configSchemaVersion`, defaulting to 1 when absent. That keeps every
  stored revision valid.
- A version bump comes with a pure upgrade function in the registry, so pinned old sessions still
  grade.

**Config schema shape, agreed with LAI 02 (EML-07, PR #337, section 7).**
- Each mechanic publishes a declarative schema document `{kind, version, bands: {SPROUT?,
  PATHFINDER?, EXPLORER?: <band config schema>}}`.
  - `version` is the descriptor's `configSchemaVersion`.
  - A band's schema describes today's per-band `parameters`, in the JSON Schema subset that
    `apps/core/content_schema.py` supports.
- It is the *schema* shape, not a new stored body: the stored body keeps `ageBands` and its other
  keys. So every existing body, pinned revision and content id stays valid, and no data moves.
- The schema covers field shape (enums, ranges, optional fields).
  - `band_problems` stays the authority for cross-field rules (solvability, answer membership,
    sums).
  - A body must pass both.
- It answers EML-07's G1: `area-puzzle` has `schema_definition=None` today
  (`authoring_kinds.py:178`). `kind_schema` would choose the schema by the body's `kind`.
- EML-07's G6 (the Admin preview's band filter assumes a list, but puzzle `ageBands` is a
  dictionary) is a LAI 02 editor fix. It changes nothing in this shape.
- The key would be added to `BODY_KEYS`, with a test that every shipped body validates. This is a
  content-schema change and needs owner approval (Q2).

### 9.3 Client registry (TypeScript; Phase 1, with LAI 04)

- A `MECHANICS: Record<PuzzleKind, MechanicClientEntry>` map replaces the `if` chain and the
  duplicated `isChoiceKind`. Each entry has:
  - `parse`: today's `parsePuzzleParams` branch;
  - `simulate`: today's rule mirror, still golden-tested;
  - `panel`;
  - `sceneAdapter?`: LAI 04's `RuntimeAdapter`;
  - `commitMethods`.
- A kind with no entry is skipped exactly as today.
- The registry lives in `features/region-play` (pure). React panels register from
  `regionPlay/ui`, and engine adapters from `game/` (LAI 04). That keeps the engine boundary.

### 9.4 What AI-07 needs from the descriptor

Mapping AI-07's acceptance to descriptor fields:
- **"approved mechanics":** published kinds with a client entry.
- **"objectives":** `skill`, mapped through the curriculum, and later NAV-ENGINE-02 objective ids
  for where.
- **"reachability":** `engine_capabilities` plus the Area's navigation validation (#302 and
  NAV-ENGINE-01).
- **"assets":** `entity_slots`, bound to manifest placements.
- **"rewards":** unchanged (`rewardRuleId`, claimed once).
- **"educational correctness":** `band_problems`, as today. Generated content must pass the same
  validator as authored content, and AI never grades.
- **"seed/version":** `configSchemaVersion` plus the existing revision pin.
- **"fallback":** authored variants.

### 9.5 Phase 2 order (proposal)

1. **Descriptor refactor**, with no behaviour change.
2. **Client registry**, with no behaviour change.
3. **NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS**, made playable in Treasure Cove from the #245
   drafts via the registry (closes #112). This needs #306 for sort and share by carrying, with
   the panel as the equal-credit route.
4. **COLLECT_OBJECT and ORDER_SEQUENCE**, already playable, re-registered as the reference.

## 10. Draft ADR (unnumbered; the owner reserves the number)

**Title:** The Educational Mechanics Library is the `PuzzleRules` registry, declared

- **Context.**
  - The epic asks for a versioned, reusable mechanic registry.
  - `main` already has one for 10 kinds: server graders, versioned content and evidence.
  - It lacks declarations, versioning and a client registry.
  - Other agents are building adjacent selectors (#298, #309) and mechanisms (#306, #315).
- **Decision.**
  - EML mechanic kinds are the `PuzzleKind` values.
  - Each kind's descriptor is declared beside its grader in `RULES` and exported read-only.
  - A config is an `AreaPuzzle` revision body with an optional `configSchemaVersion`.
  - The client gets one registry map keyed by kind.
  - No second enum, grader, model or progress store (ADR-033).
  - Adventure steps and chest challenges stay separate systems for now (Q1).
- **Consequences.**
  - Adding a mechanic is one descriptor, one grader, one client entry and tests.
  - Existing content, saves and rewards are unchanged.
  - The descriptor is the contract for the Admin editor, the runtime adapters and AI-07.
- **Not decided here:**
  - adaptive variant choice (follows #298 and #309, AI-06);
  - a submission idempotency key (Q3);
  - secret answers (Q4).

## 11. Questions for the owner

- **Q1. Scope of "mechanic".** Are adventure step kinds (choice, number-input, ordering) and chest
  challenges EML mechanics too, or only `PuzzleRules` kinds?
  - Recommendation: Phase 1 registers only `PuzzleRules` kinds.
  - Adventure steps and chests are listed as adjacent systems with a later convergence card,
    because merging graders is outside the epic's "reuse, never compete" rule.
- **Q2. Config versioning.**
  - Approve an optional `configSchemaVersion` key in the puzzle body (a content-schema change,
    defaulting to 1)?
  - Should the config schema be the code validator (single source) or a generated JSON Schema?
  - Recommendation: the validator is the source, with a generated schema for Admin and AI-07.
- **Q3. Idempotency.** Approve a nullable `client_attempt_id` (unique per session) on
  `PuzzleAttempt`, so a retried submission is replayed instead of double-counted?
  - This is a database migration. It pairs with LAI 04's `mechanic.submitted` event.
- **Q4. Answers on the client.** Keep "no secret answers" for puzzle kinds, as today, and declare
  it per kind? Or require a secret-answer mode for AI-generated content before AI-07?
- **Q5. Who chooses the variant.** Keep the client's deterministic choice, or move it to the
  server (and later to the adaptive selector) with a served-variant check?
  - This interacts with #298, #309 and AI-06.
- **Q6. Phase 2 kinds.** Confirm Treasure Cove as the reference realm for making NAVIGATE_ROUTE,
  SORT_ITEMS and SHARE_ITEMS playable, from the #245 drafts. That would close #112 through EML.

## 12. Tests run as evidence

The server rule suites, puzzle evidence and golden parity were run on PostgreSQL 18 against
`7bb72bde`:
- `apps/regions/tests/test_puzzle_kinds.py`
- `apps/regions/tests/test_interactive_puzzle_kinds.py`
- `apps/regions/tests/test_puzzles.py`
- `apps/education/tests/test_puzzle_evidence.py`
- `tests/golden/test_area_puzzles_python.py`

Result: **233 passed, 2 skipped** (parametrized cases included), in 186 s. No other suites were run; this task changes no code.
