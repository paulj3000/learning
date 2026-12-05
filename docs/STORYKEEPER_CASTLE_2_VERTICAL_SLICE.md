# Storykeeper Castle 2.0: The Garden of Scattered Letters (vertical slice)

- **Status:** Approved to build (owner, 2026-12-01). Increment 1 is implemented on `feature/sc-r13-01-enchanted-gardens` (not merged). Section 15 lists where the build differs from this design and why.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01 (against `main` `d17b530f`)
- **Related ADRs:** ADR-033, ADR-047, ADR-053, ADR-059, ADR-063, ADR-073 (precedent: a new Place with its own 3D Area), ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** SC-R13-02 (the slice), SC-R13-01 (wing architecture), SC-R13-03 to SC-R13-05 (engine, learning, assets)
- **Canonical sources:** [STORYKEEPER_CASTLE_2_GAME_DESIGN.md](STORYKEEPER_CASTLE_2_GAME_DESIGN.md); [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md) (the pattern); [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md); [jumping standard](adventures/jumping-standard.md)

## 1. Goal

One 5 to 10 minute adventure that proves the castle can be a video game that teaches reading:
exploration, optional platforming, literacy played with the feet and hands, collectibles, a secret
route, environmental interaction, a memorable character, an accessible route and a satisfying
finale. Every later wing is gated on the owner's acceptance of this slice.

## 2. Why this slice

| Candidate | Strengths | Risks | Verdict |
|---|---|---|---|
| **Letter Leap in the Enchanted Gardens** | Every engine piece it needs is merged on `main` (ER-01, 02, 04 to 09); landing on letters is the clearest "learn by doing" moment; outdoor space fits vertical terraces; Sprouts have an obvious picture route | Letters on targets need a label display (section 13) | **Selected**, combined with the best of The Missing Pages |
| The Missing Pages (Clockwork Library) | Strong mystery and story sequencing | Turning bookcases need ER-11 and carrying needs ER-10, neither started; would divert LAI 04 from the creek | Phase 3 |
| Wordsmith Workshop | Grammar and sentences | Needs ER-10 | Phase 3 |
| Grammar Tower | Vertical drama | Hard for Sprouts; needs ER-11 | Phase 4 |

The slice takes Letter Leap as its core and The Missing Pages' finale (putting a restored page in
order), so it shows both letters and story.

## 3. Where it lives

A **new Place**, `castle-enchanted-gardens`, with its **own Django 3D Area** seeded in
`lai/apps/regions/` (the Crocodile Creek pattern, ADR-073 precedent, decision CD-2). The door is a
garden door in the shipped castle's East Corridor that replaces an existing decor piece one for one
(no draw-call increase, decision CD-11) and is shown only when the Castle 2.0 flag is on. Until the
door ships, the Place is reachable from the castle's Place page and the Realms card, so the slice
can be playtested without touching the castle manifest at all.

Leaving the garden (the gate or the "Leave" control) returns the child to the East Corridor door
in 3D (the GE-077 rule: 3D exits stay in 3D).

## 4. Story beat

The Inkstorm has scrambled Mo Bramble's garden: the flower beds that once spelled the names of
the castle's stories are now loose letters, the pond bridge has fallen in, and a page of the Great
Storybook is caught at the top of the topiary terraces. Mo asks the apprentice to "help the garden
remember its words". As the child restores the words, the flowers bloom into the shapes of what
they spell. At the top, a small, shy creature of ink, the Inkling, is seen dropping a letter and
scurrying into the hedges. In the moonwell bandstand the child puts the torn page's pictures back
in order, the page flies up towards the castle, and the garden blooms in full colour.

## 5. Course schematic (about 36 x 56 m)

```text
                 N (castle wall)
   +--------------------------------------------------+
   |  G4 MOONWELL BANDSTAND (finale)                   |
   |   [P1][P2][P3][P4] page plates   (bonus: hidden   |
   |        (moonwell)  CP4           bandstand ->)    |
   |            ^ stairs   ^ lift                      |
   |  G3 TOPIARY TERRACES (3 tiers, +1.0/+2.0/+3.0 m)  |
   |   ramp ===>  [WB1][WB2][WB3] word blocks overhead |
   |   spring flowers *  Dandelion Puff zone           |
   |   ink barrels xx -> hedge tunnel (secret) ------->|
   |   CP3a (base)                CP3b (top)           |
   |            ^ footbridge (rises on L2)             |
   |  G2 LETTER LEAP POND                              |
   |   ~~~ (o)(o)(o)(o)(o) letter lily stones ~~~      |
   |   ~~~ water = gentle recovery (ER-09)     ~~~     |
   |   walkway around the pond (non-jump route)  CP2   |
   |            ^                                      |
   |  G1 GARDEN GATE (introduce)                       |
   |   Mo Bramble   [F1][F2][F3] flower plates  CP1    |
   |   garden door from the East Corridor (spawn)      |
   +--------------------------------------------------+
                 S (castle door)
```

