## NP2-00 North Pole 2.0 gameplay-first design and audit (2026-11-30, `feature/north-pole-2-gameplay-first`, base `main` `d17b530f`, LAI 03)

Status: design complete for review (D1); not approved (D2 is the owner's). Docs only: no runtime
code, seed or asset changed. Owner Priority 2 authorization, 2026-11-30 (design and planning only).

- Audit of the shipped North Pole on `main`: one 132 x 200 m Area of ten walled zones, 27 panel
  puzzles, optional jumping; unit tested but never browser-tested or owner-accepted; all models
  stand-ins and all audio missing. No earlier redesign proposal exists.
- Eight new documents: `docs/NORTH_POLE_2_GAME_DESIGN.md`, `_LEVEL_SCHEMATICS.md`,
  `_LEARNING_DESIGN.md`, `_VERTICAL_SLICE.md`, `_ENGINE_REQUIREMENTS.md`,
  `_ASSET_REQUIREMENTS.md`, `_IMPLEMENTATION_PLAN.md`, `_PLAYTEST_CHECKLIST.md`.
- Design: story *The Aurora Engine*; proposed stars Juno Sparkwright, Kip and Captain Marisol
  Vega; nine compact adventures around a village hub; vertical slice The Great Toy Workshop
  (LAND, PRESS, BOUNCE and BUMP interactions on existing puzzle kinds).
- No new puzzle kind, grading path, evidence model or engine code. Candidate engine needs NP-N1,
  NP-N2, NP-N3 and NP-N5 are for LAI 04 to decide, batched by LAI 05.
- The shipped North Pole, its progress and GitHub #98 are unchanged.
- Tickets: GitHub #168 (epic), #169 (NP2-02 slice); Trello #313 (epic), #314 (NP2-00), #315
  (NP2-02).
- Owner decisions NP2-O1 to NP2-O9: `docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md` section 6.
- Checks: `make docs-check` and Prettier on the changed documents; see the PR.

### Update 2026-12-01 (LAI 03): owner decisions, LAI 06 answers, dependency matrix

- Owner decisions on 2026-12-01, in the LAI 03 session:
  - Approved: the story and the slice (NP2-O2), the stars' names (NP2-O3), the objectives
    `states-of-matter` and `light-and-colour` (NP2-O4), and stand-in playtests (NP2-O9).
  - The slice may start now on capabilities already on `main`, before Crocodile Creek
    acceptance.
  - NP2-O1 and NP2-O5 to NP2-O8 stay open.
- LAI 06 answers (PR #199): gift bows use `PickupCategory.DOUBLOON` (this replaces my earlier
  proposal); the submit-lever step buffer is reused; the parent line is optional.
- New `docs/NORTH_POLE_2_DEPENDENCY_MATRIX.md`: each dependency with its state on `main` and the
  slice's fallback.
- The implementation plan stages commit methods by what `main` has: LAND now; BOUNCE after #166;
  BUMP after #164 and #166; PRESS uses ACTION until a plate commit exists.
- Implementation of NP2-02 is on its own branch and PR (#169), stacked on this one.
