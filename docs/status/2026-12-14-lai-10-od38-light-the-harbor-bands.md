## OD-38: SPROUT removed from light-the-harbor's age bands (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. #469 merged first (`32159735`), as the manager required. LAI-10, branch
`feature/LAI-10-od38-light-the-harbor-bands`, from `main` `4fa1fcf0`. Owner decision OD-38
(recorded at `e76e060a`). Not owner accepted.

- **Change:** `react/src/features/quests/content/clockworkHarborQuests.ts`:
  - `ageBands` goes from `[SPROUT, PATHFINDER, EXPLORER]` to `[PATHFINDER, EXPLORER]`, the
    bands of its SOLVE adventure `the-dark-lighthouse-groups`. The adventure is unchanged.
  - The source comment now says this. The old comment claimed the counting variant covered
    Sprouts, but the quest names only the groups adventure.
- **Generated, not hand-merged:**
  - `npm run content:export` updated `content/exported/quests.json` and `manifest.json`;
  - `npm run golden:generate` updated `tests/golden/director-content.json` (digest only).
- **A Sprout's recorded progress is preserved** (checked before opening the PR):
  - The band filter is in two places only:
    - `quests.services.start_quest`, for a quest not yet started. It returns existing progress
      first, so it is idempotent;
    - the catalog read `content/quests/`. No client code calls it.
  - Bands are not checked for a started quest by:
    - the progress list (`QuestListView`);
    - state writes (`QuestStateView`);
    - `refresh_active_quests`;
    - `play_state.quest_entries` (region play, child progress, accept).
  - **One exception, found before the PR opened and fixed separately in #469:**
    `discovery.quest_status_entries` (the native region view and the place list) skipped an
    out-of-band quest even when it was started. #469 keeps a started quest whatever its band, and
    it merges before this PR.
  - The client journal keeps an out-of-band quest the child has started (`journal.ts`).
  - `QuestProgress.quest` is `PROTECT`, and the importer never deletes.
  - Nothing is deleted, and with #469 merged first nothing started is hidden.
  - *Corrected 2026-12-14, after LAI-09's review of #470.* This file first said a Sprout "could
    never finish this quest, before or after". That was wrong. Under the old bands, a Sprout
    could finish only through the first stage's `CLOCKWORK_LIGHTHOUSE_FIXED` branch, by playing
    the counting variant **before** talking to the Harbor Master. Once on `restart-the-machine`,
    SOLVE needs `the-dark-lighthouse-groups`, which refuses Sprouts. The engine checks branches
    only after a stage's required objectives (`quests/engine.py`), so that Sprout is stuck.
    - OD-38 removes the trap for new Sprouts.
    - A preserved Sprout already on `restart-the-machine` stays stuck. That is not a regression,
      and it is with the owner (manager, 2026-12-14); nothing is built for it.
  - *Wider finding, same follow-up.* The adaptive island entrance
    (`AdaptiveAdventureEntranceOverlay.tsx`, `resolveAdventureForSkillLevel`) serves one variant
    by level: counting 1, groups 3, two-step 5, the nearest level winning and ties going lower.
    The same trap can therefore hold:
    - a PATHFINDER at levels 1 and 2, who is served counting;
    - an EXPLORER at level 5 or above, who is served two-step.

    This applies once they have talked to the Harbor Master. It predates OD-38, and it is
    reported to the manager for the owner. Nothing is changed for it.
- **Deploy path:** a deployed database changes only through a versioned admin revision
  (ADR-047) or an approved `load_content` import at a window the owner chooses. An import never
  silently overwrites an admin revision. Nothing was imported or deployed.
- **Tests:**
  - `apps/quests/tests/test_od38_light_the_harbor_bands.py`, 11 tests:
    - the bands equal the adventure's;
    - PATHFINDER and EXPLORER can start it, and a Sprout cannot and does not see it;
    - assembly has valid candidates for both bands;
    - a Sprout's ACTIVE progress survives a re-import, the progress list, an idempotent start,
      a same-state write and a refresh.
  - One Vitest case: the journal keeps the real quest for a Sprout who started it, and hides it
    from one who did not.
- **Results:**
  - Python (`apps/quests`, `catalog`, `npcs`, `game_sessions`, quest assembly,
    `tests/golden`): **2552 passed**.
  - Vitest (quests, dark lighthouse adventures, content export): 205 passed.
  - `npm run typecheck` passed. `ruff` and Prettier are clean.
  - Vacuity: with the old export, the 3 band tests fail. The 8 preservation tests pass either
    way, as they should.
- **Merge interaction with #467 (merged `1870dd85`, now merged in here):**
  - The generated files conflicted on the digest. They were resolved by regenerating
    (`content:export`, `golden:generate`) from the merged sources, not by hand. The export
    carries both the OD-37 note and the OD-38 bands.
  - #467's `test_light_the_harbor_is_still_excluded` is flipped to
    `test_light_the_harbor_is_accepted_after_od38`.
- **Depends on #469** (merged `32159735`, merged in here), which keeps a started quest in region
  quest status whatever its band.
- **Docstring tweak** (LAI-09's non-blocking note on #469, put here by the manager):
  `discovery.quest_status_entries` says the parity with `play_state.quest_entries` is for bands
  only, and an inactive quest stays hidden there even when started.
- **After merging `main` `32159735`:** regeneration changed nothing, so the generated files are
  current. `apps/quests`, `catalog`, `npcs`, `game_sessions`, `regions`, quest assembly and
  `tests/golden` gave **3730 passed**.
- **Deferred to merge readiness:** CI and the full gates. No AWS call.
