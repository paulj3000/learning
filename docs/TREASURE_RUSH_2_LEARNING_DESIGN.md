# Treasure Rush 2.0: learning design and gameplay-based assessment

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented. LAI 06 specifies and implements the contract (#135).
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-005, ADR-011, ADR-013, ADR-020, ADR-051, ADR-053 (existing). Phase 1 needs a new ADR for gameplay submissions and one for platforming settings (numbers reserved on `main` first; see the implementation plan)
- **Related tickets:** Trello #292 (TR2-06), #113 (LAI-JMP-05), #258 / GitHub #102; PRs #111 (merged), #114, #127
- **Canonical sources:** [scoring standard](adventures/scoring-standard.md); [educational content standard](adventures/educational-content-standard.md); [docs/scoring/INTERACTIVE_LEARNING.md](scoring/INTERACTIVE_LEARNING.md); [regions/PUZZLE_SKILL_MAPPING.md](regions/PUZZLE_SKILL_MAPPING.md)

## 1. What exists on `main` (f748db2d)

| Capability | Where | Status |
|---|---|---|
| Ten 3D Area puzzle kinds, server-graded, per-band variants (1 to 8), hints (0 to 4), `hintAfterAttempts` | `lai/apps/regions/puzzles.py` (`RULES`, `grade()`), `models.PuzzleKind` | COMPLETE |
| Solve API `POST .../puzzles/<id>/solve/` with `{submission, hintsUsed?}`; locks by `requiresChangeKeys`; grading pinned to the session's revision | `game_sessions/play.py:710 solve_puzzle`, `play_views.PuzzleSolveView` | COMPLETE |
| `hintsUsed` stored on `PuzzleAttempt.hints_used`, affects support level | Migration `game_sessions/0008` (#111) | COMPLETE; client sending it is PR #127 (open); the event field is PR #114 (open) |
| One `SkillEvidence` per attempt, right or wrong; support level from hints and earlier wrong tries | `education/services.py:116 record_puzzle_evidence` | COMPLETE |
| Mastery from evidence counters | `education/mastery.py` | COMPLETE (thresholds provisional) |
| Practice again: a solved quiz kind is graded with `practice: true`, records nothing | `play.py:707 PRACTICE_KINDS` | COMPLETE |
| Rewards once per child (`GrantedRule`), items once (`InventoryItem`) | `inventory/services.py:18` | COMPLETE |
| World changes once per child and Place (`WorldChange`) | `progression/services.py:11` | COMPLETE |
| Pickups recorded once (`collect_pickup`, 201 then 200) | `play.py:476` | COMPLETE |
| Scoring ledger (XP, learning points, coins, stars), append-only, idempotent; `jump.*` and `course.*` events never evidence | `lai/apps/scoring/` (#111) | COMPLETE |
| Child-scoped authorization, 401 and cross-family 404 tests | `runtime_auth.py`, `test_play_api.py`, `test_tenant_isolation.py` | COMPLETE |
| Motor assist per age band (coyote, buffer, guided steering) | `game/src/sdk/profiles.ts` | PARTIAL (client, by band only) |
| A per-child platforming setting | not found (`ChildProfile` has `age_band`, `reading_mode`, `ai_enabled`) | NOT STARTED |
| Distinguishing a motor error from a wrong answer | not possible on the server: every graded submission is evidence | NOT STARTED (the client must not submit; section 3) |

## 2. The principle

> Only a **deliberate learning action** is graded. Movement is never graded.

A child who misses a stone, falls in the creek, is bumped by a log or slips off a pad has made a
movement event. It must never become an incorrect answer, never raise support levels, never cost a
hint and never be shown as a mistake.

## 3. The gameplay submission contract (proposed)

### 3.1 Learning targets and commits

A **learning target** is an entity that a puzzle's entity map names (`optionEntities`,
`itemEntities`, `binEntities`, `containerEntities`): a stone, a pad, a bell, a hold, a plate. The
client turns gameplay into a **commit** on a target only in these ways:

| Commit method | When it counts | When it does not |
|---|---|---|
| `LAND` | The child lands on the target from a jump or a step and stays grounded on it for the commit time (Relaxed 0.8 s, Standard 0.5 s, Challenge 0.4 s) | Brushing it mid-air; landing and leaving before the commit time; being carried onto it by a platform; respawning onto it; falling past it |
| `BOUNCE` | A launch from the target's bounce pad | A fall onto it that is cancelled by recovery |
| `BUMP` | A head bump on the target from below | Hitting it from the side or above |
| `CARRY` | Dropping a carried object inside the target's deposit zone | Dropping it outside; the object falling in by itself |
| `PRESS` | Standing on a plate target until it latches | A plate pressed by a pushed object, if the puzzle says so |
| `ACTION` | Pressing the action button while focused on the target (the accessible route, available for every target) | |

The engine emits a typed event for each candidate commit; the puzzle layer (React, LAI 01) decides
what it means for the open puzzle; only a full submission reaches Django. The engine never decides
correctness (ADR-020).

### 3.2 From commits to a submission

| Puzzle kind | Submission (unchanged) | How commits build it |
|---|---|---|
| `ORDER_SEQUENCE` | `{variantId, order}` | Each commit appends the target's option id; the submission is sent when `order` reaches the variant's length; an "Undo" action and stepping back onto the start post clear the last one |
| `CHOOSE_ANSWER` | `{variantId, choice}` | One commit is the choice |
| `SORT_ITEMS` | `{variantId, placements}` | Each `CARRY` into a bin records one placement; "Done" (a bell or a plate) submits |
| `SHARE_ITEMS` | `{variantId, counts}` | `CARRY` into containers increments counts; "Done" submits |
| `NAVIGATE_ROUTE` | `{variantId, moves}` | Walking between marked tiles records moves; reaching the goal tile submits |

No grader changes. The puzzle kinds and their schemas stay exactly as #111 defined them.

### 3.3 Server-side safeguards (proposed for LAI 06)

1. A submission from a gameplay commit carries `commitMethod` (one of the methods above) as
   metadata for analytics only; it never changes grading.
2. The server never grades a partial sequence and never infers an answer from a fall or a timeout
   (it receives neither).
3. `jump.*`, `course.*` and `PlayerRecovered` remain informational and are never evidence (already
   true in `scoring/engine_events.py`).
4. Evidence for gameplay submissions uses today's support levels. A wrong commit that the child
   immediately undoes is never sent, so it is never evidence.

### 3.4 Tests that must exist (Phase 1)

- Engine: a fall past a stone, a carried arrival, a respawn onto a stone and an early step-off
  produce no commit; a dwell does.
- Puzzle layer: commits build the same submission as `ACTION` presses.
- Django: identical submissions grade identically whatever `commitMethod`; recovery and course
  events create no evidence.

## 4. Two independent difficulty dials

| | Learning band | Platforming setting (proposed) |
|---|---|---|
| Values | Sprouts, Pathfinders, Explorers | Relaxed, Standard, Challenge |
| Set by | The parent profile (existing) | **The parent controls the persistent setting** (O-3). Proposed for evaluation: the parent also sets an allowed range, and the child may pick an easier setting within it for the current visit only. A visit choice is never saved and never goes outside the parent's range |
| Stored | `ChildProfile.age_band` | Proposed: a small `ChildGameplaySettings` record (like `ChildAudioSettings`), parent-owned, deny-by-default; the same record can hold the camera preference (LAI-JMP-01d) |
| Changes | Variant numbers, symbols, reading, steps | Gaps, platform speeds, coyote and buffer windows, commit time, which optional routes show |
| Applied by | Django (variants per band) | The engine (`platformingBySetting` alongside the existing `platformingByBand`) |
| Recorded in evidence | Yes (band) | No: the platforming setting never affects learning evidence or mastery |

**Default: Standard for every child** (owner, O-3). A parent can choose any combination, and
neither dial reads the other. An easier platforming setting never reduces educational achievement:
evidence, support levels, mastery, stars and rewards are computed exactly as on Standard.

## 5. Collectibles and rewards

| Item | Model | Grant | Notes for LAI 06 |
|---|---|---|---|
| Doubloons (about 20 per course) | One `WorldObjectPlacement` pickup each, with its own `pickup_change_key` (the North Pole 34-bell pattern) | No item, no reward rule: the world change is the record | The dev scoring policy pays 10 COINS per COLLECTIBLE pickup and counts pickups as star goals. Doubloons must do neither: exclude them by a pickup category or a policy rule. Show "found 14 of 20" per course only |
| Rare gems | Pickup with an existing or new KEEPSAKE item | `pickup_reward_rule`, once | New items need catalog content and owner approval of names |
| Course chests | Existing keepsake identities (O-8): Crocodile Creek keeps the Palm Grove Pearl | Once per rule (`GrantedRule`); the item once per child (`InventoryItem`) | A child who already owns the keepsake gets nothing new; LAI 06 confirms the scoring ledger awards nothing twice for the course's own rule; replay grants nothing |
| Course completion | A new world change key per course | Once | Quest objectives can be moved to it in Phase 3 with a compatibility rule |
| Power-ups | Client state only, zone-scoped | Nothing persisted | A power-up is never an item and never purchasable |

## 6. Replay

- A solved interaction can be practised again (`practice: true`), with new variants; nothing is
  granted twice.
- Doubloons already found stay found and show as collected; the course counter never resets.
- Courses may be replayed in any order once unlocked.

## 7. Save compatibility and migration

- No existing world change, item, `GrantedRule`, attempt, evidence or ledger row is changed or
  deleted.
- Phase 2 (the slice) is a new Place: it adds rows only.
- Phase 3 (a course replacing a cove stage): LAI 06 writes a compatibility rule so that a child who
  solved the old stage sees the course as completed, can still replay it, and receives nothing
  twice. A data migration is needed only if quest objectives move; it is reviewed under the Django
  migration roadmap gates.

## 8. Parent dashboard

Skills practised through gameplay appear in the existing dashboard by skill, exactly as puzzle
evidence does today. The platforming setting, falls, recoveries and doubloon counts are not
learning data and are not shown as learning. Optionally (owner decision) the dashboard may show
"courses completed" from existing world changes.

## 9. Open risk found during the audit (to verify)

`lai/apps/progression/protected_changes.py` protects quest, story, discovery, storybook and castle
keys. The audit could not confirm whether the cove's chest, puzzle and pickup keys are covered (Pip's
quest objectives name the chest keys, which may make them protected). If they are not, the generic
`POST world-changes/` might let a client record a chest or doubloon key without playing. **This is
unverified.** LAI 06 should add a test before 2.0 adds many new pickup keys.

## 10. Educational objectives by course

All codes exist in the catalog on `main` (33 objectives since #124, `learningObjectives.ts`).

| Course | Objectives |
|---|---|
| The Stolen Map | `shapes-and-geometry`, `sequencing`, `position-and-direction`, `observation`, `reading-comprehension` (Explorers) |
| Crocodile Creek | `counting-sets`, `comparing-and-ordering-numbers`, `patterns`, `multiplication-facts` |
| Shipwreck Run | `addition-within-ten`, `subtraction-within-ten`, `multiplication-facts`, `equal-sharing`, `halves-and-fractions`, `classification`, `measurement` |
| Temple Trials | `shapes-and-geometry`, `symmetry`, `patterns`, `sequencing`, `observation` |
| Sunstone Cavern | `patterns`, `sequencing`, `cause-and-effect` |

Every course variant is checked with `puzzle_skill_report --strict` (0 unmapped) before
publication, as the cove's stages are today.
