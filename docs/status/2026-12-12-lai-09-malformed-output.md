# LAI-09: malformed model output, consolidated (audit item 5.3)

**Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

- **Defects found and fixed,** all reproduced on main `8c888709` with the fake provider:
  - **HTTP 500:** a turn whose text holds a lone UTF-16 surrogate made the response fail with
    HTTP 500. The reply can't be encoded as UTF-8.
  - **Served to the child:** a NUL, other control characters (for example an ANSI escape) and
    bidirectional overrides (U+202A to U+202E) reached the child.
  - **JSON parser:** it accepted NaN, Infinity and repeated keys. With a repeated key, the last
    value wins, so the validators could see a different turn from the Guardrail. Deep nesting
    raised `RecursionError`, which is not a parse failure, instead of being classed as an invalid
    reply.
- **Change:** one place states what "not our reply" means, `lai/apps/ai/providers/structured.py`.
  - `parse_json_text` refuses NaN, Infinity, repeated keys and nesting deeper than 16 levels, and
    `RecursionError` is mapped to `InvalidModelResponse`. Every Bedrock reply goes through it,
    Question Studio's included.
  - `check_values` refuses lone surrogates, NUL and non-finite numbers everywhere. With
    `child_facing=True` it also refuses other control characters (tab, newline and carriage
    return excepted) and bidi overrides.
  - The pipeline calls it as step 7 for every provider and for the cache. Such a reply is
    INVALID_SCHEMA / INVALID_RESPONSE with authored content.
- **Contracts:** no change to any response shape, schema version or endpoint. The contract
  validators keep golden-vector parity with the TypeScript ones; the new check runs before them.
- **Tests:** `apps/ai/tests/test_malformed_output.py` (41 passed; the file is ASCII, with every
  special character escaped). The regression run across `apps/ai`, `question_studio`, `npcs`,
  `game_sessions`, `education`, `jobs` and `speech` gave 2,542 passed and 3 skipped, run with
  `POSTGRES_DB=lai_lai09` and `-n 4`.
- **Overlap:** LAI-AI-18 (#362) also edits `_checked`, a few lines below this change. The two
  should merge cleanly; if not, the conflict is trivial.
- **Deferred to merge readiness:** full suite, full lint and build.
