# Independent child sign-in: readiness, threat model, deployment and rollback

- **Status:** Development work for review (LAI 08, PR #119). **Not merged, not deployed.** No
  Cognito pool or other AWS resource has been created or changed. Owner acceptance, merge and
  deployment are separate gates.
- **Owner:** LAI 08 (family accounts and authentication); integration with LAI 05
- **Last reviewed:** 2026-12-01
- **Related:** ADR-075 (Accepted), ADR-043, ADR-036,
  [FAMILY_CHILD_AUTHENTICATION.md](FAMILY_CHILD_AUTHENTICATION.md) (design, decisions OD-1 to
  OD-15, open risks in section 13), [CHILD_SIGN_IN_CONSENT_DRAFT.md](CHILD_SIGN_IN_CONSENT_DRAFT.md),
  [DJANGO_EC2_DEPLOYMENT.md](DJANGO_EC2_DEPLOYMENT.md)

Test files: `lai/apps/users/tests/test_child_sign_in.py` (`TestProvisioning`, `TestSignIn`,
`TestRateLimits`, `TestChildSession`, `TestDevices`, `TestParentControls`,
`TestRememberMeControl`, `TestMaintenance`), `test_child_identity_cognito.py`,
`test_child_sign_in_settings.py`, `test_child_session_routes.py`, `test_tenant_isolation.py`,
`test_account_deletion.py`, `apps/progression/tests/test_world_change_audit.py`, the React tests
in `react/src/features/child-auth/` and `react/src/routes/SignIn.test.tsx`, and
`infra/lib/childIdentityStack.test.ts`. All run against PostgreSQL 18 and the fake pool or a
stubbed Cognito client; none reaches AWS.

## 1. Functionality checklist

| Lifecycle step | Status | Evidence |
|---|---|---|
| Parent registration and sign-in (parent pool, unchanged) | Done, unchanged by this work | Existing parent auth tests; `SignIn.test.tsx` |
| Parent creates child profiles | Unchanged; child ids and progress untouched | `test_parent_enables_sign_in_for_an_existing_child_without_a_new_profile` |
| Parent creates the child's credential (consent first, recent sign-in) | Done | `TestProvisioning` (consent, recent auth, name and password rules, common passwords, retry after an outage, half-provisioned retry, name clashes) |
| Independent child sign-in (username and password, server side) | Done | `test_a_child_signs_in_with_username_and_password_only`, `test_the_response_never_carries_a_pool_token`, `test_child_identity_cognito.py` |
| Correct `ChildProfile` association | Done: `(issuer, sub)` plus the internal username | `test_a_sibling_or_another_family_is_404`, `test_a_token_that_does_not_verify_is_never_a_sign_in` |
| Child-scoped gameplay session, no profile picker | Done: sign-in goes straight to `/island/<own id>`; any other id redirects to the child's own | `test_the_child_reaches_their_own_gameplay_and_progress`, `RequireChildOrParent.test.tsx`, `SignIn.test.tsx` |
| Parent-managed password reset | Done; ends sessions and devices, also when the pool fails part-way | `test_parent_password_reset_ends_sessions`, `test_a_reset_the_pool_failed_still_ends_sessions`, `test_a_device_cannot_be_used_after_a_reset` |
| Suspension and reactivation | Done; old sessions stay out after resume | `test_suspend_is_immediate_and_resume_keeps_old_sessions_out`, `test_suspension_holds_even_when_the_pool_is_unreachable` |
| Remembered devices (parent-controlled, off by default) | Done | `TestRememberMeControl`, `test_remember_me_works_only_when_the_parent_allows_it`, `test_remember_me_reopens_the_session_and_rotates_the_device` |
| Device revocation | Done (one device, all devices, "remember me" off) | `test_the_parent_sees_and_revokes_remembered_devices`, `test_turning_it_off_is_immediate_and_forgets_devices` |
| Logout | Done; also forgets the device after the session expired | `test_sign_out_ends_the_session`, `test_sign_out_forgets_the_remembered_device`, `test_sign_out_after_the_session_expired_still_forgets_the_device`, `childSessionApi.test.ts` |
| Shared-device switching | Done: one child per browser; the next child's sign-in ends the previous one | `test_a_second_child_on_the_same_browser_replaces_the_first` |
| Parent and child access separation | Done: child cookie on an allowlist only; parent routes refuse it | `test_parent_only_routes_never_accept_a_child_session`, `test_child_session_routes.py`, `test_a_child_token_is_never_a_bearer_token` |
| Account deletion and data lifecycle | Done: child deletion and parent account deletion remove the pool users first; ended sessions purged after a day | `test_deleting_the_child_deletes_the_pool_user_first`, `test_deleting_the_parent_account_removes_every_child_sign_in`, `test_a_half_provisioned_child_can_be_deleted`, `TestMaintenance` |
| Profile turned off | Done: sessions end and are not revived | `test_turning_the_profile_off_ends_sessions_for_good` |
| Rollback switch | Done: `LAI_CHILD_IDENTITY_PROVIDER=disabled` refuses every child session at once | `test_switching_the_provider_off_is_an_immediate_rollback` |
| Landing page with separate parent and child areas | Done ("I am a child" and "I am a parent or grown-up"), stacked on narrow screens | `SignIn.test.tsx`, `ChildSignInForm.test.tsx`, `SignIn.module.css` |
| Parent visibility and control | Done: status, username, sessions, devices, recent changes, every control | `ChildSignInPanel.test.tsx`, `test_overview_never_contains_secrets` |
| Browser and Playwright journeys | **Desktop journeys pass** (10, fake pool) | `react/e2e/acceptance/child-sign-in.spec.ts`; tablet, phone and screen reader not run (section 6) |
| Real child Cognito pool | **Not created** | Needs owner authorization (OD-3) |

## 2. Threat model

Assets: the child's progress and profile, the parent's control of the child's sign-in, the
child's password, and session and device cookies. Actors: an unrelated adult on the internet,
another family's parent (signed in), a sibling on the same device, a person who later uses a
shared device, and someone who copies a cookie.

| Threat | Control (server side) | Evidence |
|---|---|---|
| Cross-family data access | Every child route resolves the child through the signed-in parent, or the child session's own child; anything else is the same 404 | `test_another_family_cannot_see_or_manage_the_sign_in`, `test_a_sibling_or_another_family_is_404`, `test_tenant_isolation.py`, `TestRememberMeControl.test_another_family_cannot_change_it` |
| Cross-child (sibling) impersonation | The session is bound to one child; the id in the URL never chooses it | `test_a_sibling_or_another_family_is_404`, `RequireChildOrParent.test.tsx` |
| Parent privilege escalation | Granting actions need a recent sign-in (5 minutes); no parent impersonation of a child (OD-9) | `test_granting_actions_need_a_recent_parent_sign_in`, `test_allowing_needs_a_recent_sign_in` |
| Child reaching parent-only APIs | The child cookie is read only on allowlisted routes and methods; management, consent, photo, co-op, launch and settings routes are not on it | `test_parent_only_routes_never_accept_a_child_session`, `test_child_session_routes.py`, `test_world_change_audit.py` |
| Issuer and audience confusion | Separate pools and clients, refused if shared (production settings); issuer, client, `token_use`, signature and expiry checked; parent tokens never sign a child in and child tokens are never bearer tokens | `test_a_token_that_does_not_verify_is_never_a_sign_in`, `test_a_bearer_token_signs_nobody_in`, `test_a_child_token_is_never_a_bearer_token`, `test_production_refuses_an_unsafe_child_pool` |
| Expired or revoked credentials | Every request re-checks session expiry (2 h idle, 12 h absolute), status, revocation line, consent, profile and parent; the end of sign-in locks and re-checks | `test_idle_and_absolute_expiry`, `test_a_protective_change_during_sign_in_wins`, `test_withdrawing_consent_ends_sessions_at_once` |
| Session fixation | 256-bit server values; a planted cookie is never adopted; any cookie presented at sign-in is revoked | `test_a_planted_cookie_is_never_adopted`, `test_a_second_child_on_the_same_browser_replaces_the_first` |
| Token and cookie replay | No pool token reaches the browser; the refresh token is revoked at once; sessions stored as digests; the device value rotates on every use | `test_the_session_is_stored_only_as_a_digest`, `test_remember_me_reopens_the_session_and_rotates_the_device` |
| CSRF and login CSRF | HttpOnly, SameSite=Strict, Secure cookies; HMAC CSRF header on writes; custom header plus origin check on sign-in, restore and sign-out | `test_writes_need_the_csrf_header_and_a_same_origin`, `test_the_sign_in_header_is_required`, `test_a_foreign_origin_is_refused`, `test_the_sites_own_origin_is_accepted_when_the_api_has_another_host` |
| Account enumeration | One answer for every refusal; pool existence errors hidden; "username taken" capped per parent per day (R14) | `test_wrong_details_get_one_calm_answer`, `test_wrong_details_are_one_answer`, `test_taken_name_answers_are_capped_per_parent` |
| Brute force | Per-name pause (10 in 15 minutes, counted before the pool is asked), per-address limit (50 in 15 minutes), shared route throttles in PostgreSQL; `X-Forwarded-For` ignored unless configured | `TestRateLimits` (including `test_each_attempt_is_counted_before_the_pool_is_asked` and `test_a_forged_forwarded_header_does_not_dodge_the_address_limit`) |
| Unauthorized credential recovery | No self-service recovery in the pool (no email or phone, admin-create only); only the parent resets, with a recent sign-in | `test_granting_actions_need_a_recent_parent_sign_in`, `childIdentityStack.test.ts` |
| Remembered-device misuse | Off until the parent allows it; one device opens one child; rotated on use; revoked by every protective action and by sign-out, even after expiry | `TestDevices`, `TestRememberMeControl` |
| Access after suspension | Refused at once in Django even when the pool cannot be reached | `test_suspension_holds_even_when_the_pool_is_unreachable` |
| Insecure direct object references | All ids resolved through ownership; device ids scoped to the child | `test_another_family_cannot_see_or_manage_the_sign_in`, `test_the_parent_sees_and_revokes_remembered_devices` |
| Secrets in logs | Passwords and values marked sensitive; only reason codes logged | `test_nothing_sensitive_is_logged`, `test_child_identity_cognito.py::test_nothing_secret_is_logged`, `test_audit_records_hold_action_codes_only` |

**Privacy and data minimization.** The child pool holds an opaque internal username, the login
name (never a real name or email, OD-7) and the password hash: no email, phone or other
attribute. Django stores digests of session and device values, action codes and times. Ended
sessions and devices are purged after a day. Deleting the child or the account removes the pool
user first. No facial recognition, biometrics or identity verification is used (OD-14). No public
profile, messaging or contact feature exists.

**Independent security review (2026-12-01).** A separate read-only review found nine issues. All
nine are fixed with regression tests; see section 13 of the design doc for the list. The two that
blocked Development Complete were the removal of a half-provisioned sign-in (it also blocked
deletion) and the origin check behind CloudFront.

**Open risks** are R4, R5, R7 to R16 in section 13 of the design doc. None blocks a merge to an
environment where `LAI_CHILD_IDENTITY_PROVIDER` stays `disabled`.

## 3. Owner decisions still needed, with recommendations

| # | Decision | Recommendation |
|---|---|---|
| D1 | Minimum password length (R9; NIST SP 800-63B-4 asks for 15 when a password is the only factor) | Recommend 15 characters, with a passphrase hint ("three short words") on the parent form, before any real child account exists. Keep common-password screening and the limits. |
| D2 | Cognito threat protection (Plus tier, billed per active user) | Recommend not buying it now. Sign-in comes only from Django, so its device and location signals add little, and Django's own limits cover guessing. Review once real traffic exists. |
| D3 | Consent wording and privacy requirements (OD-2) | Recommend legal review of `CHILD_SIGN_IN_CONSENT_DRAFT.md`, then a reviewed change that lists the approved version. Until then production refuses child sign-in. |
| D4 | Deploying the child pool (OD-3) | Recommend the dev environment first, with the fake-free acceptance run in section 6, then production in a later, separate step. |
| D5 | Merge #119 to main (code dormant until switched on) | Recommend merging once LAI 05 confirms the sequencing and the merge-readiness checks in section 6 pass. With the provider `disabled`, nothing changes for current families. |
| D6 | "Username taken" leakage (R14) | Recommend accepting the daily cap. Server-added suffixes would remove it but make usernames harder for young children. |
| D7 | Retiring the arithmetic `ParentGate` (OD-12) | Recommend a follow-up ticket after owner acceptance of child sign-in in dev. |
| D8 | A parent signed in on a shared device | The parent session wins on that browser (child sessions are never mixed with parent tokens). Recommend adding a "Hand over to your child" prompt that signs the parent out, in the follow-up UI work. |

## 4. Migration and deployment plan

1. **Merge (owner authorization).** `users/0009_child_sign_in` only creates six tables
   (`ChildCredential`, `ChildPlaySession`, `ChildDevice`, `ParentConsent`, `ChildAccountEvent`,
   `AuthRateLimit`). There is no data migration, no existing row is changed, and it depends only on
   `users/0008_merge_amplify_exit`. LAI 05 confirms no other branch adds `users/0009`.
2. **Deploy the Django code with the switch off** (`LAI_CHILD_IDENTITY_PROVIDER=disabled`, the
   production default). Set `LAI_NUM_PROXIES` to the real proxy count (risk R8) and
   `LAI_CHILD_ALLOWED_ORIGINS=https://<site>`. The migration runs in the normal deploy. Current
   families see no change.
3. **Create the dev child pool (owner authorization, OD-3).** Deploy `ChildIdentityStack` to dev
   only (it is synthesized only with `LAI_ENABLE_CHILD_POOL=1`). It contains the pool, the server-only app client and the IAM policy (nine admin actions
   on that pool only), attached to the Django instance role. Set `COGNITO_CHILD_USER_POOL_ID`,
   `COGNITO_CHILD_CLIENT_ID` and `LAI_CHILD_IDENTITY_PROVIDER=cognito` in dev.
4. **Schedule maintenance.** Run `manage.py child_sign_in_maintenance` every 15 minutes. It exits
   1 while a pool deletion is pending, which alerts on repeated failure.
5. **Dev acceptance** (section 6), including the live ADR-043 recent sign-in gate.
6. **Production** only after D1, D3 and D4: a reviewed code change lists the approved consent
   version, the production pool is deployed (deletion protection on, retained on stack removal),
   and the environment is set as in step 3.

The browser needs no new `VITE_` variable. IAM: the Django role gains only the
nine `cognito-idp:Admin...` actions in `DJANGO_CHILD_POOL_ACTIONS`, on the child pool ARN only.

## 5. Rollback plan

| Situation | Action | Effect |
|---|---|---|
| Any problem with child sign-in | Set `LAI_CHILD_IDENTITY_PROVIDER=disabled` and restart Django | Immediate: no new sign-ins, and every existing child session and remembered device is refused. Parents and parent-run gameplay are unaffected. Nothing is deleted. Switching back on lets children sign in again. |
| Code rollback | Deploy the previous release | The new tables are unused by older code; leave them in place |
| Schema rollback (only if required) | `manage.py migrate users 0008` | Drops only the six new tables: child sign-ins, consents for this purpose and their audit records are lost. Pool users are then orphaned: delete them, or the pool, with owner approval |
| Pool rollback | Remove the stack | The pool is retained (`RemovalPolicy.RETAIN`, deletion protection in production); deleting it is a separate owner decision |

Child ids, profiles and progress are never touched by any step, so no rollback can lose
gameplay data.

## 6. Merge-readiness assessment

**Ready for review; not ready to merge yet.** CI was green and the branch mergeable at the last
push. Development checks pass (the numbers are in the status file,
`docs/status/2026-11-27-lai-auth-family-child-authentication.md`). Before a merge:

1. Owner authorization to merge (D5) and LAI 05's sequencing.
2. Merge-readiness checks: the Playwright child sign-in journeys pass on desktop (10, fake pool,
   2026-12-01). Still needed: phone and tablet widths, and a screen reader pass on the landing
   page.
3. A load test of the shared limiter (R13).

Before switching child sign-in on anywhere real: D1, D3, D4, the dev pool and the dev acceptance
run against it.
