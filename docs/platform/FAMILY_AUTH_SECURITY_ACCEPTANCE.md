# Family authentication: integration assessment and security acceptance (Wave 2, P0)

Status: LAI 08 assessment, 2026-12-05. It covers PR #119 (independent child sign-in) and PR #238
(exhaustive isolation tests, stacked on #119), ADR-075, LAI-AUTH-01 to 10, and Trello #97, #101,
#102, #106, #107, #22 and #29. It is evidence for review, not an acceptance:
- owner QA has not been performed;
- nothing is merged or deployed;
- no live Cognito resource exists for children.

The deployment, rollback and threat model stay in
[CHILD_SIGN_IN_READINESS.md](CHILD_SIGN_IN_READINESS.md). This file links to them rather than
repeating them.

## 1. Integration assessment (#119 and #238 together)

| Question | Finding |
|---|---|
| Implementation defects | None open. Every review finding is fixed on #119 (status file `2026-11-27-lai-auth-family-child-authentication.md`). A client cache gap found in this review is fixed on #238 (AUTH-06, `8d00ea62`): the Realm catalog was not cleared when the signed-in person changed. |
| Test failures | None on the branch. See section 2. |
| Branch conflicts | None. On 2026-12-05 both branches merge cleanly into `main` `ef353c78` (`git merge-tree`). `main`'s 15 newer commits change no auth, `users` or migration file. The one known textual conflict, with LAI 07's #226 in `docs/DECISIONS.md`, is resolved by keeping #119's ADR-075 row. |
| Migrations | One: `users/0009_child_sign_in`. It creates six tables, changes no existing row and depends on `users/0008`. No other branch adds `users/0009`. |
| Integration order | 1. #119, after owner merge authorization. 2. #238, retargeted to `main`. This is LAI 05's order in #240. #238 must not merge before #119. Neither depends on #208, #253 or the gameplay-settings work. |
| Dormant by default | Production defaults to `LAI_CHILD_IDENTITY_PROVIDER=disabled`, and refuses the fake pool, an unapproved consent version and sign-in limits looser than the defaults. Merging changes nothing for current families. |
| Owner decisions outstanding | See section 4. |
| Cognito and deployment requirements | See section 5. |
| Security acceptance | See section 3. Development verification is complete. Live verification needs the dev child pool (OD-3). |

## 2. Authentication regression results (2026-12-05, `feature/family-auth-isolation-increment`, which contains all of #119)

Tests were run by path. The full suites run in CI.

- **Django on PostgreSQL 18:** `apps/users`, `apps/game_sessions` and
  `apps/progression/tests/test_world_change_audit.py`. 1065 passed, 0 failed (9 min 39 s).
- **Vitest:** `features/auth`, `features/child-auth`, `lib/cognito`, `routes/SignIn.test.tsx` and
  `src/api`. 376 tests in 40 files.
  - Four consecutive runs passed with no failures.
  - One earlier run reported 2 failures whose names were not captured. The same files passed on
    every rerun. This host has known timer latency, so a timing flake is likely but not proven.
- **CI:**
  - #119 `1d737a23`: all three jobs green (Python/Django/PostgreSQL; typecheck, lint, unit and
    build; end-to-end).
  - #238 `85d416ab`: all three green. Its newer head `8d00ea62` runs on push.