### Elevation (side view along the main route)

```text
 +3.0 m                                 ____[G4 bandstand]____
 +2.0 m                        ___[tier 3]___/  (lift and stairs)
 +1.0 m               ___[tier 2]___/
  0.0 m  [G1 gate]___[pond walk]~~~(stones +0.4)~~~[tier 1]
          spawn      bridge rises on L2       ramps (1:6) on every tier
```

Ramps never steeper than 1:6; the lift is a slow moving platform with a wide deck; railings line
every required edge.

## 6. Sections

### G1 Garden Gate: introduce (about 1 to 2 minutes)

- Spawn at the garden door (checkpoint CP1). Mo Bramble stands at the gate and waves.
- A short warm-up: a low step, a spring flower to bounce on (optional), three Lost Letters along
  the path that teach "letters glow, go and get them".
- **L1 Flower Gate** (section 7): three large flower plates in front of the vine-locked gate.
  Correct: the vines unwind into the shape of the letter and the gate swings open.

### G2 Letter Leap Pond: practise, then the first spelling (about 2 minutes)

- The pond has five lily stones with letters, a wide walkway all the way round (the non-jump
  route) and a fallen footbridge.
- First, two practice stones with no learning (just hop across) so the child learns that a stone
  you stay on lights up.
- **L2 Letter Leap**: spell the picture word on Mo's sign by landing on the stones in order (or by
  walking the walkway and pressing the action button at each stone's post). Correct: the letters
  lift out of the water and lock together into a **bridge of letters** that rises to the terraces.
- Falling in the pond is a splash and a return to the nearest bank point (ER-09). It is never an
  answer.

### G3 Topiary Terraces: combine (about 2 to 3 minutes)

- Three terraces of hedges shaped like book spines, each 1 m higher, linked by gentle ramps (the
  main non-jump route) and by spring flowers and short hops (the fun route).
- **Dandelion Puff** (ER-04): picking a dandelion at the base grants a floatier jump inside the
  terrace zone only, which opens a high Lost Letter arc. No timer; it fades when leaving.
- **L3 Word Blocks**: three floating word blocks over the top terrace. Head-bump the right one
  from below (BUMP, ER-01) or stand under it and press action. Correct: the block opens and drops
  the torn page's last corner; the hedges bloom.
- **Inkling sighting** (scripted, at the top of tier 2): the Inkling peeks out, drops a letter and
  scurries into the hedge. Skippable; the camera is never taken over.
- **Secret**: two ink barrels at the side of tier 1 break with a stomp or the action button
  (ER-02) and open a **hedge tunnel** to the hidden bandstand (section 8).

### G4 Moonwell Bandstand: reward (about 1 to 2 minutes)

- Reached by the lift and by stairs. Checkpoint CP4.
- **L4 The Missing Page**: four page plates around the moonwell, each showing one picture (or one
  sentence) of the garden's story. Press them in story order by standing on each one until it
  latches (PRESS) or with the action button. Correct: the page knits together, rises out of the
  moonwell and flies over the wall towards the castle. The whole garden blooms; Mo cheers.
- Finale beat: the Great Storybook's new garden page is restored (world change), and Keeper Quill
  has a new line in the Story Hall about "a little ink creature in the hedges".

## 7. Learning interactions

Each interaction states the eight items of the principles, section 6. Proposed new catalog skills
are marked "new"; until LAI 06 adds them, the interim existing skill is given (learning design,
section 2).

