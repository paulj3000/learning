# Storykeeper Castle 2.0: The Inkstorm (game design)

- **Status:** Proposed (owner Priority 2, 2026-11-30); reconciled 2026-12-01. Nothing here changes the shipped castle on `main`, which the owner accepted on 2026-12-01 as the Castle 1.0 baseline. The owner authorized the wing architecture and the vertical slice (SC-R13-01, SC-R13-02) the same day. Increment 1 is on `feature/sc-r13-01-enchanted-gardens`; the open decisions are in the implementation plan, section 6.1.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30 (against `main` `d17b530f`)
- **Related ADRs:** ADR-008, ADR-020, ADR-027, ADR-028, ADR-033, ADR-047, ADR-049, ADR-050, ADR-053, ADR-059, ADR-063, ADR-065, ADR-073, ADR-076 (Proposed), ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** GitHub #171 (epic), #172 to #176; Trello #316 (subproject), SC-R13-00 to SC-R13-10 (#317 to #327); Trello #11 (castle subproject), SC-JMP-04, -05, -06, -07, -08 (absorbed, see the plan); GitHub #99
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md); [TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md) (the pattern this follows); [regions/STORYKEEPER_CASTLE_REBOOT_ROADMAP.md](regions/STORYKEEPER_CASTLE_REBOOT_ROADMAP.md) (the shipped castle); [adventure standards](adventures/README.md)

## Document set

| Document | What it holds |
|---|---|
| This document | Why, the castle hub, story, characters, mechanics, adventure catalog, Great Storybook, rules |
| [STORYKEEPER_CASTLE_2_LEVEL_SCHEMATICS.md](STORYKEEPER_CASTLE_2_LEVEL_SCHEMATICS.md) | Hub map, wing schematics, routes, checkpoints, platform counts |
| [STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md](STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md) | Skills, the educational gameplay matrix by band, evidence, rewards, progression |
| [STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md) | The Garden of Scattered Letters: schematic, learning, engine, assets, acceptance |
| [STORYKEEPER_CASTLE_2_ENGINE_REQUIREMENTS.md](STORYKEEPER_CASTLE_2_ENGINE_REQUIREMENTS.md) | Reuse of ER-01 to ER-16 and new needs for LAI 04 |
| [STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md](STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md) | Reusable assets and the new asset, audio and narration matrix for LAI 07 |
| [STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md](STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md) | Audit, reconciliation, phases, sprints, dependency matrix, tickets, owner decisions |
| [STORYKEEPER_CASTLE_2_PLAYTEST_CHECKLIST.md](STORYKEEPER_CASTLE_2_PLAYTEST_CHECKLIST.md) | The owner's playtest of the slice |

## 1. Why 2.0

The castle on `main` is complete as the reboot (SC-R01 to SC-R12) defined it: ten rooms on one
floor, the Great Storybook, keepsakes, the Castle Director, the Writing Room and one adventure per
band. The audit (implementation plan, section 1) found that it still plays like a website inside a
3D frame:

| Today | Effect on the child | Principle it misses |
|---|---|---|
| Every learning step is the `AdventureStepCard` drawn over the 3D view; pads are a second way to answer only five step types | Play stops to answer a quiz | P2 Learn by doing |
| Most room objects are read-aloud toasts; the Trophy Room, Observatory, Costume Room and East Corridor are display only | Rooms are looked at, not played | P3 The world answers back, P5 Dense spaces |
| One flat floor, low static pads, jumping only decorative | Movement is not fun on its own | P1 Movement is fun |
| Adventures start from a Place page or Quill's quest list | Menus before play | Assignment rule: no unnecessary menus |
| No sound files (18 missing), grey-box art | The castle feels empty | Environmental storytelling |
| Story worlds behind the book (SC-JMP-04) never built | The Great Storybook is a progress page, not a gateway | P4 Variety, replay |

Castle 2.0 keeps everything that works (section 19) and adds **playable wings and story worlds** in
which literacy is something the child does with their feet and hands: landing on letters, bumping
word blocks, pressing page plates, carrying words, turning bookshelves.

