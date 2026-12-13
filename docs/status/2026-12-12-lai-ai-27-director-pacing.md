## LAI-AI-27: deterministic director pacing rule for contract v2 (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review. LAI-10, branch
`feature/LAI-AI-27-director-pacing`, stacked on LAI-AI-26 (`7e26c570`, #354), which is based on
`main` `8c888709`. Trello `HmmQ5T5y`. Slice D2 of `docs/engineering/ai-director-readiness.md`
(#348). Its only gate is D1.

- **What it does:** `lai/apps/ai/adventure/pacing.py` turns server-graded evidence into the v2
  `pacing` and `hintOffer` fields.
  - **Inputs:** the newest 5 `SkillEvidence` rows for the skill (result and support level, so
    attempts and hints used), plus the skill's decayed `SkillProgress` status and error pattern
    (`learner.snapshots`). Nothing posted by a client and nothing from a model is used.
  - **The rule** (`decide_pacing`, pure):
    - `SUPPORT_IN_PLACE` after 3 misses in a row, or 2 misses in a row while the skill is
      `STALLED`;
    - `GENTLER` after 2 misses in a row, an error pattern of `STALLED` or `NEEDS_SUPPORT`,
      3 successes that needed hints, or 1 miss on a skill that is new to the child;
    - otherwise `STEADY`.

    There is no faster value. `SUPPORT_IN_PLACE` means slow the activity down and offer calm
    support where the child is. It never ends, pauses, time-limits or suggests leaving play, and
    is never a "take a break" prompt (ADR-053). It was renamed from `PAUSE` on 2026-12-12 (#354).
  - **Hint offer** (`choose_hint_offer`, pure): the first eligible `HINT_OFFER` in the server's
    default order, and only when the pace is not `STEADY`.
- **Gates:**
  - Pacing flag `LAI_AI_ADVENTURE_PACING_ENABLED` off (the default; owner decision OD-11): `None`,
    with no database query. The director response is unchanged whether it is on or off.
  - Engine off, or the realm not allowlisted: `None`, which a decision carries as `DISABLED`.
  - `adaptive_enabled` off: the band default (`STEADY`, no hint), and no evidence is read.
  - A read failure: the band default.
- **Unchanged:** no model call, no writes, no route, view, model, migration, flag value or
  consumer change. Grading, mastery and quest state are untouched.
- **Checks:**
  - `pytest -q apps/ai/tests/test_director_pacing.py` with the neighbours below: 242 passed (after the rename).
  - Neighbours: `test_adventure_contracts_v2`, `test_adventure_contracts`,
    `test_adventure_components`, `test_learner_context` and
    `game_sessions/tests/test_adventure_director_api`: 198 passed.
  - `ruff format` and `ruff check`: clean.
- **Owner decision OD-11 (2026-12-12):** the v2 contract and deterministic pacing are approved,
  including "support in place". Pacing ships in v1.0 behind `LAI_AI_ADVENTURE_PACING_ENABLED`,
  which stays off until it is validated and separately approved. Pacing never ends a session, adds
  a time limit or countdown, pressures the child to stop, forces navigation, manipulates
  engagement or rewards, or makes gameplay depend on AI. The full Director is not a release
  prerequisite. This answers #348 section 6, question 2.
- **OD-11 flag tests** (`TestPacingFlagOD11`, 5 tests):
  - the flag is off by default;
  - off gives None with zero queries, even with the engine on;
  - on, the same records give fields;
  - the director API response is identical with pacing off or on;
  - nothing outside `pacing.py` calls `pacing_fields`.
- **Flag declared (2026-12-13, after #304 merged as `eddd99f2`):** `config/settings/base.py`
  declares `LAI_AI_ADVENTURE_PACING_ENABLED = env_bool(..., False)` beside the engine flags.
  `flags.pacing_enabled()` keeps its `getattr` default, so an absent setting still means off.
  `test_ai_engine_settings.py` covers the declaration, the off default, an unrecognised value
  staying off and `true` turning it on. Checks on the branch with `main` `0dcc4d5b` merged
  (through #354): pytest `apps/ai` plus `test_adventure_director_api.py` **1344 passed**; `ruff
  check` and `ruff format --check` clean on the changed files; `make docs-check` passed.
