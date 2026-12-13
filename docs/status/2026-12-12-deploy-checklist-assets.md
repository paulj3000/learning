## DEPLOY-CHECKLIST-ASSETS: asset data steps for the next Django release (2026-12-12, `docs/DEPLOY-CHECKLIST-ASSETS`)

**Status: Development Complete (docs only). Not owner acceptance. Nothing was run against any database.**

- Baseline `main` `48495717`.
- `docs/platform/DJANGO_EC2_DEPLOYMENT.md` gains a new §6.1 in the existing release runbook (no parallel checklist). For each of steps A1 to A6 it gives the symptom, a read-only check and the remediation. Every remediation needs owner authorisation at a selected window, on the D14 back-fill pattern. The steps:
  - A1: #372's additive `catalog.0011` migration, then `load-content`;
  - A2: #374's doubloon `asset_kind_conflict`;
  - A3: #374's reverse case, the Bouncing Coconut `collectible`;
  - A4: #383's Heart-tagged volcano and pedestal, applying only once #383 merges;
  - A5: #307's quarantined pirate version;
  - A6: #350's report-only gate;
  - A7: #396's re-seed recreating a deleted North Pole default collision profile, applying only once #396 merges.

  The asset PRs with no data step are listed.
- `docs/engineering/release-policy.md` "Asset and content publication" points to §6.1.
- The command flags and field names were checked against the code on `main`:
  - `default_version` and `tags` on `ContentAsset`;
  - `--category tr2-creek` and `--dry-run` on `import_treasure_rush_environment`;
  - `--status` and `--in-use-only` on `asset_licence_audit`.
- Checks: `make docs-check` and `prettier --check` on the changed docs.
- A7's read-only query was checked in a throwaway pytest against PostgreSQL. It lists an asset with no default profile, and leaves out one that has a default. The test file was deleted afterwards.
- 2026-12-12, manager request (OD-7 scope): added A8, the OD-7 release-evidence manual check (report only; #414), and A9 and A10, the data steps #413 (Orion's variant model) and #412 (a feather published before quarantine) leave for seeded databases. Docs only.
- 2026-12-12, manager request: added A11, an owner step: after #413 the Quaternius files are still served from `react/public/models/`. A9 (Orion's model in a seeded database, a staff change in Admin) is now marked as an owner step too.
- 2026-12-12, OD-23 (owner, 2026-12-13): A9 is now a full procedure, A9.1 to A9.4. It covers
  pre-checks (window authorised, affected or not, `npc-pip` and its clips, the active release
  recorded, nothing else pending, backup), the Admin steps, post-checks (variant, release snapshot,
  smoke test, Trello record) and rollback (roll back to the recorded release, restore the variant,
  owner decision recorded). The owner runs it at a window they authorise separately.
  - Verified in a throwaway pytest against PostgreSQL (`POSTGRES_DB=lai_lai13`), deleted afterwards:
    it seeds Orion, sets the pre-#413 model, publishes, then runs every query and step of the
    procedure. The pre-check reads `stand-in` on `npc-professor-ticktock`; `npc-pip` has
    `Idle`, `Talk`, `Wave`; the preview is unchanged and then shows one change. The publish gives
    release 2 with no problems and `npc-pip` in the snapshot, and rollback makes release 1 active
    again.

### 2026-12-13: A8 is the release-approval step (Engine Completion Directive, item 5)

- `main` `66d91987` merged in (clean).
- A8 now makes `asset_licence_audit --release-evidence` the step the release approval records. Run it with `--as-of <release date> --json` (added in #414 at `8f1b9de7`). Record the commit, the date, the file's SHA-256 and the counts in the release notes.
- It states why the output is deterministic, and what the 2026-12-13 run shows: 52 entries have archived evidence but no `obtainedOn` or `licenceEvidenceArchive`; 12 are quarantined.
- It stays report only. Making CI or the release block is beyond OD-19's scope and is recorded for the owner.
- `check_engineering_docs.py`: passed.
