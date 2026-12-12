## ASSET-NAV-01 asset navigation metadata contract and validator (2026-12-12, `feature/ASSET-NAV-01-navigation-metadata`, PR #300, refreshed from `main` `8c888709`), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead, master card
ENG-V1-00). Not owner-accepted, and no owner QA has been performed. LAI 13 took the branch over
from the earlier worker at `359ce6bf` (no worktree had it checked out).

- **What:** a proposed contract for what the Navigation Engine may read from a versioned 3D asset
  (`AssetVersion`), and a report-only validator for it.
  - `docs/engineering/asset-engine/navigation-metadata.md` (new): today's fields, the additive
    optional versioned keys it proposes, the validator, and the owner's D-ASSET-1 decisions of
    2026-12-07.
  - `lai/apps/assets/navigation_metadata.py` (new): the validator.
  - `lai/apps/assets/tests/test_navigation_metadata.py` (new): its tests.
- **Unchanged:** migrations, publication, the resolver answer and the client. No ADR number is
  taken.
- **Refresh 2026-12-12:** merged `origin/main` `8c888709` into the branch with no conflicts. The
  branch diff against `main` is still these three files.
- **Checks run (by path, 2026-12-12):**
  - `pytest -q apps/assets/tests/test_navigation_metadata.py`: 57 passed.
  - `make docs-check`: passed.
- **Deferred to merge readiness:** the full suite, lint and format gates, and the EC2 unit-test
  gate.
- **Open:** owner acceptance of the contract; the navigation mesh and other derived artefacts
  (Phase 2).
