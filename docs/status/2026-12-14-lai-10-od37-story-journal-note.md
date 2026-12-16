## OD-37: tell-a-story-together journal note reworded (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-od37-story-journal-note`, from `main` `4fa1fcf0`. Owner decision OD-37
(recorded at `d6acb6b7`). Not owner accepted.

- **Change:** the journal note in `react/src/features/quests/content/islandQuests.ts` changes
  - from "Your story sits on Keeper Quill's shelf, with your name on it."
  - to "Your very own story sits on Keeper Quill's shelf."

  The meaning is the same (the story is the child's), it is readable aloud, and there is no em
  dash. Of the wordings checked against the rule, it is the shortest, and it adds nothing the
  story does not have. The personal-information rule is unchanged.
- **Generated, not hand-merged:**
  - `npm run content:export` updated `content/exported/quests.json` and `manifest.json`.
  - `npm run golden:generate` updated `tests/golden/director-content.json` (the digest only).
- **Deployed databases** change only through a versioned revision (ADR-047) or an approved
  `load_content` import at a window the owner chooses. An import never silently overwrites an
  admin revision. Nothing was deployed or imported.
- **Second finding, reported and not fixed:** assembly still has no candidate for this quest.
  The quest is offered to PATHFINDER and EXPLORER, but its SOLVE adventure
  `the-storykeepers-tale` serves PATHFINDER only (`ADVENTURE_UNAVAILABLE` for EXPLORER). This is
  the same kind of band finding as `light-the-harbor`, which stays excluded. It is an owner
  content decision. The #458 status file is corrected, because it reported only the copy
  finding.
- **Tests:** `TestTheStoryJournalNote`, 5 tests:
  - the rule is unchanged and still refuses the old note;
  - the imported quest carries the new note;
  - every band passes the authored-copy rule;
  - the only finding left is the EXPLORER band;
  - `light-the-harbor` is still excluded.
- **Results:**
  - The assembly tests with `apps/quests`, `apps/catalog`, `apps/npcs` and `tests/golden` gave
    **1873 passed**.
  - Vitest `react/src/features/quests` gave 75 passed.
  - `ruff` clean.
- **Deferred to merge readiness:** CI and the full gates. No AWS call.
