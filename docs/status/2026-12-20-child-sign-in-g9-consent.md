# Status: independent child sign-in, approved consent (gate G9 wording)

- **Ticket:** LAI-AUTH-07 (#104), owner decision G9 of 2026-12-20. **Agent:** LAI-12.
- **Branch / worktree:** `fix/child-sign-in-g9-consent`, `lai-12-g9`, baseline `c7ae4d90`.
- **State:** Development Complete once reviewed. **Owner QA NOT passed. Not a release
  authorization. Production activation stays gated.**

## What changed

- Owner-approved consent wording stored verbatim as version `2026-12-20`
  (`child_consent_text.py`), served by Django and shown in the sign-in panel with an unchecked,
  required checkbox and a Privacy Policy link.
- Server refuses a consent without `acknowledged: true` or for a different text version.
- A new approved version asks the parent again; the old record is kept as withdrawn.
- Every active session is listed and revocable, separate from the 20-row history.
- Production approved list is exactly `("2026-12-20",)`; production also needs an https
  `LAI_PRIVACY_POLICY_URL`. Local-development default unchanged and local only.
- Docs: `docs/platform/CHILD_SIGN_IN_G9_CONSENT.md` (text, accuracy review M1 to M8, parental
  verification gap), `FAMILY_CHILD_AUTHENTICATION.md` section 8.

## Findings for the owner (details in the platform doc)

- There is **no Privacy Policy page** in the app. None was invented. The link is configured.
- The wording does not mention the child's username, Cognito as a holder of the password,
  coarse device labels, or processors. A checkbox is not verification of a parent. No COPPA
  compliance is claimed; owner and legal review needed.

## Deploy-time items (not applied)

Publish the Privacy Policy and set `LAI_PRIVACY_POLICY_URL`; later, set
`LAI_CHILD_SIGN_IN_CONSENT_VERSION=2026-12-20`. No migration, no Cognito or IAM change.

## Tests

See the pull request for the commands and results actually run.
