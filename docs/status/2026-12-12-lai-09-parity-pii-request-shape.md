# LAI-09: request-shaped parity rule for contact details (OD-3)

**Status:** Development Complete. Draft PR #402, stacked on #393. The owner approved the
proposal on 2026-12-12 (OD-3, `docs/engineering/owner-decisions-2026-12-12-four-engine.md`).
LAI-10 reviews it. Not merged.

OD-3 requires four things:

1. **Python and TypeScript parity.**
   - `requests_personal_information` and `requestsPersonalInformation` refuse a request for a
     contact detail, not a mention of one.
   - They share these identical constants: `CONTACT_DETAIL_REQUEST`, `CONTACT_DETAIL_ABOUT_SOMEONE`
     (third-person requests and a stated contact detail) and the widened "where do you live"
     pattern.
   - They share one folding step: `fold_disguises` in Python, `foldDisguises` in TypeScript.
2. **Golden fixtures**, regenerated with `npm run golden:generate`:
   - `tests/golden/ai-safety.json` gains a `foldDisguises` function and 29 text cases.
   - Two existing vectors change, both from accepted to refused: `requestsPersonalInformation`
     "where do live" ("Where do you live, friend?"), and `validateTutorTurn` "personal info"
     (spokenText "Where do you live?", which main recorded as a valid turn).
3. **Adversarial tests for disguised requests.** The tests cover:
   - spaced and dotted letters;
   - leetspeak;
   - split and run-together words;
   - "where do u live";
   - requests through a story character ("wants to know", "whisper ... to the pirate");
   - third-person requests;
   - a stated contact detail.

   Each is refused by the parity rule and by the input screen, and the model case is tested end
   to end. Ordinary text, including the crab story and "My dad dresses up as a pirate.", is
   still accepted.
4. **No protection weakened:**
   - Every existing safety test passes.
   - No golden vector moves from refused to accepted.
   - In a corpus of 40,146 strings (authored content plus every string literal in the Python
     and TypeScript tests), the strings main refused and this branch accepts are only mentions:
     6 safety-advice lines, 4 parent-UI email strings and 2 docstrings or test titles. That is
     the change OD-3 approved. Every request main refused is still refused.

- **Gates affected:**
  - Python: the AI output contracts (companion, tutor, NPC hint), the input screen, catalog
    authoring, Question Studio, adventure components, speech, the NPC persona check and the
    written story.
  - TypeScript: the companion and tutor schemas.
- **Tests:**
  - Vitest: 178 passed across `src/lib/ai/contentSafety.test.ts`, `src/features/companion`,
    `src/features/tutor` and `src/test/golden`. `tsc` and Prettier are clean, and
    `golden:check` is up to date.
  - pytest: 3,574 passed and 3 skipped across `tests/golden`, `apps/ai`, `npcs`,
    `question_studio`, `speech`, `education`, `catalog/tests` and `game_sessions`, run with
    `POSTGRES_DB=lai_lai09`.
