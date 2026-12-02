# Firepeak 2.0 learning design

- **Status:** Approved in part by the owner (2026-12-01: story, slice, characters, objectives, stand-ins); see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 6. Assessment and progression are LAI 06's; this document proposes no new contract, and LAI 06 confirmed reuse on 2026-12-01 (section 9).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-073, ADR-076 and ADR-077 (Proposed)
- **Related tickets:** Firepeak 2.0 epic, FP2-06 (see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 4); #135 (TR2-06); Trello #248 (FPV-D10)
- **Canonical sources:** [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md), `docs/NORTH_POLE_2_LEARNING_DESIGN.md` (PR #170) (the same approach), [firepeak/CURRICULUM_AUDIT.md](firepeak/CURRICULUM_AUDIT.md), [firepeak/SCORING_INTEGRATION_AUDIT.md](firepeak/SCORING_INTEGRATION_AUDIT.md), [scoring standard](adventures/scoring-standard.md)

## 1. What exists

- The Heart's 14 server-graded puzzles (3 to 5 variants per band, hints after two tries, practice
  replay) and *The Volcano Awakens*' 5 puzzles, with objectives including `patterns`,
  `counting-sets`, `addition-within-ten`, `subtraction-within-ten`, `addition-within-100`,
  `subtraction-within-100`, `multiplication-facts`, `comparing-and-ordering-numbers`,
  `shapes-and-geometry`, `simple-circuits`, `equal-sharing`, `earth-science`, `sequencing`,
  `reading-comprehension` ([CURRICULUM_AUDIT.md](firepeak/CURRICULUM_AUDIT.md)).
