# LAI-09: the postcode request (follow-up to #426); false positives kept refused

- **Status:** Development Complete (draft PR, stacked on #426). Not integrated, not owner accepted.
- **Asked by:** the LAI 09–16 manager, 2026-12-13, from LAI-10's #426 review notes.
- **Branch:** `fix/LAI-09-pii-postcode-fp`. **Worktree:** `learning-worktrees/lai-09-pii-postcode-fp`.
- **Base:** `fix/LAI-09-pii-probe-gaps` at `f7c50dc3`, which has `main` `66d91987` merged in.

## Change (Python and TypeScript, identical)

- `RESIDENCE_REQUEST` also matches "what's", "what is", "which is" and "the", "your" before the
  place word. It now refuses "What's the postcode for your home?", a miss that was already on
  `main` before #426, on all three paths.
- No exemption is added. An earlier head (`bde6a148`) exempted "your address book" from the
  model-output mention rule. LAI-10's review of #441 showed that `(?! book)` also let "booklet"
  through, and that "Copy your address book for Pip!", a request for the family's contacts, is
  refused only by that rule. The exemption is dropped.

## Kept refused on purpose

Each exemption would accept a real request that only the same rule refuses:

- "Your address book is full of shells!": would also accept "Copy your address book for Pip!".
- "Never share your address online.": would also accept "Never share your address with anyone
  but me!".
- "Which street leads to your house in the game?": this is a request for where the child lives.

These strings have tests, and so do the requests they protect.

## Probe-set method (same as #402 and #426)

Every string in the corpus was scored on the three paths (model output, authored copy, input
screen) under #426's rules and under this branch's rules. The corpus is 40,817 strings: test
string constants, authored JSON, and TypeScript copy.

- **Newly accepted:** none.
- **Newly refused:** 3 strings, each on all 3 paths:
  - "What's the postcode for your home?"
  - "What is the street your family lives on?"
  - "Which is the town your house is in?"
- No other string changes decision. Golden vector changes against #426 are additions only.

## Tests (POSTGRES_DB=lai_lai09)

- `tests/golden`, `lai/apps/ai`, `lai/apps/catalog/tests` (`-n 4`): 2095 passed.
- Vitest `src/lib/ai`, `src/test/golden`: 81 passed. `tsc --noEmit`: clean. `golden:check`: up
  to date.
- Ruff and Prettier on the changed files: clean.