## 2. Gameplay philosophy

The castle follows [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md) P1 to P14
unchanged. That document says LAI 02 was not asked to redesign at the time; the owner's
Priority 2 assignment of 2026-11-30 now asks for this design, still gated on the Crocodile Creek
slice (owner decision O-11 for Treasure Rush remains open; see decision CD-13).

Castle-specific rules on top of the principles:

| # | Rule | Why |
|---|---|---|
| K1 | **No required jump, anywhere.** Every required route has a walking, ramp or lift route; jump routes lead to shortcuts, collectibles and secrets | CLAUDE.md "Adventures": Storykeeper Castle does not need jumping; [jumping standard](adventures/jumping-standard.md) rule 3 |
| K2 | **The shipped castle is the hub and stays as it is on `main`** until 2.0 is accepted. New play lives in new wings (their own Places and 3D Areas); the hub gains only door hooks behind a flag | Owner MVP QA baseline (realm redesign roadmap, section 1); draw calls are at 300 of 300 |
| K3 | **Reading is the verb, not the gate.** Letters, words and sentences are objects in the world; Sprouts play from pictures, letter shapes and narration | CLAUDE.md age bands; P9 |
| K4 | **Mysterious, never frightening.** Dim rooms are lantern-lit and warm; the Inkling is shy and kind; nothing chases, no darkness timers, no jump scares | Assignment (Luigi's Mansion principles without fear); calm engagement |
| K5 | **Walk in, play, walk out.** Wings and story worlds are entered through doors and book pages, not menus; the card route stays as the accessible alternative | Assignment section 3 |
| K6 | **One engine, one backbone.** Three.js engine bridge, Django content, canonical progress and evidence models; no castle-only store, catalog or scoring | ADR-020, ADR-033 |

### Design references (principles only)

Nothing is copied: no characters, names, art, music, layouts or branding (P14).

| Reference | Principle borrowed for the castle |
|---|---|
| Super Mario 64 | A hub building whose doors and paintings lead to varied courses; secret passages; stars-for-progress pacing, here as restored pages |
| Luigi's Mansion | Room-by-room mysteries solved by interacting with furniture and light; discoveries hidden in ordinary objects; told without fear (K4) |
| The Legend of Zelda | Environmental puzzles with a clear cause and effect; a new ability or key reopens old rooms |
| Banjo-Kazooie | Themed worlds with a strong identity; memorable, chatty characters at fixed spots; collectible trails |
| LEGO adventure games | Approachable puzzles, breaking and rebuilding objects, building to progress |
| Roblox adventure courses | Short obstacle runs, frequent checkpoints, forgiving recovery |

## 3. Core gameplay loop

```mermaid
flowchart LR
    H[Explore the castle hub] --> D[Walk through a wing door or into a book page]
    D --> P[Run, climb, hop, push, carry]
    P --> L[Solve with letters, words and pages]
    L --> W[The castle changes: ink drains, bridges of words rise, shelves turn]
    W --> R[Find a story page, celebrate]
    R --> B[The Great Storybook grows; a new wing or world opens]
    B --> H
    P -. optional .-> S[Lost Letters, secret passages, hidden pages]
    S --> R
```

## 4. The castle hub: interconnected wings

### Continuous castle or discrete wings

| Option | For | Against | Recommendation |
|---|---|---|---|
| A. Wings as **new Places with their own Django 3D Areas**, entered from doors in the shipped castle (ADR-073 and Crocodile Creek pattern) | Reuses AreaPuzzle kinds, ADR-076 commits, the engine bridge and per-Area platform budgets; the shipped castle, its save contract and draw-call budget are untouched; each wing is reviewable alone | A short transition at each door; the hub stays a TypeScript manifest until LAI-0805 | **Recommended (decision CD-2)** |
| B. Give the whole castle a Django Area and rebuild it there | One space | Rewrites the accepted castle and children's castle progress; breaks K2 | Not recommended |
| C. Add play to the bundled castle manifest | No new Places | No AreaPuzzles (no `WorldRegion`), scenery, lights and draw calls already at their caps | Not recommended |

### The hub and its wings

Existing rooms keep their ids and roles (the room ids are a save contract,
`castleLayout.ts` `CASTLE_ROOM_IDS`). New wings are reached by doors that replace existing decor
pieces one for one, so the draw-call count does not rise (decision CD-11).

| Area | Kind | Entered from | Role in 2.0 | Phase |
|---|---|---|---|---|
| Entry Hall `entry-hall` | Existing room | Harbor | **Grand entrance hall.** Spawn; the movement tutorial (SC-JMP-06, absorbed) as an optional "apprentice warm-up" | 1 (tutorial in 3) |
| Story Hall `story-hall` | Existing room (hub) | Entry Hall | **The heart.** Keeper Quill gives the apprentice their first task; the Inkstorm map on the wall shows which wings are restored | Existing |
| Great Library `great-library` | Existing room | Story Hall | The Explorer arc stays. The **Great Storybook** on its dais becomes the **Storybook Gate** into story worlds (section 12). A new upper door leads to the Clockwork Library | 5 |
| Enchanted Gardens `castle-enchanted-gardens` | **New wing (Place + Area)** | East Corridor garden door | Letter Leap, the vertical slice | 2 |
| Clockwork Library `castle-clockwork-library` | New wing | Great Library upper door | Turning bookcases, shelf lifts, the Missing Pages | 3 |
| Wordsmith Workshop `castle-wordsmith-workshop` | New wing | Illustration Studio side door | Carry and combine word blocks to mend machines; builds on the Painted Words | 3 |
| Clock Tower `castle-clock-tower` | New wing, vertical | Story Hall stair | The Grammar Tower climb; the tower's Ink Clock is where the Inkstorm began | 4 |
| Observatory, the Star Stair `castle-star-stair` | New wing, vertical | Setting Tower | Constellation words; Professor Orion's telescope works for real | 4 |
| Undercroft `castle-undercroft` | New wing (the "forgotten dungeon", lantern-lit, K4) | Secret Chamber round door | The Riddle Vault: clues from every wing open the last chamber | 6 |
| Hidden passages | Inside wings and between them | Tapestry nook (existing), shelf doors, hedge tunnels | Optional shortcuts and secrets; never required | All |
| Trophy Room `trophy-room` | Existing room | East Corridor | **Hall of Heroes**: keepsakes and restored-world plaques (display only, never grants, as today) | 6 |
| Writing Room `castle-writing-room` | Existing Place | Library secret door, Place card | The finale's creative writing: the child writes the Inkling's ending | 6 |
| Secret Chamber `secret-chamber` | Existing room | Tapestry nook | Unchanged; its sealed round door finally opens to the Undercroft | 6 |

Unlocking: each wing door opens on an existing or new world change (`requiresChangeKeys`), so the
order is gentle and visible. The first wing (Enchanted Gardens) is open to every band from the
start. Nothing is ever locked again once opened.

## 5. Story: The Inkstorm (proposed, decision CD-4)

### Premise

The castle's great Ink Clock keeps every story in the castle in its proper order. One stormy
night it **skipped a tick**. A gust of bright, magical ink burst out of the Clock Tower and swept
through the halls: the **Inkstorm**. Letters slid off book spines, words flew out of signs, pages
tore loose from the Great Storybook and whole story worlds were left half-written, with grey,
unfinished patches where colour should be.

Keeper Quill cannot mend it alone. The child arrives as the castle's newest **apprentice
Storykeeper**, with a small enchanted quill that can catch loose letters and set them back in
place.

### Arc

| Act | Where | What happens | What the child learns and gains |
|---|---|---|---|
| **Beginning: the apprentice** | Entry Hall, Story Hall, Enchanted Gardens | Quill names the child apprentice. In the gardens the child meets Mo Bramble, the gardener, whose flower beds have been scrambled into letters. Restoring the garden page shows the first **glimpse of the Inkling**, a small, shy creature made of ink that scurries away, leaving a trail of letters | Letters and sounds; the first restored page; the garden door stays open for replay |
| **Middle: the scattered wings** | Clockwork Library, Wordsmith Workshop, Star Stair, Clock Tower, two story worlds | Each wing has a missing page and a broken mechanism. The child finds the **Inkling's notes** in each wing: a few words, always unfinished. Tilly Tock, the clockmaker's apprentice, explains that the Ink Clock skipped because one story in the castle has **no ending**. In the Clock Tower the child resets the clock and learns the truth: the Inkling is a character from a story nobody finished, looking for its own ending | Spelling, word types, sentences, sequencing; each wing restored changes the hub (colour returns, a fountain of words in the Story Hall, the tower chimes) |
| **Finale: the ending** | Undercroft Riddle Vault, Writing Room, Story Hall | Clues from every wing open the Riddle Vault, where the Inkling has been keeping the lost unfinished story safe. The child, with Quill and Ember lighting the way, **writes the ending** in the Writing Room. The Inkling gets a name chosen by the child from safe, curated options, the Great Storybook's last page fills, and the castle is fully restored | Narrative structure and creative writing; the finale world change; the Inkling becomes a friendly helper who appears at story points afterwards (never follows) |

### Recurring mystery

"Who is leaving the letter trails?" Every wing has one optional **Inkling sighting** (a scripted
moment at a fixed spot) and one **Inkling note**. Notes are collected in the castle guide. A child
who reads them all can guess the truth before the Clock Tower reveals it; a child who skips them
still understands the finale.

### Secrets

| Secret | Where | Found by | Reward |
|---|---|---|---|
| Hidden hedge tunnel | Enchanted Gardens | Breaking two ink barrels on the terraces | A bonus page and Lost Letters (vertical slice) |
| The shelf behind the shelf | Clockwork Library | Turning a bookcase the "wrong" way | A shortcut to the reading loft |
| The silent cog | Clock Tower | A head bump on a loose cog | A Lost Letter trail up the outside of the tower |
| The comet window | Star Stair | Spelling the hidden constellation | A night-sky view and a bonus page |
| Ember's lantern path | Undercroft | Following warm footprints after Ember's scene | A shortcut to the vault |
| Existing: tapestry nook, Secret Chamber, mouse door | Hub | Unchanged | Unchanged (`blank-page-storybook`, `tiny-brass-knob`) |

## 6. Characters

Characters stand at story points, introduce, demonstrate, hint when asked and celebrate (P10).
**No character follows the child.** All new characters are original and need owner approval of
names (CD-4) and NPC Manager content (`npc-standard.md`).

| Character | Kind | Status | Where | Role |
|---|---|---|---|---|
| **Keeper Quill** | Magical keeper of the castle (existing persona) | Existing (`quill_content.py`, stand-in model) | Story Hall | Mentor; gives the apprentice task; celebrates each restored page; voices the Inkstorm map |
| **Professor Orion** | Human astronomer (existing) | Existing (`orion_content.py`, stand-in) | Setting Tower, Star Stair | Constellation words; his telescope becomes playable |
| **Ember** | Friendly dragon (existing) | Existing, gated (`ember_content.py`) | Story Hall hearth; Undercroft finale | Lights the lantern path in the finale |
| **Mo Bramble** | Human gardener, cheerful and muddy-booted | New | Enchanted Gardens gate and bandstand | Introduces Letter Leap; reacts as the garden blooms |
| **Tilly Tock** | Human clockmaker's apprentice, the child's age-mate and fellow apprentice | New | Wordsmith Workshop, Clock Tower | Explains the Ink Clock; demonstrates carrying and turning mechanisms |
| **The Inkling** | Magical creature of ink, shy, kind, curious | New | Scripted sightings at fixed spots; the Undercroft | The recurring mystery; never chases; never scary |
| **Story-world characters** | One host per world (section 12) | New, per world | Their world's entrance and finale | Each world's guide |
| Chatty the Parrot | Companion | Existing | Unchanged | Companion behaviour unchanged |

Scripted encounters: an encounter is a short, skippable sequence at a fixed spot (the character
walks a few steps, gestures, speaks a line, then stands). It is never a cutscene that takes the
camera away from a child who wants to move (see engine requirement CR-2).

## 7. Movement

| Mechanic | Castle use | Source |
|---|---|---|
| Walk, run, sprint | Everywhere | Existing controller, castle locomotion profile |
| Jump (optional), jump cut | Shortcuts, collectibles, secrets, answer stones that also have a press route | Existing jump; ER-05 |
| Climb stairs, ramps, lifts | Every required vertical route | Existing ramps and moving platforms |
| Moving platforms, shelf lifts, turntables | Clockwork Library, Clock Tower | Existing engine platforms |
| Bounce pads (spring flowers, page springs) | Gardens, story worlds | Existing bounce pads |
| Head bump | Word blocks and secret cogs | ER-01 (bridge head bump in PR #164) |
| Break | Ink barrels, sealing-wax plugs | ER-02 |
| Carry and place | Word blocks, pages, gears | ER-10 (not started) |
| Turn mechanisms | Bookcases, clock hands, telescope rings | ER-11 (not started) |
| Wind and updraft | Sky world, tower air vents | Existing forces |
| Guided tap-to-move | Sprouts | LAI-2104S |

Sprouts keep flat markers and no jump steps (`platformingByBand`), and get guided tap-to-move.

## 8. Collectibles

| Collectible | Count | Purpose | Rules |
|---|---|---|---|
| **Lost Letters** | About 20 per wing or world | Exploration trails that show the fun line; "found 14 of 20" per wing | The Doubloon rules (Treasure Rush O-5): never spent, never compared, never a score, no COINS, never required |
| **Story pages** | One main page per wing or world | Progress; each restores a Great Storybook page | Always on the main route; never missable |
| **Bonus pages** | One per wing, hidden | Secrets; extend the Great Storybook with listed-once-found pages | Optional, like `page-tapestry` today |
| **Inkling notes** | One per wing | The mystery | Optional; read aloud |
| **Keepsakes** | Existing items preferred | Achievements in the Hall of Heroes | Existing reward rules; nothing granted twice |

## 9. Abilities (zone-scoped, ER-04)

| Ability | Where | Effect | Rule |
|---|---|---|---|
| **Dandelion Puff** | Enchanted Gardens terraces | Higher, floatier jump inside the terrace zone | No timer; fades when leaving the zone; never required |
| **Quill Glide** | Clock Tower outside ledges | Slow fall over walkable ground | Needs an owner decision on gliding (decision CD-15, as Treasure Rush's Windwing Feather) |
| **Lantern Light** | Undercroft | Reveals ink footprints and hidden letters | A presentation ability, no movement change |

An ability is never an item, never purchasable and never saved.

## 10. Educational interactions (summary)

Full matrix in the [learning design](STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md). Every learning
action is a deliberate commit (ADR-076); a fall, a miss or a recovery is never graded.

| Interaction | Play action | Literacy focus | Puzzle kind (existing) |
|---|---|---|---|
| Letter Leap | Land on letter stones in order | Letters, phonics, spelling | `ORDER_SEQUENCE` `PATH` |
| Flower Gate | Step on the flower with the right letter or sound | Letter recognition, first sounds | `CHOOSE_ANSWER` `PLATFORMS` |
| Word Blocks | Head-bump the block with the right word | Vocabulary, rhyme, word types | `CHOOSE_ANSWER` `CARDS` |
| The Missing Pages | Press page plates in story order | Sequencing, comprehension | `ORDER_SEQUENCE` `STORY` |
| Word Shelves | Carry word books to the right shelf | Grammar: naming, doing and describing words | `SORT_ITEMS` `SHELVES` |
| Sentence Bridge | Land on word stones to build a sentence | Sentence construction | `ORDER_SEQUENCE` `PATH` |
| Clockwork Shelves | Turn bookcases to follow written directions | Reading for instructions | `NAVIGATE_ROUTE` `MAP` |
| Riddle Vault | Find clues, then choose the answer by pressing | Inference, critical thinking | `CHOOSE_ANSWER` `PLATFORMS` |
| The Painted Words | Existing adventure, kept; its pads gain landing commits | Phonemic awareness | Existing |
| The Writing Room | Existing; the finale's ending | Creative writing, narrative structure | Existing (`StoryArtifact`) |

## 11. Adventure catalog

The **main story** is nine chapters (one per wing or world); bonus adventures follow. Phase
numbers refer to the [implementation plan](STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md).

| # | Adventure | Wing or world | Main mechanics | Literacy objectives | Bands | Phase | Engine needs |
|---|---|---|---|---|---|---|---|
| 1 | **The Garden of Scattered Letters** (vertical slice) | Enchanted Gardens | Letter Leap, flower gate, word blocks, page plates, breakables, Dandelion Puff | Letter recognition, phonics, spelling, vocabulary, sequencing | S, P, E | 2 | ER-01, 02, 04 to 09 (merged) |
| 2 | **The Clockwork Library: The Missing Pages** | Clockwork Library | Turning bookcases, shelf lifts, page hunt, page plates | Sequencing, comprehension, following instructions | S, P, E | 3 | ER-11, CR-1 |
| 3 | **Wordsmith Workshop: The Sentence Machines** | Wordsmith Workshop | Carry word blocks, sort to shelves, sentence bridge | Grammar, sentence construction | P, E (S: picture sorting) | 3 | ER-10 |
| 4 | **The Star Stair** | Observatory | Climb, telescope rings, constellation spelling | Spelling, vocabulary | S, P, E | 4 | ER-11 |
| 5 | **The Grammar Tower** | Clock Tower | Vertical climb, word blocks, clock-hand turning | Word types, punctuation (Explorers), story order | P, E (S: picture route) | 4 | ER-11, ER-15 optional |
| 6 | **The Whispering Woods** (story world) | Storybook Gate | Phonics trail, bounce flowers, hollow-log tunnels | Phonics, rhyme | S, P, E | 5 | ER-01, 07 |
| 7 | **The Mixed-Up Market** (story world, medieval village) | Storybook Gate | Carry and deliver signs, sort stalls | Vocabulary, sentence building | P, E | 5 | ER-10 |
| 8 | **The Riddle Vault** | Undercroft | Lantern Light, clue hunt across wings, choose by pressing | Inference, comprehension | S, P, E | 6 | ER-04, ER-14 |
| 9 | **The Inkling's Ending** (finale) | Writing Room and Story Hall | Writing, naming, castle-wide transformation | Narrative structure, creative writing | S, P, E | 6 | CR-3 |
| B1 | The Painted Words (existing, upgraded) | Illustration Studio | Pads become landing commits | Phonemic awareness | P | 3 | ER-01 |
| B2 | The Castle's Secret Door (existing Explorer arc) | Great Library | Unchanged | Existing | E | Kept | None |
| B3 to B8 | Further story worlds: Coral Reading Room (underwater), Sunscript Dunes (desert), Skyquill Isles (sky islands), the City of Runes (lost civilization), the Story Express (railway), the Giant's Teacup Kitchen (original fairy tale) | Storybook Gate | One identity each (section 12) | Various | Various | After release, one at a time | Varies; railway needs ER-13 |

Existing adventures (`quills-picture-story`, `the-storykeepers-tale`, `the-painted-words`, the
Secret Door chapters, the Writing Room stories) stay playable and keep their progress.

## 12. The Great Storybook redesign

**Today:** a read-only page list derived from world changes, with a 3D book on the library dais
(3 required slots plus 1 bonus), editions 1 and 2, protected page keys.

**2.0:** the Great Storybook becomes the **Storybook Gate**. Each restored world page in the book
is also a door: walking up to the open book and stepping onto its glowing page carries the child
into that story world (a separate Place and Area, entered like a wing). This absorbs SC-JMP-04
(portals) and SC-JMP-05 (story-world template).

| Keep | Change (decision CD-7) |
|---|---|
| Pages derived from world changes, never stored | Edition 3 adds a page per wing and world. Earlier finishers keep their seals and see "more pages", never "missing" (the existing edition rule) |
| Protected page keys | New keys are added to the protected list |
| A page counts only at its own location slug | Each wing and world is its own location slug |
| The 3D book on the dais | The book shows chapters (one spread per wing) so its slot count does not grow without limit; the "3 + 1" test is replaced by a per-chapter test |
| Read-only storybook API | Unchanged; the response gains chapter grouping |

### Story worlds

Each world has its own gameplay identity and objective. The child participates in the story: they
are a character in it, and the story continues only through what they do.

| World | Setting | Gameplay identity | Objective | Host character |
|---|---|---|---|---|
| The Whispering Woods | Enchanted forest | A trail of sound stones; bounce flowers; hollow logs that echo a sound | Phonics, rhyme | Hazel, a forest guide (human) |
| The Mixed-Up Market | Medieval village | Signs blown off the stalls: carry each word to its stall, then build the town crier's sentence | Vocabulary, sentence building | The Town Crier, Bartholomew (human) |
| Coral Reading Room | Underwater kingdom (bubble lifts, no swimming) | Ride bubble lifts between kelp shelves to find the lines of a sea poem | Comprehension, rhyme | Pearl the seahorse librarian |
| Sunscript Dunes | Desert expedition | Dig sand-covered glyph tiles (breakables) and decode words | Decoding, spelling | Professor Amara Sands (human explorer) |
| Skyquill Isles | Sky islands | Wind and updraft hops between islands; place cloud words in story order | Narrative structure | Captain Nimbus, a cloud-ship pilot (human) |
| The City of Runes | Lost civilization | Pressure plates and rotating rune doors; riddles | Inference, critical thinking | Ru, a stone guardian (friendly) |
| The Story Express | Magical railway | A guided rail ride; choose the track that keeps the story in order | Sequencing, cause and effect | Conductor Juniper (human) |
| The Giant's Teacup Kitchen | Original fairy tale | Tiny-sized platforming across a giant's table | Vocabulary of size and comparison | Grizelda, a gentle giant cook |

## 13. Difficulty

Two independent dials (as Treasure Rush): the **learning band** (Sprouts, Pathfinders, Explorers)
changes the letters, words, reading load and steps; the **platforming setting** (Relaxed,
Standard, Challenge, ADR-077 Proposed, ER-06) changes gaps, platform speeds, coyote and buffer
windows and which optional platforms exist. Neither reads the other. An easier platforming setting
never reduces learning evidence or rewards.

## 14. Accessibility

| Need | Design |
|---|---|
| Non-jump route | Every required route walks, climbs a ramp or rides a lift (K1) |
| Precise movement not possible | Every learning target also accepts the action button (`ACTION` commit) |
| Sprouts | Guided tap-to-move, flat markers, picture and letter-shape prompts, narration of every prompt |
| Reading | Every prompt readable aloud (Polly through Django, ADR-049); optional word highlighting for Pathfinders |
| Visual and audio cues | Letters are large, high-contrast and always paired with a picture or sound; correct actions have a sound and a visible world change |
| Hints | A hint ladder on request and after tries; a hint never costs anything |
| Recovery | Checkpoints in every section; a fall returns the child to the nearest safe point (ER-09) with nothing lost |
| Reduced motion | No camera swings, slower platforms (existing 60 percent), ink transformations fade instead of swirl |
| Replay | Every wing replays with new variants; nothing granted twice |

## 15. Progression

```mermaid
flowchart TB
    G[Enchanted Gardens<br/>open from the start] --> L[Clockwork Library]
    G --> W[Wordsmith Workshop]
    L --> S[Star Stair]
    W --> T[Clock Tower]
    S --> T
    G --> SB[Storybook Gate: first world]
    T --> SB2[Storybook Gate: second world]
    T --> U[Undercroft Riddle Vault]
    SB --> U
    U --> F[The Inkling's Ending]
```

Each wing restores one hub change (colour returns to its corridor; a fountain of words; the tower
chimes) so progress is visible from the Story Hall. Bands follow the same map with their own
variants. Unlock keys are world changes; nothing is locked by a score.

## 16. Replayability

Variants rotate per visit (existing puzzle variants, up to 8 per band). Lost Letters show "found
14 of 20" and invite a return. Bonus pages and Inkling notes reward exploration. A replay grants
practice and fresh variants, never a second reward.

## 17. Environmental feedback and audio

Restoration is shown, not told: grey ink drains from walls, letters fly back onto signs, flowers
bloom in the shape of the word just spelled, shelves click into place, the clock chimes. Audio:
each wing has an ambient bed and a music state through the Sound Manager (ADR-050), short
celebratory stingers for a restored page, and Polly narration for prompts and character lines.
The shipped castle's 18 missing cues are a dependency tracked on SC-R06 and SC-R12, not part of 2.0.

## 18. Failure and recovery

No lives, no game over, no timers on required play. A missed jump, a fall or a bump costs a few
seconds and is never an answer (ADR-076). A wrong deliberate answer gets a kind line, the world
does not change, and the child tries again; hints appear on request and after tries.

## 19. Save compatibility and what is preserved

| Preserved exactly | How |
|---|---|
| The ten room ids, checkpoints, completions, discoveries, keepsakes and pages pinned in `castleSaveContract.test.ts` | Append only; new wings use new ids |
| The Great Storybook editions and seals | Edition 3 follows the existing rule |
| Existing adventures and quests, including resume-from-answers (ADR-027) | Unchanged; new chapters are new content |
| The Castle Director (ADR-065) | Gains authored events for wings; still picks only an id; grants nothing |
| Keepsakes and reward rules | Reused; new keepsakes only with owner approval |
| The Writing Room and `StoryArtifact` | Reused for the finale |
| The Painted Words word bank and A/B sets | Reused |
| Sprouts card-first on the Place page | Kept until the Sprouts playtest (SC-R11-02) unless the owner decides otherwise (CD-10) |
| Phaser views | Unchanged here; retirement stays SC-R10-03 |

## 20. Mobile considerations

Tablet first: wings are compact (about 36 x 56 m outdoors, smaller indoors), each wing is its own
Area within its own draw-call budget, touch controls follow the gameplay UI contract, and the
action button reaches every target. Performance budgets are those of the engine (provisional 30
FPS on the target tablet).

## 21. Development phases

| Phase | Scope | Gate |
|---|---|---|
| 0 | This design, audit, schematics, handoffs, design PR | Owner approves the design (D2) |
| 1 | Wing architecture (Place, Area, door hook), letter labels on targets, new skills, slice assets | Crocodile Creek accepted; owner approval to start |
| 2 | The Garden of Scattered Letters slice; owner playtest | **Owner acceptance of the slice** |
| 3 | Clockwork Library, Wordsmith Workshop, Painted Words landing upgrade, movement tutorial | Owner playtest per wing |
| 4 | Star Stair, Clock Tower | Owner playtest |
| 5 | Storybook Gate, first two story worlds | Owner playtest |
| 6 | Undercroft, finale, Hall of Heroes, integration, release acceptance (LAI 05) | Owner acceptance |

Milestones: **Alpha** is the accepted slice (Phases 1 and 2); **Beta** is the main story through
the Clock Tower (Phases 3 and 4); **Release** adds the Storybook Gate, the finale and acceptance
(Phases 5 and 6). Sprint estimates are in the implementation plan, section 7.

## 22. Acceptance criteria for Storykeeper Castle 2.0 (whole redesign)

1. The shipped castle, its save contract and every child's castle progress are unchanged until the
   owner accepts 2.0.
2. Every wing and world is entered by walking through a door or a book page; the card route stays
   available as the accessible alternative.
3. No required route needs a jump; every learning target accepts the action button.
4. Every learning interaction is a deliberate commit graded by Django; a fall, miss or recovery is
   never evidence.
5. Two consecutive learning interactions never use the same mechanic (P8).
6. Each band has its own variants; Sprouts can play from pictures, letter shapes and narration.
7. No timers on required play, no lost rewards, no streaks, no leaderboards, no paid or random
   rewards.
8. Every restored page shows a world change in its wing and in the hub.
9. Lost Letters follow the Doubloon rules; nothing is granted twice on replay.
10. Characters stand at story points; none follows the child; the Inkling is never frightening.
11. All new art and audio is original or licensed under ADR-028 and recorded in the ledger.
12. The owner's playtest checklist passes for each phase.
