## OD-9 and OD-7: read-only licence audit and release blockers (2026-12-12, `docs/OD-9-licence-audit`)

**Status: Development Complete (a report). Not owner acceptance. Nothing was changed, removed, quarantined or imported.**

- Owner decisions OD-9 and OD-7 of 2026-12-12, assigned to LAI 13 by the manager. Baseline `main` `59c022bd`.
- **Report:** `docs/assets/LICENCE-AUDIT-2026-12-12.md`. It lists the verified assets, missing evidence, conflicting records C1 to C7, the release blockers (tier A and tier B), quarantine candidates, recommended replacements and the OD-7 evidence standard.
- **Also updated:**
  - `docs/ASSET_OWNER_DECISIONS.md`: owner answers for D20 (OD-7), D21 (OD-8) and D15 (OD-1);
  - `docs/ASSET_LICENCES.md`: a pointer to the release evidence rule;
  - `docs/ASSET_LICENSING_REPORT.md`: a superseded-in-part note and the declared count.
- **Data used:** the repository, and this machine only, with no AWS and no network.
  - `asset_licence_audit --declared` (no database): 64 declared, 2 flagged.
  - The local development database holds 0 asset versions and is 4 migrations behind `main`. Nothing was migrated; it was read with a read-only query.
  - The source archives (`assets/*.zip`) are not on this machine.
  - The generator was run once in a scratch worktree, and its files were restored afterwards. It writes 112 ids, and one sampled file matched in content.
- **Escalated:** auditing shared or deployed libraries needs AWS (owner authorisation).
- **Open for the owner:**
  - C1: the bundled Quaternius NPCs, which ship today;
  - C2: the nature pack's source;
  - C5: OFL-1.1 for the fonts;
  - whether to quarantine `feather`;
  - whether OD-7 approves a blocking release check.
- Checks: `make docs-check` and prettier on the changed docs. Docs only, so no tests apply.
