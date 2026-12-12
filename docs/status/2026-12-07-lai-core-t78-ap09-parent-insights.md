## LAI-CORE-T78 (AP-09): parent dashboard learning insights (2026-12-07, LAI-10)

Branch `feature/lai-10-ai-adventure-integration`, base `5c53ef9a`. Uncommitted, waiting for LAI 05
integration review. No PR has been opened.

### Reconciliation against the base

- These were already on the base: the weekly summary, mastery by area, adventure support, the
  educator report and the AI safety history (`react/src/features/parent-dashboard/*`). They are
  built on the client from raw rows. The base had no server-side aggregate of activity, time,
  questions, mastery and progress, and nothing defined those figures.
- Missing work added: the parent-only Django aggregate, the client contract reader, the panel
  with empty states, and the definitions doc (`docs/PARENT_LEARNING_INSIGHTS.md`).
- No existing AP-09 branch or PR could be checked. Remote access was not used, and the local
  `main` ref is older than this branch's base. LAI 05 should confirm that no duplicate exists.

### Files

- `lai/apps/scoring/insights.py` (new), `views.py`, `urls.py`:
  `GET children/{id}/learning-insights/`
- `lai/apps/scoring/tests/test_learning_insights.py` (new, 13 tests)
- `react/src/features/parent-dashboard/learningInsights.ts` and `LearningInsightsPanel.tsx` (new),
  with tests
- `docs/PARENT_LEARNING_INSIGHTS.md` (new)

### Evidence

- `python -m pytest -q apps/scoring/tests/test_learning_insights.py apps/scoring/tests/test_api.py`
  (from `lai/`): 44 passed
- `ruff check apps/scoring`, `ruff format --check apps/scoring`: clean
- `npx vitest run src/features/parent-dashboard` (from `react/`): 8 files, 46 passed
- Not run (the worker is not permitted to run them): Prettier and `tsc`. Long lines were wrapped by
  hand, so LAI 05 should run both.

### Remaining and gated work

- Mount `LearningInsightsPanel` in `react/src/routes/ChildDashboard.tsx` and add a
  `learning-insights` entry to `dashboardSections.ts`. The route file is outside the approved
  paths.
- The panel has no styling yet. It uses plain semantic markup and should adopt
  `ChildDashboard.module.css` when it is mounted.
- Owner QA of the parent-facing copy and the definitions, plus a browser pass. These are owner
  gates and have not been run.
- No migration, no AWS, no deployment, no spending.
