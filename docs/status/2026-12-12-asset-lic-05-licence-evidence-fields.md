## ASSET-LIC-05: OD-7 release evidence fields, report only (2026-12-12, `feature/ASSET-LIC-05-licence-evidence-fields`)

**Status: Development Complete. Draft, not merged.** Not owner acceptance.

- Owner decision OD-7 (D20). Manager scope, 2026-12-12: build only the report-only parts; CI and releases do not block on it. Baseline `main` `59c022bd`.
- **Fields:** `ModelPack` and `SoundPack` gain `obtained_on` and `licence_evidence_archive`. Their provenance records carry `obtainedOn` and `licenceEvidenceArchive`, only when set. Admin uploads can carry them in the provenance record already (`extra_metadata`).
- **Reason:** `licence_audit.EVIDENCE_REASON` (`no_archived_evidence`), with `evidence_missing(record)` naming the missing OD-7 keys: `sourceUrl`, `author`, `licenceId`, `obtainedOn` (an ISO date, not in the future) and `licenceEvidenceArchive`.
  - It is reported beside `reason`, never through `gate_reason`, so upload warnings, publish refusals and the existing licence findings are unchanged.
- **Report:** `asset_licence_audit --release-evidence` (with or without `--declared`) counts and lists the rows that lack evidence. Without the option, the output is as before. The exit status is always 0.
- **Today:** all 64 declared entries report `no_archived_evidence`. For 52 of them the evidence has since been archived (#416, #420, #421), but no pack records `obtainedOn` or `licenceEvidenceArchive` yet. Which date to record is a decision for the manager and owner (`docs/assets/LICENCE-AUDIT-2026-12-13.md` on #389, section 4).
- **Deterministic (2026-12-13, Engine Completion Directive item 5):** `--as-of YYYY-MM-DD` names the date a future `obtainedOn` is judged against (default today). It is the check's only input that is not code or data, and the output prints it (`summary.asOf`). The same commit, data and `--as-of` give byte-identical text and JSON; tests pin this, the declaration order, and the refusal of a bad date.
- **Runbook:** #395's A8 makes this the release-approval step: run it with `--as-of <release date> --json`, and record the commit, the date, the file's SHA-256 and the counts in the release notes. It is report only. Blocking CI or the release is beyond OD-19's scope.
- **Tests:** new `apps/assets/tests/test_release_evidence.py`. The whole `apps/assets` app, with `POSTGRES_DB=lai_lai13`, gives 1,467 passed. ruff is clean.
- **Not done, for the owner:** a blocking release check (new enforcement scope); Admin form fields for the two values (a follow-up if wanted).
- **2026-12-13:** `main` `66d91987` merged in (clean). `test_release_evidence.py` and `test_asset_licence_gate.py`: 66 passed.
- **Merge with #417:** whichever merges second updates `test_the_licence_findings_are_unchanged` and the two `flagged == 2` assertions to the 10 nature models and 12. The change is checked on a local merge of both: 21 passed.
- **2026-12-13: #417 merged first** (`7749f7c8`). With `main` `ddc0bb5e` merged in, this PR applies that change: the findings now include the 10 quarantined nature models, and `flagged` is 12. `test_release_evidence.py`, the licence and audit tests and the quarantine invariants: 148 passed.
- Deferred to merge readiness: full lint, the full suites.
