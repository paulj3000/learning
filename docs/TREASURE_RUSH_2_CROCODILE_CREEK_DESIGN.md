# Treasure Rush 2.0: Crocodile Creek vertical slice

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented. Phase 2 (building the slice for playtest) follows Phase 1's shared work; LAI 01 starts the unblocked parts now.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-020, ADR-041, ADR-047, ADR-053, ADR-059, ADR-063, ADR-073 (precedent: a new Place with its own 3D Area)
- **Related tickets:** Trello #288 (TR2-02), #284 / GitHub #128 (creek jumping, extended here, not duplicated), #287 (TR2-01), #292 (TR2-06), #293 (TR2-07)
- **Canonical sources:** [TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md), [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md), [jumping standard](adventures/jumping-standard.md), [PLATFORMING.md](PLATFORMING.md), [PIRATES_LEAP.md](PIRATES_LEAP.md)

This is the **approval gate** for the rest of Treasure Rush 2.0: Pirate Landing, Shipwreck Run,
Temple Trials and Sunstone Cavern are not built until the owner has played this slice and accepted
it (TR2-09).

## 1. Goal

A genuinely enjoyable 5 to 10 minute course in which a child runs, jumps, bounces, rides, breaks
crates, finds a secret and opens a treasure chest, and in which counting, number sequencing,
skip-counting and number patterns are part of how the course is played. No question box ever
interrupts play.

## 2. Where it lives: discrete course, not a cove rewrite

| Option | For | Against |
|---|---|---|
| **A. Inside Treasure Cove's 3D Area** (continuous world) | No loading; the creek is already on the grove path | The cove is 72 x 88 m and already holds the landing, grove, beach, ruins, lookout and Pirate's Leap; Pirate's Leap already uses 30 of the 64 platforms an Area may hold, and the slice needs about 35; editing the cove changes the layout under the open #102 owner QA (Trello #258); a slice rollback would mean rolling back the cove |
| **B. A new Place "Crocodile Creek" with its own 3D Area** (discrete course, the ADR-073 Heart of Firepeak precedent) | Its own 64-platform budget, layout version, performance budget and publication state; the accepted cove and its owner QA stay untouched; the slice can be published to staff only, then to children | A short transition (a trail portal, like Firepeak's `firepeak-return-lift`); a new catalog Location through the content export |

**Approved: B (O-1, 2026-11-28).** The cove's existing creek ford (`treasure_cove_layout.CREEK`, the current
stage 2) becomes the trailhead: a "Jungle trail" portal placed beside it takes the child into the
course, and the course's last zone has a portal back to the ford. The current stage 2 keeps working
unchanged until the owner decides how the slice replaces it (section 11).

A Place has at most one 3D Area (`regions_one_area_per_place`), so B is a new Place, not a second
Area of Treasure Cove's Place.

## 3. Story beat

Grumblebeard's crew (proposed rival, owner review) raced through the jungle with the stolen map and
knocked the creek's stepping stones out of order. Snappy the crocodile, a sleepy and friendly
creek-keeper, cannot get back to his treasure grotto. The child crosses the creek, wakes the canopy
path, rings the grotto bells and helps Snappy open the creek's treasure. Pip waits at the trailhead
and celebrates at the end. Pip never follows the child.

## 4. Course schematic

Plan view, north up. The course is about 40 m wide and 64 m long (proposed bounds
`halfExtentX` 20, `halfExtentZ` 32). The child enters from the south.

