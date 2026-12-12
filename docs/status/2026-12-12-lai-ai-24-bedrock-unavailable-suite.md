## LAI-AI-24: Bedrock-unavailable integration suite (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review (LAI-10, branch
`feature/LAI-AI-24-bedrock-unavailable`, baseline `main` `8c888709`). Tests only; no product code
changed because no route defect was found. Not merged or deployed. No AWS, no model calls (fake or
disabled provider only). Trello `SwXCIsUK`, created at the AI agent manager's direction.

Integration level, through the child-scoped HTTP routes. Each route's own one-call failure tests
stay where they are (`apps/ai/tests`, `apps/npcs/tests`, `test_adventure_director_api.py`,
`question_studio/tests/test_adaptive.py`). LAI-09's unit and pipeline tests and the AI-18 suite
are not duplicated.

- `lai/apps/game_sessions/tests/test_ai_outage_integration.py`:
  - **Matrix.** Companion, tutor, castle director and adventure director (engine on in the test)
    are each run under a provider that raises, times out, returns an invalid response or returns
    a non-object, plus `LAI_AI_PROVIDER=disabled`. Every route returns 200 with `source:
    "FALLBACK"` and authored words. No traceback or failure category leaks into the body. The
    tutor's raise, timeout and disabled cases had no route-level test before.
  - **Sustained outage.** Four visit-like rounds across all four routes. The provider is tried at
    first, then the circuit breaker (LAI-AI-17) stops further calls, and every route keeps
    answering.
  - **Isolation.** Two families during an outage get identical authored turns, and cross-family
    access is still 404.
  - **Gameplay.** A full Treasure Rush loop with the provider down (raises, times out,
    malformed): session, Pip's quest accepted, a wrong answer, a retry, the right answer. The
    server grades, the chest opens, the quest advances, and the play loop makes no model call.
- `lai/apps/npcs/tests/test_ai_outage_npc.py`: four rounds of HINT, NEXT_STEP, ABOUT_HERE and
  the v1 hint under an outage, each with its static fallback. The breaker holds after the first
  tries, and the conversation cursor and gameplay row counts are unchanged. The disabled provider
  is also covered.
- `lai/apps/question_studio/tests/test_ai_outage_bank_serving.py`: a bank-pool chest served,
  graded and opened over HTTP while the provider raises, times out or is disabled. The reviewed
  hint is served without the answer, and the provider gets no request.
- **Checks:** `pytest -q` on the three new files plus `test_adventure_director_api.py` and
  `apps/ai/tests/test_castle_director.py`: 128 passed. `ruff format` and `ruff check` on the new
  files are clean. Run with `POSTGRES_DB=lai_lai10`, because another local session held the
  shared `test_lai` database (an infrastructure clash, not a test failure).
- **Defects found:** none. There was nothing to fix in route code, and nothing to report for
  `pipeline.py`, the providers or the `ai/services` core.
- **Deferred:** the full suite and CI at merge readiness.
