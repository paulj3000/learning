## LAI-AI-07 assembly follow-up: Bedrock content layout, conservative charge (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-07-assembly-follow-up`. It follows #458; LAI-09's non-blocking notes and the
manager's ruling on (1). Not owner accepted.

- **Fix found while doing (1): the request's content layout.**
  - In #458, assembly sent `ModelRequest.content` as a plain string, though the field is a
    tuple of `ContentPart`s. The fake model never reads it; a live Bedrock call would have
    mishandled it.
  - It is now a trusted block with the instructions, plus the guarded marker as the only
    wrapped block, as Question Studio and `run_turn` send.
  - Tested offline: `converse_arguments` wraps no instruction, and the privacy review passes.
- **(1) A conservative charge on failure.**
  - When the provider reports no counts, the call is charged an upper bound that is never below
    real use. Input is the UTF-8 bytes sent plus 256 framing tokens, because a token covers at
    least one byte. Output is the request's ceiling.
  - A call refused before anything was sent is not charged and is not told to the breaker, as
    in `run_turn`. This covers the privacy review, every breaker open, configuration and no
    time left. #458 told the breaker about every exception.
  - An invalid model response tells the breaker the provider answered.
- **(2)** `StaffModelSpend.record_key` is now `<seed>:<quest>`.
- **(3)** `optional_pool()` is computed once per assembly.
- **Tests:**
  - 19 new tests in `apps/ai/tests/test_quest_assembly.py`. Results: 65 passed in that file;
    with `apps/question_studio`, `apps/quests`, the Guardrail layout and breaker follow-up
    tests, **490 passed**.
  - Vacuity, by change removed:

    | Change removed | Failing tests |
    |---|---|
    | Guarded marker | 2 |
    | The bound (charging 0) | 2 |
    | The not-sent handling | 3 |

  - `ruff` clean.
- **Deferred to merge readiness:** CI and the full gates. No AWS call was made.
