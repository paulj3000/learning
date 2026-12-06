## LAI-06 #187 scoring neutrality: the per-visit easier choice can never change scoring (2026-12-04, `test/lai06-p0-progression-integrity`, `main` `ef353c78`)

Status: Development Complete on its branch; NOT merged, not owner-accepted.

- **What is confirmed:**
  - The parent's platforming setting (`ChildGameplaySettings`) is read only by the settings API and
    the region bootstrap. An AST guard test enforces this. It never reaches grading, evidence,
    mastery, rewards or the scoring ledger.
  - The child's per-visit easier choice (#201, merged) is client state, clamped to
    [`easiestAllowed`, `setting`], and Django never receives it.
- **What is added:** two server-side tests in `test_gameplay_settings.py`.
  - An answer that carries a visit choice (`platforming`, `visitPlatformingChoice` or
    `easiestAllowed`), beside or inside the submission, is refused with 400 and records nothing.
  - After such a refusal, the same plain answer earns the full record, identical to a child who
    never sent one.
- **Docs:** `GAMEPLAY_ASSESSMENT_CONTRACT.md` C-11 now names the per-visit choice and every
  enforcing test.
- **Tests:** `apps/game_sessions/tests/test_gameplay_settings.py` on PostgreSQL 18: 35 passed,
  4 of them new (3 parametrised cases and 1 test). Ruff is clean.