| | L1 Flower Gate | L2 Letter Leap | L3 Word Blocks | L4 The Missing Page |
|---|---|---|---|---|
| Play action | Stand on a flower plate (PRESS) | Land on lily stones in order (LAND) | Head-bump a block (BUMP) | Stand on page plates in order (PRESS) |
| Puzzle kind | `CHOOSE_ANSWER` `PLATFORMS` | `ORDER_SEQUENCE` `PATH` | `CHOOSE_ANSWER` `CARDS` | `ORDER_SEQUENCE` `STORY` |
| Sprouts | Find the same letter as the gate's glowing letter (3 options, distinct shapes, uppercase) | Hop the picture path in story order: seed, sprout, flower (2 to 3 steps, pictures) | Bump the block that shows the thing Mo names ("the watering can"), pictures | Put 3 pictures in order |
| Pathfinders | Which flower starts like the picture? (s for sun) | Spell a 3-letter word from the picture (cat, sun, hen, bug), 4 to 5 stones with 1 or 2 decoys | Bump the word that rhymes with the picture (cat: hat, dog, cup) | Put 3 short sentences in order |
| Explorers | Which vowel completes the word (s_n, c_p)? | Spell a 4 to 5 letter word with a digraph (ship, chest, fish), 6 stones | Bump the doing word that completes the sentence ("The frog ___ over the log": jumps, green, pond) | Put 4 sentences in order |
| Objective (new or interim) | Letter recognition (new; interim `phonemic-awareness` for P, `classification` for S) | Spelling (new; interim `phonemic-awareness`), S `sequencing` | S `vocabulary`; P `phonemic-awareness`; E word types (new; interim `vocabulary`) | `sequencing`, `reading-comprehension` |
| Deliberate submission | The plate latches (Standard 0.5 s) | The order reaches the variant length; an Undo post clears the last stone | One bump or one action press | Each latch appends; the order reaches the length |
| Only movement, never graded | Walking across a plate without stopping; being pushed onto it | Falling in, brushing a stone mid-air, being carried, respawning, stepping off early | Side or top contact; a jump that misses | Walking across a plate; stepping off early |
| World change on success | Vines unwind; gate opens | Letter bridge rises | Block opens; hedges bloom | Page flies home; garden blooms |
| Wrong answer | The flower droops gently and springs back; Mo: "Hmm, try another flower" | The wrong stone sinks a little and pops back; the order resets from that stone | The block wobbles; "Not that one, try again" | The plate dims; the last one clears |
| Hints | 1 Mo points at the gate letter; 2 the letter is said aloud; 3 the right flower glows faintly | 1 the word is sounded out; 2 the first letter glows; 3 the next letter glows | 1 the picture is named; 2 each word is read aloud; 3 the right block twinkles | 1 "What happened first?"; 2 the first picture glows |
| Accessible route | Action button on a flower's post | Walkway posts with the action button | Stand under a block and press action | Action button on each plate's post |
| Replay | New letter and options | New word | New set | New story order |

Variety (P8): press, land, bump, press, with a non-learning movement section between each.

## 8. Collectibles, secrets and routes

| Item | Where | Count | Rule |
|---|---|---|---|
| Lost Letters | Along the path (G1), around and over the pond (G2), the high Dandelion arc (G3), the hidden bandstand (secret) | 20 (5 in the secret) | Instanced (ER-07); "found 14 of 20"; never required; Doubloon rules |
| Torn page | Main route; completed at G4 | 1 | Required; never missable |
| Bonus page | Hidden bandstand | 1 | A discovery like `castle-tapestry-stair`; listed once found |
| Inkling note | Hidden bandstand bench | 1 | Optional; read aloud |
| Keepsake | Chest at G4 | 0 or 1 | Decision CD-9: reuse an existing castle keepsake or none; a new item needs owner approval |

| Route | Path | Needs |
|---|---|---|
| Main | Gate, pond walkway or stones, ramps, lift or stairs, bandstand | Walking only |
| Fun | Pond stones, spring flowers, terrace hops | Optional jumps |
| High | Dandelion Puff arc over tier 2 | Optional ability |
| Secret | Ink barrels, hedge tunnel, hidden bandstand | A stomp or the action button |
| Sprouts guided | Tap-to-move along the main route | LAI-2104S |

## 9. Platforming settings

| | Relaxed | Standard (default) | Challenge |
|---|---|---|---|
| Pond stone gaps | 0.8 m, wide tops | 1.2 m | 1.6 m, smaller tops |
| Commit dwell | 0.8 s | 0.5 s | 0.4 s |
| Spring flower height | 1.5 m | 2.0 m | 2.5 m |
| Lift speed | 0.6 m/s | 0.8 m/s | 1.0 m/s |
| Optional extra hops on tier 3 | Hidden | Shown | Shown, plus one narrower |

