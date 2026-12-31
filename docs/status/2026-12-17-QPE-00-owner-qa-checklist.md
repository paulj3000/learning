# QPE-00 Owner QA Acceptance Checklist

**Ticket:** QPE-16  
**Version:** Phase 2  
**Date:** 2026-12-17  
**Agent:** Claude-01  

## Instructions

Test in the development environment. For each item record: **Pass** / **Fail** / **Skip** (with reason).  
Blockers on NGE engines are pre-marked BLOCKED; mark them when their dependencies land.

---

## Section 1: Quest Lifecycle

| # | Item | Expected Result | Status |
|---|---|---|---|
| 1.1 | New child profile has no active quests | `GET children/{id}/quest-journal/` returns `journal: []` | |
| 1.2 | Available quest can be started | POST `quests/{slug}/accept/` returns ACTIVE progress | |
| 1.3 | Starting already-active quest is idempotent | Second accept returns existing progress, `created: false` | |
| 1.4 | Completing all objectives transitions quest to COMPLETED | QuestProgress.status = COMPLETED; completed_at set | |
| 1.5 | COMPLETED quest is not re-startable unless `repeatable: true` | Second accept rejected with 409 / QuestUnavailable | |
| 1.6 | REPEATABLE completed quest shows as REPEATABLE in journal | availability = "REPEATABLE" | |
| 1.7 | LOCKED quest (prereq not met) is absent from journal | Not returned in GET quest-journal | |

---

## Section 2: Objective Evaluation

| # | Item | Expected Result | Status |
|---|---|---|---|
| 2.1 | Completing an objective records it in `completed_objective_ids` | Objective ID in array after refresh | |
| 2.2 | Duplicate objective completion event does not double-count | Same ID appears once in array | |
| 2.3 | Client cannot directly declare a quest complete | Server PUT validates; fabricated COMPLETED state rejected | |
| 2.4 | Completed objectives only grow (never shrink) | Array append-only on every refresh | |
| 2.5 | Quest advances to next stage when stage objectives complete | `current_stage_id` advances; `completed_stage_ids` grows | |

---

## Section 3: Prerequisite Graph

| # | Item | Expected Result | Status |
|---|---|---|---|
| 3.1 | Quest with unmet prerequisite is LOCKED | get_quest_availability returns LOCKED | |
| 3.2 | Quest becomes AVAILABLE when prerequisite completed | Availability transitions after prerequisite quest COMPLETED | |
| 3.3 | North Pole chain: np-q02 locked until np-q01 complete | np-q02 not in journal until np-q01 finished | |
| 3.4 | Firepeak Heart locked until volcano quest complete | "the-heart-of-firepeak" not available until "the-volcano-awakens" COMPLETED | |
| 3.5 | Circular dependency detection reports error | `validate_prerequisite_graph` returns valid=False for cycle | |

---

## Section 4: Realm Progression

| # | Realm | Quest | Check | Status |
|---|---|---|---|---|
| 4.1 | Pirate Builder Bay | `pips-missing-treasure` | Quest available on first visit; completes correctly | |
| 4.2 | Pirate Builder Bay | `treasure-rush-cove` (legacy) | Existing progress preserved; not reset | |
| 4.3 | Pirates Leap | `pirates-leap` | Quest available; world change keys recorded on completion | |
| 4.4 | Firepeak | `the-volcano-awakens` | Quest available without prerequisites; completes correctly | |
| 4.5 | Firepeak Heart | `the-heart-of-firepeak` | Locked until 4.4 complete; unlocks after | |
| 4.6 | North Pole | `np-q01-welcome` | Entry quest available; completes correctly | |
| 4.7 | North Pole | `np-q02` through `np-q09` | Each subsequent quest locked until prior is complete | |
| 4.8 | Storykeeper's Castle | (story-based) | Story progression and room discoveries unaffected by QPE | |
| 4.9 | Bolt's Workshop | (unlock-key) | ROBOT_RESCUE_COMPLETE key still gates 3D Area entry | |
| 4.10 | Crocodile Creek | (puzzle-based) | Puzzle completion and chest keys still work | |

---

## Section 5: Quest Journal (QPE-12)

| # | Item | Expected Result | Status |
|---|---|---|---|
| 5.1 | GET `/api/children/{id}/quest-journal/` returns HTTP 200 | Response contains `journal` array | |
| 5.2 | Active quests appear in journal with `availability: "ACTIVE"` | Active section populated | |
| 5.3 | Available quests appear with `availability: "AVAILABLE"` | Available section populated | |
| 5.4 | Completed quests appear with `availability: "COMPLETED"` | Completed section populated | |
| 5.5 | LOCKED quests are absent from journal | Not present in response | |
| 5.6 | Current stage title is correct | Matches current_stage_id from authored quest source | |
| 5.7 | completedObjectiveIds are correct | Match the QuestProgress row | |
| 5.8 | Live `/island/<childId>/quests` page renders with its sections (the unmounted Phase 2 components were retired; see the NGE integration plan) | Active / Available / Completed sections visible | |
| 5.9 | Sprouts age band: simpler view (no summary, no objectives) | Summary and objective list hidden for SPROUT | |
| 5.10 | Pathfinders/Explorers: full detail shown | Summary and objectives visible | |
| 5.11 | Action buttons are accessible (not divs) | Tab-navigable, aria-label present | |
| 5.12 | Progress bar shows stage progress | Filled correctly for active quests | |

---

## Section 6: Player Data Preservation (QPE-10)

