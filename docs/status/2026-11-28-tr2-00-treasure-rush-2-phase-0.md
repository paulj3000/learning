## LAI-01 Treasure Rush 2.0 Phase 0: audit and design (#133, Trello #285 / TR2-00; 2026-11-28, `feature/treasure-rush-2-gameplay-first`, `main` `f748db2d`)

Status: **Proposed design, documentation only.** Nothing is implemented. Phases 1 and 2 need owner
approval; the Crocodile Creek vertical slice is the gate for every later course.

- New documents (all Proposed): `docs/GAMEPLAY_DESIGN_PRINCIPLES.md`,
  `docs/TREASURE_RUSH_2_GAME_DESIGN.md`, `_CROCODILE_CREEK_DESIGN.md`, `_LEARNING_DESIGN.md`,
  `_ENGINE_REQUIREMENTS.md`, `_ASSET_REQUIREMENTS.md`, `_IMPLEMENTATION_PLAN.md` (capability matrix,
  ticket reconciliation, owner decisions O-1 to O-12, risks, LAI 05 handoff) and
  `_PLAYTEST_CHECKLIST.md`. `docs/TREASURE_RUSH_GAME_DESIGN.md` gains a one-paragraph pointer and
  is otherwise unchanged; the five-stage cove stays the owner-QA baseline.
- GitHub issues created: #133 (epic), #134 (TR2-01 engine, LAI 04), #135 (TR2-06 assessment,
  LAI 06), #136 (TR2-02 slice, LAI 01; absorbs #128), #137 (TR2-07 assets, LAI 07). Comments on
  #102, #112, #128.
- Audit findings to note: two platform systems on `main` (2.0 targets only the engine bridge);
  breakables, power-ups, rolling movers, landing-to-answer and per-child platforming settings do not
  exist; doubloons can reuse pickups but today would pay COINS and count as star goals; whether the
  cove's chest and pickup world change keys are protected from the generic write is unverified
  (test requested in #135); `docs/adventures/jumping-standard.md`'s "pending merge" status text is
  stale (reported, not changed).
- No code, seed, migration or test changed; no ADR reserved (Phase 1 lists the ADRs to reserve).
  Checks: `make docs-check`. No unit tests apply.
