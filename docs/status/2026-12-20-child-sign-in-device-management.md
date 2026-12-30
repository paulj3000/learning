# Child sign-in and device management (NAV01 Owner QA failure)

- Agent: LAI-12. Branch: `fix/child-sign-in-device-management` off `origin/main` 254a84b0.
- Status: Development Complete candidate. Owner QA not passed; nothing deployed or merged.

## Finding

Gated and half-surfaced, not missing. ADR-075's routes, panel, rate limits, audit events and
Django-owned sessions exist. Local QA had no consent text version, so the feature failed closed
and the panel only said "Not set up". The owner asked for a per-session list and sign-out of
one, which did not exist.

## Change

- Local settings default `LAI_CHILD_SIGN_IN_CONSENT_VERSION` to `local-development` (production
  guard untouched; G9 stays open).
- Backend: `list_sessions`, `revoke_session`, `describe_client`; two parent-only routes;
  `ChildPlaySession.client_label`; audit action `SESSION_REVOKED`; migration `users.0011`.
- Frontend: "Independent sign-in" and "Signed-in devices" sections, sign out one session and sign
  out of all devices, each with confirmation; sessions API and parser.

## Tests actually run

See the PR description for counts. Not run: Playwright for this feature, live Cognito.

## Deploy-time items (not applied)

Migration `users.0011` on deploy. No new environment variable is required. The real consent text
version needs the owner's G9 approval before production sign-in can be used.
