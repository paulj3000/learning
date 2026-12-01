# Storykeeper Castle 2.0: learning design and gameplay-based assessment

- **Status:** Proposed (owner Priority 2, 2026-11-30); reconciled 2026-12-01 with LAI 06's answers (PR #199). The slice's puzzles use the interim skills below (SC-R13-02 increment 1). LAI 06 owns the assessment contract and any new catalog skill; questions are batched to LAI 06 through LAI 05 after the Crocodile Creek items.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30 (against `main` `d17b530f`)
- **Related ADRs:** ADR-027, ADR-033, ADR-047, ADR-053, ADR-065, ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** SC-R13-04 (this handoff); TR2-06 (GitHub #135, closed); SC-JMP-08 (story fragments, absorbed)
- **Canonical sources:** [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md) (the gameplay submission contract this reuses); [scoring standard](adventures/scoring-standard.md); [educational content standard](adventures/educational-content-standard.md); [regions/PUZZLE_SKILL_MAPPING.md](regions/PUZZLE_SKILL_MAPPING.md)

## 1. What exists on `main` (d17b530f)

| Piece | Where | Castle use today |
|---|---|---|
| Adventure steps graded by Django, `AdventureAction`, `SkillEvidence`, `SkillProgress` | `game_sessions`, `education` | Every castle adventure step |
| Area puzzles graded by Django (`CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `NAVIGATE_ROUTE`, `SORT_ITEMS`, `SHARE_ITEMS`; `LITERACY` subject exists) | `lai/apps/regions/puzzles.py` | **None**: the castle has no Django Area |
| Gameplay commits (ADR-076 Proposed): only a deliberate commit builds a submission | Treasure Rush 2.0, the creek | None |
| Story Engine single record (ADR-027) | `StoryProgress` | The Secret Door chapter 3 |
| `StoryArtifact` (screened creative writing) | `lai/apps/education/written_story.py` | The Writing Room |
| Great Storybook pages derived from world changes; protected keys | `regions/great_storybook.py` | Progress view |
| Keepsakes by reward rule, once per child | `inventory`, catalog `RewardRule` | Six castle keepsakes |
| Castle ranks (derived) | `castleRanks.ts`, `enabled: false` | Off (decision O-12 open) |

**Literacy objectives in the catalog today** (`learningObjectives.ts`): `phonemic-awareness`,
`sight-words`, `vocabulary`, `sequencing`, `reading-comprehension`, `creative-storytelling`,
`following-instructions`; related: `classification`, `cause-and-effect`, `curious-questioning`,
`patterns`, `empathy`.

## 2. Skills: existing and proposed

The assignment asks for letter recognition, phonics, spelling, vocabulary, reading comprehension,
grammar, sentence construction, story sequencing, creative writing, narrative structure and
critical thinking. Seven map onto existing objectives; the rest need new catalog skills, which only
LAI 06 adds (decision CD-6).

| Requested | Existing objective | Proposed new skill (LAI 06 decides) | Interim mapping until it exists |
|---|---|---|---|
| Letter recognition | None | `letter-recognition` | `classification` (Sprouts), `phonemic-awareness` |
| Phonics (letter and sound) | `phonemic-awareness` (sounds only) | `letter-sounds` | `phonemic-awareness` |
| Spelling | None | `spelling` | `phonemic-awareness`, `sight-words` |
| Vocabulary | `vocabulary` | None | |
| Reading comprehension | `reading-comprehension` | None | |
| Grammar | None | `word-types` (naming, doing, describing words; Explorers: capital letters and full stops) | `vocabulary` |
| Sentence construction | None | `sentence-building` | `sequencing` |
| Story sequencing | `sequencing` | None | |
| Creative writing | `creative-storytelling` | None | |
| Narrative structure | None (part of `creative-storytelling`) | `story-structure` (beginning, middle, end; problem and solution) | `creative-storytelling`, `sequencing` |
| Critical thinking | `cause-and-effect`, `curious-questioning`, `patterns` | Possibly `inference` | `reading-comprehension` |

**LAI 06's answer (2026-12-01, PR #199, proposed):** add `letter-recognition`, `letter-sounds`,
`spelling`, `sentence-building` and `story-structure`. Defer `word-types`, which folds into
`sentence-building` for now, and `inference`, which stays under `reading-comprehension`. All five
are one batched owner decision (CD-6). Until then the interim mappings above apply.

## 3. The principle and the submission contract

**Only a deliberate learning action is graded. Movement is never graded.** The castle reuses the
Treasure Rush 2.0 contract without change (ADR-076, Proposed): commit methods `LAND`, `BOUNCE`,
`BUMP`, `CARRY`, `PRESS` and `ACTION`; the engine emits candidate commits; the puzzle layer builds
the submission; Django grades with the existing graders; `commitMethod` is analytics metadata only.

| Castle interaction | Kind and presentation | Commit methods | Submission (unchanged) |
|---|---|---|---|
| Flower Gate, Riddle Vault | `CHOOSE_ANSWER` `PLATFORMS` | `PRESS`, `LAND`, `ACTION` | `{variantId, choice}` |
| Word Blocks | `CHOOSE_ANSWER` `CARDS` | `BUMP`, `ACTION` | `{variantId, choice}` |
| Letter Leap, Sentence Bridge | `ORDER_SEQUENCE` `PATH` | `LAND`, `ACTION`; Undo post | `{variantId, order}` |
| The Missing Pages | `ORDER_SEQUENCE` `STORY` | `PRESS`, `ACTION` | `{variantId, order}` |
| Word Shelves | `SORT_ITEMS` `SHELVES` | `CARRY` (ER-10), `ACTION` | `{variantId, placements}` |
| Clockwork Shelves | `NAVIGATE_ROUTE` `MAP` | Walking marked tiles, `ACTION` | `{variantId, moves}` |
| Constellation words | `ORDER_SEQUENCE` `CRYSTALS` | `PRESS`, `ACTION` | `{variantId, order}` |

**No new puzzle kind and no grader change is needed.** Two schema points for LAI 06:

1. **Letters and words on targets:** options already carry `label` (up to 60 characters) and an
   optional `symbol` from eight shapes. Castle variants need a large letter or word face on each
   target (CR-4). LAI 06 confirms whether `label` is enough or a `glyph` field is added, and that
   every option keeps a picture `symbol` or picture reference for Sprouts.
2. **Narration:** every option's label must be speakable (a Django speech line per option, ADR-049),
   so prompts and letters are read aloud on focus.

## 4. Two independent difficulty dials

Exactly as Treasure Rush 2.0 (owner decision O-3 there; ADR-077 Proposed): the learning band
changes letters, words, reading load and steps; the platforming setting (Relaxed, Standard
default, Challenge) changes movement only. An easier setting never reduces evidence, support
levels, mastery or rewards.

## 5. Educational gameplay matrix by age band

### Sprouts (ages 3 to 4): pictures, letter shapes, sounds, one-step choices

| Wing or world | Interaction | What the Sprout does | Objective |
|---|---|---|---|
| Enchanted Gardens | Flower Gate | Step on the flower with the same letter shape as the gate | `letter-recognition` (new) |
| | Picture path | Hop or walk the picture stones in order: seed, sprout, flower | `sequencing` |
| | Word Blocks | Bump the block showing the thing Mo names | `vocabulary` |
| | The Missing Page | Order 3 pictures | `sequencing` |
| Clockwork Library | Picture shelves | Turn the shelf to the picture Quill describes | `vocabulary`, `following-instructions` |
| Wordsmith Workshop | Picture sorting | Put the animal pictures on one shelf and the food on another | `classification` |
| Star Stair | Shape stars | Light the stars that make the letter shape | `letter-recognition` (new) |
| Clock Tower | Picture route | Walk the stair that shows morning, noon, night in order | `sequencing` |
| Whispering Woods | Sound stones | Step on the stone that makes the same sound as the bird (first sounds, heard not read) | `phonemic-awareness` |
| Riddle Vault | Picture riddles | "I am round and I bounce": press the ball | `reading-comprehension` (listening) |
| Finale | Choose the ending picture | Pick one of three picture endings | `creative-storytelling` |

### Pathfinders (ages 5 to 6): sounds to letters, simple words, short sentences

| Wing or world | Interaction | What the Pathfinder does | Objective |
|---|---|---|---|
| Enchanted Gardens | Flower Gate | Pick the first sound of the picture (s for sun) | `letter-sounds` (new) |
| | Letter Leap | Spell 3-letter words (cat, sun, hen) | `spelling` (new) |
| | Word Blocks | Bump the rhyming word | `phonemic-awareness` |
| | The Missing Page | Order 3 short sentences | `sequencing`, `reading-comprehension` |
| Clockwork Library | The Missing Pages | Find 3 pages, then order them; one "why" question by pressing | `sequencing`, `reading-comprehension` |
| | Clockwork Shelves | Follow 3 written directions to turn shelves | `following-instructions` |
| Wordsmith Workshop | Word Shelves | Carry naming words and doing words to their shelves | `word-types` (new) |
| | Sentence Bridge | Build a 3 to 4 word sentence (The cat sat.) | `sentence-building` (new) |
| Star Stair | Constellation words | Spell a sight word in stars | `sight-words` |
| Clock Tower | Grammar climb | Bump the describing word at each landing | `word-types` (new) |
| The Painted Words (upgraded) | Pads become landing commits | Rhyme, first sound, syllables | `phonemic-awareness` |
| Whispering Woods | Rhyme trail | Land on the stones that rhyme with "tree" | `phonemic-awareness` |
| Mixed-Up Market | Sign delivery | Carry each word sign to its stall | `vocabulary` |
| Riddle Vault | Riddle answers | Read a two-line riddle, press the answer | `reading-comprehension` |
| Finale | Write the ending | Choose sentences for beginning, middle, end (the existing Pathfinder Writing Room style) | `story-structure` (new), `creative-storytelling` |

### Explorers (ages 7 to 8): spelling patterns, grammar, longer reading, writing

| Wing or world | Interaction | What the Explorer does | Objective |
|---|---|---|---|
| Enchanted Gardens | Flower Gate | Missing vowel (s_n) | `spelling` (new) |
| | Letter Leap | Spell 4 to 5 letter words with digraphs (ship, chest) | `spelling` (new) |
| | Word Blocks | Bump the doing word that completes a sentence | `word-types` (new) |
| | The Missing Page | Order 4 sentences | `sequencing`, `reading-comprehension` |
| Clockwork Library | The Missing Pages | Order 4 to 5 pages; answer an inference question | `reading-comprehension`, `inference` (proposed) |
| Wordsmith Workshop | Sentence Bridge | Build a 5 to 7 word sentence with a capital letter and a full stop stone | `sentence-building` (new) |
| Clock Tower | Grammar climb | Choose the punctuation that fixes the sentence at each landing | `word-types` (new) |
| Star Stair | Constellation words | Spell a 6-letter word; the hidden comet word is a secret | `spelling` (new) |
| Sunscript Dunes | Glyph decoding | Break sand tiles to reveal letters, then spell the word | `spelling` (new) |
| Skyquill Isles | Cloud story | Place cloud sentences into beginning, middle and end islands | `story-structure` (new) |
| Riddle Vault | Clue reasoning | Combine clues from three wings to choose the vault answer | `inference` (proposed), `reading-comprehension` |
| Finale | Write the ending | Write a short ending paragraph (the existing screened Explorer `REFLECTION` style) | `creative-storytelling`, `story-structure` (new) |

## 6. Collectibles, rewards and progression (LAI 06)

| Item | Model | Grant | Notes for LAI 06 |
|---|---|---|---|
| Lost Letters (about 20 per wing) | One pickup placement each with its own change key, category `PickupCategory.DOUBLOON` (LAI 06: no new category) | No item, no reward rule | No COINS and never a star goal; show "found N of 20" only |
| Story page (one per wing) | A world change at the wing's location slug | Restores a Great Storybook page | Protected key (SC-SEC-01); edition 3 (decision CD-7) |
| Bonus page (one per wing) | A discovery | Listed once found | As `page-tapestry` today |
| Inkling notes | A discovery each | Shown in the castle guide | No reward |
| Wing completion | A world change per wing | Opens the next door; changes the hub | Once |
| Keepsakes | Existing castle keepsakes first; new ones only with owner approval | Reward rule, once per child | Nothing twice on replay; the Hall of Heroes displays, never grants |
| Abilities | Client state only, zone-scoped | Nothing persisted | Never an item |
| Ranks | Existing derived ranks | Off until decision O-12 | 2.0 does not add a rank system |

**No competing progression system.** Progress is world changes, discoveries, keepsakes and
`SkillProgress`, exactly as today. There is no castle currency, no XP, no streak and no
leaderboard.

**Academic and exploration achievement are separate.** The parent dashboard shows skills from
graded commits only. Exploration (Lost Letters, bonus pages, secrets) and platforming (routes
taken, settings) are shown separately as "explored" facts and are never evidence.

## 7. Replay

Each wing serves a fresh variant per visit (up to 8 per band). Replay is practice, as on `main`
today (FPV-D6, `PRACTICE_KINDS` in `solve_puzzle`). A solved puzzle replays and records nothing,
whatever the variant: no new evidence, no reward, no world change. A restored page stays restored.
Recording evidence from replayed variants would change mastery in every realm, so it would need an
ADR and owner approval. This proposal does not ask for one (corrected 2026-12-01 at LAI 06's
request; the garden's play test asserts it).

Within an `ORDER_SEQUENCE` (spelling, story order) a distractor is a decoy platform, never an
item, because the grader compares a full permutation (LAI 06).

## 8. Save compatibility and migration

| Rule | How |
|---|---|
| Existing castle progress is never changed | New wings use new location slugs and keys |
| Earlier Great Storybook finishers | Keep their seals; edition 3 shows "more pages" |
| Existing adventures replace nothing | `quills-picture-story`, `the-storykeepers-tale`, `the-painted-words`, the Secret Door chapters and the Writing Room stories stay playable |
| The Painted Words landing upgrade (Phase 3) | Same steps, same evidence; pads only gain landing commits |
| A wing replaced later | Follows LAI 06's Phase 3 compatibility rule from Treasure Rush 2.0 |

## 9. Parent dashboard

The parent sees skills by name (letter recognition, spelling, sentence building and so on), a
short "learned in the castle" summary per wing, and the creative work the child chose to save
(`StoryArtifact`, as today). The dashboard never shows raw answers, never shows falls or retries,
and never compares children.

## 10. AI use

| Use | Rule |
|---|---|
| Castle Director (ADR-065) | Gains authored events per wing; the AI still only picks an id from the server-recomputed set; events grant nothing |
| Companion hints | Through Django's AI pipeline with the existing fallback; the hint ladder stays authored first |
| Grading | Never by AI; Django graders only |
| Creative writing in the finale | The existing screened Writing Room path; the Inkling's name is chosen from curated options, not free text |
| Story worlds | Authored content only; no generated stories in this redesign |

## 11. Open questions for LAI 06 (batched through LAI 05)

Answered by LAI 06 on 2026-12-01 (PR #199: `docs/scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md`
§2, `GAMEPLAY_ASSESSMENT_CONTRACT.md` §3; all proposed until the owner confirms):

1. Skills: the five in section 2; defer `word-types` and `inference` (CD-6).
2. `label` is enough for letter and word faces; there is no glyph field. Sprouts word options get an
   optional, presentation-only `picture` (an asset id), which LAI 06 adds with the first castle
   Area.
3. Lost Letters reuse `PickupCategory.DOUBLOON`.
4. Edition 3 is owner decision CD-7; LAI 06 adds the wing keys to `protected_changes.py`.
5. The wing's protected completion change is recorded once. A quest objective is optional and
   needs a compatibility rule.

The original questions:

1. New skills: `letter-recognition`, `letter-sounds`, `spelling`, `word-types`,
   `sentence-building`, `story-structure`, possibly `inference` (decision CD-6).
2. `label` versus a new `glyph` field for letter and word faces (CR-4).
3. Lost Letters excluded from COINS and star goals by category or rule, as Doubloons.
4. Edition 3 of the Great Storybook with chapter grouping and new protected keys.
5. Whether wing completions should become quest objectives (Quill's quests) with a compatibility
   rule, as Treasure Rush course completions.
