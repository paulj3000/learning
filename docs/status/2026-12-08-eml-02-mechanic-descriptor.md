## EML-02 Mechanic descriptor on `PuzzleRules` (2026-12-08, `feature/EML-02-descriptor`, from `2db57c58`); Development Complete, NOT owner accepted

LAI 01, EML Phase 1 (epic #332), owner decisions D1 and D2; implements part of ADR-082 (Proposed). Draft PR, not merged, not deployed.

- **Descriptor:** `PuzzleRules` gains declared fields: submission schema, skill rule, evidence,
  variants, presentations, commit methods, engine capabilities, entity slots, asset slots (role to
  count), secret fields and config schema version. `describe` adds `descriptorVersion` 1.0.0 and
  `grading`. Field names follow EML-19 section 6.1, after LAI-17's review (R1 to R3). There is also a read-only `describe(kind)` and
  `describe_all()`.
  - The contract is in `docs/eml/mechanic-descriptor.md`.
  - Each grader's closed submission keys and its descriptor's submission schema share one constant.
- **Derived sets:** the module kind sets and `PRESENTATIONS` are derived from `RULES`. Tests pin
  them to the previous sets, so evidence, practice and validation are unchanged.
- **Optional `configSchemaVersion`** in a puzzle body, read as 1 when absent. Any other value is
  refused on validation.
- **Authoring gap closed:** SORT_ITEMS `binEntities` and SHARE_ITEMS `containerEntities` must
  name the puzzle's own placements. No shipped content uses these kinds.
- **Tests:**
  - `test_mechanic_descriptors.py` (new);
  - `test_interactive_puzzle_kinds.py` (entity map cases added);
  - the regression set by path (puzzle rules and kinds; Cove, Creek, North Pole and Firepeak seed
    and content; play and evidence; authoring forms; golden parity) on PostgreSQL 18.
  - Results: 109 passed (descriptors and interactive kinds), then 666 passed and 2 skipped (the regression set). After the LAI-17 review fixes: 200 passed (descriptors, kinds, interactive kinds) and 492 passed, 2 skipped (regression subset). Ruff passes.
- **Deferred:** the per-kind declarative schemas (EML-03), the client registry (EML-05), and
  full lint and build at merge readiness.
