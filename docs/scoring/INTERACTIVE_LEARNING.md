# Interactive learning: scoring, evidence and compatibility (issue #102)

- **Status:** Development Complete on `feature/interactive-learning-scoring`; not integrated, not
  owner-accepted.
- **Tickets:** GitHub [#102](https://github.com/paulj3000/learning/issues/102), Trello #258.
- **Owners:** LAI 06 (scoring and progression) for this document and the server contracts. LAI 01
  (Treasure Rush) owns the story, content, seed and scenes. LAI 04 (Game Engine) owns the
  gameplay event contract and the shared HUD.

Treasure Rush is moving from repeated coin-count chest questions to story-led puzzles. This
document says how those puzzles earn rewards and record learning, and what stays compatible.

## 1. What already existed, reused

| Need | Existing system, reused unchanged |
|---|---|
| Gameplay events | `lai.gameplay-event` v1 (`game/src/contracts/gameplayEvents.ts`, mirrored by `apps/scoring/engine_events.py`). Every claim is SERVER_RECORD, DEFERRED or INFORMATIONAL; scoring derives from server records, never from claims |
| Puzzles | `regions.AreaPuzzle` (versioned admin content, age-band parameters, hints, variants) graded by `apps/regions/puzzles.py` in `game_sessions.play.solve_puzzle` |
| Skill evidence | `education.SkillEvidence` from each graded attempt, right or wrong (FPV-D10), folded into `SkillProgress` by `education.mastery.apply_evidence` |
| Mastery | `education.mastery`: INTRODUCED, DEVELOPING, PROFICIENT, MASTERED from independent successes; error patterns STALLED and NEEDS_SUPPORT |
| Adventure progress, checkpoints, save and resume | `AdventureSession` (one open REGION session per child and region; content pinned per visit, LAI-0813) and `WorldChange` stage keys (`requiresChangeKeys`) |
| Quests | `quests.refresh_active_quests` after every solve |
| Rewards and achievements | `catalog.RewardRule` through `inventory.grant_reward_rule` (one `GrantedRule` per child and rule) |
| Scoring | `apps.scoring` collectors and the append-only ledger, idempotent per `(source kind, ref, currency, group)`. Off by default (`LAI_SCORING_ENABLED`) until the owner accepts the economy |
| Replay | FPV-D6 practice replay: a solved quiz puzzle is graded for feedback and records nothing |
| Parent dashboard | `GET children/{id}/skill-progress/`, `progress.practice`, the dashboard's "Recent adventures", "Skills practised", "Mastery by area" and "Focus areas to consider" |

## 2. Educational event contracts

### 2.1 Mechanics and puzzle kinds

Each mechanic is a puzzle kind with a server grader. The child's action *is* the answer, so a
puzzle is never a quiz gate in front of the fun.

| Mechanic | Kind | Submission | The grader checks |
|---|---|---|---|
| Map assembly | `ORDER_SEQUENCE` (presentation `MAP_PIECES`), or `COLLECT_OBJECT` pieces then a skill puzzle | `{variantId, order}` | the pieces in the authored order |
| Navigation puzzles | `NAVIGATE_ROUTE` (new) or `CHOOSE_ANSWER` `PATHS` | `{variantId, moves: [N/E/S/W]}` | the route reaches the goal, never leaves the map or enters a blocked cell, within `maxMoves` |
| Number sequences | `ORDER_SEQUENCE` `PATH` | `{variantId, order}` | the stepping stones in number order |
| Pattern recognition | `CHOOSE_ANSWER` or `ORDER_SEQUENCE` | as the kind | what comes next, or the pattern's order |
| Sorting and classification | `SORT_ITEMS` (new) | `{variantId, placements: {item: bin}}` | every item in its bin |
| Arithmetic | `CHOOSE_ANSWER` (`CARDS`, `PLATFORMS`) | `{variantId, choice}` | the right total |
| Distribution and measurement | `SHARE_ITEMS` (new), or `PLACE_PLATFORMS` with a `skill` | `{variantId, counts: {container: n}}` | each container holds its target (equal shares, or a measured amount) |
| Reading comprehension | `CHOOSE_ANSWER` or `ORDER_SEQUENCE` `STORY` | as the kind | the answer the text supports |
| Environmental problem solving | `VALVE_SEQUENCE` with a `skill` | `{sequence}` | where the steam (or water) ends |

The three new kinds are quiz kinds like `CHOOSE_ANSWER`: a required band `skill`, up to eight
`variants` (replay variation), an optional per-variant `skill`, `hints` and `hintAfterAttempts`.
Admin publishing refuses an unsolvable route, a bin with no item, or shares that do not add up.
No scene renders them yet: the client's bootstrap accepts them and `parsePuzzleParams` returns
null, so an Area can be published before LAI 01 and LAI 04 build the scenes.

### 2.2 Accomplishments versus demonstrated skills

| Kind of thing | Earns | Skill evidence |
|---|---|---|
| Coins and other pickups | `PICKUP_COLLECTED` coins | Never |
| Jumping, platform courses (`jump.*`, `course.*`) | Nothing authoritative (DEFERRED) | Never |
| `COLLECT_OBJECT`, `RETURN_TO_NPC`, `OBSERVE_FEATURES` | `PUZZLE_SOLVED` | Never |
| `PLACE_PLATFORMS`, `VALVE_SEQUENCE` without `skill` | `PUZZLE_SOLVED` | None (an accomplishment) |
| `PLACE_PLATFORMS`, `VALVE_SEQUENCE` with `skill` | `PUZZLE_SOLVED` | The named skill: the grader checks the concept (a stone matching its gap is comparing lengths) |
| Quiz kinds | `PUZZLE_SOLVED` | The answered variant's skill, else the band's |
| A movement that *is* the answer ("jump onto the stone showing 7") | as `CHOOSE_ANSWER` `PLATFORMS` | From the graded choice, never from the jump |

`apps/regions/puzzles.py`: `SKILL_KINDS` (quiz kinds, always a skill), `OPTIONAL_SKILL_KINDS`
(movement kinds that may name one), `EVIDENCE_KINDS` (their union). Jumping alone never counts as
mathematics mastery.

### 2.3 Hints

- `POST .../solve/` takes an optional `hintsUsed`, stored on `PuzzleAttempt.hints_used`. It is
  capped at the band's hint count, and null means not counted.
- LAI 04 agreed an additive optional v1 event field,
  `learning.answer.submitted.hintsUsed?: number`, where absent means unknown. Golden vectors:
  valid with 0, with 2 and with the field absent; invalid with -1, 1.5, "2" and null. The owner
  approved it on 2026-11-27. It is LAI 04's PR #114, which carries the engine type, the golden
  file and Django's `engine_events.py` validator together, because the parity test needs all
  three. **Not on this branch**: the solve route field does not depend on it. Connecting the host's
  hint count to the solve request is LAI 06's follow-up PR, after this one.
- The value is reported by the client, like the chest's `hintLevel`. It can only mark evidence as
  supported, so a client that under-reports gains independent credit and nothing else: no reward,
  XP or world change depends on it.
- **The host counts it** (follow-up to #111). The 3D Area puzzle layer sends `hintsUsed` with every
  graded solve: `hintsShown` (`react/src/features/region-play/areaPuzzles.ts`) counts the first
  hint if the child pressed "I would like a hint", and every hint that wrong tries brought out
  (`dueHint`), capped at the band's hints. CHOOSE_ANSWER and ORDER_SEQUENCE count per question,
  so "try a different one" starts again at none. The other kinds count for the visit. Collecting
  an object sends no count.
- **The claim carries it too** (after #114, merged as 622e8ada). The companion's
  `learning.answer.submitted` claim for an Area puzzle sets `hintsUsed` to the same count its
  solve request sent (`claimsForPuzzleOutcome` in `react/src/features/region-play/regionPlayClaims.ts`),
  including 0. It omits the field exactly when the solve did (collecting an object), so absent
  still means not counted. Chest answers are unchanged: their `hintLevel` stays on the answer
  request, not the claim.

### 2.4 Gameplay submissions (TR2-06, #135; ADR-076, Proposed)

Only a deliberate learning action is graded; movement never is (owner decision O-4,
2026-11-28; learning design section 3).

| Commit method | Counts when | Never a commit |
|---|---|---|
| `LAND` | Grounded on the target for the commit time (setting-dependent) | Brushing it mid-air, leaving early, carried onto it by a platform, respawning onto it, falling past it |
| `BOUNCE` | A launch from the target's bounce pad | A fall onto it cancelled by recovery |
| `BUMP` | A head bump from below | Hitting it from the side or above |
| `CARRY` | A carried object dropped inside the deposit zone | Dropped outside; an object falling in by itself |
| `PRESS` | Standing on a plate until it latches | A plate pressed by a pushed object, unless the puzzle says so |
| `ACTION` | The action button while focused on the target (the accessible route) | |

- Commits build the existing submissions: `ORDER_SEQUENCE` sends `order` only when it is full
  (Undo clears the last commit), `CHOOSE_ANSWER` sends one commit, `SORT_ITEMS` and
  `SHARE_ITEMS` send on "Done", `NAVIGATE_ROUTE` sends on the goal tile. Graders and schemas are
  unchanged. A partial sequence is a 400 `invalid_submission`, never a wrong answer.
- `POST .../solve/` takes an optional `commitMethod` (the six values), stored on
  `PuzzleAttempt.commit_method` (`game_sessions 0009`). It is analytics only: grading,
  evidence, support levels, mastery, rewards, XP and stars never read it, and no response echoes
  it. An unknown value (`FALL`, `RECOVERED`, lower case, blank, null) is a 400 and records
  nothing.
- Falls, recoveries and respawns are presentation events (`PlayerRecovered`), not in the v1
  contract, so a claim of one is invalid. `jump.*` and `course.*` claims are `DEFERRED` or
  `INFORMATIONAL`. Only the graded paths write `SkillEvidence`
  (`education/services.py`, `progression/stories.py`); a structural test fails on a new writer.
- Tests: `lai/apps/game_sessions/tests/test_gameplay_submissions.py`. Identical play by the panel
  UI and by a client sending every commit method records the same attempts, evidence and support
  levels, world changes, items, rules and scoring facts. The engine tests (a fall past a stone, a
  carried arrival, a respawn and an early step-off produce no commit) are LAI 04's (ER-01), and
  the puzzle layer tests (commits build the same submission as `ACTION`) are LAI 01's.

### 2.5 Platforming setting (TR2-06, #135; ADR-077, Proposed)

Owner decision O-3 (2026-11-28): Relaxed, Standard and Challenge; default Standard for every
child; independent of age band and mastery; the parent controls the persistent setting.

- Storage: `game_sessions.ChildGameplaySettings` (`platforming`, `easiest_allowed`), one row per
  child, deleted with the child. No row means Standard, with Relaxed allowed for a visit.
- Parent API: `GET|PATCH /api/v1/children/<id>/gameplay-settings/` returns
  `{platforming, easiestAllowed, saved}`. No token is 401; another family's or an unknown child is
  404. The game runtime cookie and a child session (ADR-075, not on its allowlist) get 401. Unknown
  fields or values, an empty body, and an `easiestAllowed` harder than `platforming` are 400 and
  nothing is saved.
- The engine reads `platforming: {setting, easiestAllowed}` from the region bootstrap
  (`GET children/<id>/regions/<region>/`), read-only. An older server sends none, and the client
  reads that as Standard with Relaxed allowed (`react/src/api/play/parse.ts`).
- The child's "make jumps easier" choice is for the current visit only, between `easiestAllowed`
  and the setting, and is never saved.
- What it never changes: grading, evidence, support levels, mastery, stars, rewards and the
  ledger. Tests: `lai/apps/game_sessions/tests/test_gameplay_settings.py`.

## 3. Progression rules

| Situation | What happens |
|---|---|
| Successful first try, no hints | Evidence CORRECT, support 0 (independent); world change; reward rule once; `PUZZLE_SOLVED` once |
| Incorrect attempt | Evidence INCORRECT (exposure only, never a penalty); `TRY_AGAIN`; nothing debited; hints offered after `hintAfterAttempts` |
| Hint-assisted completion | Evidence CORRECT with support = hints opened (at least 1 after an earlier wrong answer this visit); same world change, reward and XP as a first try |
| Retries | Each attempt is evidence; the reward and `PUZZLE_SOLVED` key exist once |
| Age-band difficulty | Parameters per band (Sprouts picture and symbol based); the session pins the version |
| Skill mastery | Independent successes only (3 for PROFICIENT, 5 with a streak of 3 for MASTERED); `MASTERY_MILESTONE` pays once per level |
| Adventure completion | Quest and realm collectors, proven keys only (`realms.proven_change_keys`) |
| Checkpoints | `requiresChangeKeys` stage order and the resumed REGION session; `course.checkpoint.reached` stays informational |
| Replay | Practice: graded feedback, nothing recorded (`practice: true`, `skillPracticed: null`) |
| Duplicate rewards | Ledger idempotency keys, one `GrantedRule` per rule, `already_solved` |

Nothing punishes a mistake. Stars measure goals done, never speed, hints, attempts or falls
(`rules.stars_for`).

## 4. Compatibility with existing players

- **Puzzles that open chests.** LAI 01's seed lets a puzzle record a chest's existing
  `world_change_key`.
  - A child who opened the chest before keeps the chest, its `LEARNING_CHALLENGE` award and the
    reward-rule grant. The puzzle reads as solved (its key exists) and records nothing new.
  - A new child earns `PUZZLE_SOLVED` and the same reward rule instead.
  - Neither child is paid twice: the keys differ by source, and `GrantedRule` is unique per child
    and rule.
- **Stars.** A chest covered by a puzzle and that puzzle are **one** star goal, met either way.
  - Before this change the two counted separately, so nobody could reach full stars.
  - Stars already in the ledger are never removed. Recounting can only add stars.
- **Trust.** `PUZZLE_SOLVED` for `CHOOSE_ANSWER` and `ORDER_SEQUENCE` now reads as GRADED
  (they always were server-graded).
  - Trust is not part of an idempotency key, and no shipped rule requires GRADED, so no award
    changes.
- **Existing rows.**
  - `PuzzleAttempt.hints_used` is null for every row before #102, read as no hints: the same
    support level as before.
  - Chest `ChallengeAttempt`s, pickups, quests, world changes and ledger keys are untouched.
- **Migrations.**
  - `game_sessions/0008_puzzle_attempt_hints_used` adds a nullable column.
  - `regions/0010_interactive_learning_kinds` widens the `AreaPuzzle.kind` choices and check
    constraint.
  - No data migration and no backfill.
- **Client compatibility.**
  - `hintsUsed` is optional both ways.
  - `skillPracticed` is absent from older servers and reads as null.
  - A new kind loads but does not render until its scene exists.

### 4.1 Doubloons (TR2-06, #135; owner decision O-5)

- A doubloon is a pickup placement with `pickup_category = "DOUBLOON"`
  (`regions/0011_doubloon_pickups`): its own `pickup_change_key`, and no `pickup_reward_rule`. The
  model's `clean` and a database constraint enforce both.
- Picking one up goes through the existing play API (`collect_pickup`). It records its key once,
  grants no item and no rule, and a repeat records nothing.
- Scoring never sees it as a pickup. `collectors._pickup_regions` skips doubloons, so there is
  no `PICKUP_COLLECTED` fact and no COINS under any pickup rule. `collectors._goals` leaves them
  out, so they are never star goals and adding doubloons to an Area never lowers its stars.
- The region bootstrap serves `doubloons: {found, total}` for the Area (one course is one Area,
  O-1) and marks each object with `doubloon`. A child's count is their own and never resets.
- A doubloon key is a region play key, so the generic `POST world-changes/` refuses it (#141).
  Doubloon placements must not ship before #141 is on `main`.
- Tests: `lai/apps/scoring/tests/test_doubloons.py`.

### 4.2 The same keepsake from a second rule (owner decision O-8)

Snappy's chest in Crocodile Creek (`reward-crocodile-creek-chest`, LAI 01) grants the existing
Palm Grove Pearl, which the Grove chest (`reward-treasure-cove-grove-chest`) also grants.

- `InventoryItem` is unique per child and item, so the Pearl is never owned twice.
- `GrantedRule` is unique per child and rule, so replaying either chest grants nothing.
- **Scoring:** `collectors.granted_rules` yields no `REWARD_RULE_GRANTED` fact for a grant whose
  items were all already owned through another rule. So no policy, including one that pays per
  rule grant, pays twice for the Pearl. The development policy has no rule for
  `REWARD_RULE_GRANTED`, so nothing was paid before either. The creek's own new accomplishments
  (its puzzles, its Area's stars) are new facts and pay as any puzzle does.
- Ledger rows are append-only. Dropping a fact never removes an award, so history is unchanged.
- Tests: the O-8 cases in `test_doubloons.py`. Without the collector change, 3 of them fail.

### 4.3 Phase 3: a course that replaces a cove stage (compatibility rule)

When a Treasure Rush 2.0 course replaces one of the cove's five stages (learning design section
7), a child who solved the old stage must see the course as completed, may replay it, and
receives nothing twice. The rule, for LAI 01's course seed and its review:

1. **The stage's world change key carries over.** The course records the replaced stage's key
   (for example `TREASURE_COVE_GROVE_CHEST_OPENED`) when it is completed, through its final
   puzzle or its chest. Then the old quest objectives, the next stage's `requiresChangeKeys` and
   chest requirements, and the Great Storybook keep working unchanged, and a child who has the key
   sees the course completed.
2. **No two puzzles share a key** (`AreaPuzzle.world_change_key` is unique). So the stage's old
   `AreaPuzzle` row is either moved to the course's Area, keeping its id, key and attempts, or
   retired and its key given to the course's final puzzle in the same reviewed migration.
   Either way exactly one puzzle records the key, and `puzzle_is_solved` reads it as solved for a
   child who already has it.
3. **Replay is practice.** A child with the key replays the course's choose and order puzzles
   with `practice: true` (graded, nothing recorded). The other puzzles of the course may record
   their own new keys and `PUZZLE_SOLVED` once, like any new puzzle.
4. **Rewards are once.** The course chest reuses the stage's reward rule, or a new rule granting
   the same keepsake (4.2). `GrantedRule` and `InventoryItem` make either once, and 4.2 makes the
   scoring fact once.
5. **History is never rewritten.** No world change, item, `GrantedRule`, attempt, evidence row or
   ledger row is changed or deleted. Moving objectives to a new course completion key needs a
   data migration, reviewed under the Django migration roadmap gates (learning design section
   7). Until then, objectives stay on the stage keys.
6. **Tests, with the Phase 3 PR:** a child who solved the old stage sees the course completed and
   is granted nothing on replay. A new child completes the course once and records the stage key.
   The next stage unlocks for both.

## 5. Shared HUD (LAI 04, GE-101)

- The child sees compact, transient feedback: a one-line toast (`showToast`) and the puzzle
  panel's own result step.
- The solve response carries `skillPracticed` for that step.
- Stars per area come from `GET children/{id}/scoring/` (`adventures[].stars`, `maxStars`) and
  new stars from `.../scoring/awards/`. Both are economy-gated (`enabled: false` until the owner
  approves the economy).
- The HUD fetches stars after the solve completes. When the summary says `enabled: false`
  there is no star UI at all, never "0 stars". This is LAI 04's GE-101 contract,
  `docs/engineering/game-engine/gameplay-ui-contract.md` section 4.
- XP and support level are not shown to the child. Support level is a parent view.

## 6. Parent reporting

| A parent sees | Source | Never includes |
|---|---|---|
| Adventures completed | sessions, quests, the dashboard's "Recent adventures" | coins |
| Skills practised | `SkillProgress.exposure_count`, `progress.practice` | coins, jumps, pickups, movement without a named concept |
| Demonstrated mastery | `recentLevel` PROFICIENT or MASTERED (independent successes) | supported successes alone, coins |
| Needs more practice | `errorPattern` NEEDS_SUPPORT or STALLED ("Focus areas to consider") | a single mistake |

Coins are a reward currency in the scoring summary only. They never create evidence and never
appear as mastery.
`apps/scoring/tests/test_interactive_learning.py::test_a_parent_can_tell_adventures_practice_mastery_and_needs_practice_apart`
pins this.

## 7. Skill mapping for Treasure Rush

These are LAI 01's chosen objectives. All are catalog codes, so `puzzle_skill_report --strict` is
clean for them:

| Stage | Mechanic | Objectives |
|---|---|---|
| Pirate Landing | waymarker route (`CHOOSE_ANSWER` `PATHS`, later `NAVIGATE_ROUTE`) | `observation`, `position-and-direction` (compass clues), `following-instructions` (elimination), `reading-comprehension` |
| Crocodile Creek | stepping stones in number or pattern order | `counting-sets`, `comparing-and-ordering-numbers`, `patterns` |
| Supply Dock | cargo crates (later `SORT_ITEMS`, `SHARE_ITEMS`) | `counting-sets`, `equal-sharing`, `addition-within-ten`, later `classification` |
| Forgotten Cave | rune order from symbols or a riddle | `observation`, `reading-comprehension`, `patterns` |
| Finale | torches in journey order | `sequencing` |

**Position and direction (owner-approved 2026-11-27).** `position-and-direction`, "Using
directions and positions on a map", is in the catalog (numeracy, next to `shapes-and-geometry`).
A grid route of N, E, S and W moves around obstacles is spatial reasoning, so `NAVIGATE_ROUTE`
names it. The cove map's compass variants name it too (Pathfinder p2; Explorer e1, e2 and e4).
Landmark matching stays `observation`, and "not by the sand, not by the stones" (p3) stays
`following-instructions`. The objective reaches Django through the content export and
`manage.py load_content`, like every catalog objective, so an environment that has not loaded
the new export logs a solve under it as an unmapped code rather than recording evidence.
