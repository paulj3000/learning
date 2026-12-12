# NAV-ENGINE-02d: objective ids (LAI 12)

- **Card:** NAV-ENGINE-02 ([88sXI9x0](https://trello.com/c/88sXI9x0)), for NAV-ENGINE-03
  ([Wh4e8S1a](https://trello.com/c/Wh4e8S1a), LAI 15, #378) slices 2 and 3.
- **Branch:** `feature/NAV-ENGINE-02d-objective-ids`, from `main` `48495717`, `main` `59c022bd` merged in. Draft PR #398.
- **State:** Development Complete. Not merged, not owner-accepted.

## What

The "NAV-ENGINE-02 objective ids" dependency #378 names: the words for joining a quest objective
to `{destinationId, entityId}`. Types and docs only, with no behaviour change and no caller.

- `game/src/navigation/objectiveIds.ts`: `ObjectiveSubject`, `ObjectiveSubjectId`,
  `OBJECTIVE_SUBJECT_KIND`, `ObjectiveLocation`, `ObjectivePlacement` and
  `ObjectivePlacementIndex`, exported from `@lai/game-engine/navigation`.
- `docs/engineering/navigation/world-graph.md`, "Objective ids (02d)": the table and the join
  rules for slice 2, including the additive `QuestObjectiveView.subject` field.
- `react/src/features/quests/objectiveSubjects.test.ts`: holds the table to `QuestObjectiveKind`.

## Tests (local, by path)

- react Vitest `src/features/quests/objectiveSubjects.test.ts`: 3 passed. With `LEARN` removed
  from the table, 2 fail.
- game Vitest `src/navigation`: 45 passed. `tsc --noEmit` clean in `game` and `react`.
- Deferred to merge readiness: full lint, the full suites, build.

## For #378

`ObjectiveLocation` is the same shape as #378's `ObjectiveTarget`. To avoid two exports of one
name from `@lai/game-engine/navigation`, 02d does not declare `ObjectiveTarget`; #378 can keep it
or make it `type ObjectiveTarget = ObjectiveLocation`.

## Owner decision OD-12 (2026-12-12)

The owner swapped the guidance band order (Sprouts keep their support, Pathfinders moderate,
Explorers optional). That is a value in #378's `GUIDANCE_PROFILES`, owned by LAI 15. No field of
this contract changes: `ObjectivePlacement.bands` names the age bands whose scene *variant* holds
the subject, not how much guidance a band gets.

## Re-run after merging `main` `59c022bd` (2026-12-12)

- react Vitest `src/features/quests/objectiveSubjects.test.ts` and `src/features/portal/destinations`:
  8 files, 138 passed.
- game Vitest `src/navigation`: 45 passed. `tsc --noEmit` clean in `game` and `react`.
