# LAI-09: SafetyEvent when the contract refuses a personal-information request

- **Status:** Development Complete (draft PR). Not integrated, not owner accepted.
- **Owner decision:** 2026-12-13, the owner asked for this safety net, together with choosing
  OD-3 option B on #402.
- **Branch:** `fix/LAI-09-contract-pii-safety-event`
- **Worktree:** `learning-worktrees/lai-09-contract-pii-event`
- **Baseline:** `origin/main` 40146ce5

## Problem

Pipeline step 7 (contract validation) replaced a refused reply with authored content but
recorded no SafetyEvent. A model reply asking the child for personal information that the
contract refused (for example "What is your phone number?") was therefore invisible to the
safety review. Step 8 records an OUTPUT event for the same request. Whichever step refuses a
request depends on which rule matches first, and #402 and #426 move some phrasings from step 8
to step 7.

## Change

- `content_safety.refused_output_violations(raw)`: reads the unvalidated reply defensively
  (a string spokenText and string choice labels only, after `normalize_for_screening`) and
  returns `["personal-information"]` when `requests_personal_information` matches.
- `pipeline._checked`, step 7: when the contract refuses and the helper names a category, the
  turn records a SafetyEvent (OUTPUT, MEDIUM, REPLACED_WITH_FALLBACK, category
  `<route>-output-personal-information`, the same category step 8 uses). The child still gets
  the authored fallback, the audit row is still `INVALID_CONTENT`, and the API's `source`
  stays `FALLBACK`. No API contract changes.
- Other contract refusals (URL, length, unknown enum values, disallowed choices) stay
  event-free: they are format faults.
- Docs: `docs/AI_SERVICE.md` step 7 and the pipeline module docstring.

No new dependency, no migration, no infrastructure change. The `ai.safety v1` log line is
unchanged and carries no model text.

## Tests (POSTGRES_DB=lai_lai09)

- `lai/apps/ai/tests/test_contract_refusal_safety_event.py`: 26 passed.
- `tests/golden` and `lai/apps/ai` (`-n 4`): 1368 passed.
- `ruff check` and `ruff format --check` on the three changed Python files: clean.

## Follow-ups

- #426 has a test (`CONTRACT_REFUSED`, "What town do you live in?") that asserts no SafetyEvent
  for a contract refusal. Whichever of the two merges second must update that assertion to
  expect a `companion-output-personal-information` event.
- Links refused by the contract stay event-free; the owner can ask for the same net for links.
