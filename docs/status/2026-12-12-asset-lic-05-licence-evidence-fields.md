## ASSET-LIC-05: OD-7 release evidence fields, report only (2026-12-12, `feature/ASSET-LIC-05-licence-evidence-fields`)

**Status: Development Complete. Draft, not merged.** Not owner acceptance.

- Owner decision OD-7 (D20). Manager scope, 2026-12-12: build only the report-only parts; CI and releases do not block on it. Baseline `main` `59c022bd`.
- **Fields:** `ModelPack` and `SoundPack` gain `obtained_on` and `licence_evidence_archive`. Their provenance records carry `obtainedOn` and `licenceEvidenceArchive`, only when set. Admin uploads can carry them in the provenance record already (`extra_metadata`).
- **Reason:** `licence_audit.EVIDENCE_REASON` (`no_archived_evidence`), with `evidence_missing(record)` naming the missing OD-7 keys: `sourceUrl`, `author`, `licenceId`, `obtainedOn` (an ISO date, not in the future) and `licenceEvidenceArchive`.
  - It is reported beside `reason`, never through `gate_reason`, so upload warnings, publish refusals and the existing licence findings are unchanged.
- **Report:** `asset_licence_audit --release-evidence` (with or without `--declared`) counts and lists the rows that lack evidence. Without the option, the output is as before. The exit status is always 0.
- **Today:** all 64 declared entries report `no_archived_evidence` (OD-9 audit headline). No values were filled in, because no evidence is archived.
- **Runbook:** the manual release step goes in #395 (`docs/DEPLOY-CHECKLIST-ASSETS.md`).
- **Tests:** new `apps/assets/tests/test_release_evidence.py`. The whole `apps/assets` app, with `POSTGRES_DB=lai_lai13`, gives 1,467 passed. ruff is clean.
- **Not done, for the owner:** a blocking release check (new enforcement scope); Admin form fields for the two values (a follow-up if wanted).
- Deferred to merge readiness: full lint, the full suites.
