## OD-40: EXPLORER removed from tell-a-story-together's age bands (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-od40-tell-a-story-bands`, from `main` `2ba90f94`. Owner decision OD-40 (recorded
at `bed9a70f` on `claude/happy-hopper-nfj7c3`). Separate from OD-39, which is on hold for an owner
answer. Not owner accepted.

- **Change, quest:** `react/src/features/quests/content/islandQuests.ts`. `ageBands` goes from
  `[PATHFINDER, EXPLORER]` to `[PATHFINDER]`, the band of its SOLVE adventure
  `the-storykeepers-tale`. The adventure is unchanged. A source comment records this.
- **Change, Keeper Quill's seed** (`lai/apps/npcs/quill_content.py`). Quill's offer dialogue
  mirrored the quest's bands, so on its own the quest change would have left a newly seeded Quill
  offering it to Explorers, with an accept the client then quietly refuses
  (`acceptLegacyQuest` checks the band).
  - `QUEST_AGE_BANDS` is now `[PATHFINDER]`. It drives `greeting-story-offer`.
  - The plain `greeting`, until now hard-coded to SPROUT ("the quest is not for their band"), is
    derived as the bands not in `QUEST_AGE_BANDS`: SPROUT and EXPLORER.
  - `story-rules` keeps PATHFINDER and EXPLORER (`STORYTELLER_BANDS`). It is not an offer, and
    OD-40 is about the offer only.
- **Generated, not hand-merged:**
  - `npm run content:export` updated `content/exported/quests.json` and `manifest.json`;
  - `npm run golden:generate` updated `tests/golden/director-content.json` (digest only).
- **An Explorer's recorded progress is preserved.** It is the same argument as OD-38, with #469
  already merged:
  - The band filter is only in `start_quest` (which returns existing progress first) and the
    catalog read.
  - The progress list, state writes, `refresh_active_quests`, `play_state.quest_entries`,
    `discovery.quest_status_entries` (#469) and the client journal all keep a started quest.
  - `QuestProgress.quest` is `PROTECT`, and the importer never deletes.
  - An Explorer already on `tell-the-tale` was stuck before OD-40: the SOLVE adventure refuses
    Explorers, and the castle resolves no tale for them. OD-40 keeps that row and does not unstick
    it, which is not a regression. Nothing is built for it, the same as OD-38's stuck Sprouts,
    which are with the owner.
- **Deploy path:**
  - **Quest bands:** a deployed database changes only through a versioned admin revision
    (ADR-047) or an approved `load_content` import, at a window the owner chooses. An import never
    silently overwrites an admin revision.
  - **Quill's dialogue:** `seed_npc_quill` is create-only, so a database where Quill is already
    seeded keeps the old `greeting-story-offer` condition, including EXPLORER. There, staff change
    that dialogue's `AGE_BAND` condition to `PATHFINDER`, and the `greeting` condition to
    `SPROUT, EXPLORER`, in Django Admin, then publish an NPC release. Until then an Explorer hears
    the offer, and accepting it starts nothing: no error and no progress.
  - Nothing was imported, seeded, published or deployed.
- **Tests:**
  - `apps/quests/tests/test_od40_tell_a_story_bands.py`, 15 tests:
    - the bands equal the adventure's;
    - a Pathfinder can start it, and a Sprout or Explorer cannot and does not see it;
    - assembly has valid candidates, and the base plan is valid;
    - Quill's offer bands equal the quest's;
    - a newly seeded Quill offers it to a Pathfinder and greets a Sprout or Explorer without the
      offer;
    - an Explorer's ACTIVE progress survives a re-import, the progress list, an idempotent start,
      a same-state write and a refresh.
  - `apps/ai/tests/test_quest_assembly.py`: OD-37's pinned EXPLORER `ADVENTURE_UNAVAILABLE`
    finding is flipped to `test_no_finding_is_left_after_od40`, so assembly now has candidates.
  - One Vitest case in `journal.test.ts`: the journal keeps the real quest for an Explorer who
    started it, and hides it from one who did not.
- **Results** (at `5912e4a6`):
  - Python (`apps/quests`, `npcs`, `catalog`, `game_sessions`, quest assembly, `tests/golden`):
    **2576 passed**.
  - Vitest (quests, castle tale and contracts, NPC): 739 passed, then journal 13 passed.
  - `npm run typecheck` and `make docs-check` passed. `ruff` and Prettier are clean.
  - Vacuity: with main's export and Quill content, 4 band tests fail. The 11 preservation and
    parity tests pass either way, as they should.
- **Deferred to merge readiness:** CI and the full gates. No AWS call.

### Follow-up after #472 (merged `5322c8e1`)

Branch `feature/LAI-10-od40-quill-followup`, from `main` `5322c8e1`. It covers LAI-09's three
non-blocking notes on #472. The manager approved points 2 and 3 and ruled point 1 within OD-40.

- **Point 1, the welcome-back line:**
  - `welcome-back` ("Your story is waiting for you") now also requires PATHFINDER
    (`_offered_the_quest()`).
  - A new `welcome-back-visitor` gives Sprouts and Explorers the plain greeting on a return visit,
    so no band is left silent. It uses the same `return_visit` behaviour at a lower priority.
- **Point 2:** a comment on `_not_offered_the_quest()`. If the quest ever covered every band, the
  condition would be `in: []`, which seeding rejects, and the conditions using it would be
  dropped then.
- **Point 3:** a test that an Explorer still reaches `story-rules` after the plain greeting.
  OD-40 changes the offer only.
- **Tests** (`test_od40_tell_a_story_bands.py`, now 22):
  - each band's first three talks and the repeat: Sprout greeting, then premise, then fallback;
    Pathfinder offer, then premise, then story-rules; Explorer greeting, then premise, then
    story-rules;
  - each band's one return line, and only Pathfinders hear of a story waiting;
  - by condition, every band matches exactly one return dialogue.
- **Results:**
  - `apps/npcs` and `apps/quests`: **878 passed**.
  - Vacuity: with main's `quill_content.py`, the Sprout and Explorer return tests fail. The rest
    pin behaviour that holds either way.
  - `ruff` is clean. No client mirror of this line exists.
- **Deploy path:**
  - Rerunning `seed_npc_quill` creates the new `welcome-back-visitor` dialogue, because it is
    create-only.
  - Where Quill is already seeded, staff also add the `AGE_BAND` PATHFINDER condition to
    `welcome-back` in Django Admin.
  - Then publish an NPC release.
  - Until then, Sprouts and Explorers keep hearing the old line.
  - Nothing was seeded or published.
