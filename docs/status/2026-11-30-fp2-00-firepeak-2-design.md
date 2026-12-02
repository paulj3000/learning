## FP2-00 Firepeak 2.0 gameplay-first design and audit (2026-11-30, `feature/firepeak-2-gameplay-first`, base `main` `d17b530f`, LAI 03)

Status: design complete for review (D1); not approved (D2 is the owner's). Docs only: no runtime
code, seed or asset changed. Owner Priority 2 authorization, 2026-11-30 (design and planning only);
North Pole 2.0 (#168, PR #170) was the first priority.

- Audit of both shipped Firepeak Places on `main`: *The Volcano Awakens* and *The Heart of
  Firepeak* (a 64 x 192 m corridor of seven built zones, 14 mostly panel puzzles, Pathfinders and
  Explorers only); never browser-verified by development; FPV-24 owner QA not run; all models
  stand-ins, all audio missing. The shipped future-adventure specs are mapped into the 2.0 catalog.
- Eight new documents: `docs/FIREPEAK_2_GAME_DESIGN.md`, `_LEVEL_SCHEMATICS.md`,
  `_LEARNING_DESIGN.md`, `_VERTICAL_SLICE.md`, `_ENGINE_REQUIREMENTS.md`,
  `_ASSET_REQUIREMENTS.md`, `_IMPLEMENTATION_PLAN.md`, `_PLAYTEST_CHECKLIST.md`.
- Design: story *The Firepeak Expedition* (the Heart retold as an investigation); stars Professor
  Basalt, Tam Okafor (proposed) and Kindle; seven expedition courses around a Basecamp hub;
  vertical slice Lava River Crossing (PRESS, BUMP, BOUNCE and LAND on existing puzzle kinds).
- No new puzzle kind, grading path, evidence model or engine code. Candidate engine needs FP-N1
  (scanning), FP-N2 (ER-03 cycle on force volumes) and FP-N3 (ER-11 beams) are for LAI 04.
- The shipped Firepeak Places, their progress, the Heart security tests and GitHub #100 are
  unchanged.
- Tickets: GitHub #179 (epic), #180 (FP2-02); Trello #328 (epic), #329 (FP2-00), #330 (FP2-02).
- Owner decisions FP2-O1 to FP2-O9: `docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md` section 6.
- Checks: `make docs-check` and Prettier on the changed documents; see the PR.

### Update 2026-12-01 (LAI 03): owner decisions, LAI 06 answers, dependency matrix

- Owner decisions on 2026-12-01, given in the LAI 03 session:
  - Approved: the story and the slice (FP2-O2), the names of the new characters (FP2-O3), the
    objectives `data-and-graphs` and `materials-and-properties` (FP2-O5), and stand-in playtests.
  - The slice may start now on capabilities already on `main`, in parallel with North Pole's
    slice. This supersedes FP2-O9.
  - FP2-O1, FP2-O4 (Sprouts), FP2-O6, FP2-O7 and FP2-O8 stay open.
- LAI 06's answers (PR #199):
  - Ember Samples use `PickupCategory.DOUBLOON`.
  - Sprouts follow per-Area band lists.
  - Basecamp reads the Heart's completion for display only.
  - The Slab Crane's Explorers variant authors each pair of slabs as one CHOOSE_ANSWER option.
- New `docs/FIREPEAK_2_DEPENDENCY_MATRIX.md`, and commit methods staged by what `main` has.
- FP2-02 implementation is on its own branch and PR (#180), stacked on this one.
