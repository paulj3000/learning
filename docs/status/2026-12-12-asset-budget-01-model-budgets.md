## ASSET-BUDGET-01: automated model budgets in asset validation (2026-12-12)

- **Branch:** `feature/ASSET-BUDGET-01-model-budgets`, from `main` `8c888709`.
- **Master card:** ENG-V1-00.
- **Not merged.**

Status: Development Complete, pending integration (LAI 13, Asset Engine Core Lead). Not
owner-accepted; no owner QA has been done.

### Standards conflict, reported and not resolved here
`docs/adventures/asset-standard.md` section 15 says: "No project-wide numeric performance budget
is approved. Each adventure states its own budget."

This ticket, requested by the manager, adds a project-wide budget that refuses new over-budget
uploads. Under CLAUDE.md section 0, that conflict needs an owner decision before merge. Either:
- the owner approves the numbers and section 15 is updated, or
- the check ships as warnings only.

The PR is a draft and leaves section 15 untouched.

### Owner decision OD-1 (2026-12-12): warnings only
The owner's directive resolves the conflict above:
- 2 MB per model, 10,000 triangles per prop and 15,000 per character are **advisory**. Every
  breach is a warning, and no upload is ever refused for a budget.
- Section 15 is unchanged.
- The quarantined `npc-pip-pirate` exception stays: its warning names ASSET-BUDGET-EX-01.
- Enforceable budgets from real tablet and mobile testing are post-release: Trello card
  ASSET-BUDGET-02 (https://trello.com/c/UDgyarPv), in Backlog.

How the branch changed:
- `budget_findings` always returns warnings (`budgets.SEVERITY`). The messages say "advisory"
  and "the upload is not refused", or name the allowlist card.
- `validation._check_budget` only warns.
- `budgets.ENFORCEMENT_FOLLOW_UP` points at the card.
- New tests: a new breach warns and the upload passes; no finding is ever an error; the
  follow-up is a card. The committed-model scan still fails on an unallowlisted over-budget
  committed file, as a repository guard.
- `main` `59c022bd` merged in (`c688080e`). It brings #385, #390 and #391.

Checks after OD-1, with `POSTGRES_DB=lai_lai13`:
- `pytest apps/assets/tests/test_model_budgets.py apps/npcs/tests/test_pip_pirate_quarantine.py`:
  27 passed;
- `pytest apps/assets apps/npcs apps/avatars apps/regions apps/catalog apps/audio`: 3631 passed,
  0 failed;
- ruff check and format: clean. `make docs-check`: passed.

The original description below describes the branch before OD-1.

### What changed
- **New `lai/apps/assets/budgets.py`.** The budgets are `MAX_MODEL_BYTES` (2 MiB) and
  `TRIANGLE_BUDGETS` (prop 10,000, character 15,000).
  - `triangle_count(document)` counts from accessor counts in the default scene. Each instance
    is counted once. No vertex data is read.
  - `budget_findings(asset_id, kind, size, document)` returns errors, or warnings for an
    allowlisted asset.
  - `measure_file(path)` reads a file through `gltf_prep.read_glb`.
  - `ALLOWLIST` entries carry a key, a card and a note. There is one entry today:
    `npc-pip-pirate`, on Trello card ASSET-BUDGET-EX-01 (https://trello.com/c/2RIrrml2).
- **`validation.validate_model`.** After the document checks pass, and only when there is a
  definition, it runs `_check_budget`.
  - The processor parity corpus runs without a definition, so it is unaffected.
  - Only the synchronous path runs the check.
- **What is untouched:** the five declaration sites (`model_packs.PACKS`, etc.), which LAI 16 is
  consolidating.
- **Tests:** `tests/test_model_budgets.py`, 19 tests. They cover:
  - counting: indices, instancing, primitive modes, the default scene only, malformed graphs;
  - findings: a new breach is an error and refuses the upload; an allowlisted breach is a
    warning that names its card; size-only kinds; no definition means no check;
  - the committed-model scan: every committed model is within budget or allowlisted, and no
    allowlist entry is stale;
  - the pirate's measurement, which matches the LAI-LAMBDA-010 baseline (3,307,456 bytes and
    73,642 triangles).
- **Docs:** `docs/processing/GLB_VALIDATION.md` section 4.

### Checks run
All checks ran by path, with `POSTGRES_DB=lai_lai13`, on 2026-12-12.
- `pytest apps/assets/tests/test_model_budgets.py`: 19 passed.
- `pytest apps/assets apps/npcs apps/avatars apps/regions apps/catalog apps/audio` (tests): 3410 passed, 0 failed.
- `ruff check` and `ruff format`: clean. `make docs-check`: passed.
- 2026-12-12, after main was merged in (`7073b3f6`): CI failed on `npcs/tests/test_pip_pirate_quarantine.py::test_no_seed_export_release_or_default_path_names_the_pirate`, because the budget allowlist names the quarantined model.
  - Fix (a), as the manager directed: `lai/apps/assets/budgets.py` is added to that guard's allowed files, with a comment that it tracks the breach and never ships the model.
  - Re-run with `POSTGRES_DB=lai_lai13`: the quarantine and budget files, 25 passed; `apps/assets` and `apps/npcs`, 1889 passed.
  - Section 15 and the blocking behaviour are unchanged.
