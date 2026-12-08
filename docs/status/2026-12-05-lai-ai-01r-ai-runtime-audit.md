# LAI-AI-01R: AI infrastructure and runtime integration audit

- Date: 2026-12-05
- Agent: LAI-09
- Ticket: Trello #368 (LAI-AI-01R), retry of #342 (LAI-AI-01)
- Branch: `feature/lai-09-ai-engine-core`, from `main` `215696473fc8471da7e0f5a7791899594bceb3ba`
- Status: Development Complete (docs only). Not committed; awaiting integration review and owner
  acceptance.

## Changes

- `docs/ai/AI_RUNTIME_AUDIT.md`, new: evidence matrix for ADR-044, Bedrock (and Guardrail),
  Polly, Chatty, Question Studio, AI-FU-1/2, GE-105, AP-06, SC-R08/09 and NPC hints; a per-realm
  inventory of AI calls, flags, fallbacks and tests; global AI controls; safety invariants; test
  evidence; a gap plan; and what LAI-AI-02 builds on.
- This status file.

## Findings

- The code for ADR-044, Chatty, Question Studio, Polly, SC-R08/09 and NPC hints is on `main`
  and passes its tests against fakes. Live Bedrock is proven on local Django only, not on a
  deployed host.
- Every realm reaches AI only through Django's single pipeline (`run_turn`). Each failure path
  returns authored content, and no AI path writes progress, XP or levels.
- AI-FU-1 has no trace in the repository. AI-FU-2 (Guardrail cut-over) is operational and
  blocked on the owner and AWS. AP-06 is not implemented.
- Production decisions are still open for two defaults: `LAI_AI_NPC_ENFORCE_ELIGIBILITY=False`
  and `LAI_AI_ALLOW_CLIENT_AUTHORED=True`.

## Testing

- `python -m pytest -q lai/apps/ai/tests`: 510 passed.
- `python -m pytest -q lai/apps/question_studio/tests lai/apps/speech/tests
  lai/apps/npcs/tests/test_ai_hint_api.py lai/apps/npcs/tests/test_castle_flavour.py
  lai/apps/regions/tests/test_castle_eligibility.py lai/apps/scoring/tests/test_rules.py`:
  513 passed, 1 skipped (the live Polly smoke test, which needs credentials).
- `npx vitest run` (from `react/`) on the 9 cited AI paths: 24 files, 204 passed.
- No live provider calls, no AWS access, no spending.
