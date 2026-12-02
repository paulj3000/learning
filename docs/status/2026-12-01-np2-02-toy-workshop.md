## NP2-02 North Pole 2.0 vertical slice: The Great Toy Workshop (2026-12-01, `feature/NP2-02-toy-workshop`, stacked on `feature/north-pole-2-gameplay-first` `bd2b8594`, `main` `d17b530f`, LAI 03)

Status: Development Complete (agent claim, development checks below). Not integrated, not
owner-accepted, not merged, not deployed. Owner authorization, 2026-12-01: build now on
capabilities already on `main`, before Crocodile Creek acceptance, with stand-in models. GitHub
#169, Trello #315; draft PR stacked on #170.

- New Place and 3D Area `np2-toy-workshop` on the realm `north-pole`, for all three bands. The
  shipped `north-pole-village` Area, its seed and every child's progress are unchanged.
- Four interactions on existing puzzle kinds and existing catalog objectives, with a server-kept
  order and world changes `NP2_WORKSHOP_COUNTED`, `_SORTED`, `_PATTERN_STAMPED` and `_RUNNING`:
  - L1 counter: CHOOSE_ANSWER by LAND (final).
  - L2 sort: staged to CHOOSE_ANSWER at the chutes, because the client puzzle layer on `main` has no
    SORT_ITEMS panel. A real design deviation: it is reported to LAI 01 and LAI 04.
  - L3 pattern: ORDER_SEQUENCE by LAND on the pads (BOUNCE waits for #166).
  - L4 build: ORDER_SEQUENCE by the action button under each block (BUMP waits for #164 and #166).
- Reward: Tinker's Toolbelt and Aurora Shard 1 through `GrantedRule`, once. `NP2_WORKSHOP_RUNNING`
  is written only by region play; the generic world-change route refuses every workshop key (tested).
- 20 gift bows (`PickupCategory.DOUBLOON`, found N of M, never scored), the Toy Token, three
  characters (Juno, Kip, Captain Vega) with age-banded lines, captions only.
- Engine components on `main` only: CONVEYOR forces, moving, spinning and bounce platforms, a lift,
  a signal platform, checkpoints, a PIT hazard with NEAREST_POINT recovery, `gameplay.targets`.
  Nothing realm-private in `game/`.
- `scene["platformingBySetting"]` has Relaxed, Standard and Challenge from version 1. Until the host
  wiring (#183) lands, every child plays Standard.
- Content export, golden vectors and the export count are regenerated, not hand-edited.
- Lessons from LAI 01 applied: every gate and rail is a drawn BOX; a distinct mark and alias per
  answer; checkpoints past the pit; Relaxed removes the pit; `platformingBySetting` from v1.
- Staged and why: see `docs/regions/np2-toy-workshop.md`, "What waits, and on what".
- Files: `lai/apps/regions/np2_toy_workshop_{layout,content,seed,publish}.py`,
  `np2_toy_workshop_scene.json`, two management commands, three Django test files;
  `react/src/features/content-export/np2ToyWorkshopContent{,.test}.ts` and `build.ts`;
  `react/src/features/region-play/np2ToyWorkshopRegion.test.ts`; the panel test; the regenerated
  `content/exported` and golden files; `docs/regions/np2-toy-workshop.md`.
- Open questions: for LAI 04 (a sort panel and a PRESS commit, per-setting force and platform
  patches), LAI 06 (the `NP2_` prefix timing), LAI 07 (the workshop assets); in the PR.
- Review fix (LAI 03, 2026-12-01): the Sprouts Toy Counter counts a visible toy shelf (2 drums, 3
  trains, 4 bears, 5 balls); no prompt in any band states its answer; the Sprouts build prompt no
  longer lists the order; Explorer sort options need the whole rule, not colour alone. Tests guard
  each.
- Checks (run 2026-12-01, every run through `test_gate.py`):
  - Django on PostgreSQL 18 (LAI 03's own run at `03096ac1`): the three workshop files,
    `test_realm_entry.py`, every `test_north_pole*.py`, `test_world_change_audit.py` and
    `test_region_play_keys.py`: 378 passed.
  - Vitest (LAI 03's own run at `bf90485b`): `content-export`, the workshop region and panel tests,
    `crocodileCreekRegion.test.ts`, `src/test/golden`, `RealmExplorerPage.test.tsx`: 10 files, 171
    passed, 1 todo (wrong feedback after reopen, waits for #196). At `03096ac1` (Python-only
    change): 7 files, 127 passed, 1 todo.
  - `npm run typecheck`, `npm run content:check`, `npm run golden:check`: exit 0; ruff and Prettier
    on changed files: clean.
  - Deferred to merge readiness: Playwright and browser checks, full suites, lint and build.

