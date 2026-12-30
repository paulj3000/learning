# Status: COPPA and privacy requirements register (LAI-14)

- **Agent:** LAI-14. **Branch:** `docs/COPPA-privacy-requirements`. **Baseline:** `main` `e2aa8595`.
- **State:** Development Complete once reviewed (LAI-13 reviews). Docs only. Not legal advice.
  Owner decisions and legal review are open. Production child sign-in stays OFF.

## What changed

- `docs/platform/COPPA_PRIVACY_REQUIREMENTS.md`: 17 requirements (R1 to R17) with state on `main`,
  open point and who decides; the facts the Privacy Policy page must match (for LAI-12); the legal
  review scope; the owner decisions; the pre-production checklist.
- This status file.

## Findings worth the owner's attention

1. The production gate for child sign-in is configuration only. Version `2026-12-20` is already in
   the approved tuple, so a deployment setting it with any `https://` address starts the feature on
   without any check that legal review happened.
2. No Privacy Policy route exists in `react/src`.
3. No breach process and no privacy contact were found (R16, R17). No repository-wide log-content
   guard was found (R13).

## Checks run

`prettier --check`, `scripts/check_engineering_docs.py`, `scripts/check-adrs.ts`. No code changed, so
no tests ran. Nothing was deployed and no AWS call was made.
