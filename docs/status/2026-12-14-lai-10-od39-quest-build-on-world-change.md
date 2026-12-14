## OD-39: repair stages complete on the shared world change (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-od39-quest-build-on-world-change`, built on #474 (OD-41), which merged first
(`5f64c36c`). `main` `5f64c36c` (with #473) was merged in at `4fe91180`; regeneration
changed nothing. Owner decisions OD-39 (recorded at `bed9a70f`) and OD-41 (`c53019d5`,
which adds "counts at the repair step"), on `claude/happy-hopper-nfj7c3`. Not owner accepted.

- **Change, content:**
  - `clockworkHarborQuests.ts`: light-the-harbor `restart-the-machine`'s `lighthouse-solve` goes
    from a SOLVE naming `the-dark-lighthouse-groups` to a BUILD on `CLOCKWORK_LIGHTHOUSE_FIXED`,
    which all three variants record. The header rule now says so.
  - `islandQuests.ts`: repair-the-bridge `fix-the-bridge`'s `bridge-solve-adventure` goes from a
    SOLVE naming `repair-the-moonlight-bridge` to a BUILD on `BRIDGE_REPAIRED`, which the
    Pathfinder bridge and the Explorer Tide Gate both record.
  - The objective ids are kept, and no stage is removed or renamed. A recorded completion still
    names its objective, and a child standing on any stage is still somewhere real.
  - Both keys are protected: `BRIDGE_REPAIRED` by D13, and the lighthouse key by #474 (OD-41).
    A forged write cannot complete either stage.
- **Change, guidance:** `portal/destinations/objectivePlacements.ts`.
  - A `START_ADVENTURE` spot now also places the world changes its adventure records.
  - Without this, the bridge's repair stage would lose its in-world pointer:
    `adventure:repair-the-moonlight-bridge` was placed at two scenes, and
    `world-change:BRIDGE_REPAIRED` was placed nowhere.
  - The same rule now also places `FIRST_STORY_TOLD` and `STUDIO_PAGE_MENDED` at the castle spots
    whose adventures record them. These are BUILD objectives that had no pointer before.
  - The lighthouse had no placement before and has none now: its machine is an adaptive entrance,
    not a `START_ADVENTURE`.
- **Generated, not hand-merged:**
  - `npm run content:export` updated `quests.json` and `manifest.json`;
  - `npm run golden:generate` updated `tests/golden/director-content.json`.
- **Counts at the repair step (OD-41):**
  - The stage moves once the key is recorded.
  - For the lighthouse, that is the step before the end.
  - For the Explorer bridge, it is step 4 of 11: the Tide Gate goes on after the bridge.
- **A stuck child advances:**
  - This means a child who played another variant before OD-39 and holds the key.
  - It happens on the journal's next sync, when the client re-evaluates and PUTs. The server
    accepts the BUILD because the key holds.
  - It also happens on the server's next refresh, which is any adventure completion or region
    play.
  - Nothing is migrated, and no row is edited by a script.
- **No progress is lost:**
  - A quest finished through the old SOLVE stays exactly as it was, after an import and a
    refresh.
  - A child on any stage without the key keeps their place.
  - Completion pays once.
- **Guards (LAI-09), `react/src/features/quests/questReachability.test.ts`, with no xfails:**
  - **(a) Band:**
    - every required SOLVE's adventure serves every band the quest is offered to;
    - every required BUILD on an adventure-recorded key has, for each such band, an adventure
      serving it that records the key.
  - **(b) Variant:** a required SOLVE names the only adventure a child of the quest's bands can be
    served at that spot. This covers `resolveAdventureForAgeBand` by band, and every
    `adaptive-adventure-entrance` in the shipped manifests.
  - Against main's quest sources, they fail exactly on the three known traps:
    - repair-the-bridge (a): the moonlight bridge has no EXPLORER;
    - repair-the-bridge (b): an Explorer is served the Tide Gate;
    - light-the-harbor (b): counting and two-step.
  - They pass for every quest after this change. With #472 merged, tell-a-story-together also
    passes.
- **Tests:**
  - `apps/quests/tests/test_od39_build_on_world_change.py`, 20 tests:
    - the content;
    - all six variant and band plays finish the quest, with every stage in order;
    - the repair step counts before the end, and stopping before it does not;
    - a stuck child advances on the server refresh and on the journal PUT, and a second refresh
      pays nothing;
    - without the key the claim gets 409;
    - an old completion and a child on a stage keep their rows.
  - The guard file adds 2 Vitest cases (the client engine finishes a stuck child from the key)
    and a placement case.
  - Existing tests adjusted:
    - `test_quest_plan_validator.py`: the four SOLVE checks build their SOLVE explicitly
      (`with_solve`), because light-the-harbor no longer has one. The band-start case now checks
      only `DESTINATION_NOT_OPEN`.
    - `test_objective_subject.py`: the bridge subject is now `world-change:BRIDGE_REPAIRED`.
    - `objectivePlacements.test.ts`: the pinned coverage list.
  - `progression/tests/adventure_play.py` (from #474) now also stops at the server's end marker
    after a last step with no complete step (the Tide Gate).
- **Results:**
  - Python (`quests`, `catalog`, `progression`, `game_sessions`, `education`, `inventory`,
    `npcs`, `regions`, `ai`, `tests/golden`): **5600 passed, 2 skipped**.
  - Vitest (quests, adventures, manifests, portal, region-play, navigation): 1045 and 1007
    passed.
  - After merging main: the OD-38, OD-39, OD-40, lighthouse-key and plan-validator files plus
    `tests/golden` gave 822 passed, and Vitest quests and portal gave 464 passed.
  - `npm run typecheck`, `ruff`, Prettier and docs-check are clean.
  - Vacuity: with main's export, 11 of the 20 server tests fail. The 9 that pass either way are
    the old SOLVE adventures' own plays, the 409 refusals and the preservation cases. The guards
    fail as listed above.
- **Deploy path:**
  - **Quests:** an approved `load_content` import, or an ADR-047 revision, at a window the owner
    chooses. An import never silently overwrites an admin revision. A database still holding the
    old quest body keeps the old SOLVE until then.
  - **Placement change and key protection:** ship with the code.
  - Nothing was imported, deployed or run against a deployed database. No AWS call.
- **For the owner, carried from review:**
  - #474: a lighthouse row recorded at a location other than `clockwork-harbor` no longer counts
    (`is_misplaced`). Only a forged or hand-made deployed row could be affected. No deployed
    database was checked.
  - #473 (Quill): the `seed_npc_quill` rerun and the Admin edit to `welcome-back` must go in the
    same NPC release. Publishing the edit alone leaves Sprouts and Explorers with no return line.
