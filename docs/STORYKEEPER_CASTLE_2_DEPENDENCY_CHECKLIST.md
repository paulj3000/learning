# Storykeeper Castle 2.0: dependency and acceptance checklist

- **Status:** Current for increment 1 of SC-R13-01 and SC-R13-02 (2026-12-01). Development Complete is the agent's gate only. Nothing here is owner accepted, merged or deployed.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01 (branch `feature/sc-r13-01-enchanted-gardens` from `main` `d17b530f`, stacked on the design PR #177)
- **Related ADRs:** ADR-033, ADR-047, ADR-059, ADR-073, ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** GitHub #171 (epic), #172 (SC-R13-01), #173 (SC-R13-02), #174 to #176; Trello SC-R13-01 (#318), SC-R13-02 (#319)
- **Canonical sources:** [vertical slice](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md) (sections 14 and 15); [implementation plan](STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md) (sections 6.1 and 8); [playtest checklist](STORYKEEPER_CASTLE_2_PLAYTEST_CHECKLIST.md)

## 1. What increment 1 delivers

| Piece | Where |
|---|---|
| The Place `castle-enchanted-gardens` (export-only, home Island) | `react/src/features/content-export/castleGardensContent.ts`, `build.ts`, `content/exported/` |
| Its own Django 3D Area: layout v1, versioned and upgrade-safe (the creek pattern) | `lai/apps/regions/castle_gardens_layout.py`, `castle_gardens_seed.py` |
| Four literacy puzzles on existing kinds, three bands each, the interim skills | `lai/apps/regions/castle_gardens_content.py` |
| Seed and development-only publish commands | `seed_castle_gardens`, `publish_castle_gardens` |
| The frontend snapshot the region test loads | `lai/apps/regions/castle_gardens_scene.json` |
| Entry: "Visit The Enchanted Gardens" on the castle's Place page, shown only once Django publishes the Area. The harbor's card for Django Places lists it as well | `react/src/routes/IslandLocationPage.tsx` |
| Exit: the scene names the 3D castle (`copy.altNavRegionId`) | Takes effect with PR #195 |

**Play**, on the engine bridge with merged engine items only:

- **L1:** stand on a flower plate.
- **L2:** land on the letter stones in order to spell.
- **L3:** the word blocks are head-bump targets. The lectern answers until the bump wiring lands.
- **L4:** stand on the page plates in story order.
- **Accessible route:** each target's post answers with the action button and builds the same
  submission.
- **Gates:** three hedges, each opened by its puzzle's world change.
- **Movement:** a pond with splash recovery; terraces on quarter-metre stairs; optional springs,
  hops and the letter bridge.

## 2. Dependency checklist

