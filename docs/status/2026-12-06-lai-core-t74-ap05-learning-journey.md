# LAI-CORE-T74: AP-05 Learning Journey progression (LAI-10)

Trello: [LAI-CORE-T74](https://trello.com/c/ZfbPzx3w/74-lai-core-t74-ap-05-learning-journey-progression).
Not the same card as AP-05 "Featured Realm / Adventure" (Trello #126, GitHub PR #263), which is
unrelated (see `docs/scoring/SCORING_AUDIT.md` section 4).

Branch: `feature/lai-10-ai-adventure-integration` (worktree). Base `21569647`, which is behind
`main` (`125d95dc`). Nothing on `main` touches `lai/apps/education`, `lai/apps/progression`,
`react/src/features/mastery` or `react/src/features/learning-profile` since the base, so the
change does not conflict there. Not committed, pushed or merged: left for integration review.

## Reconciliation against `main`

No branch, PR or status report existed for this card, and the LAI-18 audit does not list it.
What was already on `main`:

| Card scope | Already on `main` | Missing before this change |
| --- | --- | --- |
| Age-adaptive skill pathway | Curriculum skills with prerequisites (`ai/tutor_content.py`), band filter (`education/director.py` `SKILL_AGE_BANDS`) | One ordered, per-child pathway |
| Mastery/progress indicators | `SkillProgress` derived from server-graded evidence (`education/mastery.py`), status, decay | A per-skill indicator that never counts unpractised skills |
| Link to island quests | `AdventureStep.objective_ids`, `Quest.adventures`, `QuestProgress` | Skill to adventure to quest join |
| Link to AI Question Studio | `QuestionRevision.skill_code`, `QuestionPool.skill_code` | Skill to published questions and pools |
| Django-driven, no exit block | Director ranks, never gates | Nothing |
| Resume learning | Sessions and quest states exist | One resume point |

## What changed

- `lai/apps/education/journey.py` (new): `learning_journey(child, now=None)`, a read-only model
  over the rows above. It reuses the Director's rules, adds no table, migration, threshold or
  write.
- `lai/apps/education/views.py`, `urls.py`: `GET /api/v1/children/{id}/learning-journey/`,
  `ChildScopedAPIView`, GET only.
- `react/src/features/mastery/journey.ts` (new, exported from `index.ts`): typed reader
  `getLearningJourney` and `masteryIndicatorStep` (0 for any skill without evidence).
- `docs/PLAY_API.md`: the route and its rules.

## Acceptance evidence

| Acceptance | Evidence (`lai/apps/education/tests/test_learning_journey.py` unless noted) |
| --- | --- |
| Correct child-scoped progress | `test_the_route_is_child_scoped_and_read_only` (other family 404, anonymous 401, writes 405); `test_another_familys_records_never_change_this_childs_journey` |
| Resume learning | `test_resume_points_at_the_latest_active_adventure_and_quest`, `test_a_mastered_skill_is_not_a_resume_point`, `test_status_comes_from_server_evidence_with_decay_and_unlocks` |
| No artificial completion claims | `test_a_new_child_sees_an_age_banded_pathway_with_nothing_claimed`, `test_completing_adventures_and_quests_never_raises_a_skill`, `test_reading_the_journey_writes_nothing`; React `masteryIndicatorStep` never fills a step without evidence (`journey.test.ts`) |
| Age-adaptive pathway | `test_the_band_changes_the_pathway`, `test_the_pathway_lists_every_in_band_prerequisite_first` |
| Quest and Question Studio links | `test_skills_link_to_reachable_adventures_and_island_quests`, `test_skills_link_to_published_question_studio_questions_for_the_band` (band grades, disabled and skill-less pools excluded) |
| Island exit not blocked | The route is GET-only and no other code calls `journey`; no travel or session code changed |

## Test commands and results (2026-12-06)

- `python -m pytest -q apps/education/tests/test_learning_journey.py apps/education/tests/test_director.py apps/education/tests/test_education.py apps/education/tests/test_mastery.py` (from `lai/`): 44 passed.
- `ruff check` and `ruff format --check` on the four changed Python files: clean.
- `npx vitest run src/features/mastery` (from `react/`): 5 files, 39 passed.

Not run: the full Django and Vitest suites, `tsc`, ESLint and Prettier (targeted runs only),
and any browser QA.

## Open items and gates (not acted on)

1. **No child or parent screen yet.** The card's allowed paths contain no UI route, so the
   journey is an API and a typed reader. Placing it in the parent dashboard or a child surface,
   and its copy, need a ticket with UI paths and owner QA at 320, 375, 768 and 1440 px.
2. **Out-of-band prerequisites (owner decision).** The Director's rule, reused here, locks a
   skill until its prerequisites are PROFICIENT, even if a prerequisite is outside the band.
   An Explorer with no evidence sees `addition-within-ten` LOCKED behind `counting-sets`, which
   is not on the Explorer pathway. LOCKED gates nothing, but changing the rule would also
   change Director rankings, so it is left as is.
3. **Dependency LAI-AI-03** was not checked: this worker cannot read Trello. The change uses
   only Question Studio rows already on `main`.
4. **Branch base** is behind `main`; integration should rebase or merge before opening a PR.
