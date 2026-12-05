# Storykeeper Castle 2.0: design review package (for the owner)

- **Status:** Ready for owner design review. Nothing here is approved until the owner says so.
- **Owner:** Project owner (decisions); LAI 02 (package)
- **Last reviewed:** 2026-12-05 (against `main` `ef353c78`)
- **Pull requests:** #177 (this design, documentation only), #206 (Enchanted Gardens slice and literacy content, draft, runtime frozen until approval), #242 (Castle 1.0 regression journeys)
- **Tickets:** epic #171; #172 (SC-R13-01), #173 (SC-R13-02), #174 (SC-R13-03 engine, LAI 04), #175 (SC-R13-04 learning, LAI 06), #204 (Sprouts pictures, LAI 06); Trello #316, #317, #318, #319

This page is the entry point for the review. It doesn't repeat the design. It says what to read,
what each answer unlocks, and what is blocked whatever you decide.

## 1. What you are asked to approve

1. **Design approval (D2).** The Inkstorm direction for Castle 2.0: the shipped castle stays the hub;
   new wings are new Places with their own 3D Areas (the Crocodile Creek pattern); literacy is played
   by moving, not by menus.
2. **The open decisions CD-1 to CD-18** in [implementation plan §6.1](STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md).
   Each one has a recommended answer and the consequences of either choice. They are grouped below
   by when they matter.

Castle 1.0 is not reopened by any answer. Every 2.0 change is additive, behind its own Place, and
the hub changes only through flag-gated door hooks (CD-11).

## 2. Reading order (about 30 minutes)

| Order | Document | Why read it | Time |
|---|---|---|---|
| 1 | [Vertical slice](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md) §1 to §8 | The one thing that would be built first, and how it plays | 10 min |
| 2 | [Implementation plan](STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md) §6.1 | Every open decision in one table | 5 min |
| 3 | [Literacy content](https://github.com/paulj3000/learning/blob/feature/sc-r13-01-enchanted-gardens/docs/STORYKEEPER_CASTLE_2_LITERACY_CONTENT.md) (on #206) §1, §2 | The words, letters and puzzles children would see, by age band | 5 min |
| 4 | [Game design](STORYKEEPER_CASTLE_2_GAME_DESIGN.md) §2, §4, §5 | Story, hub and wings, characters | 5 min |
| 5 | [Asset requirements](STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md) §2 | CD-16 (kits) and what stands in until art is approved | 3 min |
| 6 | [Playtest checklist](STORYKEEPER_CASTLE_2_PLAYTEST_CHECKLIST.md) | How the slice would be accepted | 2 min |

The learning design, engine requirements and level schematics are reference material for LAI 06,
LAI 04 and the build.

## 3. Decisions grouped by when they matter

### 3.1 Needed to finish the slice (#206) after design approval

| Id | Question | Recommended | Note |
|---|---|---|---|
| CD-2, CD-3, CD-5 | New Places, optional jumping, the Garden slice | Approve | Read as approved from your 2026-12-01 instruction; please confirm |
| CD-6 | New literacy skills | LAI 06's list: `letter-recognition`, `letter-sounds`, `spelling`, `sentence-building`, `story-structure`; defer `word-types` and `inference` | LAI 06's contract (#199) is now merged. The content bank already maps every item to both an interim skill and its CD-6 skill, so either answer is one content revision |
| CD-8 | Lost Letters as Doubloon-style exploration records | Approve | Its dependency (#184, the creek doubloons) merged on 2026-12-04, so increment 2 can place the letters TULIP, FROGS, BLOOM and QUILL once approved |
| CD-9 | A chest in the slice | No keepsake; the restored page is the reward | As built |
| CD-10 | Sprouts in the garden | Walk in with tap-to-move; card route kept | Otherwise the garden link is hidden for Sprouts until the SC-R11-F playtest (#334) |
| CD-13 | Apply the gameplay principles to the castle | As guidance for this proposal only | |

### 3.2 Needed before Phase 1 onward (after the slice is accepted)

| Id | Question | Recommended |
|---|---|---|
| CD-1 | Ticket prefix | Keep `SC-R13-NN` |
| CD-4 | The Inkstorm story and the names Mo Bramble, Tilly Tock and the Inkling | Approve, or rename (copy only) |
| CD-7 | Great Storybook edition 3 | Approve |
| CD-11 | Flag-gated door hooks in the hub | Approve; doors wait for the creek portal (CR-5, LAI 04) |
| CD-16 | Import the CC0 kits for new wings only (reverses your 2026-08-28 decision); commission characters only after the slice is accepted | Approve for new wings only. Needs a loader test strategy for textured models and licence ledger rows. Nothing is purchased or generated without your approval |
| CD-17 | SC-JMP-04 to 08 absorbed into SC-R13 tickets | Approve. The cards carry notes and stay open until their SC-R13 ticket lands |
| CD-18 | Castle Director events per wing | Approve |

### 3.3 Later (Phase 4 to 6)

| Id | Question | Recommended |
|---|---|---|
| CD-12 | The finale through the screened Writing Room | Approve |
| CD-14 | First two story worlds | The Whispering Woods and the Mixed-Up Market |
| CD-15 | Quill Glide | Defer to Phase 4 |

## 4. Content readiness

| Item | State | Where |
|---|---|---|
| Garden puzzles (Flower Gate, Letter Leap, Word Blocks, The Missing Page), three bands | Increment 1 built on #206 with three or four live variants per band; CI green | `lai/apps/regions/castle_gardens_content.py` on #206 |
| Reserve variants (up to 8 per band) and word lists | Authored as data and specs only; scoring side reviewed by LAI 06 (not owner acceptance) | Literacy content §2 to §7 on #206 |
| Lost Letters words | TULIP, FROGS, BLOOM, QUILL (20 letters) | Literacy content §2 |
| Sprouts picture ids | Listed per item; need the optional `picture` field (#204, LAI 06) and approved 2D images | Literacy content; #204 |
| Narration and audio | No castle sound has been sourced. The Castle 1.0 list of 18 files is with LAI 07 (#243, awaiting your approval) | `docs/audio/STORYKEEPER_CASTLE_AUDIO.md` §4 |

After design approval, the approved reserve items go into `castle_gardens_content.py` and the
area snapshot is regenerated in one change.

## 5. Blocked whatever you decide

| Blocker | Blocks | Card or issue |
|---|---|---|
| Engine items CR-1 to CR-8, ER-10, ER-11, ER-14 (LAI 04, maintenance-only from 2026-12-04) | Phases 3 and 4 wings (carrying, turning shelves, readable letter faces at distance) | #174, Trello #320 |
| Optional `picture` on puzzle options (LAI 06) | Sprouts acceptance of the garden | #204 |
| Owner acceptance of Crocodile Creek | Any 2.0 runtime work beyond the slice | Treasure Rush 2.0 Owner QA |
| Castle sound sourcing and music | Audio in the hub and the garden; silent fallback works today | #165, #243 |
| Real-tablet profiling and the Sprouts playtest | Release confidence for Sprouts in 1.0 and 2.0 | #334 (SC-R11-F) |

## 6. How to answer

A comment on #177, or a message to LAI 05, of the form "D2 approved; CD-6 as recommended; CD-16
not approved" is enough. Unanswered decisions keep their current state: nothing is built on an
assumption, and stand-ins stay labelled.
