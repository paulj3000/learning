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
