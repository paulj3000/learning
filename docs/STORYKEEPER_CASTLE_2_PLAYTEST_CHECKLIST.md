# Storykeeper Castle 2.0: The Garden of Scattered Letters owner playtest checklist

- **Status:** Proposed. For the owner's playtest of the vertical slice in Phase 2. Increment 1 (stand-ins; no Lost Letters, secret, ability, NPC dialogue or door yet) can be played locally after `load_content`, `seed_castle_gardens` and `publish_castle_gardens`. Items that need increment 2 are listed in the vertical slice, section 15. Every box starts unticked; only the owner ticks a box, and no box is ticked from unit tests.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-053, ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** SC-R13-02 (the slice), SC-R13-10 (integration and acceptance)
- **Canonical sources:** [STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md) (acceptance criteria, section 14); [regions/storykeeper_castle_acceptance.md](regions/storykeeper_castle_acceptance.md) (the shipped castle, unchanged)

## Setup

1. Use the integration candidate named on the SC-R13-02 card. Record its SHA, browser, device and
   viewport.
2. Local database prepared with the README's step 7 plus the slice's seed command (named on the
   card when it exists).
3. Three children: one Sprout, one Pathfinder, one Explorer. For section E, set each platforming
   setting in turn (Relaxed, Standard, Challenge).
4. Play each band once on a tablet (or a tablet-sized window) and once with keyboard only.

## A. First impressions (play before reading the design)

| # | Check | S | P | E |
|---|---|---|---|---|
| A-1 | It feels like a game, not a page of questions | [ ] | [ ] | [ ] |
| A-2 | It is clear where to go next without reading instructions | [ ] | [ ] | [ ] |
| A-3 | Mo Bramble's welcome makes the goal clear in one or two lines | [ ] | [ ] | [ ] |
| A-4 | The garden feels mysterious and cheerful, never frightening | [ ] | [ ] | [ ] |
| A-5 | It takes 5 to 10 minutes | [ ] | [ ] | [ ] |

## B. Entry, exit and the shipped castle

| # | Check | Result |
|---|---|---|
| B-1 | The garden is entered by walking through the East Corridor door (or from the Place page if the door is still flagged off), with no menu in between | [ ] |
| B-2 | Leaving returns to the same door in 3D (no Phaser view) | [ ] |
| B-3 | The ten shipped castle rooms, their adventures and an existing child's castle progress are exactly as before | [ ] |
| B-4 | The Great Storybook of a child who finished it earlier still shows their seal and no "missing" page | [ ] |

## C. Sections

| # | Check | S | P | E |
|---|---|---|---|---|
| C-1 | G1 Flower Gate: stepping on the right flower opens the gate with vines unwinding | [ ] | [ ] | [ ] |
| C-2 | G2 Letter Leap: landing on the stones in order raises the letter bridge | [ ] | [ ] | [ ] |
| C-3 | G2: falling in the pond is a gentle splash back to the bank and is never treated as an answer | [ ] | [ ] | [ ] |
| C-4 | G3 Word Blocks: bumping the right block opens it and the hedges bloom | [ ] | [ ] | [ ] |
| C-5 | G3: the Inkling sighting is short, friendly and does not take the camera away | [ ] | [ ] | [ ] |
| C-6 | G4 The Missing Page: pressing the plates in order restores the page, which flies to the castle | [ ] | [ ] | [ ] |
| C-7 | The finale feels like an ending (page, bloom, Mo's celebration, Quill's new line in the Story Hall) | [ ] | [ ] | [ ] |

## D. Learning without interruption

| # | Check | S | P | E |
|---|---|---|---|---|
| D-1 | No quiz card interrupts play on the main route | [ ] | [ ] | [ ] |
| D-2 | Letters and words on stones, plates and blocks are easy to read on a tablet | [ ] | [ ] | [ ] |
| D-3 | Every prompt and option can be heard read aloud | [ ] | [ ] | [ ] |
| D-4 | The content suits the band (Sprouts: pictures and letter shapes; Pathfinders: 3-letter words; Explorers: digraphs and sentences) | [ ] | [ ] | [ ] |
| D-5 | A wrong answer gets a kind response and hints help | [ ] | [ ] | [ ] |
| D-6 | Two learning moments in a row never feel the same | [ ] | [ ] | [ ] |

## E. Routes and accessibility

| # | Check | Relaxed | Standard | Challenge |
|---|---|---|---|---|
| E-1 | The whole adventure can be finished without jumping | [ ] | [ ] | [ ] |
| E-2 | Every learning target also works with the action button | [ ] | [ ] | [ ] |
| E-3 | The setting changes only movement (gaps, speeds), never the questions or rewards | [ ] | [ ] | [ ] |
| E-4 | Sprouts can finish with tap-to-move alone | [ ] | | |
| E-5 | Keyboard only works throughout | [ ] | [ ] | [ ] |
| E-6 | Reduced motion: no camera swings; the bloom fades | [ ] | | |

## F. Safety and calm design

| # | Check | Result |
|---|---|---|
| F-1 | No timers on required play, no countdowns | [ ] |
| F-2 | Nothing earned is ever lost | [ ] |
| F-3 | No streaks, leaderboards, coins or paid items | [ ] |
| F-4 | No character follows the child | [ ] |
| F-5 | Nothing is frightening (the Inkling, the dim hedge tunnel) | [ ] |

## G. Collectibles, secrets, replay and saves

| # | Check | Result |
|---|---|---|
| G-1 | Lost Letters show "found N of 20"; none is required | [ ] |
| G-2 | Breaking the ink barrels opens the hedge tunnel to the hidden bandstand, bonus page and Inkling note | [ ] |
| G-3 | The Dandelion Puff works only in the terraces, has no timer and is never needed | [ ] |
| G-4 | Replay serves new letters and words and grants nothing twice | [ ] |
| G-5 | Leaving mid-way and returning resumes at the last checkpoint with progress kept | [ ] |

## H. Recording results

| Item | Result |
|---|---|
| Candidate SHA | |
| Browser and devices | |
| Defects (issue numbers) | |
| Owner acceptance of the slice | Not given until the owner writes it here |
