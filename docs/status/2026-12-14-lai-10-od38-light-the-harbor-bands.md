## OD-38: SPROUT removed from light-the-harbor's age bands (2026-12-14)

**Status:** Held before opening the PR (manager to rule on the exception below); then LAI-09 reviews. LAI-10, branch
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
  - **One exception, held for the manager before the PR opened:** `discovery.quest_status_entries`
    (the native region view and the place list) skips an out-of-band quest even when it is
    started. It lists only a region's `offered_quests`. No seed on `main` offers light-the-harbor
    in a region, but an administrator can add it in Django Admin, and deployed databases were
    not inspected.
  - The client journal keeps an out-of-band quest the child has started (`journal.ts`).
  - `QuestProgress.quest` is `PROTECT`, and the importer never deletes.
  - Nothing is deleted. Nothing is hidden on the shipped content (see the exception above). A Sprout could never finish this quest, before or after,
    because the SOLVE adventure has always refused Sprouts. So their progress stays where it
    was.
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
- **Merge interaction with #467:**
  - Both PRs change the content digest, so the second to merge regenerates
    (`content:export`, `golden:generate`) after merging `main` in.
  - #467 adds `test_light_the_harbor_is_still_excluded`, which OD-38 makes false. It is updated
    in whichever PR merges second.
- **Deferred to merge readiness:** CI and the full gates. No AWS call.