- **Playwright:** the 10 desktop child sign-in journeys passed against the fake pool
  (2026-12-01, rerun after the `main` merge). Phone, tablet and screen reader passes are still
  open (Trello #105).

## 3. Security acceptance checklist

Key:
- **Dev-verified:** automated tests pass locally and in CI.
- **Live-open:** needs a real Cognito pool, or the owner, to verify.

No item is owner-accepted.

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Parent registration and confirmation | Dev-verified, live-open | `lib/cognito/auth.test.ts`: sign-up with email and name, confirmation, then sign-in; an unconfirmed account is asked to confirm. `SignUpForm.test.tsx`, `validators.test.ts`. A live run against the existing parent pool is part of LAI-0209 (card #22, check L1). |
| 2 | Parent authentication | Dev-verified, live-open | `test_authentication.py` (24): RS256 only; `none` and algorithm confusion refused; issuer, client, `token_use` and expiry checked; JWKS outage fails closed. `test_recent_auth.py` (33). The live ADR-043 recent sign-in gate is open (card #22). |
| 3 | Parent-managed child account creation | Dev-verified | `test_children_api.py`: three-profile cap and parent-only creation. `TestProvisioning`: sign-in is enabled for an existing child only, never as a new profile; consent comes first; granting actions need a recent sign-in. |
| 4 | Independent child login | Dev-verified (fake pool), live-open | `TestSignIn`: username and password only; one calm answer for wrong details; the sign-in header and same origin are required; no pool token reaches the browser. `test_child_identity_cognito.py` is the server-side `AdminInitiateAuth` adapter, stubbed. Playwright journeys pass. Live needs the dev child pool (OD-3). |
| 5 | Parent-managed child credentials | Dev-verified | `TestParentControls`. `test_child_account_management_isolation.py` generates 14 requests from the URL list: anonymous 401; another family 404; child or sibling session 401; nothing changes on a refusal. |
| 6 | Credential recovery | Dev-verified, live-open | Children have no self-service recovery: no email, by design (ADR-075). Only the parent resets. Parent recovery: `auth.test.ts` "runs the forgot password flow" (Cognito). A live run is in LAI-0209. |
| 7 | Password reset | Dev-verified | `test_the_old_password_stops_working_after_a_reset`, `test_parent_password_reset_ends_sessions`, `test_a_reset_the_pool_failed_still_ends_sessions`, `test_a_device_cannot_be_used_after_a_reset`. The password minimum (R9) is an owner decision. |
| 8 | Parent account ownership | Dev-verified | `test_tenant_isolation.py` (29). Another family gets 404 on every child route. Provisioning creates no children and no privileges. |
| 9 | Child-session isolation | Dev-verified | `test_child_session_isolation.py` generates 110 allowlisted requests: a sibling or another family gets 404. 37 requests off the allowlist get 401. A child session can never DELETE. `test_child_session_routes.py` pins the allowlist and the forbidden parent controls. |
| 10 | Cross-family access prevention | Dev-verified | Items 5, 8 and 9. `test_another_family_cannot_see_or_manage_the_sign_in`. The `game_sessions` gameplay settings tests: another family 404, anonymous 401. |
| 11 | Session expiration | Dev-verified | `test_idle_and_absolute_expiry` (2 h idle, 12 h absolute), `test_sign_out_ends_the_session`, `test_withdrawing_consent_ends_sessions_at_once`, `test_suspend_is_immediate_and_resume_keeps_old_sessions_out`. |
| 12 | Account switching | Dev-verified | `test_a_second_child_on_the_same_browser_replaces_the_first`. The parent session wins on a shared browser. Client caches clear on any change of person: `principalCaches.test.ts` and `ChildSessionContext.test.tsx` (AUTH-06). Playwright covers the shared-device journey. |
| 13 | Remembered-device behaviour | Dev-verified | `TestDevices` and `TestRememberMeControl`: the parent must allow it; the device is rotated on each use; sign-out forgets it; the parent can list and forget devices; turning it off forgets them all. |
| 14 | Account deletion | Dev-verified | `test_account_deletion.py` (12) and `test_child_deletion.py` (13). Deleting a child deletes the pool user first. Deleting the parent removes every child's sign-in. Pool deletions that fail are retried by `child_sign_in_maintenance`. The data-retention audit continues under LAI-0209/G9 (#22, #29). |
| 15 | Consent requirements | Dev-verified (fails closed), owner-open | `test_consent_comes_first`, `test_no_approved_consent_text_means_nobody_can_consent`, `test_a_new_consent_text_needs_new_consent`. Production refuses an unapproved version. The approved text needs legal review (OD-2/G9, card #29). |
| 16 | Child-data privacy | Dev-verified | `test_nothing_sensitive_is_logged`, `test_audit_records_hold_action_codes_only`, `test_overview_never_contains_secrets` and `test_passwords_are_validated_and_never_echoed`. Sessions are stored as digests and limit keys as HMACs. `test_no_live_cognito_in_tests.py` keeps the test and e2e stacks offline. |
| 17 | Parent-controlled account restrictions | Dev-verified | Suspend takes effect immediately and holds while the pool is unreachable. Turning the provider off is an immediate rollback. Turning the profile off ends sessions. A protective change made during a sign-in wins. |
| 18 | Token issuer and client validation | Dev-verified | Parent: `test_authentication.py`. Child: `test_a_token_that_does_not_verify_is_never_a_sign_in` refuses the parent client, another client, the parent issuer, an ID token and an expired token. A token from another key is refused. A child token is never a bearer token, and a bearer token signs nobody in. |
| 19 | Unauthorized API access prevention | Dev-verified | Default permission denies anonymous requests. The route-generated tests in items 5 and 9 cover any new route as soon as it exists. Writes need CSRF and same origin. A planted cookie is never adopted. Rate limits: per name, per address and per route, and production refuses looser values. |
| 20 | Cross-device progression ownership | Dev-verified | `test_progress_written_by_a_child_session_belongs_to_that_child`: owner fields supplied by the client are refused, and the parent sees the same row. A child signs in on a second device and reaches the same `ChildProfile` (Playwright and `TestSignIn`). The realm-by-realm audit continues under AUTH-09 (#106). |

## 4. Outstanding owner decisions

| # | Decision | Recommendation | Card |
|---|---|---|---|
| R9 / D1 | Minimum child password length | 15 characters with a passphrase hint, before any real child account exists | #102 |
| D9 | Whether child page loads count against the 20 per minute per-address sign-in limit. Today every child-auth route, including the session read and restore, uses the sign-in throttle. | Throttle only real sign-in and restore attempts. Page loads then never lock a family out on one shared address, and guessing stays limited by the per-name and per-address failure limits. | #102 |
| OD-2 / G9 / D3 | Consent wording and privacy requirements | Legal review of `CHILD_SIGN_IN_CONSENT_DRAFT.md`, then a reviewed change that lists the approved version | #104, #29 |
| OD-3 / G7 / D4 | Deploying the child pool | Dev first with a live acceptance run, then production as a separate step | #101 |
| D5 | Merge #119 (dormant until switched on) | Merge after LAI 05's sequencing and this assessment | #97 |
| D2 | Cognito threat protection (billed per active user) | Don't buy it now; review once there is real traffic | #101 |
| D6, D7, D8 | Name-taken cap, retiring `ParentGate`, a parent signed in on a shared device | See readiness section 3 | #102, #105 |

## 5. Cognito and deployment requirements

The full plan is [CHILD_SIGN_IN_READINESS.md](CHILD_SIGN_IN_READINESS.md) sections 4 and 5. Each
step needs owner authorization. In summary:

- **Parent pool:** unchanged. The existing pool and web client.
- **Child pool:** `infra/lib/childIdentityStack.ts`, synthesized only with
  `LAI_ENABLE_CHILD_POOL=1` and not deployed. Its settings:
  - admin-created users only, with username sign-in;
  - no self-service recovery and no writable attributes;
  - 5-minute tokens;
  - one server-only app client;
  - deletion protection and retention in production.
- **IAM:** the Django instance role gains only the nine `cognito-idp:Admin...` actions in
  `DJANGO_CHILD_POOL_ACTIONS`, and only on the child pool ARN.
- **Django environment:**
  - `LAI_CHILD_IDENTITY_PROVIDER` (`disabled`, then `cognito`);
  - `COGNITO_CHILD_USER_POOL_ID`;
  - `COGNITO_CHILD_CLIENT_ID`;
  - `LAI_CHILD_ALLOWED_ORIGINS=https://<site>`;
  - `LAI_NUM_PROXIES`, the real proxy count, set in the ALB change;
  - `LAI_CHILD_SIGN_IN_CONSENT_VERSION`, an approved text only;
  - the sign-in limits at their defaults or stricter, which production enforces.
- **Browser:** no new `VITE_` variable.
- **Scheduled job:** `manage.py child_sign_in_maintenance` every 15 minutes. It exits 1 while a
  pool deletion is pending.
- **Rollback:** set `LAI_CHILD_IDENTITY_PROVIDER=disabled` and restart. This takes effect
  immediately, and no child data or progress is touched.

## 6. Remaining before child sign-in is switched on anywhere real

1. Owner decisions R9, D9, OD-2 and OD-3.
2. Owner authorization to merge #119, then #238.
3. The dev child pool, then the live acceptance run in dev:
   - the LAI-0209 L1 to L6 checks;
   - the ADR-043 recent sign-in gate.
4. Phone, tablet and screen reader passes (#105).
5. A load test of the shared limiter (R13).
6. Owner QA. It has not been performed and is not reported as passed.
