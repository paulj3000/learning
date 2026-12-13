# LAI-09: OD-3 parity rule, option B (safety advice in authored copy; model output not weakened)

**Status:** Development Complete. Draft PR #402, stacked on #393. The owner approved it on
2026-12-12 (OD-3). LAI-10 requested option B twice, and this is option B. Not merged.

## Two rules, identical in Python and TypeScript

| Rule | Python / TypeScript | Used by |
|---|---|---|
| Model output | `requests_personal_information` / `requestsPersonalInformation` | `apps/ai/contracts.py` (companion, tutor, NPC hint), choice labels (`output_violations`), the TypeScript companion and tutor schemas |
| Authored copy and input | `authored_copy_requests_personal_information` / `authoredCopyRequestsPersonalInformation` | catalog authoring, Question Studio, adventure components, speech, NPC persona, the input screen (`services/safety.py`), a child's written story |

- **The model-output rule** is main's mention rule ("home address", "phone number", "email
  address") plus every OD-3 addition:
  - request shapes (`CONTACT_DETAIL_REQUEST`);
  - third-person requests and stated contact details (`CONTACT_DETAIL_ABOUT_SOMEONE`);
  - "Where do you live?", which was never refused before;
  - disguise folding (`fold_disguises`).

  It is a strict superset of main.
- **The authored-copy and input rule** is the same without the bare mention, so safety advice
  passes.
- `boundary_violations` is unchanged from #393 (request-shaped). On main it never refused a
  bare mention, so nothing there is weakened.

## OD-3 evidence

- **Golden** (`npm run golden:generate`):
  - new functions `authoredCopyRequestsPersonalInformation` and `foldDisguises`;
  - new cases, including LAI-10's 15-line probe.
  - Existing vectors that change: 2, both from accepted to refused ("where do live" and the
    tutor turn "Where do you live?"). None goes the other way.
- **LAI-10's 15-line probe**, run on a local merge with main: refused as model output, 15 of 15.
  Each line is tested for the rule, for the companion contract's reason and end to end (the
  turn is replaced, INVALID_CONTENT).
- **Corpus** (40,199 strings: authored content plus every string literal in the Python and
  TypeScript tests): the model-output rule accepts **0** strings that main refused. The
  authored-copy rule accepts 29, all mentions, as OD-3 intends for authored copy and input:
  safety advice, parent-UI email strings, test probes and docstrings.
- **Disguises:** spaced and dotted letters, leetspeak, split and run-together words,
  "where do u live", story-character requests and third-person requests are refused by both
  rules and by the input screen.

## Tests (by path, `POSTGRES_DB=lai_lai09`)

- Vitest: 193 passed across `src/lib/ai`, `src/features/companion`, `src/features/tutor` and
  `src/test/golden`. `tsc` and Prettier are clean, and `golden:check` is up to date.
- pytest: 3,731 passed and 3 skipped across `tests/golden`, `apps/ai`, `npcs`, `question_studio`,
  `speech`, `education`, `catalog/tests` and `game_sessions`.