- Evidence through `record_puzzle_evidence` (FPV-D10, PR #73); the server is the only judge
  (`test_heart_of_firepeak_security.py`).
- The TR2 submission contract (PR #145) and the server puzzle kinds, including VALVE_SEQUENCE and
  PLACE_PLATFORMS, which *The Volcano Awakens* introduced.

**No new puzzle kind, grading path or evidence model is needed.**

## 2. Principle

The same as North Pole 2.0 and Treasure Rush 2.0: only a deliberate submission is graded (P11).
Scanning is exploration, never evidence: it reveals clues, and the child's choice afterwards (a
press, bump, bounce or landing) is the submission.

| Graded | Never graded |
|---|---|
| A plate press, a submit lever pull, a dwell landing, a bounce on an answer pad, an ACTION commit | A scan, a fall into glow-flow, a rolling-rock knockback, a reset, a partial sequence, a mid-air touch |

## 3. Submission contract (reused)

Unchanged from [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md) section 3:
engine event, then the shared puzzle layer builds the submission, then
`POST puzzles/<id>/solve/ {submission, hintsUsed, commitMethod}`, then server grading and
evidence. Multi-step interactions (valves, stones) send one submission on the submit lever.

## 4. Interactions

### 4.1 Lava River Crossing (slice): full statements

**L1 `fp2-river-slab`: Slab Crane**

| Item | Design |
|---|---|
| Play action | Press the plate under a slab (PRESS); the crane lowers it into the gap |
| Kind and objective | CHOOSE_ANSWER; `comparing-lengths` (Sprouts, Pathfinders), `measurement` (Explorers) |
| Variants | Sprouts: two slabs, choose the long one. Pathfinders: three slabs and a gap marked in footprints, choose the equal one. Explorers: slabs with metre marks; each plate holds a pair of slabs ("2 m and 3 m"), and the child chooses the pair that adds up to the gap. Each pair is one CHOOSE_ANSWER option, because that kind grades exactly one choice (LAI 06, 2026-12-01). `PLACE_PLATFORMS` (slabs into gaps, `skill: measurement`) stays a possible later upgrade; no grader change either way. Variants from the shipped `firepeak-crossing` and `fh-lava-compare` banks |
| Deliberate submission | The plate press |
| World change | The slab drops in; the road is whole |
| Wrong answer | The slab dangles over the gap, too short or too long, and lifts back; Tam: "Let's measure again." Hints: 1 the gap shows its length in footprints or metres; 2 Basalt lays a ruler beside the slabs; 3 one wrong slab dims |
| Accessible submission | ACTION on the plate from the walkway |
| Replay | New gaps and slabs |

**L2 `fp2-river-valves`: Steam Valves**

| Item | Design |
|---|---|
| Play action | Head-bump valve wheels (BUMP) in order; pull Open (PRESS) |
| Kind and objective | VALVE_SEQUENCE; `cause-and-effect` (all), plus `sequencing` (Explorers) |
| Variants | Sprouts: one valve, follow the pipe picture. Pathfinders: two valves in order. Explorers: three valves on a branching pipe. From the shipped `firepeak-steam` and `fh-forge-switches` banks |
| Deliberate submission | The Open lever pull with the wheels turned so far; a reset wheel clears them and sends nothing |
| World change | Steam flows along the pipe; the stone platform rises |
| Wrong answer | Steam puffs out of the wrong pipe with a funny whistle; nothing else changes. Hints: 1 the pipe path glows; 2 Tam traces it with a finger; 3 the first valve sparkles |
| Accessible submission | An ACTION button under each wheel |
| Replay | New pipe layouts |

**L3 `fp2-river-samples`: Rock Samples**

| Item | Design |
|---|---|
| Play action | Bounce on a sample pad (BOUNCE) |
| Kind and objective | CHOOSE_ANSWER; `observation` (Sprouts), `earth-science` (Pathfinders, Explorers) |
| Variants | Sprouts: "the rock with lots of holes" (pictures). Pathfinders: "the rock that floats" (pumice). Explorers: "the rock that cooled so fast it turned to glass" (obsidian); "the dark rock most of the island is made of" (basalt). Basalt's "Real..." fact after each. From the shipped `fh-summit-rocks` bank |
| Deliberate submission | A bounce on a pad (or ACTION standing on it); a bounce while carried by a raft does not count (ER-01 rule) |
| World change | The footbridge to the island extends |
| Wrong answer | The pad gives a small "thunk", Basalt: "Interesting! But look closely..."; hint ladder: 1 a magnifier shows the texture; 2 Basalt describes it; 3 two pads dim |
| Accessible submission | ACTION on each pad from the walled walkway |
| Replay | New clues |

**L4 `fp2-river-stones`: Cooling Stones**

| Item | Design |
|---|---|
| Play action | Land on numbered stones in order (LAND, each glows when chosen); pull Cool! (PRESS) |
| Kind and objective | ORDER_SEQUENCE; `number-recognition` (Sprouts), `comparing-and-ordering-numbers` (Pathfinders), `patterns` (Explorers: skip counting) |
| Variants | Sprouts: 1, 2, 3. Pathfinders: four numbers to 20, smallest to largest. Explorers: skip counting by 2, 5 or 10 with a missing step. From `fh-lava-numbers` and `fh-emberwood-pattern` |
| Deliberate submission | The Cool! lever pull with the chosen order; leaving a stone or a fall clears nothing and sends nothing |
| World change | The stones cool into a bridge; the resonator rings in tune |
| Wrong answer | The stones fizz and glow again, unchanged; hints: 1 the first stone glows; 2 Kindle hops the first two; 3 the order card appears |
| Accessible submission | A walkway beside the stones with an ACTION button per stone |
| Replay | New numbers and steps |

### 4.2 Other adventures (summary)

| Adventure | L1 | L2 | L3 | L4 |
|---|---|---|---|---|
| Expedition Trail | `classification` (CHOOSE_ANSWER, BUMP) | `position-and-direction`, `animal-science` (CHOOSE_ANSWER, LAND) | `animal-science` (SORT_ITEMS, PRESS) | `sequencing` (ORDER_SEQUENCE, BOUNCE) |
| Crystal Cavern Expedition | `shapes-and-geometry` (CHOOSE_ANSWER, LAND) | `patterns` (ORDER_SEQUENCE, PRESS) | `patterns`, `sequencing` (ORDER_SEQUENCE, BOUNCE) | `classification`, `earth-science` (SORT_ITEMS, PRESS) |
| Volcano Research Station | `following-instructions` (ORDER_SEQUENCE, BUMP) | `measurement` (CHOOSE_ANSWER, LAND) | `comparing-and-ordering-numbers`, proposed `data-and-graphs` (CHOOSE_ANSWER, PRESS) | `patterns` (ORDER_SEQUENCE, BOUNCE) |
| Ancient Forge | `simple-circuits`, `cause-and-effect` (VALVE_SEQUENCE, PRESS) | `counting-sets` / `addition-within-ten` / `multiplication-facts` (CHOOSE_ANSWER, BOUNCE) | `equal-sharing`, proposed `materials-and-properties` (SHARE_ITEMS, CARRY) | `sequencing` (ORDER_SEQUENCE, BUMP) |
| Mountain Rescue | `position-and-direction` (CHOOSE_ANSWER, BUMP) | `comparing-and-ordering-numbers` (CHOOSE_ANSWER, LAND) | `position-and-direction` (NAVIGATE_ROUTE, PRESS) | `earth-science` (CHOOSE_ANSWER, BOUNCE) |
| Heart of Firepeak | Four review interactions, one per alcove, each with a different commit | | `sequencing` (ORDER_SEQUENCE, LAND on pedestals) | |

## 5. Objectives by age band

| Domain | Sprouts (3 to 4), if FP2-O4 | Pathfinders (5 to 6) | Explorers (7 to 8) |
|---|---|---|---|
| Number | `number-recognition`, `counting-sets` | `addition-within-ten`, `comparing-and-ordering-numbers` | `addition-within-100`, `multiplication-facts`, skip counting (`patterns`) |
| Measure and shape | `comparing-lengths` (long, short) | `comparing-lengths`, `shapes-and-geometry` | `measurement` (metres), `shapes-and-geometry` |
| Science | `observation`, `cause-and-effect` (one step) | `earth-science`, `animal-science`, `cause-and-effect` | `earth-science`, `simple-circuits`; proposed `data-and-graphs`, `materials-and-properties` |
| Logic and order | `patterns` (AB), `sequencing` (3 pictures), `classification` (one feature) | `patterns`, `sequencing`, `classification` | `patterns`, `following-instructions`, `classification` (two features) |
| Space | `position-and-direction` (left, right, up, down) | Routes on a picture map | Compass words, map routes |
| Sharing | none | `equal-sharing` | `equal-sharing` |

## 6. Collectibles, rewards and progression

| Record | Rule | Server record |
|---|---|---|
| Ember Samples (about 20 per course) | "found 14 of 20"; never spent or scored | `PickupCategory.DOUBLOON`, the one exploration-collectible category; copy names it "Ember Samples" (LAI 06 answer to FP2-L1, PR #199) |
| Specimens | Field Journal pages, one-time | Journal items, `GrantedRule` |
| Elemental crystals (Leaf, Fire, Earth, Sky) | A 2.0 set; the finale needs all four | A new item set beside the shipped `fh-set-elemental-crystals`, server-granted completion item |
| Expedition badges | One per course chest | `GrantedRule` |
| World changes | `FP2_TRAIL_MAPPED`, `FP2_RIVER_ROUTE_SAFE`, `FP2_CAVERN_TUNED`, `FP2_HUM_DECODED`, `FP2_FORGE_LIT`, `FP2_SUMMIT_RESCUED`, `FP2_HEART_STEADY` | `progression.WorldChange`, protected (TR2-06 rule) |

Scoring remains off (`LAI_SCORING_ENABLED=false`) until the owner enables it; no streaks or
leaderboards.

## 7. New catalog objectives (owner approved 2026-12-01)

| Proposed code | Domain | Use | Fallback |
|---|---|---|---|
| `data-and-graphs` | numeracy | Reading a simple bar chart of readings (Research Station) | `comparing-and-ordering-numbers` |
| `materials-and-properties` | science | Material properties in the forge and rock samples | `earth-science` |

The owner approved both codes on 2026-12-01 (FP2-O5), with North Pole's `states-of-matter` and
`light-and-colour`. LAI 06 owns the catalog (ADR-033) and adds the codes; a course tags puzzles
with them only once they exist, and uses the fallbacks until then. Lava River Crossing uses neither.

## 8. Parent dashboard

Evidence reaches the existing summary by skill. A per-expedition line ("Crossed the Lava River:
measuring, cause and effect, rock science, number order") is the same optional presentation
proposal as North Pole's NP2-L3.

## 9. Questions for LAI 06 (batched through LAI 05)

LAI 06 answered on 2026-12-01 (PR #199, `docs/scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md`
sections 3 to 5). The answers are proposed; the owner confirms them, and the designs follow them.

| # | Question | LAI 06 answer |
|---|---|---|
| FP2-L1 | Ember Samples: one exploration collectible for every realm | Reuse `PickupCategory.DOUBLOON` and name it in copy. Every exclusion is keyed on that one value; no migration. This replaces this document's earlier proposal of a realm-neutral category |
| FP2-L2 | Sprouts in 2.0 Firepeak courses | Agreed: per-Area band lists; the Heart's refusal stays |
| FP2-L3 | A shipped Heart completion in Basecamp | Agreed: read `FIREPEAK_HEART_COMPLETE` for display only |
| FP2-L4 | Objectives `data-and-graphs`, `materials-and-properties` | Approved by the owner on 2026-12-01 (section 7) |
| (LAI 06 fix) | The Slab Crane's Explorers variant did not fit CHOOSE_ANSWER | Each pair is authored as one option (section 4, L1) |

LAI 06 also adds the `FP2_` world-change prefix to `protected_changes.py` with the first course
(the slice's `FP2_RIVER_ROUTE_SAFE`).

## 10. Save compatibility

New ids only (`fp2-*`, `FP2_*`). The shipped Heart's and Volcano's evidence, grants, sets and keys
are untouched; the Heart's security tests keep passing.
