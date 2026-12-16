## LAI-0308 / G9 parent consent and privacy design, refreshed on main (2026-12-16, `docs/LAI-0308-g9-consent-design-v2`, base main `5d1653fa`), NOT merged, G9 OPEN

Status: draft PR, documentation and one schema-guard test. This branch replaces PR #274
(`e9d70022`, 1,120 commits behind main). It replays that commit unchanged and re-reconciles it
(LAI-09, QA Stabilization Sprint, QA-STAB-01). It is **design only**: no model, no migration, no
consent functionality turned on. G9 stays open until the owner and legal review approve.

- **Reconciled against `5d1653fa`** (design section 2.1):
  - `main` still has no `ParentConsent` and no consent check.
  - #119 is still unmerged (`1d737a23`), and LAI-13 is rebuilding it.
  - The design is still not superseded.
- **Inventory:** adds `education.LearningPreferences` (LAI-AI-03). `test_child_data_inventory.py`
  failed on `main` without it, and passes with it.
- **Findings re-checked** (design section 8):
  - F1 to F9 are all still open, each with evidence on `5d1653fa`.
  - Three new findings, all open:
    - F10: the Cognito user is deleted by the client after Django account deletion.
    - F11: the AI learner summary has no consent record.
    - F12: speech file URLs are short-lived bearer links.
- **Required areas mapped** (design section 9): AI consent, child authentication (#119), data
  retention, account deletion, speech and audio (Polly), consent withdrawal, and tenant isolation.
- **Tests:** `lai/apps/users/tests/test_child_data_inventory.py`, 2 passed; `make docs-check`
  clean.
- **Owner and legal decisions needed:** the section 6 checklist, F1 to F12, and the consent
  purposes in section 4.2.
- **#274 disposition:** fully replaced by this branch. It will be closed with a link to the
  replacement, after this PR is verified and with owner agreement.
