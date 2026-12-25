## EML-03 Declarative per-kind config schemas (2026-12-08, `feature/EML-03-config-schemas`, stacked on #342); Development Complete, NOT owner accepted

LAI 01, EML Phase 1 (epic #332), ADR-082 decision 4 (Proposed). Draft PR, not merged, not deployed.

- **Schemas:** each `PuzzleRules` declares a `band_schema` in the `apps.core.content_schema`
  subset. `config_schema(kind)` and `describe(kind)["configSchema"]` publish it as
  `{kind, version, bands}`, and the descriptor version moves to 1.1.0.
- **Enforcement:** `body_problems` checks a band against its schema after the kind's
  `band_problems` passes. Existing messages are unchanged, and a body must pass both.
- **Shipped content:** a test seeds Treasure Cove, Firepeak Volcano, the Heart of Firepeak, North
  Pole and Crocodile Creek. Every puzzle body passes `body_problems`, and every band matches its
  schema. So do all #112 draft bands.
- **Not in scope:**
  - list lengths and slug patterns, which the subset lacks (see the LAI-17 nit on #342);
  - the Admin form choosing the schema (EML-07 G1, LAI 02).
- **Tests:** `test_mechanic_config_schemas.py` (new), plus the descriptor, puzzle, kind, content
  and authoring-form suites by path: 686 passed, 2 skipped. Ruff and Prettier pass.