The band never changes these, and the setting never changes the learning content (ER-06,
ADR-077).

## 10. Recovery and checkpoints

| Checkpoint | Where | Recovery rule |
|---|---|---|
| CP1 | Garden door | Start; Leave returns to the East Corridor |
| CP2 | Pond bank | A pond splash returns to the nearest bank point (ER-09), never onto a stone |
| CP3a, CP3b | Terrace base, terrace top | A fall from a terrace lands on walkable ground below; no hazard |
| CP4 | Bandstand | Resume point after leaving |

Checkpoints never move back (PR #113 rule); nothing is lost on a fall.

## 11. Save compatibility

New ids only: the Place `castle-enchanted-gardens`, its puzzle ids `garden-flower-gate`,
`garden-letter-leap`, `garden-word-blocks`, `garden-missing-page`, world changes
`GARDEN_GATE_OPENED`, `GARDEN_BRIDGE_RAISED`, `GARDEN_TERRACE_BLOOMED`, `GARDEN_PAGE_RESTORED`, the
discovery `garden-hidden-bandstand` and one pickup change key per Lost Letter. No existing castle id
changes. The Great Storybook garden page joins edition 3 only after decision CD-7; until then the
slice records `GARDEN_PAGE_RESTORED` and the hub line, and the book is unchanged.

## 12. Assets (summary)

Full matrix in the [asset requirements](STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md). Stand-ins are
enough for the first playable build (the Treasure Rush precedent).

| Need | Reuse | New (P0 for the slice) |
|---|---|---|
| Ground, paths, hedges, flowers | `ground-tile-moss`, `path-forest`, `foliage-bush`, `nature-bush-*`, `flower-cluster`, `flower-patch-bare` / `-bloomed` | `sc2-hedge-topiary` (book-spine hedges) |
| Pond and stones | `lily-pad`, `tr2-stepping-stone`, `tr2-spring-lily` | `sc2-letter-stone` (a stone with a letter face) |
| Plates and blocks | `tr2-pattern-pad` | `sc2-flower-plate`, `sc2-word-block`, `sc2-page-plate` |
| Breakables | `barrel`, `prop-wooden-barrel` | `sc2-ink-barrel` (re-tint acceptable) |
| Bandstand and moonwell | None | `sc2-bandstand`, `sc2-moonwell` |
| Characters | `npc-harbor-master` (stand-in body for Mo) | `npc-mo-bramble`, `npc-inkling` |
| Collectibles | `tr2-doubloon` shape | `sc2-lost-letter` |
| Audio | Shared `sfx-target-commit`, `sfx-player-jump`, `-land`, `-recover`, `sfx-platform-bounce`, `-checkpoint`, `sfx-water-splash`, `sfx-crate-break` | `ambient.garden.day`, `music.garden.explore`, `sfx.garden.bloom`, `sfx.garden.letter_collect`, `sfx.garden.page_restore` |

## 13. What exists and what is needed

| Need | State on `main` `d17b530f` | Owner |
|---|---|---|
| Target commits: land, bump, press (ER-01) | Merged; the bridge head bump is in PR #164 | LAI 04 |
| Breakables (ER-02), abilities (ER-04), jump cut (ER-05), platforming settings (ER-06), instanced pickups (ER-07), camera recentre (ER-08), nearest recovery (ER-09) | Merged (host wiring for ER-06 open) | LAI 04 |
| Puzzle kinds `CHOOSE_ANSWER`, `ORDER_SEQUENCE` with `PLATFORMS`, `PATH`, `CARDS`, `STORY` | Exist (`lai/apps/regions/puzzles.py`) | LAI 06 |
| **Letters and words drawn on learning targets** | Options have a `symbol` (eight shapes) and a `label`; the 3D targets show symbols only. A readable letter or word face on a stone, plate or block is needed (CR-4) | LAI 01 (puzzle layer) with LAI 02; LAI 06 confirms the schema |
| Gameplay commits building submissions (ADR-076) | Proposed ADR; implemented for the creek | LAI 06, LAI 01 |
| A new Place with its own Area entered from a bundled-manifest room | Reuses `gameplay.portals` and the Crocodile Creek trail-portal host handling (CR-5), which waits on the owner's cove v11 decision; until then, entry from the Place page | LAI 01 (handling), LAI 02 (castle opt-in), LAI 05 (clearance) |
| Scripted Inkling sighting | NPC placement exists; a short authored walk is new (CR-2) | LAI 04 to decide; content LAI 02 |
| New literacy skills | Not in the catalog | LAI 06 (decision CD-6) |
| Narration of letters and words | Polly speech lines (`castle_lines.py` pattern) | LAI 02 content, Django speech |

## 14. Acceptance criteria for the slice (owner playtest)

1. The garden is entered by walking through a door (or from the Place page while the door is
   flagged off) and left the same way; leaving returns to the castle in 3D.
2. The whole adventure takes 5 to 10 minutes for a first-time Pathfinder on Standard.
3. Every required step is reachable by walking, ramps and the lift; no required jump.
4. Each of L1 to L4 accepts its play action and the action button, and both build the same
   submission.
5. A fall, a splash, a mid-air brush, a carried arrival or a respawn never submits an answer and
   never appears as a mistake.
6. Each band sees its own variants; Sprouts complete it with pictures, letter shapes, narration
   and tap-to-move.
7. Each correct answer changes the world visibly (gate, bridge, bloom, page).
8. Wrong answers get a kind response and the hint ladder; nothing is lost.
9. Twenty Lost Letters exist; "found N of 20" is shown; none is required.
10. The hedge tunnel secret is found by breaking the ink barrels and leads to the bonus page and
    the Inkling note.
11. The Dandelion Puff works only in its zone, has no timer and is never needed.
12. Mo Bramble greets, demonstrates and celebrates from fixed spots; the Inkling sighting is short,
    skippable and not frightening; no character follows.
13. Relaxed, Standard and Challenge change only movement; evidence and rewards are identical.
14. Replay serves new variants and grants nothing twice.
15. The shipped castle, its rooms and every child's castle progress are unchanged.
16. Under reduced motion there are no camera swings and the bloom fades rather than swirls.
17. It runs within the engine's tablet budget (provisional 30 FPS, about 150 draw calls).
18. The finale feels like an ending: the page flies home, the garden blooms, Quill has a new line.

## 15. Reconciliation with increment 1 (2026-12-01)

Increment 1 uses only what `main` runs today. Where the build differs from sections 5 to 13, this
section is current.

| Design | Built | Why |
|---|---|---|
| About 36 x 56 m; ramps no steeper than 1:6; tiers at +1, +2 and +3 m; a lift to the bandstand | 36 x 64 m. Stairs with 0.25 m steps; tiers at +0.75, +1.5 and +2.25 m; the bandstand is on the lawn, reached by 9 steps down from tier 3; no lift | Engine platforms are boxes (no ramp shape), and quarter-metre stairs are the creek's walking route. A required lift would be a ride, which the jumping standard keeps optional |
| Five lily stones with letter decoys | Four letter stones (Explorers spell four letters; the other bands use three), two practice stones and two plain decoy stones | An `ORDER_SEQUENCE` grades a full permutation, so a distractor must be a decoy platform (LAI 06) |
| Answers on the plates, stones and blocks | Each target is the creek's answer alias: landing chooses its post, and the post's action button makes the same choice. The face on each target shows the post's label (`answerMarks`) | Already on `main` (#128). Both routes build the same submission (acceptance 4) |
| L3 head bump | The blocks are declared `BUMP` targets now. Until the head-bump wiring (PRs #164, #166) is merged, the lectern under each block answers with the action button | Avoids private engine work; a seed version bump is not needed when it lands |
| Lost Letters, ink barrels, hedge tunnel, hidden bandstand, bonus page, Inkling note, Dandelion Puff | Data only (`LETTER_SPOTS`, `SECRET`) | They need the bridge pickups (PR #184), breakables (PR #185) and the ability override (PR #167). Increment 2 places them |
| Chest at G4 (CD-9) | No chest; `GARDEN_PAGE_RESTORED` is the completion record | The recommended answer to CD-9 |
| Garden door in the East Corridor | Entry from the castle's Place page ("Visit The Enchanted Gardens", once Django publishes the Area) and the harbor's card for Django Places | CR-5 waits on the creek portal and the owner's cove v11 decision |
| Leaving returns to the castle in 3D | The scene names `storykeeper-castle` (`copy.altNavRegionId`). The link reads "Leave the gardens"; it reaches the castle once PR #195 is merged (the harbor until then) | PR #195 adds the field |
| Mo Bramble and the Inkling | Scenery stand-ins at fixed spots; no dialogue yet | NPC content and narration are increment 2; the scripted sighting is CR-2 |

