# Gameplay-based assessment: the reusable contract for redesigned realms

- **Status:** Proposed by LAI 06 (Scoring and Progression), 2026-12-01. Every rule here is
  already enforced on `main` `d17b530f` unless it is marked **Decision** (LAI 06's answer to a
  realm design question, for the owner to confirm) or **Not built**. Nothing here is
  owner-accepted.
- **Applies to:** Treasure Rush 2.0 (the reference), Storykeeper Castle 2.0 (#171, #175),
  Firepeak 2.0 (#179, PR #182), North Pole 2.0 (#168, PR #170), and any later realm.
- **Related:** ADR-033, ADR-076 and ADR-077 (both Proposed), owner decisions O-3, O-5 and O-8;
  [INTERACTIVE_LEARNING.md](INTERACTIVE_LEARNING.md) (sections 2 to 4 and 6 are the detailed
  specification; this file does not repeat them); [TR2_CROCODILE_CREEK_LEARNING_MATRIX.md](TR2_CROCODILE_CREEK_LEARNING_MATRIX.md)
  (the creek, proved by test); [REALM_2_LEARNING_DEPENDENCY_MATRIX.md](REALM_2_LEARNING_DEPENDENCY_MATRIX.md)
  (Castle, Firepeak and North Pole).

A realm designer reads this before writing a learning design. If a realm needs something this
contract does not give, ask LAI 06 (through LAI 05) before designing around it. A new puzzle kind,
a new grader, a new evidence model, a currency or a second progress store is out of scope without
an ADR (ADR-033).

## 1. What every gameplay event is

| Gameplay event | What the server records | Skill evidence | Reward |
|---|---|---|---|
| A **deliberate commit** on a learning target (`LAND`, `BOUNCE`, `BUMP`, `CARRY`, `PRESS`, `ACTION`) that completes a submission | `PuzzleAttempt`, `SkillEvidence` for the variant's objective, `SkillProgress` | Yes: from the graded answer, never from the movement | First correct solve: its world change and reward rule, once each |
| A partial sequence, an undo, a reset | Nothing (the order is client state) | Never | Never |
| A missed jump, a fall, water or lava recovery, a knockback, a mid-air touch | Nothing | Never | Never |
| A replay of a solved puzzle | Nothing (graded for feedback only, `practice: true`) | Never | Never |
| An exploration collectible (Doubloons; Lost Letters, Ember Samples, gift bows) | One `WorldChange` per collectible, once | Never | Never: no item, no rule, no coins, never a star goal |
| A discovery zone (a secret cavern, a high nest, a bonus area) | Nothing today (engine message only) | Never | Never |
| A breakable (crate), an ability pickup (the Bouncing Coconut), a mover (rolling logs) | Nothing (engine state, zone-scoped) | Never | Never |
| A course or chapter chest | The chest's world change (the course completion record) and its reward rule, once | Only if the chest is itself a graded puzzle | Once per child |
| The platforming setting, or the child's per-visit easier choice | The parent's setting only (`ChildGameplaySettings`) | Never read by grading | Never changes a reward |

The engine emits typed events. It never grades, never awards and never calls Django directly
(CLAUDE.md section 19). The React puzzle layer builds the one submission; Django grades it with
`puzzles.grade` and is the only writer of evidence, world changes and grants.

## 2. The rules (each is enforced on `main`)

"creek:" tests are in `lai/apps/regions/tests/test_crocodile_creek_learning.py`, and
`test_doubloon_integrity.py` is in `lai/apps/scoring/tests/`; both are in PR #186 (open, not merged).
The rules themselves are enforced by code already on `main`.

| # | Rule | Enforced by | Proved by |
|---|---|---|---|
| C-1 | Only a full, deliberate submission is graded; a partial or malformed one is refused (400) and records nothing | `puzzles.grade`, `InvalidSubmission`, the solve serializer | `test_gameplay_submissions.py`; creek: `test_an_invalid_gameplay_target_is_refused_and_recorded_nowhere` |
| C-2 | `commitMethod` is analytics only: every method, and none, earns exactly the same | `solve_puzzle` stores it on the attempt and reads it nowhere | creek: `test_every_commit_method_earns_exactly_what_the_action_button_earns` |
| C-3 | Every learning target has a non-jump route (`ACTION`), with equal evidence | the realm's layout; C-2 | creek: the same test, `ACTION` and none |
| C-4 | A hint lowers only the support level; it never removes a reward or a world change | `record_puzzle_evidence` support level; `MAX_HINTS` cap | creek: `test_hints_lower_only_the_support_level` |
| C-5 | A wrong answer is exposure, never a penalty; nothing is debited | `mastery.apply_evidence`; no debit path exists | `test_interactive_learning.py` |
| C-6 | Replay of a solved puzzle records nothing (FPV-D6) | `PRACTICE_KINDS` in `solve_puzzle` | creek: `test_replay_adds_no_evidence_and_moves_no_mastery`, `test_replay_in_a_new_visit_is_still_practice` |
| C-7 | A reward rule grants once per child; an item is owned once; a world change is recorded once | `granted_rule_once`, `inventory_item_once`, `world_change_once` | creek: concurrent bell solves; `test_doubloon_integrity.py` (simultaneous pickups) |
| C-8 | Writes are atomic and serialized on the child's open session | `get_child_session(lock=True)`, `transaction.atomic`, one open REGION session per child and region | `game_sessions/tests/test_concurrency.py`; creek concurrency tests |
| C-9 | A child's records are reachable only by the owning parent (404 for another family, 401 anonymous) | `get_child_session`, child-scoped views | creek isolation tests; `test_doubloons.py` |
| C-10 | Course and chest keys cannot be written by the client | `progression/protected_changes.py` (#141) | `progression/tests/test_region_play_keys.py`; `test_doubloons.py` generic-write case |
| C-11 | Motor difficulty (the parent's platforming setting and the child's per-visit easier choice) and academic difficulty (age band, variants) are independent; neither ever reduces or marks evidence, mastery or a reward | `ChildGameplaySettings` (ADR-077) is read only by the settings API and the bootstrap, never by grading, evidence, mastery, rewards or content selection; the per-visit choice is client state that Django never receives (#187, #201), and the closed solve request refuses it (400, nothing recorded) | creek: `test_the_platforming_setting_never_changes_the_puzzles_served`, `test_an_easier_platforming_setting_earns_exactly_the_same`; `test_gameplay_settings.py`: `test_identical_play_under_relaxed_and_challenge_records_identically`, `test_only_the_settings_api_and_the_bootstrap_read_the_setting`, `test_an_answer_carrying_a_visit_choice_is_refused_and_records_nothing`, `test_after_a_refused_visit_choice_the_same_answer_earns_the_full_record` |
| C-12 | Earned rewards are never removed: no expiry, no loss on failure, no loss when content changes | no delete path for grants, items or world changes; the Phase 3 compatibility rule (INTERACTIVE_LEARNING section 4.3) | `test_progress_survives_a_session_restart`; `test_found_doubloons_survive_a_restart_and_are_not_found_twice` |
| C-13 | Exploration is never learning evidence | pickups have no evidence path | `test_exploration_is_never_learning_evidence` |
| C-14 | Every objective a puzzle names is a catalog objective | `puzzle_skill_report --strict` | creek: `test_every_creek_skill_is_a_catalog_objective` |
| C-15 | No leaderboards, streaks, timers, paid or random rewards (CLAUDE.md section 4) | no such model or rule exists | scoring standard; content review |

## 3. Decisions for every redesigned realm (LAI 06)

These answer the questions the Castle, Firepeak and North Pole designs batched to LAI 06. They
need the owner's confirmation where marked.

| # | Question | LAI 06 answer |
|---|---|---|
| D-1 | Exploration collectibles in other realms (NP2-L1, FP2-L1, Castle Q3) | **Reuse `PickupCategory.DOUBLOON`** as the one exploration-collectible category; no sibling. The stored value stays `DOUBLOON` (no data migration); the realm names it in its copy ("Lost Letters", "Ember Samples", "gift bows"). Every exclusion (no coins, never a star goal, no rule, "found N of M") is keyed on that one value, so a second category would double each exclusion site and its tests. A later rename of the enum's human label to "Exploration collectible" is cosmetic and optional. |
| D-2 | Multi-step submissions on a submit lever (NP2-L2) | The same as Treasure Rush: the puzzle layer holds the steps and sends **one** submission; nothing is sent before (C-1). |
| D-3 | Replay with fresh variants (Castle section 7 says new variants record evidence) | **The shipped rule stands: a solved puzzle replays as practice and records nothing (C-6)**, whatever the variant. A realm adds evidence by adding puzzles, not by replaying one. Changing C-6 would change mastery for every realm already shipped (Treasure Cove, Firepeak, North Pole, the creek), so it is an owner decision with an ADR, not a realm choice. The Castle design's section 7 is flagged for correction. |
| D-4 | Letter and word faces on targets (Castle CR-4) | **`label` is enough** for the letter or word face (up to 60 characters; graders compare option ids, never labels). A Sprouts word option still needs a picture: the eight `SYMBOLS` are shapes, not pictures. **Not built:** an optional presentation-only `picture` (an asset-library id) on options, validated in `puzzles.py`, never read by a grader. LAI 06 adds it with the first Castle Area, with tests. |
| D-5 | New catalog objectives (Castle CD-6, FP2-O5, NP2-O4) | One batched catalog decision for the owner (section 4). Until approved, the interim mapping in each design is used and `puzzle_skill_report --strict` stays clean. |
| D-6 | Course, wing or adventure completion (Castle Q5) | The chest or final solve's protected world change is the completion record, once (the creek pattern). Becoming a quest objective is optional and needs a compatibility rule (INTERACTIVE_LEARNING section 4.3). |
| D-7 | A per-adventure line in the parent summary (NP2-L3, Firepeak section 8) | Optional presentation from existing data (the chest key plus that Area's objectives); no new record. For the owner with "courses completed" (section 5). |
| D-8 | Discoveries (secret areas, bonus pages, Inkling notes) | Today a discovery zone is an engine message and is not persisted. A realm that needs one to persist (Castle bonus pages, the Exploring section) records it as an exploration world change through a server endpoint, never the generic client write, and never as evidence. **Not built**; no realm needs it in its first slice. |
| D-9 | Sprouts in a 2.0 Area (FP2-L2) | Per-Area band lists in the puzzle body, as today; a band with no parameters is refused (`ContentUnavailable`). The Heart's refusal of Sprouts stays. |

## 4. New catalog objectives (one batched owner decision)

| Proposed code | Realm | Interim mapping | LAI 06 view |
|---|---|---|---|
| `letter-recognition` | Castle | `classification`, `phonemic-awareness` | Recommend: a distinct early-literacy skill, Sprouts and Pathfinders |
| `letter-sounds` | Castle | `phonemic-awareness` | Recommend: phonics is not the same evidence as hearing sounds |
| `spelling` | Castle | `phonemic-awareness`, `sight-words` | Recommend (Pathfinders and Explorers) |
| `sentence-building` | Castle | `sequencing` | Recommend; fold the proposed `word-types` into it until there is enough Explorers grammar content to measure separately |
| `word-types` | Castle | `vocabulary` | Defer (see above) |
| `story-structure` | Castle | `creative-storytelling`, `sequencing` | Recommend |
| `inference` | Castle | `reading-comprehension` | Defer: keep under `reading-comprehension` |
| `data-and-graphs` | Firepeak | `comparing-and-ordering-numbers` | Owner choice; one interaction uses it |
| `materials-and-properties` | Firepeak | `earth-science` | Owner choice |
| `states-of-matter` | North Pole | `cause-and-effect` | Owner choice |
| `light-and-colour` | North Pole | `patterns` | Owner choice |

Adding an approved code is one change set by LAI 06: the catalog entry in
`react/src/features/adventures/content/learningObjectives.ts`, the content export and
`load_content`, `puzzle_skill_report --strict`, and the React "Mastery by area" grouping (which
today also omits `comparing-and-ordering-numbers`). Nothing is added before the owner approves.

## 5. Parent reporting: six things a parent must be able to tell apart

The parent dashboard must never present playtime, movement, exploration or rewards as learning,
and must never invent a metric.

| Category | What it means | Source on `main` | Shown today | Gap (owner decision, no new subsystem) |
|---|---|---|---|---|
| Adventure completion | A course, chapter or adventure finished | ADVENTURE sessions ("Recent adventures"); a course's chest world change | Adventures yes; Area courses no | "Courses completed" from chest keys (D-7) |
| Exploration | Places visited, secrets and collectibles found | "Exploring" (from the island's discovery list and world state); `doubloons` per Area | Island places yes; per-Area collectibles no | Show "found N of M" as exploration, never beside skills |
| Skill evidence | A graded answer on a named objective | `SkillProgress` exposures, independent and supported successes ("Skills practiced") | Yes | None |
| Practice | Replays, and attempts that did not yet succeed | Exposures; replays record nothing (C-6) | Exposures yes; replays no | None proposed: replay data would need a new record |
| Mastery | Independent successes reaching PROFICIENT or MASTERED | `recentLevel`; "Mastery by area" | Yes | "Mastery by area" skill list (section 4) |
| Earned rewards | Keepsakes, items, world changes | inventory, `GrantedRule`, world changes ("Creations and world changes"); the scoring panel when `LAI_SCORING_ENABLED` | Yes | None |

`apps/scoring/tests/test_interactive_learning.py::test_a_parent_can_tell_adventures_practice_mastery_and_needs_practice_apart`
pins the evidence side; the creek's `test_the_parent_sees_creek_skills_practiced_and_supported_successes` pins the creek.

## 6. Checklist for a realm's learning design

1. Every graded interaction maps to an existing puzzle kind and names a catalog objective, or an
   interim mapping (C-14, D-5).
2. Every learning target has an `ACTION` route reachable without a jump (C-3).
3. Multi-step answers send one submission (D-2); nothing is graded on a fall or a partial order.
4. Variants exist per band in the puzzle body; Sprouts get pictures, at most three choices and
   short prompts (the creek's Sprouts test is the model).
5. Hints are authored, supportive, readable aloud and free of em dashes.
6. Collectibles use the exploration category (D-1); chests use one reward rule each; world change
   keys are new and protected (C-10); nothing replaces a shipped key (C-12).
7. Replay is practice (C-6).
8. The realm's tests reuse the creek's learning suite as a template: commit-method equivalence,
   invalid targets, replay, concurrency, isolation, restarts, platforming independence and the
   parent's `skill-progress/`.
