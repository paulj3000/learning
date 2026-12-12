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
- **Owner question still open:** #348 section 6, question 2, asks whether pacing is in scope for
  the initial release. This slice is development only, and the flags stay off.
