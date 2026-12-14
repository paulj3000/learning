# NAV-ENGINE-03b and 03c: objective join and host wiring (slices 2 and 3)

- Agent: LAI-15. Card NAV-ENGINE-03 (Wh4e8S1a). Branch `feature/NAV-ENGINE-03b-objective-join`,
  worktree `learning-worktrees/lai15-nav03`. Stacked on #378 (slice 1) with #398 (NAV-ENGINE-02d,
  LAI-12) merged in. Baseline `main` `66d91987`.
- State: Development Complete for slices 2 and 3. Not merged, no owner acceptance. Owner QA steps
  are in the four-engine Owner QA package.

## What changed

- Server: additive `subject` on every quest objective in the play API (`objective_subject` in
  `lai/apps/quests/engine.py`, `QuestEntrySerializer`, `QuestEntry.owned_item_ids`). Authored ids
  only, no child data. Documented in `docs/PLAY_API.md`.
- Client: `QuestObjectiveView.subject`, parsed leniently (absent or malformed is null).
- Engine: `game/src/navigation/objectiveJoin.ts` (`parseObjectiveSubjectId`,
  `createPlacementIndex`, `resolveObjectiveLocation`, `guideToObjective`). `ObjectiveTarget` is an
  alias of 02d's `ObjectiveLocation`.
- React: `features/portal/destinations/objectivePlacements.ts` builds the index from authored
  scenes, Places and a Django Area's bootstrap.
- Docs: `docs/engineering/navigation/objective-guidance.md`, "Slice 2".

## Slice 3 (host wiring)

- `react/src/features/region-play/objectiveGuide.ts`: `nextObjectiveSubject`, `chooseGuideTarget`
  (objective first, then #221's next puzzle; band and preference decide).
- `RegionPlayCompanion`: uses it; pulses only when the band profile says so.
- `ThreeLocationWorldView`: per-child preference state and the "Show the way to my next goal"
  setting; the guide handed to companions carries the preference.
- `game/src/navigation/guidancePreference.ts`: load and save on this device, per child.
- Behaviour change, on purpose (OD-12): an Explorer no longer sees #221's marker by default, and
  only Sprouts get the pulse.

## Coverage on main content (pinned by a test)

89 distinct authored subjects. Resolved (11): `npc:pirate-pip`, `npc:keeper-quill`,
`npc:harbor-master`, `adventure:repair-the-moonlight-bridge`, `adventure:the-storykeepers-tale`,
and the six harbor, bay, forest and castle discoveries.

No placement yet (guidance stays quiet; the words remain):
- 71 `world-change:` subjects, made by adventures and Django puzzles. Proposal for LAI-12: puzzles
  and chests name the world change they record in the bootstrap (additive).
- `npc:bolt` and the two robot-chapter adventures: Bolt's Workshop is not shipped (#318, #327).
- `adventure:the-dark-lighthouse-groups`, `item:spiral-shell`, `item:storykeepers-quill`,
  `place:cove-care-beach`: no scene authors them as an entity or graph node.

## Interpretation to confirm with LAI-12

02d rule 4 says an entity the scene does not hold gives no location. An interaction on a walk-in
zone (most harbor discoveries and adventure entries) has no entity, but its scene is authored, so
the row names the scene with `entityId` null: guidance offers the way in from elsewhere and says
nothing once the child is there. If LAI-12 reads rule 4 as "no row at all", it is a one-line change.

## Tests (by path)

- game Vitest `src/navigation` plus `src/boundary.test.ts`: 75 passed (16 new). `tsc --noEmit` exit 0.
- react Vitest `src/features/region-play`, `src/features/island-map/three`, `src/features/portal`,
  `src/api`, `src/test/crossRealm`: 322 files, 3848 passed, 1 expected failure (#363's
  session-expiry `it.fails`, which flips when #313 lands). `tsc -b` exit 0. Prettier clean.
- pytest `apps/quests/tests/test_objective_subject.py`: 18 passed. Regression `apps/quests` and
  `apps/game_sessions`: 711 passed (a first run found 5 failures in
  `test_native_api.py`, a 500 from `QuestStatusEntry` lacking the new field; fixed and rerun). Ruff check and format clean.
- Deferred to merge readiness: full suites, lint, build, browser checks.
