## LAI 02 Storykeeper Castle 2.0 SC-R13-01/-02 increment 1: the Enchanted Gardens (GitHub #172, #173; Trello #318, #319; 2026-12-01, `feature/sc-r13-01-enchanted-gardens`, worktree `castle2-gardens`, base `main` `d17b530f` via the design PR #177)

Status: **Development Complete for increment 1.** Not integrated, not owner accepted, not merged, not deployed. The owner accepted Castle 1.0 as the baseline and authorized this work on 2026-12-01. The shipped castle is unchanged.

**Built (additive):**

- **Place:** `castle-enchanted-gardens`, export-only, on the home Island.
- **3D Area:** its own Django Area, versioned and upgrade-safe (the Crocodile Creek pattern), with
  seed and development-only publish commands.
- **Play on the engine bridge,** using merged engine items only:
  - three hedge gates, each opened by its puzzle's world change;
  - a pond with splash recovery;
  - terraces on quarter-metre stairs;
  - optional springs, hops and a letter bridge;
  - every required step walkable.
- **Four literacy puzzles** on existing kinds, for every band, with the interim skills:
  - L1 Flower Gate: stand on a plate.
  - L2 Letter Leap: land on stones in order to spell.
  - L3 Word Blocks: `BUMP` targets. The lectern answers until PRs #164 and #166 are merged.
  - L4 Missing Page: stand on plates in story order.
- **Two routes, one answer:** each target aliases its post, so playing and the action button build
  the same submission. The target faces show the letter or word (`answerMarks`).
- **Entry:** "Visit The Enchanted Gardens" on the castle's Place page, shown only once Django
  publishes the Area. The harbor lists Django Places on its own.
- **Exit:** the scene names the 3D castle. The link reaches it once PR #195 is merged.

**Not yet (dependency checklist, section 2):** Lost Letters (PR #184), the hedge tunnel secret (PR #185), the Dandelion Puff (PR #167), the head bump in the puzzle layer (PRs #164, #166), NPC dialogue and narration, bloom and finale presentation, the door (CR-5), and the Sprouts `picture` field (#204, LAI 06).

**LAI 06 review:** the puzzle content is approved on the scoring side. I applied its three fixes:
- a test that no `ORDER_SEQUENCE` variant repeats a label;
- the Explorer L4 hint;
- matching letter case in the Explorer L1 prompts.

**Checks:**
- **Django on PostgreSQL 18:** the garden suites pass (48). The targeted regression also passes,
  273 tests: catalog export and import, castle storybook, rooms, chamber finds, catalog and
  eligibility, the creek, protected and region-play keys, and the world-change audit.
- **Vitest:** the garden region test (12) passes. So does a wider run of 3785 tests across
  region-play, content-export, routes, worlds, island, great-storybook and src/test.
- **Other checks:** `npm run typecheck`, prettier and oxlint on the changed files, `ruff check .`
  and `ruff format --check .` from the root, `content:check`, `golden:check`, `make docs-check` and
  `npm run adr:check` all pass.
- **Not run:** the full Django suite. The four-app run was stopped at 10% because it projected about
  3 hours on the shared host; the targeted list above replaced it.
- **Deferred to merge readiness:** Playwright, browser and WebGL checks, full gates, and the owner's
  playtest.

**Docs:** `docs/STORYKEEPER_CASTLE_2_DEPENDENCY_CHECKLIST.md` (new), plus §15 of the vertical slice and §6.1 of the implementation plan (on #177).
