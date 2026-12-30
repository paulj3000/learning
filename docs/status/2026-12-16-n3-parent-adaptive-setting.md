# N3: the parent's adaptive setting is honoured by every adaptive path

- **Owner decision:** N3, 2026-12-16 (relayed on NGE-00). The parent's adaptive setting
  (`LearningPreferences.adaptive_enabled`) must be respected in the production baseline. When it
  is off, children get fixed, deterministic educational content and ordinary gameplay continues.
- **Branch:** `fix/N3-parent-adaptive-setting`, from `origin/main` `739e508a`. No NGE flag.
- **Level reached:** implementation complete. Review, testing, integration, owner QA and
  production readiness are separate gates.

## Change

Each path keeps its own selector (D-AI-2). Only the input changes: when the setting is off, no
skill evidence is read, and each path sees what a child with no practice sees.

| Path | Off means |
|---|---|
| Chest question pick (`question_studio/adaptive.skill_statuses`) | Every skill reads INTRODUCED, so the target is EASY. Relief after a wrong answer is unchanged. |
| Next-activity director (`education/director.next_learning_activity`) | No need weights. The fixed title order applies, play history still counts, and `hasPersonalizedSignal` is false. |
| React variant selector (adaptive adventure entrance) | Level 1, which is the gentlest variant authored for the child's band. It reads the setting from `GET skill-progress/` (`adaptiveEnabled`, a new field). |

- `adaptive_enabled` fails closed: no row means on, and a read error means off.
- **Rollout safety (review point 1, LAI-14):** if the API response has no `adaptiveEnabled` field
  (an older API, so Django deployed after the client), the client keeps today's behaviour
  (adaptive on). It never errors, and Clockwork Harbor never shows as unavailable. A present
  field must be a boolean.
- **Out of scope (review point 2):** quest conditions and the parent dashboard also read mastery.
  They report progress and do not choose content, so they are unchanged here.
- The setting is the child's own. Sibling and other-family isolation is unchanged and tested.
- Nothing is written. Progress, achievements and world changes are untouched.

## Evidence (targeted, by path)

- **pytest** on own database `lai_lai09_n3`: `question_studio/tests/test_adaptive.py`,
  `education/tests/test_director.py`, `test_story_artifacts_api.py`, `test_puzzle_evidence.py`
  and `test_learning_profile.py` gave 104 passed and 2 skipped. The two skips were already there:
  "every Heart puzzle skill is a catalog objective now" and "nothing is unmapped".
- **vitest:** the overlay test (new), `mastery/api.test.ts`, `clockworkHarborParity.test.tsx` and
  `quests/api.test.ts` gave 26 passed. The missing-field rule has its own test, and reading a
  missing field as off is caught by it.
- **tsc** (`tsconfig.app.json`) is clean. ruff and prettier are clean on the changed files.
- **Mutation checks:** each guard was removed in turn and its tests failed. Chest pick: 2 failed.
  Director: 1 failed. Setting not reported: 1 failed. Client guard: 2 failed.
- **Deferred to CI or merge readiness:** full suites, lint, build and Playwright.
