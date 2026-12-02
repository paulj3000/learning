## LAI-AUTH-01 to 10 independent child sign-in (2026-11-27, updated 2026-11-29, `feature/family-child-authentication` from `main` `d812ad71`, `main` `b4601056` merged in, Trello #97 to #107); ADR-075 Accepted by the owner 2026-11-29 (OD-1 to OD-15), NOT merged

- Owner decision 2026-11-27: each child has their own parent-managed sign-in in a separate child
  Cognito pool; parent-led family login (mode A, PIN, picker) deferred. Owner approved ADR-075,
  ADR-036 and ADR-043 and OD-1 to OD-15 on 2026-11-29. Design and the decision record:
  `docs/platform/FAMILY_CHILD_AUTHENTICATION.md`. Number reserved on `main` by registry PR #120.
  Draft PR #119.
- Backend: `ChildCredential` (with `remember_device_allowed`, default off), `ChildDevice`,
  `ChildPlaySession`, `ParentConsent`, `ChildAccountEvent`, `AuthRateLimit` (create-only migration
  `users/0009_child_sign_in`, unmerged); `apps/users/child_identity.py` (Cognito admin adapter with
  server-side `AdminInitiateAuth`, in-memory fake, disabled by default); `child_auth.py`
  (provisioning, consent, password sign-in, sessions, devices, revocation, "remember me" control,
  cleanup retry, purge); `rate_limits.py` (shared PostgreSQL limiter and DRF throttles);
  `child_session.py` (cookie authenticator on a pinned gameplay allowlist); `child_auth_views.py`;
  `manage.py child_sign_in_maintenance`; child deletion removes the pool user first.
- OD-10: the browser never holds a child-pool token (R1 closed); shared per-name and per-address
  sign-in limits and shared throttles (R2, R3 closed); `LAI_NUM_PROXIES` defaults to 0 so the
  address limit cannot be dodged with `X-Forwarded-For`. OD-6: offline common-password screening,
  password-manager attributes; length review recorded (risk R9, owner decision needed). OD-2:
  production refuses a consent version not listed in code; draft text in
  `docs/platform/CHILD_SIGN_IN_CONSENT_DRAFT.md` for owner and legal review. Production settings
  tests (R6 closed).
- Infra: `infra/lib/childIdentityStack.ts` (server-only app client, `ALLOW_ADMIN_USER_PASSWORD_AUTH`
  only; nine admin actions) with synth tests; opt-in `LAI_ENABLE_CHILD_POOL=1`. Not deployed; no AWS
  call made.
- React: child form posts username and password to Django; no child-pool code or configuration in
  the browser; parent panel "remember me" switch; change-history labels keyed by the API's codes.
- Standards rows approved (OD-11) and reconciled: `security-policy.md` section 5,
  `architecture-rules.md` section 6.
- Not done, by decision: `ParentGate` retirement waits for verification (OD-12); no deployment,
  no pool creation, no production enablement.
- Tests: see the pull request for the PostgreSQL 18, Vitest, typecheck and CDK synth results of
  2026-11-29. Playwright and live Cognito not run.
- 2026-12-01 (`main` `d17b530f` merged in): independent security review; all nine findings fixed
  with regression tests (half-provisioned removal and deletion, CloudFront origin via
  `LAI_CHILD_ALLOWED_ORIGINS`, sign-out after expiry forgets the device, attempts counted before
  the pool call, profile switch-off ends sessions, locked re-check at the end of sign-in, failed
  reset still cuts off, retry moves the pool name, per-parent cap on "username taken"). Parent
  account deletion test added. `LAI_CHILD_IDENTITY_PROVIDER=disabled` is now an immediate rollback
  switch. Readiness, threat model, deployment and rollback:
  `docs/platform/CHILD_SIGN_IN_READINESS.md`. Development checks: Django on PostgreSQL 18 (users,
  core, progression, game_sessions, speech, npcs) 1945 passed, 1 skipped; React typecheck clean,
  Vitest over child-auth, routes and api 268 passed; ruff, makemigrations, ADR and docs checks
  clean. Playwright, live Cognito and a limiter load test not run (merge-readiness gates).
- 2026-12-01, later: Playwright child sign-in journeys added
  (`react/e2e/acceptance/child-sign-in.spec.ts`, fake child pool, desktop project): parent enables
  sign-in from the dashboard, child signs in to their own island with no profile picker, one kind
  answer for wrong details, parent/child separation, shared-device switching, remember me and
  forgetting a device, pause and resume, password reset, sign out everywhere, removal keeps the
  profile. 10 passed locally (Django in the uv python3.12 container on PostgreSQL 18). One earlier
  attempt failed on a host `ERR_NETWORK_CHANGED`, not the app. Tablet, phone and screen reader
  passes are not run.
- **Unintended outbound call (recorded 2026-12-01).** Before this change, the local e2e stack
  (`tests/e2e/django_server.py`) had no local stand-in for the parent recent sign-in revocation
  check. Local runs of this spec sent unsigned Cognito `GetUser` requests to AWS with synthetic
  tokens. AWS refused them (`ResourceNotFoundException`) with no cost, no credentials and no
  resource touched. Any earlier acceptance spec that made a sensitive parent request on that stack
  would have done the same. The e2e server now answers the check locally, and
  `lai/apps/users/tests/test_no_live_cognito_in_tests.py` pins the test and e2e stacks to fakes and
  fails on any attempt to build a Cognito client (4 passed).
- Production now refuses child sign-in limits looser than the design (OD-10). It can be stricter,
  never looser:
  - route rate `LAI_CHILD_SIGN_IN_RATE` at most 20/min, so the e2e stack's 600/min can never
    reach a deployment;
  - at most 10 failures per name in at least 15 minutes;
  - at most 50 attempts per address in at least 15 minutes.

  Tests are in `apps/users/tests/test_child_sign_in_settings.py`. The settings tests (users child
  sign-in, no-live-Cognito, core settings) gave 98 passed.
