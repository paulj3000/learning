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
