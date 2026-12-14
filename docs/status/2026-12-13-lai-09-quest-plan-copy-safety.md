## LAI-09: T7-6, unsafe copy in assembled quest plans (2026-12-13)

**Status:** Development Complete (test only), awaiting LAI-10's review. LAI-09, branch
`test/LAI-09-quest-plan-copy-safety`, from `main` `93867f03`. Plan
`docs/engineering/ai-06-07-design-test-plan.md` section 3.3, T7-6 (AI-18 cases for AI-07's
validator Q1, #455). Not owner accepted.

- **What changed:** one new test file, `lai/apps/quests/tests/test_quest_plan_copy_safety.py`.
  It imports the AI-18 adversarial sets from `lai/apps/ai/tests/test_adversarial_safety.py` by
  reference, so a case added there is checked against plans too. No code change.
- **Refused as plan copy (`UNSAFE_COPY` at the exact path):** 110 texts from 10 model-output refusal
  sets: `UNSAFE_OUTPUT`, `UNSAFE_TOPICS`, `UNSAFE_CHOICE_LABELS`, `CONTACT_DETAIL_REQUESTS`,
  `DISGUISED_REQUESTS`, `MODEL_OUTPUT_ELICITATIONS`, `RESIDENCE_REQUESTS`,
  `KEPT_FALSE_POSITIVES`, `STILL_REFUSED_BECAUSE` and `CHILD_STORIES`. Each sits in one of the
  five copy positions (title, summary, stage title, objective label, journal note), rotating;
  one request is also checked in every position.
- **Passes:** 18 texts kept as model output (`ISLAND_OUTPUT_COPY`, `RESIDENCE_KEEPS`).
- **Deliberately not keeps:** `FOLDING_KEEPS` are kept by the request rules only. One of them,
  "Where is your home, little crab?", is also a `CHILD_STORIES` line the model-output rule
  refuses, so a plan refuses it too.
- **Checks** (`POSTGRES_DB=lai_lai09`):
  - the new file: 135 passed; with it, `test_quest_plan_validator.py`: 214 passed;
  - vacuity: with `plan_validator.unsafe` forced to return False, 116 tests fail (every
    refusal) and 19 pass (the keeps and the set guard);
  - `ruff check` and `ruff format` clean.
- Deferred: nothing (test only, no live calls).
