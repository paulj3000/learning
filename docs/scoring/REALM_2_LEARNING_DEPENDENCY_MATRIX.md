# Realm 2.0 learning dependency matrices: Storykeeper Castle, Firepeak, North Pole

- **Status:** Proposed by LAI 06, 2026-12-01, against `main` `d17b530f` and the open design PRs
  #177 (Castle, draft), #182 (Firepeak) and #170 (North Pole). Design only: nothing here is
  implemented, merged or owner-accepted.
- **Contract:** [GAMEPLAY_ASSESSMENT_CONTRACT.md](GAMEPLAY_ASSESSMENT_CONTRACT.md) (rules C-1 to
  C-15, decisions D-1 to D-9). This file applies it to each realm and lists what each one needs,
  who owns it, and what is blocked.
- **Coordination:** LAI 02 (Castle), LAI 03 (Firepeak and North Pole), LAI 04 (engine), LAI 05
  (integration and batching). Questions and answers go through LAI 05.

Status words: **Ready** = on `main`, reuse as is; **Decision** = LAI 06's answer, owner to confirm;
**Not built** = needed, with its owner; **Owner** = owner decision.

## 1. Shared dependencies (every realm)

| Need | Status | Owner |
|---|---|---|
| Submission contract (commit methods, one submission, server grading) | Ready (ADR-076 Proposed) | LAI 06 |
| Puzzle kinds and graders (`CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `SORT_ITEMS`, `SHARE_ITEMS`, `NAVIGATE_ROUTE`, `PLACE_PLATFORMS`, `VALVE_SEQUENCE`) | Ready; no new kind needed by any of the three designs | LAI 06 |
| Engine commits: `LAND` (#161), `BOUNCE` and `BUMP` (#164, #166), `PRESS` and `ACTION` | `LAND` and `ACTION` on `main`; `BOUNCE`, `BUMP` open | LAI 04, LAI 01 |
| `CARRY` (ER-10) | Not built | LAI 04 |
| Platforming setting independent of learning (C-11) | Ready on the server (#150); host wiring #183 open; UI #187 unassigned | LAI 04, owner to assign #187 |
| Exploration collectibles (D-1) | Ready: reuse `PickupCategory.DOUBLOON` | LAI 06 |
| Protected chest and completion keys (C-10) | Ready: each new key prefix is added to `protected_changes.py` with its realm | LAI 06 with each realm |
| New catalog objectives (contract section 4) | Owner (one batched decision: CD-6, FP2-O5, NP2-O4) | Owner, then LAI 06 |
| Replay as practice (C-6, D-3) | Ready | LAI 06 |

## 2. Storykeeper Castle 2.0 (LAI 02; #175, SC-R13-04)

### 2.1 Skills

| Learning area | Interaction (design) | Kind, commit | Objective now (interim) | Objective if approved |
|---|---|---|---|---|
| Letter and glyph recognition | Flower Gate, Letter Leap | `CHOOSE_ANSWER` `PLATFORMS` (`PRESS`, `LAND`, `ACTION`); `ORDER_SEQUENCE` `PATH` | `classification` (Sprouts), `phonemic-awareness` | `letter-recognition` |
| Phonics (letter and sound) | Flower Gate sound variants | `CHOOSE_ANSWER` | `phonemic-awareness` | `letter-sounds` |
| Word assembly and spelling | Letter Leap | `ORDER_SEQUENCE` `PATH` (`LAND`, `ACTION`) | `phonemic-awareness`, `sight-words` | `spelling` |
| Vocabulary | Word Blocks, Word Shelves | `CHOOSE_ANSWER` `CARDS` (`BUMP`); `SORT_ITEMS` `SHELVES` (`CARRY`) | `vocabulary` | (exists) |
| Sentence construction and grammar | Sentence Bridge, Word Shelves | `ORDER_SEQUENCE` `PATH`; `SORT_ITEMS` | `sequencing`, `vocabulary` | `sentence-building` (`word-types` deferred) |
| Reading comprehension | Riddle Vault | `CHOOSE_ANSWER` | `reading-comprehension` | (exists; `inference` deferred) |
| Story sequencing and structure | The Missing Pages | `ORDER_SEQUENCE` `STORY` (`PRESS`, `ACTION`) | `sequencing`, `creative-storytelling` | `story-structure` |

### 2.2 Dependencies

| # | Need | Status | Owner |
|---|---|---|---|
| SC-1 | A Django Area for each wing (region seed, puzzles with `LITERACY` subject, band variants) | In progress: the first Area, `castle-enchanted-gardens` (four puzzles on existing kinds), is on LAI 02's local branch `feature/sc-r13-01-enchanted-gardens`, stacked on #177. LAI 06 reviewed its puzzle bodies on 2026-12-01 and approved them, with three small fixes | LAI 02 (content and layout), LAI 06 (review of puzzle bodies and skills) |
| SC-2 | Letter or word face on targets | Decision D-4: `label` (no schema change) | LAI 06 |
| SC-3 | A picture on Sprouts word options | Not built: GitHub #204 (server validator, LAI 06; rendering is frontend). Needed before the Sprouts acceptance, not the slice build | LAI 06, with SC-1 |
| SC-4 | Distractor letters in word assembly | Ready: `ORDER_SEQUENCE` grades a full permutation of the variant's items, so distractors are decoy platforms, not items (the creek's decoy stones). Content rule: no repeated letter within a spelling word, because the grader compares item ids | LAI 02 (layout) |
| SC-5 | Speakable labels (ADR-049) | Ready: labels are text; a speech line per option | LAI 02 |
| SC-6 | Lost Letters, about 20 per wing | Decision D-1: `DOUBLOON` category, "found N of 20", no coins, no star goal | LAI 06 |
| SC-7 | Story pages and wing completion keys | New protected keys per wing (C-10); Great Storybook edition 3 (CD-7) | Owner (CD-7), LAI 06 (protected keys), LAI 02 (storybook pages) |
| SC-8 | Bonus pages and Inkling notes as discoveries | Decision D-8: persisted only through a server endpoint if needed; never evidence | LAI 06 if the owner wants them listed |
| SC-9 | Replay | Decision D-3: a solved puzzle replays as practice and records nothing. The design's section 7 now matches (#177, `855afd4e`); changing C-6 would need an ADR | LAI 02 (design text), owner |
| SC-10 | Wing completion as a quest objective | Decision D-6: optional, with a compatibility rule | Owner |
| SC-11 | Existing castle progress, adventures and keepsakes untouched | Ready: new location slugs and keys only (design section 8) | LAI 02 |
| SC-12 | Parent dashboard | Skills by name once approved; academic and exploration shown apart (contract section 5) | LAI 06 |

### 2.3 Age-appropriate variants

| Band | Letters and words | Choices | Reading load |
|---|---|---|---|
| Sprouts (3 to 4) | Letter shapes, first sounds, pictures (SC-3) | At most 3 | Narrated, picture first; prompts as short as the creek's |
| Pathfinders (5 to 6) | CVC words, sight words, 3 to 4 word sentences | 3 to 4 | Short narrated text |
| Explorers (7 to 8) | Spelling patterns, capitals and full stops, short paragraphs | 4 to 5 | Independent reading |

### 2.4 Mastery

Unchanged: independent successes only (3 for PROFICIENT, 5 with a streak of 3 for MASTERED);
hints lower support only (C-4); replay records nothing (C-6).

## 3. Firepeak 2.0 (LAI 03; #179, PR #182)

| # | Need | Status | Owner |
|---|---|---|---|
| FP-1 | Lava River Crossing puzzles on existing kinds | Ready, with one exception (FP-2) | LAI 03 |
| FP-2 | Slab Crane, Explorers: "choose the two slabs that add to the gap" | `CHOOSE_ANSWER` takes one choice. Use `PLACE_PLATFORMS` (slabs matching gaps, with `skill: measurement`), or author each pair as one option ("2 m and 3 m"). No grader change | LAI 03 to choose; LAI 06 reviews |
| FP-3 | Steam Valves (`VALVE_SEQUENCE`) evidence | Ready: names a `skill` to count as evidence, otherwise an accomplishment (INTERACTIVE_LEARNING 2.2) | LAI 03 |
| FP-4 | Scanning is exploration, never evidence | Ready (contract section 1) | LAI 03 |
| FP-5 | Ember Samples | Decision D-1: `DOUBLOON` category (FP2-L1) | LAI 06 |
| FP-6 | Specimens, expedition badges, elemental crystal set | Ready: reward rules once each, an item set with a server-granted completion item (the shipped crystal-set pattern) | LAI 03 content, LAI 06 review |
| FP-7 | `FP2_*` world changes protected | Not built: add the prefix to `protected_changes.py` with the first course | LAI 06 |
| FP-8 | Sprouts in 2.0 courses (FP2-L2) | Decision D-9: per-Area band lists; the Heart's refusal stays | LAI 03 |
| FP-9 | Basecamp shows a shipped Heart completion (FP2-L3) | Agreed: read `FIREPEAK_HEART_COMPLETE`, display only, no grant | LAI 03 |
| FP-10 | `data-and-graphs`, `materials-and-properties` (FP2-L4) | Owner (contract section 4) | Owner |
| FP-11 | Shipped Heart and Volcano evidence, grants and keys untouched | Ready: `fp2-*` and `FP2_*` ids only; the Heart's security tests keep passing | LAI 03 |

Learning areas covered: measurement and comparing lengths, number order and arithmetic,
patterns and sequencing, classification, earth and animal science, simple circuits and cause and
effect, position and direction, equal sharing. All existing objectives except FP-10.

## 4. North Pole 2.0 (LAI 03; #168, PR #170)

| # | Need | Status | Owner |
|---|---|---|---|
| NP-1 | Great Toy Workshop and the other adventures on existing kinds | Ready | LAI 03 |
| NP-2 | One submission per multi-step build on the submit lever (NP2-L2) | Decision D-2: reuse | LAI 03 (puzzle layer), LAI 06 |
| NP-3 | Gift bows (NP2-L1) | Decision D-1: `DOUBLOON` category, not a sibling | LAI 06 |
| NP-4 | Toy Tokens, course chest badges, Aurora Shard set | Ready: reward rules once each; an item set with a completion item | LAI 03 content, LAI 06 review |
| NP-5 | `NP2_*` world changes protected | Not built: add the prefix with the first course | LAI 06 |
| NP-6 | Lane choice at a delivery marker (Great Sleigh) as `ACTION` | Ready: a deliberate `CHOOSE_ANSWER` commit; the lane itself is never graded | LAI 03, LAI 04 |
| NP-7 | Bouncing a wrong spring before the submit lever is never graded | Ready (C-1) | LAI 03 |
| NP-8 | `states-of-matter`, `light-and-colour` (NP2-L4) | Owner (contract section 4) | Owner |
| NP-9 | Per-adventure parent line (NP2-L3) | Decision D-7: optional presentation, no new data | Owner |
| NP-10 | Shipped village progress untouched; a later replacement follows the Phase 3 rule | Ready | LAI 03 |

### 4.1 Aurora Engine and Great Toy Workshop

| Area | Learning | Kinds |
|---|---|---|
| Great Toy Workshop (slice) | counting and addition, shapes, patterns, following instructions, classification | `CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `SORT_ITEMS` |
| Northern Lights (Aurora Engine) | observation, earth and space, patterns, sequencing; `light-and-colour` if approved | `CHOOSE_ANSWER`, `ORDER_SEQUENCE` |

## 5. Reusable contracts by learning type

| Learning type | Kind | Evidence rule | Used by |
|---|---|---|---|
| Environmental puzzle (a valve, a crane, a bridge) | `VALVE_SEQUENCE`, `PLACE_PLATFORMS` | Evidence only when the puzzle names a `skill` whose concept the grader checks | Firepeak, North Pole |
| Sorting | `SORT_ITEMS` | The variant's objective | Castle, Firepeak, North Pole |
| Sequencing | `ORDER_SEQUENCE` (full permutation; decoys are not items) | The variant's objective | All |
| Construction | `PLACE_PLATFORMS`, `ORDER_SEQUENCE` on a submit lever | One submission per build | North Pole, Firepeak |
| Mathematics | `CHOOSE_ANSWER`, `SHARE_ITEMS`, `PLACE_PLATFORMS` | The variant's objective; a movement that is the answer earns from the choice, never the jump | All |
| Scientific exploration | Scanning and discovery (exploration), then `CHOOSE_ANSWER` | Only the answer after exploring is evidence | Firepeak, North Pole |
| Literacy | `CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `SORT_ITEMS` | The variant's objective | Castle, North Pole Present Delivery |
