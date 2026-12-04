# North Pole 2.0 learning design

- **Status:** Approved in part by the owner (2026-12-01: story, slice, characters, objectives, stand-ins); see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 6. Assessment and progression are LAI 06's; this document proposes no new contract; LAI 06 confirmed reuse on 2026-12-01 (section 9).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033 (one Django backbone), ADR-076 and ADR-077 (Proposed, gameplay submissions and the platforming setting)
- **Related tickets:** North Pole 2.0 epic, NP2-06 (see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 4); Treasure Rush 2.0 #135 (TR2-06, LAI 06); Trello #248 (FPV-D10)
- **Canonical sources:** [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md) (the submission contract), [scoring standard](adventures/scoring-standard.md), [educational content standard](adventures/educational-content-standard.md), [north-pole/NORTH_POLE_CURRICULUM.md](north-pole/NORTH_POLE_CURRICULUM.md)

## 1. What exists

- 27 shipped puzzles and 3 math chests teach 26 catalog objectives across Sprouts, Pathfinders
  and Explorers, with 3 to 5 variants per band, hints and practice replay
  ([NORTH_POLE_CURRICULUM.md](north-pole/NORTH_POLE_CURRICULUM.md)).
- Server grading in `lai/apps/regions/puzzles.py` `grade()`; evidence through
  `record_puzzle_evidence` (FPV-D10, PR #73).
- The TR2 gameplay submission contract on `main`: commit methods LAND, BOUNCE, BUMP, CARRY, PRESS,
  ACTION; `commitMethod` is analytics only (TR2-06, PR #145).
- Server puzzle kinds already graded: CHOOSE_ANSWER, ORDER_SEQUENCE, SORT_ITEMS, SHARE_ITEMS,
  NAVIGATE_ROUTE, PLACE_PLATFORMS, VALVE_SEQUENCE, OBSERVE_FEATURES, COLLECT_OBJECT,
  RETURN_TO_NPC (`lai/apps/regions/models.py`).

**North Pole 2.0 needs no new puzzle kind, no new grading path and no new evidence model.** Every
interaction below maps to an existing kind and is committed through the TR2 contract.

## 2. Principle

Learning is an action in the world (P2). Only a deliberate submission is graded (P11):

| Graded (a deliberate submission) | Never graded |
|---|---|
| A dwell landing on an answer target (LAND) | A fall, a miss, a recovery |
| Pulling a submit lever after arranging plates, pads or blocks | Bouncing on a wrong spring before the submit lever |
| Pressing the action button at a target (the accessible commit) | A reset, an undo, a partial sequence |
| A lane choice at a delivery marker (finale) | Touching a target while carried by a platform or mid-air |

## 3. Submission contract (reused)

```mermaid
sequenceDiagram
    participant Engine
    participant Layer as Puzzle layer (React)
    participant Django
    Engine->>Layer: PlayerLandedOn / PlayerBouncedFrom / PlayerBumpedHead / plate signal
    Layer->>Layer: build the submission (unchanged shape per kind)
    Layer->>Django: POST puzzles/<id>/solve/ {submission, hintsUsed, commitMethod}
    Django->>Django: grade() and record_puzzle_evidence (server only)
    Django-->>Layer: correct or not, world change, grants
    Layer-->>Engine: signal: open the shutter, start the machine
```

Multi-step interactions (patterns, build order, sorting) collect their steps in the puzzle layer
and send **one** submission when the child pulls the submit lever. Nothing is sent before.

## 4. Interactions

### 4.1 The Great Toy Workshop (slice): full statements

Each interaction states the eight items of GAMEPLAY_DESIGN_PRINCIPLES.md section 6.

**L1 `np2-ws-counter`: Toy Counter**

| Item | Design |
|---|---|
| Play action | Land on a counter pad (LAND, dwell by setting) |
| Kind and objective | CHOOSE_ANSWER; `counting-sets` (Sprouts), `addition-within-ten` (Pathfinders), `multiplication-facts` (Explorers) |
| Variants | Sprouts: 2 to 5 toys ride past, 3 pads with numerals and dot pictures. Pathfinders: two batches (for example 4 and 3), 3 pads. Explorers: equal boxes (3 boxes of 4), 3 pads. 5 variants per band, drawn from the shipped `np-workshop-count` bank |
| Deliberate submission | The dwell landing on one pad, or ACTION while standing on it |
| World change | The counter stamps; the shutter to S2 lifts (signal) |
| Wrong answer | The pad wobbles, a soft boop, the batch rides past again; Juno: "Let's count them again." Hint ladder: 1 the toys light one by one; 2 Juno counts aloud; 3 the right pad sparkles (still the child's landing) |
| Accessible submission | Walk onto the pad and press ACTION; Sprouts' tap-to-walk walks there |
| Replay | New variant, practice only, no grant |

**L2 `np2-ws-sort`: Sort the Toys**

| Item | Design |
|---|---|
| Play action | Press floor plates to set chute signs (PRESS), then pull the Run lever |
| Kind and objective | SORT_ITEMS; `classification` (all bands) |
| Variants | Sprouts: 2 chutes, sort by a colour-and-shape picture. Pathfinders: 3 chutes by kind (vehicles, animals, music). Explorers: 3 chutes by a two-part rule (has wheels and is red). From the shipped `np-workshop-sort` bank, extended |
| Deliberate submission | The Run lever pull, with the plates' current settings |
| World change | Toys slide into the right bins; the crane lowers the ramp to the gallery |
| Wrong answer | The toys bounce back to the start; plates keep their settings so the child only fixes what was wrong. Hints: 1 each bin lights its rule picture; 2 Juno names one toy's group; 3 one plate is set correctly |
| Accessible submission | Plates and lever are on the floor; ACTION on each |
| Replay | New toys and rules |

**L3 `np2-ws-pattern`: Pattern Press**

| Item | Design |
|---|---|
| Play action | Bounce on coloured, shape-marked spring pads in order (BOUNCE); each bounce stamps a tile; pull Stamp |
| Kind and objective | ORDER_SEQUENCE; `patterns` |
| Variants | Sprouts: AB, 2 gaps. Pathfinders: ABC or AAB, 3 gaps. Explorers: growing pattern or skip counting, 3 gaps. From `np-workshop-pattern` |
| Deliberate submission | The Stamp lever pull with the stamped tiles. A reset bell clears tiles and sends nothing |
| World change | Wrapping paper rolls out into a bridge to the lift |
| Wrong answer | The press puffs snow and clears; "Look at the pattern again." Hints: 1 the repeating unit glows; 2 Kip points at the next pad; 3 the first missing tile is shown |
| Accessible submission | The pads stop under a walkway when the child stands at the console; ACTION on each pad from the walkway |
| Replay | New patterns |

**L4 `np2-ws-build`: Build the Toy**

| Item | Design |
|---|---|
| Play action | Head-bump overhead part blocks in build order (BUMP); pull Test drive |
| Kind and objective | ORDER_SEQUENCE; `sequencing` (Sprouts), `following-instructions` (Pathfinders), `following-instructions` and `reading-comprehension` (Explorers) |
| Variants | Sprouts: 3 parts, picture card. Pathfinders: 4 parts, numbered picture card. Explorers: 4 parts, a short written card read aloud on request. From `np-workshop-assemble` |
| Deliberate submission | The Test drive lever pull |
| World change | The toy train rolls off the line; the workshop hums (`NP2_WORKSHOP_RUNNING` after the chest) |
| Wrong answer | The toy wobbles and the parts pop back up; "Check the card, then try again." Hints: 1 the card highlights step 1; 2 Tinker's voice reads it; 3 the first block glows |
| Accessible submission | A press button under each block (ACTION) |
| Replay | New toys (a robot, a doll house, a rocket) |

### 4.2 Other adventures (summary)

The full statements are written when each adventure is detailed (its phase). Objectives below use
catalog codes; "proposed" marks a code that does not exist yet (section 7).

| Adventure | L1 | L2 | L3 | L4 |
|---|---|---|---|---|
| Reindeer Rescue | `position-and-direction`, `observation` (CHOOSE_ANSWER, LAND) | `position-and-direction` (NAVIGATE_ROUTE, PRESS) | `counting-sets` / `addition-within-ten` / `addition-within-100` (CHOOSE_ANSWER, LAND) | `animal-science` (CHOOSE_ANSWER, BUMP) |
| Candy Cane Express | `comparing-lengths` (CHOOSE_ANSWER, LAND) | `sequencing`, `following-instructions` (NAVIGATE_ROUTE, PRESS) | `observation` (CHOOSE_ANSWER, BUMP) | `measurement` (CHOOSE_ANSWER, PRESS) |
| Present Delivery | `phonemic-awareness` / `sight-words` / `reading-comprehension` (CHOOSE_ANSWER, LAND) | `classification` (SORT_ITEMS, PRESS) | `reading-comprehension` (CHOOSE_ANSWER, BUMP) | `position-and-direction` (NAVIGATE_ROUTE, ACTION) |
| Frozen Lake Expedition | `patterns` (ORDER_SEQUENCE, BOUNCE) | `cause-and-effect`, proposed `states-of-matter` (VALVE_SEQUENCE, PRESS) | `shapes-and-geometry` (CHOOSE_ANSWER, LAND) | `observation`, `symmetry` (CHOOSE_ANSWER, BUMP) |
| Gingerbread Builder | `counting-sets` / `addition-within-ten` (CHOOSE_ANSWER, LAND) | `shapes-and-geometry` (CHOOSE_ANSWER, CARRY) | `measurement`, `comparing-lengths` (PLACE_PLATFORMS, CARRY) | `halves-and-fractions`, `equal-sharing` (SHARE_ITEMS, BOUNCE) |
| Snowball Summit | `number-recognition`, `comparing-and-ordering-numbers` (ORDER_SEQUENCE, PRESS) | `comparing-and-ordering-numbers` (CHOOSE_ANSWER, LAND) | `patterns` (ORDER_SEQUENCE, BUMP) | `earth-science` (CHOOSE_ANSWER, BUMP) |
| Northern Lights Mystery | `observation`, `earth-and-space` (CHOOSE_ANSWER, LAND) | `patterns`, proposed `light-and-colour` (ORDER_SEQUENCE, PRESS) | `sequencing` (ORDER_SEQUENCE, BOUNCE) | `earth-and-space` (ORDER_SEQUENCE, PRESS) |
| The Great Sleigh Adventure | none (play) | `reading-comprehension`, `classification` (CHOOSE_ANSWER, lane choice as ACTION) | `patterns` (ORDER_SEQUENCE, lane gates) | `position-and-direction` (NAVIGATE_ROUTE, LAND) |

Variety check (P8): within each adventure the four commit methods differ in sequence; across the
realm every commit method and every existing puzzle kind except COLLECT and RETURN is used.

## 5. Objectives by age band

| Domain | Sprouts (3 to 4) | Pathfinders (5 to 6) | Explorers (7 to 8) |
|---|---|---|---|
| Number | `counting-sets` to 5, `number-recognition` | `addition-within-ten`, `subtraction-within-ten`, `comparing-and-ordering-numbers` | `addition-within-100`, `subtraction-within-100`, `multiplication-facts` |
| Patterns and logic | `patterns` (AB), `classification` (one attribute) | `patterns` (ABC, AAB), `classification` (category) | `patterns` (growing, skip counting), `classification` (two attributes) |
| Shape and measure | `shapes-and-geometry` (names), `comparing-lengths` (longer, shorter) | `shapes-and-geometry` (sides), `measurement` | `symmetry`, `measurement`, `halves-and-fractions`, `equal-sharing` |
| Space and maps | `position-and-direction` (left, right, up, down) | `position-and-direction` (routes on a picture map) | `position-and-direction` (compass words, map routes) |
| Sequencing | `sequencing` (3 picture steps) | `following-instructions` (4 numbered steps) | `following-instructions`, `reading-comprehension` (written steps) |
| Literacy | `phonemic-awareness` (first sounds), `vocabulary` | `sight-words`, `phonemic-awareness` | `reading-comprehension` |
| Science | `observation`, `animal-science` (picture facts) | `cause-and-effect`, `animal-science`, `earth-science` | `earth-and-space`, `earth-science`, proposed `states-of-matter` and `light-and-colour` |

Reading load follows the band: Sprouts play from pictures and narration alone (P9).

## 6. Collectibles, rewards and progression

| Record | Rule | Server record |
|---|---|---|
| Gift bows (about 20 per course) | Exploration record "found 14 of 20"; never spent, compared or scored (the TR2 O-5 rule) | `PickupCategory.DOUBLOON`, the one exploration-collectible category; copy names it "gift bows" (LAI 06 answer to NP2-L1, PR #199) |
| Toy Tokens (1 per course) | Keepsakes shown on the hub's Toy Shelf | Inventory items, one-time `GrantedRule` |
| Aurora Shards (1 per adventure) | "found 7 of 9"; the set grants the Aurora keepsake | An item set (the Firepeak crystal-set pattern), server-granted completion item |
| Course chests | One keepsake badge each (Tinker's Toolbelt, Reindeer Friend, ...) | `GrantedRule`, idempotent |
| World changes | `NP2_WORKSHOP_RUNNING`, `NP2_REINDEER_HOME`, `NP2_EXPRESS_RUNNING`, `NP2_PRESENTS_SORTED`, `NP2_LAKE_CRYSTALS`, `NP2_GINGER_BRIDGE`, `NP2_SUMMIT_OPEN`, `NP2_AURORA_RESTORED`, `NP2_SLEIGH_FLOWN` | `progression.WorldChange`, written only by the server on a chest or final solve; protected from the generic world-change write (the TR2-06 rule, PR #141) |
| Route unlocks | Pairs open on either previous adventure's world change | Content rules, server-side |

No coins, XP or levels (scoring stays off, `LAI_SCORING_ENABLED=false`, until the owner enables
it); no streaks; no leaderboards.

## 7. New catalog objectives (owner approved 2026-12-01)

| Proposed code | Domain | Why | Fallback if not approved |
|---|---|---|---|
| `states-of-matter` | science | Frozen Lake's melt and freeze (ice, water, steam) | `cause-and-effect` |
| `light-and-colour` | science | The observatory's prisms and colour order | `patterns` |

The owner approved both codes on 2026-12-01 (NP2-O4), with Firepeak's `data-and-graphs` and
`materials-and-properties`. LAI 06 owns the catalog (ADR-033): the codes are added there, and a
course tags puzzles with them only once they are in the catalog. Until then the fallbacks apply.
The Great Toy Workshop uses neither code.

## 8. Parent dashboard

Evidence reaches the existing parent summary by skill, unchanged (no transcripts, no timing, no
platforming data). The platforming setting is never shown as a skill. A line per adventure finished
("Fixed the Toy Workshop: counting, sorting, patterns, following instructions") is a presentation
proposal for LAI 06 (NP2-L3).

## 9. Questions for LAI 06 (batched through LAI 05)

LAI 06 answered on 2026-12-01 (PR #199, `docs/scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md`
sections 3 to 5). The answers are proposed and the owner confirms them; the designs follow them.

| # | Question | LAI 06 answer |
|---|---|---|
| NP2-L1 | Gift bows: reuse the DOUBLOON pickup category or add a realm-neutral name? | Reuse `PickupCategory.DOUBLOON` as the one exploration-collectible category; the realm names it in copy. Every exclusion (no coins, no star goal, no rule, "found N of M") is keyed on that one value, so a sibling category would double each exclusion and its tests. No migration. This replaces this document's earlier proposal |
| NP2-L2 | Multi-step submissions with a submit lever | Reuse: the puzzle layer holds the steps and sends one submission; nothing is sent before |
| NP2-L3 | A per-adventure line in the parent summary | Optional presentation from existing data, for the owner; no new record |
| NP2-L4 | Objectives `states-of-matter` and `light-and-colour` | Approved by the owner on 2026-12-01 (section 7) |

LAI 06 also adds the `NP2_` world-change prefix to the protected keys in `protected_changes.py`
with the first course (the slice's `NP2_WORKSHOP_RUNNING`).

## 10. Save compatibility

All 2.0 puzzle, pickup, rule and world-change ids are new (`np2-*`, `NP2_*`). Shipped North Pole
evidence, grants and keys are untouched. If the shipped village is later replaced (NP2-O7), LAI
06's Phase 3 rule applies and nothing earned is removed.