| # | Need | Register / PR | Owner | State on `main` `d17b530f` | What waits on it | Blocking the slice? |
|---|---|---|---|---|---|---|
| 1 | Landing commits (`LAND`) and the puzzle layer that answers them | ER-01, #128 | LAI 04, LAI 01 | Merged | Nothing | No |
| 2 | Head bumps reaching the puzzle layer (`BUMP`) | ER-01 bridge, PRs #164 and #166 | LAI 04, LAI 01 | Open | L3 by bump (the lectern works now) | No |
| 3 | Leave returns to the 3D castle | PR #195 (`copy.altNavRegionId`) | LAI 01 | Open | Acceptance 1, the return half | No |
| 4 | Wing door in the East Corridor | CR-5: `gameplay.portals` plus the creek trail portal; owner's cove v11 decision | LAI 01, LAI 05, owner | Not started | The door (CD-11) | No: Place page entry works |
| 5 | Lost Letters as pickups | ER-07 on the bridge, PR #184; `PickupCategory.DOUBLOON` | LAI 01, LAI 06 | Open | Acceptance 9 | Yes for 9 |
| 6 | Ink barrels and the hedge tunnel | ER-02 on the bridge, PR #185 | LAI 04 | Open | Acceptance 10 (the secret, bonus page, Inkling note) | Yes for 10 |
| 7 | Dandelion Puff | ER-04 ability override, PR #167 | LAI 04 | Open | Acceptance 11 | Yes for 11 |
| 8 | Relaxed and Challenge settings on region play | ER-06 host wiring, PR #183 | LAI 04, LAI 06 | Open | Acceptance 13 | Yes for 13 (Standard works) |
| 9 | Bounce, bump and splash sounds on region play | PR #181 | LAI 04 | Open | Feedback polish | No |
| 10 | Garden bloom (grey to colour) | CR-3; state pairs exist | LAI 04 to decide | State pairs only | Acceptance 7 (bloom) and 18 | No (gates and bridge already change) |
| 11 | Inkling sighting | CR-2 | LAI 04 to decide | Not started | Acceptance 12 (the sighting); a static stand-in exists | No |
| 12 | New literacy skills | CD-6; LAI 06 PR #199 | LAI 06, owner | Proposed | Precise parent skill names | No (interim skills) |
| 13 | Sprouts `picture` on word options | LAI 06 (#175, Q2) | LAI 06 | Proposed | Sprouts reading-free L3 and L4 | No (narration and symbols) |
| 14 | Garden keys protected from client writes | `is_region_play_key` | LAI 06 | **Met on `main`** (puzzle keys are refused; asserted by the garden play test) | Nothing | No |
| 15 | Great Storybook garden page | CD-7, edition 3 | Owner, LAI 06 | Not started | The page in the book (acceptance 18) | No (the key is recorded) |
| 16 | Mo Bramble and Inkling dialogue and narration | NPC content and Polly lines | LAI 02 (increment 2), Django speech | Not started | Acceptance 12 | No |
| 17 | Models, sounds and music (`sc2-*`, garden ambience) | SC-R13-05, #176; CD-16 | LAI 07, owner | Missing | The look and sound | No (stand-ins, silence) |
| 18 | Tap-to-move for Sprouts | LAI-2104S | LAI 04 | Check with LAI 05 | Acceptance 6 (Sprouts) | Sprouts only |
| 19 | Integration, regression, publishing in a shared environment | LAI 05 | LAI 05 | Not started | Every merge | Yes for merge |

## 3. Acceptance checklist (vertical slice, section 14)

"Unit" means it is asserted by the tests listed in section 4. Only the owner ticks the playtest
column.

| # | Criterion | Increment 1 | Evidence or what is missing | Owner playtest |
|---|---|---|---|---|
| 1 | Entered by a door or the Place page; left the same way to the castle in 3D | Partly | Place page link (unit). Return to the castle waits on PR #195; the door on CR-5 | [ ] |
| 2 | 5 to 10 minutes for a first-time Pathfinder | Owner | Not measurable in unit tests | [ ] |
| 3 | Every required step by walking and stairs; no required jump | Yes | Required platforms are static; every required challenge has an accessible route; every post is on the walking route (unit) | [ ] |
| 4 | Play action and action button build the same submission | L1, L2, L4 yes; L3 by button | The answer alias on `main`; the bump waits on #164 and #166 | [ ] |
| 5 | Falls, splashes, brushes, carried arrivals, respawns never submit | Yes (engine rules) | Splash, walk-across, decoy and practice-stone tests on the bridge (unit) | [ ] |
| 6 | Each band its own variants; Sprouts by pictures, letter shapes, narration, tap-to-move | Variants yes | Narration, Sprouts pictures and tap-to-move are rows 13, 16 and 18 | [ ] |
| 7 | Each correct answer changes the world visibly | Partly | Hedges open, letter bridge rises. Bloom and page flight wait on rows 10 and 16 | [ ] |
| 8 | Kind wrong answers and the hint ladder; nothing lost | Yes | A wrong try records nothing (unit); two authored hints per band | [ ] |
| 9 | Twenty Lost Letters, "found N of 20", none required | No | Spots are data; row 5 | [ ] |
| 10 | Hedge tunnel secret | No | Row 6 | [ ] |
| 11 | Dandelion Puff | No | Row 7 | [ ] |
| 12 | Mo greets, demonstrates, celebrates; a short, skippable sighting | Stand-ins | Rows 11 and 16 | [ ] |
| 13 | Settings change only movement | Content yes | The setting never touches puzzle content; Relaxed and Challenge wait on row 8 | [ ] |
| 14 | Replay serves new variants and grants nothing twice | Yes | Replay is practice and records nothing (unit; learning design section 7) | [ ] |
| 15 | The shipped castle and every child's castle progress unchanged | Yes | No castle Area created; the Great Storybook response is identical before and after; every garden record is at the garden; castle Place page unchanged until the Area is published (unit) | [ ] |
| 16 | Reduced motion: no camera swings; the bloom fades | Yes for now | Nothing in increment 1 moves the camera; bloom comes with row 10 | [ ] |
| 17 | Tablet budget (30 FPS, about 150 draw calls) | Unmeasured | 43 platforms and 46 placements on stand-ins; needs a device (SC-R11-F) | [ ] |
| 18 | The finale feels like an ending | No | Page flight, bloom, Quill's line and the storybook page wait on rows 10, 15 and 16 | [ ] |

### Castle 1.0 preservation (accepted baseline)

| Check | State |
|---|---|
| No change to the castle manifest, rooms, keepsakes, Great Storybook pages or edition rules | Met: no castle file changed |
| Castle Place page identical while the garden is unpublished | Met (unit: the existing #99 tests pass unchanged, plus a no-link test) |
| No castle id renamed and no castle progress rewritten | Met: new ids only (`castle-enchanted-gardens`, `garden-*`, `GARDEN_*`, `gd-*`) |
| Castle and Writing Room parity, storybook and castle Django suites still pass | Run for this branch (section 4) |

## 4. Development checks run (2026-12-01)

The garden's own tests are:

- Django: `test_castle_gardens_layout.py`, `test_castle_gardens_content.py` and
  `test_castle_gardens_play.py`, on PostgreSQL 18.
- Vitest: `castleGardensRegion.test.ts`, the castle cases in `IslandLocationPage.test.tsx`, and the
  `contentExport.test.ts` counts.

The status file records the results and the broader regression runs. Deferred to merge readiness:
Playwright, browser and WebGL, full lint and build gates, and the owner's playtest.

## 5. Increment 2 (next, as dependencies land)

1. Mo Bramble and Inkling NPC content and narration lines (LAI 02; no new assets).
2. Lost Letters (after PR #184), the hedge tunnel secret (after PR #185) and the Dandelion Puff
   (after PR #167). Each needs a `GARDENS_VERSION` bump and an upgrade test.
3. L3 by head bump once PRs #164 and #166 are merged: no seed change.
4. Bloom presentation (CR-3) and the page finale; the Great Storybook page after CD-7.
5. The door (CR-5) behind the 2.0 flag, after the creek portal.