```text
                 N  (z = -32)
 +---------------------------------------------------------------+
 |  S4  WATERFALL GROTTO                    ~~~~ waterfall ~~~~   |
 |        [CP5 Grotto]   (L3) bells B-1 B-2 B-3  over stumps       |
 |              ^           [CHEST on geyser lift G]   * reward    |
 |   SECRET CAVERN  <== tunnel (D16-D20) ==+                      |
 |   (gem, glow-moss)                      |                      |
 |-----------------------------------------|--- z = -18 ----------|
 |  S3  LOG RAVINE + CANOPY        [CP4 Waterfall Ledge]          |
 |   canopy route (4-6 m): B2 -> treehouse -> rope bridge -> B3    |
 |      C3 crate (Bouncing Coconut)   high nest (gem, needs coconut)|
 |   ground route: steps up 0 -> 2.5 m     (L2) pads P-a P-b P-c    |
 |      log chute ||| rolling logs ||| alcoves a1 a2 a3            |
 |      C4 crate in ravine wall -> hides tunnel mouth              |
 |      ladder/lift (accessible) beside the pads                   |
 |-------------------------------------------- z = -2 ------------|
 |  S2  SNAPPY'S SHALLOWS          [CP3 Snappy's Rock]            |
 |   ~~~~~~~~~ creek (water hazard) ~~~~~~~~~~~~~~   reed walk    |
 |   (L1) stones s1..s5 + decoys      Snappy (sleeping)  |  ||    |
 |   lily raft M1 <-> M2  -> raft islet (D7-D10)          |  ||    |
 |   [CP2 Mossy Bank]                          boardwalk |  ||    |
 |-------------------------------------------- z = +14 -----------|
 |  S1  TRAILHEAD                                                  |
 |   Pip (stationary)   low logs (hop)   D1-D4 arc over the log   |
 |   C1 crate (D6)      B1 spring lily pad -> ledge 1.5 m (D5)     |
 |   [CP1 Trailhead]          START (0, +29) <= portal from cove    |
 +---------------------------------------------------------------+
                 S  (z = +32)
```

```mermaid
flowchart TB
    START([Start: portal from the cove ford]) --> S1[S1 Trailhead: hop, bounce, break]
    S1 --> CP2{{CP2 Mossy Bank}}
    CP2 -->|jump route| L1[L1 Number stones by landing]
    CP2 -->|accessible| RW[Reed walk: touch the stone posts]
    RW --> L1
    CP2 -. optional .-> RAFT[Lily rafts M1 M2 to the islet]
    L1 -->|solved: Snappy's back becomes a bridge| CP3{{CP3 Snappy's Rock}}
    CP3 -->|ground| RAV[Log ravine: jump logs or use alcoves]
    CP3 -->|alternative| CAN[Canopy: bounce, rope bridge]
    CAN -. optional .-> COCO[Bouncing Coconut, high nest gem]
    RAV --> L2[L2 Pattern pads by bounce]
    CAN --> L2
    RAV -. secret .-> TUN[Break C4: tunnel to the secret cavern]
    L2 -->|solved: the waterfall gate opens| CP4{{CP4 Waterfall Ledge}}
    TUN --> CP5{{CP5 Grotto}}
    CP4 --> CP5
    CP5 --> L3[L3 Grotto bells by head-bump]
    L3 -->|solved: the waterfall parts| CHEST[[Snappy's treasure chest on the geyser lift]]
    CHEST --> END([Portal back to the cove; Pip celebrates at the trailhead])
```

### Elevation (side view along the main route)

```text
 height (m)
  6 |                          canopy  ____ ____ (rope bridge)  nest*
  4 |                     B2 /          treehouse      \ B3
  3 |                                                         geyser G -> chest
  2.5|                                 steps ___/  pads __ ledge CP4 ___
  1.5|      ledge(D5)                     ___/                  grotto 0 ___
  0.3|  logs      stones s1..s5 (tops)  ___/
  0  |_START___CP1___CP2_____________CP3_____ravine______________CP5____
 -0.4|            ~~~~~~~~ creek water ~~~~~~~~                     pool ~~
      +29        +20    +12          -2            -12     -19   -26  -30   z
```

## 5. Sections

Each mechanic follows the four beats of the principles (introduce, practise, combine, reward).

### S1 Trailhead: introduce (about 1 to 2 minutes)

| Element | Detail | Engine status |
|---|---|---|
| Start and CP1 | Arrive by the portal at (0, +29); checkpoint flag CP1 at (0, +26) | Checkpoints: exist |
| Pip | Stands at (-3, +25), stationary. Says one line ("Jump the log! Press Jump."), waves, offers a hint on request. Never follows | NPC Manager placement: exists |
| Low logs | Two 0.3 m logs across the path; jumpable; a gap beside each for walking | Jumpable colliders: exist |
| Doubloon arc D1 to D4 | Four doubloons in a jump arc over the first log: the trail teaches the jump | Collectibles: exist; trail counter: new (LAI 06) |
| Spring lily pad B1 | Bounce pad at (4, +18) up to a 1.5 m ledge with D5; falling off lands on grass | Bounce: exists |
| Crate C1 | Breakable crate at (-4, +17) holding D6: break it by jumping on it or pressing the action button beside it | Breakables: new (LAI 04) |

