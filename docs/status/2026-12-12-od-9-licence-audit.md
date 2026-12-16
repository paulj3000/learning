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
- **2026-12-14, brought up to date (manager).** `main` `6ad10413` merged in normally: one
  conflict, the declared count in `ASSET_LICENSING_REPORT.md`, where main's line was kept.
  - The audit's new section 0 maps every 2026-12-12 blocker and finding to its resolving merge,
    or names the owner action still open: #413, #419, #417, #412, #439, #416, #420, #421, #414,
    #444, #395 and #381.
  - A read-only re-run on `6ad10413` (`asset_licence_audit --declared --release-evidence
    --as-of 2026-12-14 --json`) gives 64 declared, 12 flagged and 12 without archived evidence,
    the same 12, all quarantined. LAI 13's field-by-field OD-7 check of 71 third-party entries
    finds the other 59 complete.
  - Still open for the owner:
    - runbook A9 (OD-23) and A10 at deploy;
    - A8 at each release;
    - `npc-pip-pirate`'s provenance or removal;
    - the two orphaned generated files (C4);
    - `prodigy.png`;
    - an AWS-authorised audit of shared libraries.
  - Still open, minor: C3's pack-level `licence_verified_on`. LAI 13 can make that code change
    if asked; it is not a blocker.
  - Also updated: `ASSET_OWNER_DECISIONS.md` (D21 settled by #411, D15 by #381, and the decisions
    register cited at its real location, the manager's branch `claude/happy-hopper-nfj7c3`, with
    OD-15 and OD-16 named);
    `DJANGO_EC2_DEPLOYMENT.md` (A8 and A11 cite the #414, #444 and #419 merges, plus A8's
    2026-12-14 result); and the ledger and report pointers.
  - Checks: `check_engineering_docs.py` and Prettier on the changed docs. Docs only, so no tests
    apply.
