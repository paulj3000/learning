# Treasure Rush child-facing copy: audit and fixes

Status: Development Complete (not merged, not owner accepted). Copy, content and tests only.
Branch: `fix/tr2-child-copy`, stacked on `feature/tr2-replay-variety` (PR #250). Agent: LAI 01.
Trello: TR2-02 (#288).

## Audit

A read-only audit of Treasure Cove, Crocodile Creek, Pirate's Leap and the Pirate Builder Bay panel
adventures checked the copy against CLAUDE.md sections 3 and 13 and UX_AND_ACCESSIBILITY. It found
66 findings:

| Rule | Findings |
|---|---|
| Em or en dashes | 0 |
| Shame or pressure wording | 7 |
| A hint that names the quest giver | 6 |
| A first step without what and where | 9 |
| Reading volume for the band (mostly Sprouts) | 32 |
| Symbols a voice misreads | 6 |
| Hard-coded strings in components | 11 |

## Fixed here

**Sprout reading volume:** every Sprout prompt in the Cove and Creek puzzles is now at most 12
words, as one step:
- the map stage: s1 to s3;
- the Cove creek: s1;
- the cave: s1 and s2, with shorter explanations, and a Sprout-only hint ("Star 1. Moon 2.
  Triangle 3.");
- the finale: s1;
- the Creek stones and bells: s1.

**Creek:**
- the zone messages are shorter, and each keeps its no-jump way;
- the course instruction is shorter;
- the pads' Sprout hint is clearer;
- "in the 3 (or 4) times table".

**Cove map Pathfinder p3:** "Which way is left?" became "Which sign do you follow?" ("left" read
as a direction).

**Pirate's Leap:** the "Pip: " tag is dropped from the six zone messages (a voice reads it aloud),
and the welcome is shorter.

**Pirate Builder Bay:**
- arithmetic reads aloud: "plus" and "take away" instead of "+" and "-", and "2 planks and 2
  planks" instead of "+";
- the "before the moon rises" and "tonight" deadlines are gone;
- "Pirate Pip pointed..." became a look-again hint;
- the Sprout lines in Three Planks are shorter;
- `content/exported` is re-exported.

**Shared play copy, Treasure Rush strings only:**
- the locked-chest line no longer sends the child to Pip's clues;
- "Not that stone" became "Not quite";
- the replay and Lookout lines are shorter;
- the calm error is "That did not work. Let us try that again." (in the adventure session too).

**Copy tests:** `lai/apps/regions/tests/test_treasure_rush_copy.py` (new):
- Sprout prompts are at most 12 words;
- no dashes, and no " + - × ÷ = " symbols, in any Cove or Creek puzzle text;
- the Creek zone messages are at most 16 words and the trailhead keeps "walk round";
- no "Speaker: " tag in the Pirate's Leap zone messages.

Answers, variant ids, skills and rewards are unchanged. Existing variants change only their wording.

## Deferred (reported, not changed here)

- **Hard-coded strings in shared components** (11): the adventure step components, `WorldHud`,
  `ThreeLocationWorldView` and `WorldActionPanel`. They need a copy catalog for the shared UI,
  which is beyond adventure copy.
- **`areaStepHint`:** it lowercases the label ("the torch 1"). This is shared region-play code from
  Firepeak #224, so it's LAI 03's.
- **The start objective and start hint name Pip but not the place:** no place data reaches them.
- **Pip's NPC dialogue:** the wrong-answer hint is always about coins, and the intro speaks of Pip
  in the third person. This is versioned NPC content that the NPC acceptance tests pin, so it
  changes by a release in Django Admin.
- **The pedestal lines ask Sprouts to "read":** the change to "touch to hear" needs confirming
  against the panel's behaviour first.

## Existing environments

Seeding is create-only (ADR-047), so a database that already has these puzzles and layouts keeps its
text. A fresh environment gets the new copy.

## Results (by path)

- Django on PostgreSQL 18: 283 passed. That covers the copy test, the Creek content, learning, play
  and layout, the Cove stages and layout, Pirate's Leap, region-play keys and `adventures`.
- Vitest: 1236 passed (`adventures`, content export, `region-play`, `regionPlay`).
- `npm run content:check` is up to date. Ruff check and format are clean.
- The browser specs find the served variant by its prompt. No prompt is a substring of another in
  the same band (checked).
