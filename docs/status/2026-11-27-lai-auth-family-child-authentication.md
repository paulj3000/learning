## LAI-AUTH-01 to 10 independent child sign-in (2026-11-27, `feature/family-child-authentication` from `main` `d812ad71`, Trello #97 to #107); owner direction approved, ADR-075 Proposed, NOT merged

- Owner decision 2026-11-27: each child has their own parent-managed sign-in in a separate child
  Cognito pool; parent-led family login (mode A, PIN, picker) deferred. Design:
  `docs/platform/FAMILY_CHILD_AUTHENTICATION.md`. ADR-075 (Proposed) in `docs/DECISIONS.md`;
  number reserved on `main` by registry PR #120. Draft PR #119; `main` merged in at `b4601056`.
- Backend: `ChildCredential`, `ChildDevice`, `ChildPlaySession`, `ParentConsent`,
  `ChildAccountEvent` (create-only migration `users/0009_child_sign_in`, replacing this branch's
  unmerged earlier 0009); `apps/users/child_identity.py` (Cognito admin adapter, in-memory fake,
  disabled by default); `child_auth.py` (provisioning, consent, sessions, devices, revocation);
  `child_session.py` (cookie authenticator on a pinned gameplay allowlist via
  `ChildScopedMixin`); `child_auth_views.py` (child sign-in and parent management routes);
  `verify_child_access_token`; child deletion removes the pool user first.
- Infra: `infra/lib/childIdentityStack.ts` with synth tests; opt-in `LAI_ENABLE_CHILD_POOL=1`.
  Not deployed; no AWS call made.
- Standards rows rewritten for owner review: `security-policy.md` section 5,
  `architecture-rules.md` sections 6 and 6.1; ADR-022 amendment note.
- Gated: G9 consent (sign-in closed until `LAI_CHILD_SIGN_IN_CONSENT_VERSION` names an approved
  text), G7 pool creation, ADR-043 and ADR-036 acceptance, OD-1 to OD-15.
- Tests (PostgreSQL 18, container on 5468): new `test_child_sign_in.py` 90 passed and
  `test_child_session_routes.py` 4 passed; `test_tenant_isolation.py` 32 passed. The wider
  regression run (967 passed; 2 route pins fixed, rerun 155 passed) and the React work
  (typecheck clean; 27 files, 260 tests passed) are reported in the pull request.
