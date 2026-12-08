# Child learning profiles and mastery tracking (LAI-AI-03)

Status: implemented on `feature/lai-09-ai-engine-core` for integration review. Not merged, not
deployed. Owner: LAI 09. Report to LAI 05.

## What it is

One learning profile per child, covering every realm. The server derives it from records it
already owns, and only the parent can change its settings.

| Part | Source | Stored? |
|---|---|---|
| Skill evidence and status | `education.SkillProgress` (written only by `mastery.apply_evidence` from server-graded evidence), with review decay applied when it is read | Already stored, reused |
| Subjects | `catalog.LearningObjective.domain`, the same grouping as the GE-105 subject projection (`scoring.projections.subjects_body`) | No |
| Realms | The source of each `SkillEvidence` row: the adventure's Island, or the `region_id` of a region session, chest challenge or Area puzzle; `story` for story play | No |
| Confidence (0 to 1) | `learning_profile.confidence(attempts, independentSuccesses)`, a port of `confidenceFor` in `react/src/features/learning-profile/profile.ts` | No |
| Age band | `users.ChildProfile.age_band` (set by the parent) | Already stored |
| Preferences and the adaptive switch | `education.LearningPreferences` (new, migration `education 0010_learning_preferences`) | Yes, one row per child at most |

Confidence measures how much evidence stands behind a status, not how well the child did. It
grows with the number of attempts (it reaches its maximum at 12) and is lowest when the child
succeeds about half the time.

## Routes (parent only, child-scoped)

```
GET    /api/v1/children/<id>/learning-profile/
PATCH  /api/v1/children/<id>/learning-profile/preferences/   {adaptiveEnabled?, preferredModality?, sessionPace?}
DELETE /api/v1/children/<id>/learning-profile/preferences/   reset to defaults (204, idempotent)
```

- These routes use `ChildScopedAPIView`. A request with no token gets 401. Another family's child
  gets the same 404 as a child that does not exist. Like the gameplay-settings route, they do not
  accept the game runtime cookie and are not on any child-session allowlist.
- Writes are closed. Only the three fields above are accepted, `preferredModality` is one of
  `NO_PREFERENCE | LISTENING | PICTURES | HANDS_ON`, and `sessionPace` is one of
  `NO_PREFERENCE | SHORT | LONGER`. `adaptiveEnabled` must be a real JSON boolean. Anything else
  returns 400 and nothing is saved.
- A GET never creates a row. `preferences.saved` says whether the parent has saved anything.
- The React client is `react/src/features/learning-profile/api.ts` (`getLearningProfile`,
  `updateLearningPreferences`, `resetLearningPreferences`). It validates every response.

Response shape: `version`, `ageBand`, `coldStart`, `preferences`, `subjects[]`, `skills[]` and
`adaptive`. `adaptive` is the only part meant for other services:
`{source: EVIDENCE | AGE_BAND, ageBand, skills: {objective: {status, settled}}, preferredModality, sessionPace}`.

## Cold start

A child with no evidence gets `coldStart: true`, empty `skills` and `subjects`, and
`adaptive.source = AGE_BAND`. The profile is the age band alone and is deterministic. No row is
created. A subject the child has never practised is absent. It is never reported as "low".

## Parent controls

- **Adaptive switch** (`adaptiveEnabled`, default on). When it is off:
  `learning_profile.adaptive_profile(child)` returns the age-band fallback;
  `ai.services.learner.build_learner_context` returns `None`, so tutor turns use the age band and
  their authored fallback, exactly as they do when the store cannot be read. The parent still
  sees all evidence. Evidence and mastery are still recorded, because the parent dashboard
  depends on them.
- **Preferences** (modality and pace). These are closed hints for authored variants. They only
  reach other services while adaptive play is on.
- **Reset** with DELETE. The preferences row is also deleted with the child (`ChildOwnedModel`).
- If the store cannot be read, the switch counts as off (`adaptive_enabled` returns `False`) and
  `adaptive_profile` returns the age band.

## Motor and academic skill are separate

- Evidence is written only for a deliberate, server-graded learning submission
  (GAMEPLAY_DESIGN_PRINCIPLES P11). A fall, a miss or a timeout is never evidence.
- The profile never reads the platforming setting (`game_sessions.ChildGameplaySettings`,
  ADR-077). Two tests pin this: `test_the_profile_never_reads_motor_settings` (an AST check) and
  the existing gameplay-settings readers test, which still passes.

## Data minimization

- The parent view carries only authored codes, closed labels and the counters the parent can
  already see on `skill-progress/`. It contains no timestamps, durations, evidence ids, nickname,
  interests or free text. A test checks the response body for these.
- `adaptive` carries statuses and a `settled` boolean (confidence ≥ 0.6) only, never counts.
- Nothing from this profile is sent to an AI model beyond what `learner.py` already sent
  (authored titles and closed labels). The switch can only remove that, never add to it.

## Server authority and safety

- No route writes evidence or mastery. No AI route writes these rows.
- The profile is derived and deterministic: the same rows always give the same profile, and every
  threshold is a named constant.
- No live provider calls, no new dependencies, no spending.

## Tests

- `lai/apps/education/tests/test_learning_profile.py` covers: cold start, persistence and reload,
  reset, closed writes, the one-row constraint, deletion with the child, realms from real graded
  answers, review decay at read time, the adaptive switch (profile, adaptive block and AI learner
  summary), the store-failure fallback, 401 and 404 isolation, sibling isolation, data
  minimization and motor separation.
- `react/src/features/learning-profile/api.test.ts` covers response parsing, contract rejection
  and the PATCH and DELETE bodies.

## Dependencies and known gaps

- **LAI-AI-02** (the shared adventure director) is a dependency on the card, but it is still WIP
  on this branch (commit `ca888840`). This work does not use it. Once LAI-AI-02 is accepted, the
  director can read `learning_profile.adaptive_profile(child)` as its learner input.
- The Director (`education.director.next_learning_activity`) does not yet read the adaptive
  switch. Wiring it in changes ranking, so it needs a separate decision.
- No parent dashboard UI uses the new client yet, so there is no browser QA. The admin site does
  not register `LearningPreferences`; cross-family administration is LAI-0404's audited path.
- Realm attribution for story play is the label `story`, because story progress has no Island
  link.