### S2 Snappy's Shallows: practise, then the first learning action (about 2 minutes)

| Element | Detail | Engine status |
|---|---|---|
| CP2 Mossy Bank | Checkpoint at (0, +13), the recovery point for the creek | Exists |
| Creek water | Water hazard band from z +11 to -1, surface -0.4 m | Water hazard and recovery: exist |
| **L1 Number stones** | Five numbered stones (tops 1.2 x 1.2 m at 0.3 m, gaps 0.9 to 1.3 m on Standard) plus two decoys. The child lands on the stones in the order the creek sign asks (section 7). Each committed landing lights the stone and adds it to the sequence | Standable stones: exist as platforms. Landing commits a learning target: **new** (LAI 04 event, LAI 06 grading rule) |
| Snappy | Sleeps at (-6, +4), eyes follow the child, tail splashes when a stone lights. When L1 is solved he yawns, rolls over and floats up as a wide bridge to CP3 (a world-state platform) | Platform appear on world state: exists; crocodile model: missing (stand-in ANIMAL) |
| Reed walk (accessible route) | A boardwalk along the east bank (x +8 to +10) at ground level. Every stone has a post on the boardwalk with the same number; touching posts makes the same submission as landing on stones | Interact submission: exists (today's walk-and-touch) |
| Lily rafts M1, M2 | Two moving rafts (0.8 m/s Standard, pause 2 s at each end) to an optional raft islet with D7 to D10 | Moving platforms: exist |

### S3 Log Ravine and Canopy: combine (about 2 to 3 minutes)

| Element | Detail | Engine status |
|---|---|---|
| CP3 Snappy's Rock | Checkpoint at (0, -3) | Exists |
| Ground route | Low steps (0.25 m) climbing the ravine from 0 to 2.5 m | Steps: exist |
| Rolling logs | A log chute releases one slow log down a 3 m lane (Standard: every 6 s, rolling at 2 m/s). A creak and dust telegraph at least 1.5 s before each log. Alcoves a1 to a3 every 4 m are safe. A log touch bumps the child back to the nearest alcove: no damage, no loss | Telegraphed hazards: exist for static strikes; **a moving (rolling) telegraphed hazard is new** (LAI 04, scripted, no physics library) |
| Canopy route (alternative) | Bounce B2 to a 4 m treehouse, a rope bridge (static planks, sway is visual only) and B3 down to the pads. Falling from the canopy lands on the ground route, never in a hazard | Bounce and static platforms: exist; rope sway: visual only |
| Crate C3 and the Bouncing Coconut | In the treehouse. Breaking it gives the slice's one power-up (section 8) | Breakables, power-up: new (LAI 04) |
| High nest (optional) | A ledge reachable only with the Coconut; holds the slice's rare gem | Exists once the power-up exists |
| **L2 Pattern pads** | At the top of the ravine, three bounce pads show a number or a symbol group; the totem shows a pattern with a gap. Bouncing on the pad that continues the pattern launches the child to the Waterfall Ledge and opens the waterfall gate. A wrong pad gives a small, kind hop and a hint | Bounce: exists. Bounce-to-commit choice: **new** (same contract as L1) |
| Accessible way up | Stairs beside the pads (as built in increment 1, PR #147). The engine allows moving platforms only on optional routes, so the step-on lift is an optional extra. Standing at a pad and pressing the action button commits the choice without bouncing | Stairs: exist; the lift exists as an optional route |
| Crate C4 and the secret tunnel | A cracked crate stack in the ravine wall hides a tunnel mouth; breaking it opens the tunnel to the secret cavern | Breakables: new; the tunnel itself is static geometry |

### S4 Waterfall Grotto: reward (about 1 to 2 minutes)

| Element | Detail | Engine status |
|---|---|---|
| CP4 Waterfall Ledge, CP5 Grotto | Checkpoints at (0, -19) and (0, -26) | Exist |
| Secret cavern (optional) | Reached by the tunnel from C4: glow moss, D16 to D20, and an alcove with a hidden discovery. Leads out to CP5 | Zones and discoveries: exist |
| **L3 Grotto bells** | Three coconut bells hang above three stumps. The child jumps up under a bell to ring it (a head bump). Ringing the bells in the order the grotto sign asks (section 7) is the submission. An accessible "Ring" action button stands at each stump | Head-bump on an entity: **new** (LAI 04 event); sequence grading: existing ORDER_SEQUENCE |
| The finale | The waterfall parts; a geyser lift raises Snappy's treasure chest from the pool; the child rides up and opens it; doubloons and confetti (still under reduced motion); Snappy cheers; a portal back to the cove opens; Pip celebrates at the trailhead | Lift: exists; chest: exists; celebration: exists (no confetti yet, LAI 07/LAI 04) |

## 6. Collectibles, secrets and routes

| Item | Count | Where | Required? |
|---|---|---|---|
| Doubloons | 20 | S1 D1 to D6, S2 islet D7 to D10, S3 canopy D11 to D15, S4 tunnel D16 to D20 | No. Shown as "Doubloons found: 14 of 20" for this course; never spent, never compared |
| Rare gem | 1 | High nest (needs the Coconut) | No |
| Secret cavern discovery | 1 | Behind crate C4 | No |
| Snappy's treasure chest | 1 | Finale | Yes (it completes the course) |

| Route | Through | Needs jumping? |
|---|---|---|
| Main | S1 path, L1 stones, ravine ground route, L2 pads, grotto | Yes (the most fun way) |
| Alternative | Lily rafts, canopy, rope bridge | Yes |
| Accessible | S1 path with gaps beside the logs, reed walk posts, the alcove side path, the step-on lift, the stump "Ring" buttons | **No.** Every required step is reachable and submittable without a jump |
| Secret | Crate C4, tunnel, cavern, out to CP5 | Low hops only |

## 7. Learning interactions

Three interactions, three different mechanics (principle P8: land in order, bounce to choose,
bump in order). Skill codes are existing catalog objectives, checked with
`puzzle_skill_report --strict` before publication.

| # | Mechanic | Existing kind | Sprouts (3 to 4) | Pathfinders (5 to 6) | Explorers (7 to 8) | Skills |
|---|---|---|---|---|---|---|
| L1 | Land on stones in order | `ORDER_SEQUENCE` (`PATH`) | 3 stones: 1, 2, 3 dots; or small, middle, big fish | 4 stones: order numbers; count by twos; count back | 5 stones: add 3 each time; count back by 5; doubling | `counting-sets`, `comparing-and-ordering-numbers`, `patterns` |
| L2 | Bounce on the pad that continues the pattern | `CHOOSE_ANSWER` (`CARDS`) | What comes next: star, moon, star, ? (symbols) | 2, 4, 6, ? ; 10, 20, 30, ? | 3, 6, 9, ? ; 4, 8, 12, ? (times tables as patterns) | `patterns`; Explorers' times-table variants `multiplication-facts` |
| L3 | Ring bells in order by head-bump | `ORDER_SEQUENCE` (`SWITCHES`) | Ring 1, 2, 3 dots | Count back from 5; by fives | Multiples of 4 or 6 in order | `counting-sets`, `patterns`, `multiplication-facts` |

Every code above is one of the 33 catalog objectives on `main` (`learningObjectives.ts`). There is
no `skip-counting` objective: skip-counting is taught as `patterns` (Pathfinders) and
`multiplication-facts` (Explorers). If the owner wants a distinct objective, LAI 06 adds it to the
catalog the way `position-and-direction` was added (#124). No new puzzle kind is needed: the
existing graders already accept `{variantId, order}` and `{variantId, choice}`; only how the
client produces the submission changes.

### What is graded, and what is only movement

This is the contract LAI 04 and LAI 06 implement (details in
[TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md)):

| Event | Graded? |
|---|---|
| Landing on a stone and staying on it for the commit time (Standard 0.5 s), or pressing the action button on it | A committed choice: appended to the sequence |
| Falling into the creek, missing a stone, brushing a stone mid-air, being carried onto it by a raft | Movement only. Never graded, never appended |
| Bouncing on a pad (a launch from that pad), or pressing the action button on it | A committed choice for L2 |
| Being knocked by a log, falling from the canopy | Movement only |
| A head bump on a bell, or pressing the stump's "Ring" button | A committed choice for L3 |
| A full sequence or a pad choice reaching the server | Graded by Django. Evidence recorded as today (`record_puzzle_evidence`) |

A wrong sequence clears the lit stones with a kind message ("Snappy blinks. Let's count again!"),
leaves the child where they are, costs nothing, and after two wrong tries offers the hint ladder.

## 8. The power-up: Bouncing Coconut

| Question | Decision (proposed) |
|---|---|
| Why this one | It makes jumping itself more fun, rewards exploration of the canopy, and needs only a jump-height change within the controller's validated limits (0.2 to 2.5 m) |
| What it does | Jumps reach about 2.2 m instead of 1.2 m |
| How long | **Zone-scoped, not timed:** it works while the child is in the canopy and the high-nest zone, and fades when they leave it. No countdown (no time pressure) |
| What it unlocks | The high nest and its gem (optional) |
| Accessibility | Never needed for required progress; under Relaxed the high nest also has a ladder |
| Not chosen | A glide. A future glide is the **Windwing Feather** (owner, O-10). The Parrot Feather stays a keepsake, and ability and collectible identities stay distinct |

## 9. Platforming settings (approved, O-3)

Independent of the learning band and of mastery (see the learning design). **Default: Standard.**

| Parameter | Relaxed | Standard | Challenge |
|---|---|---|---|
| Stone gap | 0.6 to 0.8 m | 0.9 to 1.3 m | 1.2 to 1.6 m |
| Stone top | 1.6 m | 1.2 m | 1.0 m |
| Coyote, buffer | 200 ms, 250 ms | 120 ms, 150 ms (defaults) | 120 ms, 150 ms |
| Commit time on a stone or pad | 0.8 s | 0.5 s | 0.4 s |
| Rafts | 0.5 m/s, 3 s pause | 0.8 m/s, 2 s pause | 1.2 m/s, 1.5 s pause |
| Rolling logs | Off (logs rest in the chute) | Every 6 s at 2 m/s | Every 4.5 s at 2.5 m/s |
| Extra | Ladder to the high nest | | Two bonus floating stones with D-bonus on the canopy |

All values are within the existing controller and platform limits.

## 10. Recovery and checkpoints

| Fall or touch | The child returns to | Message (readable aloud) |
|---|---|---|
| Creek water in S2 | The nearest of CP2 and the last committed stone's bank post | "Splash! Snappy nudged you back to the bank." |
| A rolling log | The nearest alcove (a1 to a3) | "Bump! Wait in the nook for the next log." |
| Canopy edge | Nothing: the ground route is directly underneath | none |
| Grotto pool | CP5 | "Splash! Back to the grotto edge." |

Recovery moves the child only: doubloons found, lit stones, solved interactions, items and world
changes are never touched (jumping standard).

## 11. Save compatibility

- The slice is a new Place with its own 3D Area, its own world change keys and its own chest. It
  records nothing on Treasure Cove's chests (the shared-rule decision of 2026-11-27 lets a puzzle
  open only a chest in its own Area).
- **Reward (O-8, approved with conditions):** Snappy's chest keeps the **Palm Grove Pearl**
  identity. It does not get a new keepsake.
  - A creek reward rule grants the existing Pearl item.
  - A child who already owns the Pearl from the cove's grove chest gets no duplicate:
    `InventoryItem` is unique per child and item, so the grant adds nothing new.
  - LAI 06 confirms the scoring ledger awards nothing twice for the second rule (#135).
- **First time versus replay:**

  | | First completion | Replay |
  |---|---|---|
  | Chest | Opens with the Pearl, unless already owned; records the course completion world change once | Stays open; shows "You found Snappy's treasure!" and grants nothing |
  | Learning interactions | Graded; evidence recorded | Practice with new variants; graded for feedback only, nothing recorded or granted (`practice: true`) |
  | Doubloons, gem, secret | Recorded once each | Stay found; the counter never resets |
  | Snappy's bridge, the waterfall | Change once (world changes) | Already changed; the course stays playable |

- Existing children keep everything: the cove's stage 2, its chest and the Palm Grove Pearl are
  unchanged while the slice is evaluated.
- If the owner accepts the slice as the replacement for cove stage 2 (Phase 3), LAI 06 specifies a
  compatibility rule: a child who solved stage 2 sees the creek course as completed and its chest
  open, and nothing is granted twice. No history is rewritten.

## 12. Assets (summary)

Full matrix in [TREASURE_RUSH_2_ASSET_REQUIREMENTS.md](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md).
Playable with stand-ins: stones (STONE), Snappy (ANIMAL), bells (LANTERN), crates (bundled `crate`),
logs (bundled `log-fallen`), lily pads and rafts (platform boxes), doubloons (a new stand-in or
`collectible-gem` recoloured), the chest (bundled `treasure-chest`).

## 13. What exists and what LAI 04 must add

| Need | Status | Owner |
|---|---|---|
| Jump, coyote, buffer, bounce, moving platforms, lifts, checkpoints, water recovery, plates, world-state platforms, collectibles, telegraphed static hazards | Exists (engine bridge `gameplay.*`, as Pirate's Leap uses) | Reuse |
| A landing, bounce or head bump on an entity commits a learning target | New | LAI 04 (event), LAI 06 (grading), LAI 01 (puzzle layer) |
| Breakable crates (stomp or action button), optionally hiding a passage | New | LAI 04 |
| Rolling telegraphed hazard along a lane | New (scripted, no physics) | LAI 04 |
| Zone-scoped power-up modifying jump height | New | LAI 04 |
| Variable jump height (release to cut) | New (game feel) | LAI 04 |
| Platforming settings (Relaxed, Standard, Challenge) selected per child, not per band | New | LAI 04 (selection), LAI 06 (setting storage) |
| Doubloons recorded once per child | Exists: one pickup placement and one world change key each (`collect_pickup`, idempotent), the pattern North Pole uses for 34 golden bells | Reuse (LAI 01 seed) |
| A "14 of 20" course counter in the HUD | New, derived from those world changes | LAI 06 (server summary), LAI 01 (HUD slot) |
| Doubloons must not pay COINS or enlarge the star denominator | Today the dev scoring policy pays 10 COINS per COLLECTIBLE pickup and counts pickups as star goals | LAI 06 decision (a distinct item category or a policy exclusion) |
| Portal between the cove and the course | Pattern exists (Firepeak return lift) | LAI 01 |

**Engine target.** Two platform systems exist side by side on `main`: the live
`react/src/features/island-map/three/platforms/` and the engine's `game/src/components/` reached
through `scene.engineBridge`. Pirate's Leap runs entirely on the engine bridge (GE-071), and merging
the two is open (GE-076). The slice uses **only the engine bridge** (`gameplay.platforms`,
`gameplay.checkpoints`, `gameplay.hazards`, `gameplay.triggers`, `gameplay.jumpChallenges`,
`gameplay.collectibles`), so it adds nothing to the older system.

## 14. Acceptance criteria for the slice (owner playtest)

1. A first play takes 5 to 10 minutes for a Pathfinder on Standard.
2. Running and jumping feel responsive on desktop, touch and gamepad.
3. At least three obstacle types: rolling logs, water gaps, moving rafts.
4. Three bounce pads (B1, B2, B3, plus the L2 pads), two moving platforms (M1, M2), breakable crates.
5. At least two routes besides the accessible one, one secret cavern, one checkpoint flag per section.
6. About 20 doubloons, one rare gem, one power-up.
7. Three learning interactions made through play, with no modal quiz; each changes the world.
8. A missed jump, a fall or a log touch is never recorded as a wrong answer (unit-tested).
9. Every required step can be done without jumping, in every band and every platforming setting.
10. Pip stays at the trailhead; no character follows the child.
11. No timer on any required route; nothing earned is lost; no game-over screen.
12. Reduced motion, mute and keyboard-only play work.
13. Existing children's Treasure Cove progress is unchanged.
14. The owner records whether it felt like a game first.

## 15. Increment 1 as built (PR #147, 2026-11-28)

Increment 1 is on `feature/tr2-crocodile-creek-slice` (draft PR #147). It builds the unblocked parts
on existing engine-bridge components. Details: `docs/regions/crocodile-creek.md` on that branch.

| Design | As built | Why |
|---|---|---|
| L1 answers by landing on the stones | The ground-level **number posts** carry the answers through the action button; the stones are an unlabelled jump route | Landing commits wait for ER-01. When it lands, each stone is an engine target whose `entityId` is its post's id (for example `{entityId: 'cc-post-c', platformId: 'cc-stone-3', via: ['LAND']}`, LAI 04, #144), so a landing submits the same option as the post's action button and the puzzle layer needs no change |
| An accessible lift beside the pads | Stairs; the lifts are optional | Moving platforms are allowed only on optional routes |
| Decoy stones | Not yet | Added with ER-01 |
| A course completion key | The chest key `CROCODILE_CREEK_TREASURE_FOUND` doubles as the completion record | One fewer key; the chest is the course's end |
| Chest opens only by the bells | Also has per-band fallback questions, asked only if the bells puzzle is ever unpublished | The chest model requires them (as the cove's chests do) |

