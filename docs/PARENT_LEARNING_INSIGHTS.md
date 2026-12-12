# Parent learning insights (AP-09)

Trello LAI-CORE-T78 (AP-09). A parent-facing summary of one child's activity, time, questions,
skill mastery and progress. This file defines every figure. The code
(`lai/apps/scoring/insights.py`) and the dashboard copy
(`react/src/features/parent-dashboard/learningInsights.ts`, `INSIGHT_DEFINITIONS`) follow it. If
they disagree, treat it as a bug and fix the code or this file.

## Endpoint

`GET /api/v1/children/{childId}/learning-insights/?days=7|30|90` (default 7).

- **Parent only.** It is a `ChildScopedAPIView` (LAI-0403). The parent is the Cognito-verified
  `request.user` (`ParentAccount`). The child is resolved through that parent. Another family's
  child gets the same 404 `not_found` as a child that does not exist. With no token the endpoint
  returns 401. An unknown `days` returns 400 `validation_error` with `details.days`.
- **Read only.** POST, PUT, PATCH and DELETE return 405.
- **Platform-neutral.** Plain JSON over the same Django API the website and the native Android
  client use. No Amplify, AppSync or Lambda path.

### Response (contract version 1)

```json
{
  "contractVersion": 1,
  "window": { "days": 7, "start": "<ISO-8601>", "end": "<ISO-8601>" },
  "hasActivity": true,
  "hasHistory": true,
  "activity": { "activeDays": 3, "sessionsStarted": 2, "adventuresCompleted": 1 },
  "time": { "estimatedPlayMinutes": 95, "sessionMinutesCap": 120 },
  "questions": {
    "answered": 4, "correct": 2, "correctWithoutHelp": 1, "partlyCorrect": 1, "notYetCorrect": 1
  },
  "skillMastery": {
    "skillsPracticed": 6, "skillsPracticedInWindow": 4,
    "byLevel": { "INTRODUCED": 2, "DEVELOPING": 1, "PROFICIENT": 2, "MASTERED": 1 }
  },
  "progress": { "adventuresCompleted": 5, "skillsPracticed": 6, "skillsProficientOrMastered": 3 }
}
```

## Definitions

| Figure | Definition | Source |
|---|---|---|
| Window | The last `days` days, ending when the request is made. Days are UTC days. | — |
| `activeDays` | Distinct UTC days in the window on which a play session started, a play session was last active, or a question was answered. | `AdventureSession.started_at`, `last_activity_at`; `SkillEvidence.observed_at` |
| `sessionsStarted` | Play sessions (step-based adventures and free-play regions) that started in the window. | `AdventureSession` |
| `adventuresCompleted` (activity) | Step-based adventure sessions completed in the window. Free-play regions have no completion, so they are not counted. | `AdventureSession` (`kind=ADVENTURE`, `status=COMPLETED`) |
| `estimatedPlayMinutes` | For each session that overlaps the window: the time from its start to its last recorded activity, clipped to the window and capped at `sessionMinutesCap` (120) per session. The results are added up and rounded down to whole minutes. **This is an estimate.** Idle time after the last action is not counted, and a session paused and resumed days later cannot add more than the cap. | `AdventureSession` |
| `answered` | Graded skill evidence observed in the window. This covers adventure steps, chest challenges, Area puzzles and story checks. Ungraded evidence (`NOT_APPLICABLE`) is not counted. | `SkillEvidence` |
| `correct` / `partlyCorrect` / `notYetCorrect` | Answered questions with result `CORRECT`, `PARTIAL`, or `INCORRECT`. | `SkillEvidence.result` |
| `correctWithoutHelp` | Correct answers where no hints were used (`support_level == 0`). This is the Mastery Engine's own definition of "independent". | `SkillEvidence.support_level` |
| `skillMastery.byLevel` | Every skill practiced at least once (`exposure_count > 0`), across all time, counted by its current level. It uses the same read-time review decay as the learning profile, so a long-unpracticed `MASTERED` skill counts as `PROFICIENT`. A practiced skill with no rating yet counts as `INTRODUCED`. | `SkillProgress` + `education.mastery.apply_review_decay` |
| `skillsPracticedInWindow` | Practiced skills whose last practice falls in the window. | `SkillProgress.last_practiced_at` |
| `progress.*` | All-time totals: completed step-based adventures, practiced skills, and skills that are `PROFICIENT` or `MASTERED` after decay. | as above |
| `hasActivity` | `activeDays > 0` or `answered > 0`. | — |
| `hasHistory` | `hasActivity`, any completed adventure, or any practiced skill. | — |

## Empty states

- `hasHistory == false`: the panel shows one message ("… hasn't started learning on the island
  yet …") and no figures. It does not show a grid of zeros.
- `hasHistory == true`, `hasActivity == false`: Activity and Time show "No play in the last N
  days." Questions shows its own message when `answered == 0`. Skill mastery and Progress still
  show their all-time figures.
- If loading fails, the panel shows an alert. The rest of the dashboard is not affected.

## Privacy-safe aggregation

- Only counts and whole minutes are returned. The response never contains answers, question
  text, free text, record ids, place or region names, the child's nickname or interests, or
  anything belonging to a sibling or another family. Tests check this
  (`lai/apps/scoring/tests/test_learning_insights.py`).
- Nothing is stored. Insights are computed on read from records the child already has. Deleting
  the child or its history (existing erasure paths) removes everything the figures are built from.
- Rates and percentages are not computed on the server. The dashboard shows raw counts, so a
  small sample is never shown as a confident percentage.
- No AI or model call is involved.

## Not in scope / follow-ups

- Mounting `LearningInsightsPanel` in `react/src/routes/ChildDashboard.tsx` and adding a
  `learning-insights` anchor to `dashboardSections.ts`. The route file is outside AP-09's
  approved paths. The panel is self-contained and needs only
  `<LearningInsightsPanel childId={id} nickname={child.nickname} />`.
- Local-timezone days. Active days use UTC until the parent's timezone is available server-side.
- Owner QA of the copy and a browser pass. These are owner gates and are not run here.
