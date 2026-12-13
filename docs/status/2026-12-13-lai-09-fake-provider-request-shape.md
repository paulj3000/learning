## LAI-09: the fake provider checks the request shape (2026-12-13)

**Status:** Development Complete, awaiting LAI-10's review. LAI-09, branch
`test/LAI-09-fake-provider-request-shape`, from `main` `8be15548`. Manager request after #458:
the fake model never read `request.content`, so a `str` where `ContentPart`s belong passed
every test and would have raised `AttributeError` live. Not owner accepted.

- **Change:** `lai/apps/ai/providers/fake.py` checks every request first
  (`check_request_shape`):
  - `content` is a non-empty tuple of `ContentPart`s with `str` text and `bool` flags;
  - `route` and `schema_name` are non-empty strings, and `system_prompt` is a string;
  - `output_schema` and `fake_hints` are dicts;
  - `max_output_tokens` is a positive int, and `temperature` is a number;
  - `deadline` is None or a number.

  A malformed request raises `MalformedModelRequest` before anything counts as sent.
  - It is a `BaseException`, not an `Exception`, so a caller's broad `except Exception`
    fallback cannot hide the bug.
  - Its message names fields and types only, never request text.
- **Tests first:** `lai/apps/ai/tests/test_fake_provider_request_shape.py`, 35 tests. They
  failed (import error) before the change and pass after.
- **Callers caught:**
  - On `main`: none. `lai/apps/ai`, `question_studio`, `npcs`, `game_sessions`, `quests`,
    `jobs`, `tests/lambda` and `tests/golden` gave **4251 passed** with the check on.
  - On #458 at `68c19ca2`: `test_quest_assembly.py` gave 26 failed, each "content must be a
    tuple of ContentPart, not str". That is the defect LAI-10 found, so the check would have
    caught it.
  - On #458 at `ddabe5e1` (the fix): 69 passed.
- **Checks:** `ruff check` and `ruff format` are clean. `POSTGRES_DB=lai_lai09`, fake providers
  only, nothing live.
- **Not changed:** `ModelRequest` itself. A `__post_init__` check would also guard the real
  providers, but it changes production code, so it is left for a separate decision.