| # | Item | Expected Result | Status |
|---|---|---|---|
| 6.1 | Existing ACTIVE quests remain ACTIVE after QPE deployed | No progress reset | |
| 6.2 | Existing COMPLETED quests remain COMPLETED | completed_at unchanged | |
| 6.3 | Existing completed_stage_ids preserved | Array unchanged | |
| 6.4 | Existing completed_objective_ids preserved | Array unchanged | |
| 6.5 | Existing earned rewards are not affected | AwardLedgerEntry rows intact | |
| 6.6 | Existing WorldChange records are not affected | WorldChange rows intact | |

---

## Section 7: Security and Isolation

| # | Item | Expected Result | Status |
|---|---|---|---|
| 7.1 | Child A's journal is not visible to Child B | 403 or empty response for different child | |
| 7.2 | Parent A cannot access Child B (from Parent B's account) | 403 Forbidden | |
| 7.3 | Unauthenticated GET quest-journal returns 401 | HTTP 401 | |
| 7.4 | Unauthenticated POST quest accept returns 401 | HTTP 401 | |
| 7.5 | Client-fabricated COMPLETED status rejected | Save rejected with error | |

---

## Section 8: Cross-Realm Progression (QPE-13)

| # | Item | Expected Result | Status |
|---|---|---|---|
| 8.1 | `get_cross_realm_quest_state` returns consolidated state | child_id, quest_availabilities, active_chain_ids present | |
| 8.2 | North Pole chain appears in active_chain_ids when in progress | "north-pole-main" in active_chain_ids | |
| 8.3 | next_suggested_quest_slug is an ACTIVE quest if one exists | Returns current active quest slug | |
| 8.4 | next_suggested_quest_slug is AVAILABLE quest if no ACTIVE | Returns first available quest when none active | |

---

## Section 9: Next-Generation Engine Integration (QPE-08)

| # | Engine | ADR | Status |
|---|---|---|---|
| 9.1 | Adaptive Learning Engine (ALE) | ADR-086 | BLOCKED — ADR-086 pending |
| 9.2 | World State and Checkpoint Engine (WSE) | ADR-087 | BLOCKED — ADR-087 pending |
| 9.3 | Educational Mechanics Library (EML) | ADR-088 | BLOCKED — ADR-088 pending |
| 9.4 | Dynamic Adventure Director (DAD) | ADR-089 | BLOCKED — ADR-089 pending |
| 9.5 | NGE layering and feature flags | ADR-090 | BLOCKED — ADR-090 pending |

---

## Section 10: Regression

| # | Item | Expected Result | Status |
|---|---|---|---|
| 10.1 | Existing quest API endpoints unchanged | GET/PUT children/{id}/quests/ still work | |
| 10.2 | Existing quest accept endpoint unchanged | POST quests/{slug}/accept/ still works | |
| 10.3 | Existing scoring tests pass | No regressions in apps.scoring | |
| 10.4 | Existing progression tests pass | No regressions in apps.progression | |

---

## Section 11: Runtime Integration Verification (Phase 3)

For each realm, verify that completing an adventure in that realm writes quest progress
through a server-authoritative path (either `save_quest_state` proven-claim path or the
new `POST .../objectives/{id}/complete/` QPE endpoint).

| # | Item | Expected Result | Status |
|---|---|---|---|
| 11.1 | Welcome Harbor bridge repair | WorldChange key recorded; `build_context()` reflects it | |
| 11.2 | Treasure Rush chest objectives | QuestProgress updated via `save_quest_state` | |
| 11.3 | Storykeeper's Castle story | StoryArtifact saved; discovery_ids in WorldState | |
| 11.4 | Firepeak zone objectives | QuestProgress updated; `the-volcano-awakens` completable | |
| 11.5 | Firepeak Heart | Prerequisite check blocks entry until Firepeak done | |
| 11.6 | North Pole quest chain | np-q01 → np-q09 sequential progression respected | |
| 11.7 | Bolt's Workshop unlock | `ROBOT_RESCUE_COMPLETE` key gates 3D Area entry | |
| 11.8 | New QPE endpoint: `POST .../complete/` | Returns 200 with objective result JSON | |
| 11.9 | Duplicate POST to `complete/` | Returns same result without duplicating progress | |

## Section 12: DB Regression Tests (CI gate)

| # | Item | Expected Result | Status |
|---|---|---|---|
| 12.1 | `python3 scripts/ci/aws_ci.py run` on branch | EC2 CI gate passes (MERGE-OK) for `lai/apps/quests/tests/` | |
| 12.2 | No new test failures vs main baseline | Test delta shows only QPE additions, no regressions | |
| 12.3 | `test_qpe_db_regression.py` all pass with DB | 8 DB-backed tests pass with PostgreSQL | |
| 12.4 | UniqueConstraint test: duplicate progress rejected | IntegrityError raised | |
| 12.5 | CheckConstraint: COMPLETED without completed_at rejected | IntegrityError raised | |
| 12.6 | Child isolation: Child A cannot see Child B's progress | Queryset returns None for wrong child | |

---

## Acceptance threshold

QPE-00 may proceed to Owner QA with:
- All of Sections 1-8, 10, 11 passed or documented as N/A
- Section 9 items BLOCKED (documented; accepted as dependency on NGE)
- Section 12 passed via EC2 CI gate
- No P0 regressions in existing realm progression

**Current phase:** Integration Pending (QPE-08 blocked on NGE)  
**QPE status:** Realm Migration In Progress → pending DB regression CI run and Owner QA schedule
