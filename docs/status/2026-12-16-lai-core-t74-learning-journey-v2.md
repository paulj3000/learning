## LAI-CORE-T74 v2: AP-05 Learning Journey, rebuilt on `main` (2026-12-16, `feature/LAI-CORE-T74-learning-journey-v2`)

**Status: Development Complete (draft PR). Not merge-ready until full CI and independent peer
review. Not owner acceptance.**

- Agent LAI-14, under the owner authorization recorded on Trello QA-STAB-01 (2026-12-16):
  reconcile and modernize, draft PR only, no merge, no deploy, no live or shared database change.
- Baseline `main` `5d1653fa`. Replaces PR #299 (`feature/LAI-CORE-T74-learning-journey`, head
  `1268d22b`), which is left open and untouched as superseded pending verification. Rebuilt
  against current `main`, not cherry-picked.
- `GET /api/v1/children/{id}/learning-journey/`: read-only, informational skill pathway
  (`lai/apps/education/journey.py`, `LearningJourneyView`). Documented in `docs/PLAY_API.md`.
  React reader `react/src/features/mastery/journey.ts` (no UI consumer yet).
- Owner conditions:
  - Informational only, gates nothing. Only the view imports the journey (pinned by
    `test_nothing_gates_on_the_journey`); reading it issues no INSERT, UPDATE, DELETE or row
    lock (`test_reading_the_journey_writes_nothing`); the Director's output is unchanged; every
    other method is 405.
  - One backbone (ADR-033). Status is the canonical `SkillProgress` level read through
    `learning_profile.current_level`, the same reading as the learning profile and the parent
    insights. `current_level` is a behaviour-preserving extraction from the profile's own skill
    loop, which now calls it. No new model, migration or progress counter.
  - Cross-band prerequisites never lock. The journey has no `LOCKED` state: a skill without
    graded evidence is `NOT_STARTED`, otherwise its canonical level. Prerequisites are a neutral
    `buildsOn` relation with `sameAgeBand` and the prerequisite's own status; none changes the
    skill's status. Tests: `test_a_cross_band_prerequisite_never_locks_a_skill`,
    `test_a_cross_band_prerequisite_shows_its_own_status_without_changing_the_skill`,
    `test_no_prerequisite_progress_ever_changes_a_skills_status`,
    `test_the_journey_never_reports_locked_in_any_band_or_state`.
  - No mastery or progression rule changed. `mastery.py`, `director.py`, the AI engine and the
    parent insights are untouched. PR #299 changed none either.
  - Deny by default: another family's child 404, no token 401, sibling and other-family records
    never change the result, no child data in logs (tests in the same file).
- Changed from PR #299: `status` no longer comes from the Director's prerequisite resolution,
  which marked a skill `LOCKED` until its prerequisites were proficient. For an Explorer that
  locked addition-within-ten and patterns (they build on counting-sets, a Sprout and Pathfinder
  skill whose progress #299 never loaded) and, through them, subtraction-within-ten and
  multiplication-facts. `prerequisiteSkillIds` became `buildsOn`. The React reader follows.
- Tests (by path, PostgreSQL database `lai_lai14_b`): `apps/education/tests/test_learning_journey.py`
  22 passed; with the learning profile, Director, mastery, learning insights, tenant isolation,
  privacy logging and API convention suites 177 passed. Vitest `src/features/mastery/` 40
  passed (5 files). `npm run typecheck` passed. `makemigrations --check --dry-run`: no changes.
- Deferred to merge verification: full CI (lint, format, full suites, build), Playwright, peer
  review, mastery-integration review by LAI-09.
- Open for the owner: the Director (`next-learning-activity/`) still resolves prerequisites
  across bands and gives such Explorer skills zero need weight. Unchanged here because mastery
  and progression rules are out of scope.
