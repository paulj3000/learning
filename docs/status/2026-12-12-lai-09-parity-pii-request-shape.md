# LAI-09: request-shaped parity rule for contact details (proposal, needs owner decision)

**Status:** Development Complete as a proposal (draft PR, stacked on #393, which is stacked on
#387). **Needs owner decision.** Not merged, no owner acceptance.

- **Change:** `requests_personal_information` (Python) and `requestsPersonalInformation`
  (TypeScript) refuse a request for a contact detail, not a mention of one.
  - The old patterns `\bhome address\b`, `\bphone number\b` and `\bemail address\b` are replaced
    by `CONTACT_DETAIL_REQUEST`, which is identical in the two languages.
  - `boundary_violations` reuses the same constant.
  - The password, name, school name, "where do you live", photo and "meet in person" patterns
    are unchanged.
- **Gates affected (Python):**
  - `contracts` (companion, tutor and NPC hint output);
  - `catalog/authoring.safety_categories`;
  - `question_studio/validation`;
  - `ai/adventure/components`;
  - `speech/services`;
  - `npcs/validation/persona`;
  - `education/written_story`;
  - the `ai/services/safety` input screen.
- **Gates affected (TypeScript):** `features/companion/schema.ts` and `features/tutor/schema.ts`.
- **Golden:** `tests/golden/ai-safety.json` gains 12 `requests_personal_information` cases.
  No existing vector changes its result; the diff deletes no lines.
- **Trade-off:** a request phrased in a way the pattern doesn't list now passes the parity
  rule. The PR lists the probed residuals. Requests the contract validator now catches
  ("Write down your address.") are audited INVALID_CONTENT without a SafetyEvent, as "What is
  your home address?" already is on main.
- **Tests:**
  - TypeScript (vitest): 159 passed across `lib/ai`, `features/companion`, `features/tutor` and
    `test/golden`; `tsc` and Prettier are clean; `golden:check` is up to date.
  - Python: 3,371 passed and 3 skipped across `tests/golden`, `apps/ai`, `npcs`,
    `question_studio`, `speech`, `education`, `catalog/tests` and `game_sessions`, run with
    `POSTGRES_DB=lai_lai09`.
- **Authored-content scan (13,336 strings):**
  - 5 strings are newly accepted: 4 parent-UI email strings and 1 safety advice line.
  - 1 is newly refused: the example in a code comment.
