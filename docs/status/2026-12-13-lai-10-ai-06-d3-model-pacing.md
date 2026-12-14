## LAI-AI-06 slice D3: optional model choice among eligible pacing values (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-06-d3-model-pacing`, from `main` `1c7ea2c0`. Started under owner decision
OD-32. Not owner accepted.

- **What changed:**
  - `adventure/pacing.py`: `eligible_pacing` (D2's value and at most one step gentler, only with
    some difficulty in the evidence; never faster), with `pacing_inputs`, `has_difficulty` and
    `hinted_successes` split out. `pacing_fields` gives the same results as before.
  - `adventure/contracts_v2.py`: the closed `PACING_CHOICE_OUTPUT_SCHEMA` and
    `validate_pacing_choice` (an eligible value only).
  - `services/director_pacing.py` `choose`: the model's pick goes through `run_turn`. Any failure
    gives D2's value, and the hint offer follows D2's rule.
  - New persona `adventure-director-pacing` (`prompts/adventure.py`, version 1).
  - The fake provider has a default reply for this choice.
- **Flags:** this runs only with the engine, the realm, `LAI_AI_ADVENTURE_PACING_ENABLED` (OD-11)
  and `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` all on. All four default to off, and nothing in code
  turns them on.
- **What it does not do:** no API or response change, and no write beyond `run_turn`'s audit row,
  safety event and usage counters. Nothing serves a v2 decision yet; AI-08 is the first consumer.
- **Tests (fake provider only):** `apps/ai/tests/test_director_model_choice.py` has 62 tests,
  covering T6-2 to T6-5 for D3. Results:
  - `apps/ai` plus the adventure director API and outage tests: 1434 passed.
  - Vacuity check: widening the options, or accepting any known pace, fails 6 tests.
  - `ruff check` and `ruff format --check` on the changed files: clean.
- **Deferred to merge readiness:** CI, the full lint and build gates, browser and live AWS.
