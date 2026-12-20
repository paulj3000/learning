# Family accounts and independent child sign-in (LAI-AUTH-01 to 10)

- **Status:** ADR-075 ([DECISIONS.md](../DECISIONS.md)) **accepted by the owner 2026-11-29**
  with owner decisions OD-1 to OD-15 (section 12), for development. Not merged and not deployed:
  merging, creating the child pool, production provisioning and any live AWS change need separate
  owner authorization, and real child accounts stay off in production until the consent text and
  the privacy requirements are approved (OD-2). Number reserved on `main` by #120 (074 went to #117).
- **Owner:** project owner
- **Last reviewed:** 2026-11-29
- **Trello:** parent #97 "[Subproject] Child Authentication & Family Accounts"; LAI-AUTH-01 to 10
  (#98 to #107)
- **Branch:** `feature/family-child-authentication` from `main` `d812ad71`
- **Related ADRs:** ADR-019 (gates G2, G7, G9, G10), ADR-022, ADR-024, ADR-036, ADR-039, ADR-040,
  ADR-043, ADR-053
- **Supersedes:** the 2026-11-27 morning proposal on this branch (commit `5ed26189`), which made
  parent-led "family login" (mode A) primary. Mode A is deferred (section 9).

## Summary

```text
ParentAccount                       parent Cognito pool (unchanged: email, password, recovery, MFA)
 ├── ChildProfile A ── ChildCredential ── child Cognito pool user (username + password)
 ├── ChildProfile B ── ChildCredential ── child Cognito pool user
 └── ChildProfile C ── ChildCredential ── child Cognito pool user
```

- Every child can have their own sign-in. The parent creates it, sets and resets the password,
  pauses, resumes and removes it, signs the child out everywhere and forgets remembered devices.
  The child has no email or phone number and cannot create accounts, recover their own password,
  reach the parent dashboard or a sibling, or change consent or controls.
- Children live in a **separate child Cognito user pool** (username-only, no public sign-up, no
  self-service recovery). Django creates and manages its users with a narrowly scoped admin
  policy. A child token can never pass a parent check: the parent verifier accepts only the
  parent pool's issuer and client, and the child verifier only the child pool's.
- **Django signs the child in on the server** (OD-10): the child types their username and
  password into the app, Django checks them with the child pool, verifies the pool's token, maps
  `(issuer, sub)` to the child's existing `ChildProfile`, checks the sign-in is active and consent
  is given, and opens a **child session**: an HttpOnly, SameSite=Strict cookie bound to exactly one
  child. No child-pool token ever reaches the browser.
- Sign-in attempts are **limited in PostgreSQL**, shared by every Django process: per login name
  and per client address. "Remember me" is **off until the parent turns it on** for that child.
- The child session is accepted only on an **allowlist of gameplay routes and methods**, and only
  for the session's own child. Every other route never reads it (401). Django is the revocation
  authority, so suspension, password reset, consent withdrawal and sign-out-everywhere take
  effect on the next request, without waiting for a Cognito token to expire.
- Existing `ParentAccount` and `ChildProfile` rows, ids and every progress record are untouched:
  enabling sign-in adds a `ChildCredential` row and never creates a profile.
- Consent (gate G9) fails closed: without a parent's consent to the currently approved consent
  text (`LAI_CHILD_SIGN_IN_CONSENT_VERSION`, empty by default), no credential can be created and
  no child can sign in.

## 1. Identity mapping

| Identity | Where | Key | Never used as identity |
|---|---|---|---|
| Parent | parent Cognito pool, `ParentAccount` | `cognito_sub` (unchanged) | email |
| Child sign-in | child Cognito pool, `ChildCredential` | `(issuer, subject)`: the pool's issuer URL and the user's immutable `sub`, both from a verified token | login name, Cognito username |
| Child profile and progress | `ChildProfile` and every `ChildOwnedModel` row | `ChildProfile.id` (unchanged) | anything the browser sends |

- The pool's username is an opaque value Django generates (`c-<uuid hex>`, stored as
  `provider_username`) so the admin API can address the user. The child types their **login
  name**, which the pool holds as the `preferred_username` alias. The parent can change the login
  name without changing the identity, the profile or progress.
- At sign-in, the verified token's `username` claim must equal the credential's
  `provider_username`, as a second check on top of `(issuer, sub)`.
- A removed sign-in leaves a tombstone (`status=REVOKED`, login name cleared): the login name is
  free again, and the old `sub` can never map to any child again (unique `(issuer, subject)`).

## 2. Cognito architecture

| | Parent pool (existing) | Child pool (new, `infra/lib/childIdentityStack.ts`) |
|---|---|---|
| Sign-in | Email + password, SRP from the browser | Login name (`preferred_username` alias) + password, posted to Django, which calls `AdminInitiateAuth`; never from a browser |
| Sign-up | Public (parents register) | **None** (`AllowAdminCreateUserOnly`) |
| Recovery | Email code (existing) | **None** (`AccountRecovery.NONE`): the parent sets a new password through Django |
| Attributes | email | none required; no email, no phone; no client-writable attribute |
| MFA, recent sign-in | Existing pool settings; recent sign-in for sensitive actions (ADR-043) | MFA off (children) |
| App client | Existing web client (unchanged) | One server-only client: `ALLOW_ADMIN_USER_PASSWORD_AUTH` (plus the refresh flow Cognito always adds) and no other flow, no secret (only Django's IAM role can use the admin flow), no OAuth, token revocation on, access and ID tokens 5 minutes, refresh 60 minutes (the minimum; Django revokes it at once) |
| Who administers | Cognito and the parent | Django only, policy `lai-django-child-identity-<env>` with the nine admin actions it calls (including `AdminInitiateAuth`), on this pool's ARN |
| Verified by | `CognitoJWTAuthentication` (every parent route) | `verify_child_access_token`, inside `CognitoChildIdentityProvider.authenticate`, on the token Django itself just received |

Why separate: the parent pool uses email as its username attribute, which Cognito cannot change
after creation, and it has public sign-up and email recovery a child must not have. A separate
issuer also means a forgotten check can never let a child token through as a parent. Settings
refuse a child pool equal to the parent pool or sharing an app client with it.

The stack is defined only when `LAI_ENABLE_CHILD_POOL=1` (`infra/bin/app.ts`) and is never
deployed by this branch. Live creation is an owner approval (G7, OD-3).

## 3. Django model and migration

Migration `users/0009_child_sign_in` is create-only (six new tables; no change to any existing
table, id or progress row). It replaces this branch's unmerged `0009_family_child_authentication`,
which never left the branch (LAI 05 confirmed no `users/0009` on `main` or the integration branch).

| Model | Purpose | Key rules |
|---|---|---|
| `ChildCredential` | The child's sign-in, mapped to the profile | One live per child; `(issuer, subject)` unique forever; login name case-insensitively unique among live rows and format-checked; active and suspended rows always have an identity; `tokens_valid_after` revocation line; `provider_cleanup_pending` for a pool deletion still to finish; `remember_device_allowed` (default off, OD-8) |
| `ChildDevice` | A remembered device ("remember me") | Opaque cookie, SHA-256 stored; one child only; rotated on every use; revocable by the parent; no device name, user agent or IP |
| `ChildPlaySession` | The restricted child session | Opaque cookie, SHA-256 stored; one child; absolute and idle expiry; ends on any revocation |
| `ParentConsent` | Consent for one purpose for one child (`CHILD_INDEPENDENT_SIGN_IN`) | Records the approved policy text version; one live per purpose; withdrawal ends sessions at once |
| `ChildAccountEvent` | Audit of the parent's changes | Action code and time only: never a password, token, login name or device detail |
| `AuthRateLimit` | Shared sign-in and throttle counters (OD-10) | HMAC key, window start, count; no identifier of any person; purged a day after the window |

Retention: credentials, devices, sessions, consents and events are child-owned and cascade when
the child is deleted. Deletion deletes the pool user first (like photo objects). A family's right
to delete never waits on the child pool (LAI-09 review of #506): cleanup reaches a configured
child pool even with sign-in switched off (a rollback), and a pool user it cannot delete now
(pool unreachable, or no pool configured) moves to `ChildPoolDeletion`, which holds only the
opaque pool username and issuer, with no link to the child or parent. The child and account are
deleted at once; Django already refuses that pool user (its identity maps to no child), and
`child_sign_in_maintenance` (`retry_provider_cleanup`) deletes it later.

## 4. Sign-in and sessions

```text
child browser                           Django                                  child Cognito pool
  username + password ──────────────▶  POST /child-auth/session/
  (X-LAI-Child-Sign-In: 1,              shared limits: name not paused,
   same origin, no token)               address under its limit
                                        AdminInitiateAuth (IAM) ──────────────▶  checks the password
                                        ◀──────────── access + refresh token ──
                                        verify signature, issuer, client,
                                        token_use, expiry; revoke refresh token;
                                        (iss, sub) → ChildCredential;
                                        username = provider_username; ACTIVE;
                                        after the revocation line; child and
                                        parent active; consent given
  ◀──── Set-Cookie lai_child_session (and lai_child_device if remembered and allowed)
  gameplay calls with the cookie + X-LAI-Child-CSRF on writes ──▶  allowlisted route + method,
                                                                     own child only
```

No pool token is returned, stored or logged; the browser has no Cognito code for children at all.
A wrong username, a wrong password, a paused or removed sign-in, an inactive profile and missing
consent all get one calm answer, `403 child_sign_in_unavailable` ("Please ask your grown-up"),
with only a reason code logged. A pool outage is `503 child_identity_unavailable` and does not
count as a failure.

| Setting | Default | Bounds | Meaning |
|---|---|---|---|
| `LAI_CHILD_SESSION_MAX_SECONDS` | 12 h | 1 h to 24 h | Absolute session lifetime (OD-8) |
| `LAI_CHILD_SESSION_IDLE_SECONDS` | 2 h | 15 min to 4 h | Idle timeout, not above the maximum (OD-8) |
| `LAI_CHILD_DEVICE_REMEMBER_SECONDS` | 30 days | 1 to 90 days | How long "remember me" lasts (OD-8) |
| `LAI_RECENT_AUTH_MAX_AGE_SECONDS` | 5 min | 1 to 15 min | Recent parent sign-in for granting actions (ADR-043, OD-8) |
| `LAI_CHILD_SIGN_IN_MAX_AGE_SECONDS` | 5 min | 1 to 15 min | How fresh the pool's `auth_time` must be (a sanity check; Django signed in just now) |
| `LAI_CHILD_SIGN_IN_MAX_FAILURES`, `..._FAILURE_WINDOW_SECONDS` | 10 in 15 min | 3 to 50; 1 min to 1 day | Failures per login name before it pauses |
| `LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS`, `..._ADDRESS_WINDOW_SECONDS` | 50 in 15 min | 10 to 1000; 1 min to 1 day | Attempts per client address |
| `LAI_CHILD_SIGN_IN_RATE`, `LAI_CHILD_ACCOUNT_RATE` | 20/min, 30/min | | Shared DRF throttles on the child-auth and parent management routes |
| `COGNITO_CHILD_USER_POOL_ID`, `COGNITO_CHILD_CLIENT_ID` | empty | | The child pool and its server-only client; empty refuses child sign-in |
| `LAI_CHILD_IDENTITY_PROVIDER` | `disabled` (`fake` in local and test) | `cognito`, `fake`, `disabled` | Production refuses `fake` |
| `LAI_CHILD_SIGN_IN_CONSENT_VERSION` | empty | must be in `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` (`2026-12-20`) in production | The approved consent text; empty closes child sign-in |
| `LAI_PRIVACY_POLICY_URL` | empty (local: placeholder) | must be `https://` when a consent version is set | Where the Privacy Policy the consent refers to is published |
| `LAI_CHILD_ALLOWED_ORIGINS` | empty | `https://` origins only | The site's origin when the API sees another host (CloudFront forwards the API host); the request's own origin is always accepted |
| `LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY` | 20 | 5 to 100 | "Username already taken" answers one parent may get per day (risk R14); then `429 login_name_checks_paused` |
| `LAI_NUM_PROXIES` | 0 | 0 to 5 | Proxies trusted in `X-Forwarded-For` (risk R8). Production refuses to start with `LAI_CHILD_IDENTITY_PROVIDER=cognito` unless it is set explicitly (even to 0) |
| `LAI_CHILD_SESSION_READ_RATE` | 120/min | DRF rate | `GET child-auth/session/` (every app load) has its own budget, separate from the sign-in one |

Expiry is a security control, never a play-time limit (ADR-053): with "remember me", an expired
session is reopened from the remembered device without interrupting the child.

**Revocation.** Every parent change that should stop access (including turning the child's profile
off, and a password reset even when the pool failed part-way) moves `tokens_valid_after` and revokes
the child's sessions and remembered devices in the same transaction; every request re-checks the
session, its device, the credential status, the revocation line, consent, "remember me" and that
child and parent are active. The pool follow-up (disable, global sign-out, delete) is best effort
after Django's change and reported as `providerSynced`; a deletion that could not finish is retried
by `manage.py child_sign_in_maintenance` (run on a schedule; exits non-zero while anything is still
pending), which also purges ended sessions, devices and rate-limit windows after a day.

**Remember me (OD-8).** Off for every child until the parent turns it on (recent sign-in needed).
The child still ticks the box on their own device; without the parent's permission no device is
remembered. Turning it off, a password reset, a pause, sign-out-everywhere, consent withdrawal and
removal end every remembered device and the sessions it opened.

**Shared devices.** One child per browser. Signing in as another child ends the previous child's
session and forgets their remembered device on that browser, so switching always needs the other
child's own name and password. A remembered device reopens only its own child and is rotated on
every use, so a copied cookie and the real one cannot both keep working. Signing out ends the
session and forgets the device. No profile picker, PIN or parent-authenticated switching exists.

**Session fixation and CSRF.** Values are 256-bit server-generated; a cookie the server did not
issue is never adopted, and any cookie the browser presents at sign-in is revoked. Cookies are
HttpOnly, SameSite=Strict, Secure outside local HTTP; the session cookie is scoped to `/api/v1/`,
the device cookie to `/api/v1/child-auth/` only. Writes need `X-LAI-Child-CSRF` (an HMAC of the
session only same-origin script can read) and a same-origin `Origin` when one is sent; sign-in,
restore and sign-out need `X-LAI-Child-Sign-In: 1` (login CSRF: the header forces a preflight).
The app always sends both headers on sign-out, so a session that already expired still forgets
the remembered device for the next person on a shared device.

**Rate limiting (OD-10).** `apps.users.rate_limits` keeps fixed-window counters in PostgreSQL
(`AuthRateLimit`), so every worker and instance shares them. Keys are HMACs, never a login name,
address or id. A login name with 10 failures in 15 minutes is paused (`429 child_sign_in_paused`,
"Let's take a short break. Please ask your grown-up for help.", with `Retry-After`) even for the
right password, until the window ends or the parent sets a new password. Each attempt is counted
under a row lock before the pool is asked, so parallel guesses cannot all pass a check made before
any of them failed; a success clears the count and a pool outage gives the attempt back. The final
step of a sign-in locks the credential row and re-checks it, so a parent's protective change made
while the pool was being asked always wins. A client address with 50
attempts in 15 minutes is paused across all names. The client address is DRF's `get_ident`, which
trusts `X-Forwarded-For` only as far as `LAI_NUM_PROXIES` says (default 0: the connection's own
address; a deployment setting, risk R8).

## 5. Authorization

- `apps.users.child_session.CHILD_SESSION_ROUTES` is the whole of a child's API: about 80 child
  gameplay routes with their methods (play, answers, hints, quests, stories, inventory, rewards,
  scoring reads, skill progress, assets, audio manifests, NPCs, AI companion and tutor turns,
  speech, the child's own profile read and companion choice). `ChildScopedMixin` adds the child
  authenticator only on those routes and methods; the child in the URL must be the session's own
  (a sibling and a stranger get the same 404).
- Never on the list: `me/`, `children/`, profile edits and deletion, photos, game launches,
  sign-in management, consent, AI history and safety events, audio settings writes, every
  `DELETE` (resets), and co-op sessions (they span siblings; LAI 04 to review).
- On main since #119 (LAI-08 v2, 2026-12-16), the list also has the adventure lifecycle's entry
  routes (ADR-085: read the entry; start, continue, start over, play again, checkpoint), the
  Navigation Engine's `destinations/` (read) and the adventure director (`adventure/director/`,
  an AI turn). The learning profile, its preferences and the parent's learning insights stay off
  it (deny by default; the learning profile is an owner privacy decision).
- Every child-scoped route is on exactly one of two lists: the allowlist, or the deny register
  `DENIED_TO_CHILD_SESSIONS` in `test_child_session_routes.py`, with a reason for each route. A
  new child-scoped route fails that test until it is reviewed onto one of them.
- `request.user` on a child session is the child's parent (so the existing scoping resolves the
  child through its owner) and `request.auth` is a `ChildSessionGrant`; the allowlisted views
  were checked to act only on `self.child`. Tests pin the list (`test_child_session_routes.py`).
- A child-pool token presented as a bearer token anywhere is 401 (wrong issuer). A child session
  on any parent route is 401 (the cookie is not read there).
- The Android game cookie (ADR-036) is unchanged and independent.

## 6. Parent dashboard API

| Route | Method | Recent sign-in | Effect |
|---|---|---|---|
| `children/<id>/sign-in/` | GET | no | Overview: consent, status, username, dates, session and device counts, recent changes |
| `children/<id>/consents/child-sign-in/` | POST / DELETE | POST yes / DELETE no | Give consent (body `acknowledged: true` and the shown `version`) / withdraw (ends every session at once) |
| `children/<id>/sign-in/` | POST `{username, password}` | yes | Enable sign-in for this existing child |
| `children/<id>/sign-in/` | PATCH `{username}` | yes | Change the login name (identity unchanged) |
| `children/<id>/sign-in/password/` | POST `{password}` | yes | Parent-managed reset; ends every session and device; lifts a sign-in pause |
| `children/<id>/sign-in/remember-me/` | PUT `{allowed}` | `true` yes / `false` no | Allow "remember me" for this child / turn it off and forget every remembered device |
| `children/<id>/sign-in/suspend/` | POST | no | Pause at once |
| `children/<id>/sign-in/resume/` | POST | yes | Resume; old tokens stay refused |
| `children/<id>/sign-in/sign-out-everywhere/` | POST | no | End every session and device |
| `children/<id>/sign-in/devices/` and `.../<device_id>/` | GET / DELETE | no | List / forget remembered devices |
| `children/<id>/sign-in/` | DELETE | yes | Remove sign-in; profile and progress stay |

Rule: actions that grant or restore access need a recent parent sign-in; protective actions do
not, so a parent can act immediately (OD-5). Bodies are closed; passwords are write-only, marked
sensitive, validated (8 to 64 characters, not containing the login name, not on Django's list of
about 20,000 common passwords: `password_too_common`) and never returned, stored, logged or
audited. Creating a child profile, AI permissions, educational settings,
progress views and child deletion are the existing dashboard features and are reused.

Child-side routes: `POST /api/v1/child-auth/session/` (sign in with `{username, password,
remember}`), `GET` (who is signed in plus the CSRF value), `POST .../restore/` (remembered device),
`POST .../end/` (sign out). Every refusal is one calm answer, `403 child_sign_in_unavailable`
("Please ask your grown-up"); the cause is logged as a reason code only.

## 7. Frontend

Built on this branch in `react/src`: one landing page with two distinct experiences (child:
username, password, "remember me" with the note that a grown-up decides whether it works, "Start my
adventure", ask-your-grown-up recovery text; parent: the existing email sign-in, registration and
recovery), a child session provider, a child mode in the API client (no `Authorization` header,
same-origin cookies, the CSRF header on writes, one restore attempt when the server refused the
session), routing by the identity the server verified, and a per-child sign-in management panel in
the parent dashboard (with the "remember me" switch). The child form posts the username and
password to Django; the password is kept in component state only and cleared after every attempt.
Password managers work (`autocomplete` `username` / `current-password` for the child,
`new-password` in the parent panel, paste allowed). The browser has no child-pool configuration.

## 8. Consent (gate G9)

`ParentConsent` is deliberately narrow: it records that this parent consented, for this child, to
the approved text version, and when it was withdrawn. It does not design consent: the legal text,
verification method and any other purposes remain LAI-0308 (G9). With
`LAI_CHILD_SIGN_IN_CONSENT_VERSION` empty (the default everywhere), nobody can consent and child
sign-in stays closed. A changed text version requires a new consent.

OD-2 approved this mechanism. On 2026-12-20 the owner approved the parent-facing consent wording
verbatim (version `2026-12-20`): see [CHILD_SIGN_IN_G9_CONSENT.md](CHILD_SIGN_IN_G9_CONSENT.md) for
the text, the required unchecked checkbox, the record, withdrawal, re-consent on a version change,
the accuracy review (mismatches M1 to M8) and the parental-verification gap write-up. That
document does not claim legal compliance: a checkbox is not verification of a parent, there is no
published Privacy Policy yet, and the verification method needs owner and legal review.

Production refuses any `LAI_CHILD_SIGN_IN_CONSENT_VERSION` that is not listed in
`LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` (now exactly `2026-12-20`) and any such version
without an `https` `LAI_PRIVACY_POLICY_URL`. Listing the version is not activation: production
use stays gated until privacy and consent compliance, live authentication testing and Owner QA
are complete.

## 9. Reconciliation with commit `5ed26189`

| Part of `5ed26189` | Decision |
|---|---|
| `ChildCredential` (status, `tokens_valid_after`, identity constraints, login-name rules) | **Kept and revised**: added `provider_username`, `password_set_at`, `provider_cleanup_pending`; tombstones clear the login name; suspended rows must also have an identity |
| `ChildPlaySession` | **Kept and revised**: always tied to a credential, optionally to a remembered device; `parent` and `source` removed (mode A gone) |
| `FamilyDevice` | **Replaced** by `ChildDevice` (one child, not a parent's device) |
| `ChildPin`, PIN hashing and lockout | **Removed**: no profile picker means no PIN. The PostgreSQL lockout pattern is in git history (`5ed26189`) if mode A returns |
| `family_auth.py` | **Replaced** by `child_auth.py` (same rules: digests only, re-check on every use, ownership through the parent, fail-closed consent, CSRF HMAC) |
| Migration `0009_family_child_authentication` | **Replaced** by `0009_child_sign_in` (unmerged, branch only; history verified) |
| Settings | Kept: session max and idle. Removed: family device and PIN settings. Added: device remember, sign-in age, cookies, child pool, provider, consent version, throttles |
| 81 tests in `test_family_auth.py` | PIN, family device and mode A tests removed with their code. Session expiry, revocation, cross-family, constraints, logging and identity tests rewritten against the new model (`test_child_sign_in.py`, `test_child_session_routes.py`) |

Deferred mode A (the owner may request it again): parent-authenticated profile picker, PIN,
family device hand-off. No parent impersonation of a child exists. A restricted "parent preview"
of the child view is not built; OD-9 asks whether it is wanted.

## 10. ADR and policy reconciliation

| Source | Conflict | Resolution on this branch |
|---|---|---|
| ADR-022 "children never authenticate" | Direct | ADR-075 supersedes that sentence (proposed amendment note on ADR-022). `ParentAccount` stays the Django user model; a child is still not a Django user |
| ADR-019 (Cognito for authentication; G2, G7, G9, G10) | None in principle | A second pool is a new Cognito resource (G7 owner approval); G9 consent gates child sign-in |
| ADR-024 (Django validates bearer access tokens) | Extends | The child token is verified with the same checks, but only to open a session; the session cookie is a second non-bearer credential like ADR-036's |
| ADR-036 (game cookie for the Android WebView) | Compatible | Reuses its pattern (opt-in authenticator, CSRF header, SameSite=Strict); the game cookie is unchanged |
| ADR-040 (Cognito the sole authentication provider for application users) | Compatible | Children authenticate with Cognito (the child pool); Django still never verifies a password |
| ADR-043 (recent sign-in) | Depends | Accepted by the owner 2026-11-29 (OD-4); the management matrix in section 6 uses it. Its live Cognito gate is still open |
| ADR-036 (game cookie) | Compatible | Accepted by the owner 2026-11-29 (OD-4) |
| `security-policy.md` section 5 "Child login: not decided, do not add" | Direct | Row rewritten and approved (OD-11), reconciled with server-side sign-in, shared limits and parent-controlled "remember me" |
| `architecture-rules.md` sections 6 and 6.1 | Direct | Row moved out of "Not decided" and approved (OD-11) |

ADR numbering: 074 went to LAI 07 (#117); by owner instruction this decision uses the next free
number, 075, reserved on `main` through the registry pull request #120.

## 11. Agent coordination

| Agent | Needs |
|---|---|
| LAI 04 (engine, gameplay) | Confirm web gameplay works with the child session (API client child mode); review co-op routes before they join the allowlist |
| LAI 06 (scoring, progression) | Nothing changes in scoring; scoring reads are allowlisted read-only, resets are parent-only |
| LAI 07 (assets) | `assets/` resolve is allowlisted read-only for the own child; child photos stay parent-only until LAI 07 reviews private-asset access for children |
| LAI 05 (integration) | ADR reservation, migration `users/0009` (no collision), CDK stack is opt-in, eventual integration |
| LAI 01, 02, 03 (realms) | Validate their realm routes are on the allowlist once the contract is stable |

Readiness checklist, threat model with test evidence, remaining decisions, deployment and
rollback: [CHILD_SIGN_IN_READINESS.md](CHILD_SIGN_IN_READINESS.md).

## 12. Owner decisions (approved 2026-11-29)

| # | Decision | How this branch applies it |
|---|---|---|
| OD-1 | ADR-075 approved | Status Accepted in [DECISIONS.md](../DECISIONS.md) |
| OD-2 | Consent architecture and versioning approved; final wording to owner and legal review; no real child accounts in production until the parental consent and privacy requirements are met | Draft text in [CHILD_SIGN_IN_CONSENT_DRAFT.md](CHILD_SIGN_IN_CONSENT_DRAFT.md); production refuses an unapproved consent version (section 8) |
| OD-3 | Development implementation of the child pool and the Django policy approved; production and live AWS changes need separate authorization | CDK stack and Django code only; nothing deployed, no AWS call made |
| OD-4 | ADR-043 and ADR-036 approved | Both Accepted in the registry |
| OD-5 | Recent sign-in for actions that grant access; protective actions immediate | Section 6; tests for both directions, including "remember me" |
| OD-6 | Password policy approved; support password managers, compromised-password screening, rate limiting; review the minimum length | Common-password screening (offline), `autocomplete` attributes, shared limits; length review in section 14 |
| OD-7 | Login-name rules approved; no real names or emails required | Unchanged rules; the app never asks a child for a real name or email |
| OD-8 | 12 h absolute, 2 h idle, 30 days "remember me", 5 minutes recent sign-in; "remember me" off by default and parent-controlled; revocation ends persistent sessions | Defaults pinned by a test; `remember_device_allowed` and the `remember-me/` route; every revocation ends remembered devices |
| OD-9 | Restricted parent preview deferred; no parent impersonation | Nothing built; no route lets a parent act as a child |
| OD-10 | Server-side child sign-in, centralized rate limiting, a threat-protection cost comparison; address R1, R2, R3 | Section 4 and 14; R1 to R3 closed (section 13) |
| OD-11 | `security-policy.md` and `architecture-rules.md` changes approved, reconciled with these decisions | Both rows updated (section 10) |
| OD-12 | Retire the arithmetic `ParentGate` once the replacement controls are verified | Not removed yet: verification (integration and owner acceptance of this work) comes first. Follow-up ticket |
| OD-13 | Mode A deferred; independent child sign-in is the primary gameplay sign-in | As built |
| OD-14 | Child photos parent-only; no facial recognition, biometric identification or child-photo exposure | `photo/` stays off the child allowlist (pinned by `test_child_session_routes.py`) |
| OD-15 | Child co-op disabled until a child-safety and authorization review | `coop-sessions/` stays off the child allowlist (pinned) |

Also required by the owner and covered by tests: parents keep administrative control; children
cannot grant themselves privileges (every management, consent, photo, co-op, settings and reset
route refuses a child session); cross-family and sibling isolation; password reset, suspension,
removal and immediate revocation; production settings; provider-cleanup retry; no tokens,
passwords or child details in logs. No public child profile, messaging or contact with unknown
adults exists or is added.

## 13. Risks and known limitations

Closed by this work: **R1** (a child held a pool token able to change their password or delete
their pool user: sign-in is now server-side), **R2** (throttles per process: now shared in
PostgreSQL), **R3** (brute force relied on Cognito's untunable lockout: Django's own per-name and
per-address limits), **R6** (production settings untested: `test_child_sign_in_settings.py`).

Closed by the security review of 2026-12-01 (each with a regression test in
`test_child_sign_in.py` or `childSessionApi.test.ts`):

- A sign-in left in PROVISIONING by a pool failure could not be removed (a check constraint
  failed), which blocked deleting the child and the parent's account. A removed or clashing
  provisioning row is now a tombstone whose pool user is deleted.
- A setup retried with a different username left the pool on the old name. The retry now moves
  the pool's name too.
- The same-origin check compared `Origin` with the API host, which differs behind CloudFront, so
  every child sign-in would have been refused once deployed. `LAI_CHILD_ALLOWED_ORIGINS` lists
  the site.
- Sign-out after the session had expired did not forget the remembered device (the app omitted a
  header), so the next person on a shared device would have been restored as that child.
- Parallel guesses could pass the per-name check together. Attempts are now counted before the
  pool is asked.
- Turning a profile off did not end its sessions, so turning it back on revived them. It now cuts
  off like any protective change.
- A sign-in racing a parent's protective change could survive it. The credential is locked and
  re-checked at the end of sign-in.
- A password reset the pool answered with an error (possibly after applying it) kept old sessions.
  The cut-off now holds either way.

Still open:

- **R4.** Local development and tests use the in-memory fake pool; the Cognito adapter is tested
  with a stubbed client. Nothing has run against a real child pool (none exists, OD-3).
- **R5.** Pool follow-ups after a protective change are best effort. Django's refusal holds
  regardless, and the pool cannot be used from a browser, so a pool user left enabled cannot sign
  in anywhere. Deletions are retried by `child_sign_in_maintenance`, which must be scheduled when
  the pool is deployed.
- **R7.** Anyone who knows a child's login name can pause it for 15 minutes with wrong passwords
  (lockout denial of service). Login names are not shown publicly; the parent's new password
  lifts the pause; the per-address limit slows one source.
- **R8.** The per-address limit depends on the real client address. `LAI_NUM_PROXIES` (DRF
  `NUM_PROXIES`) defaults to 0, so a client cannot choose its address with `X-Forwarded-For`
  (tested); when deployed behind a load balancer it must be set to the proxy chain, or every
  child shares the balancer's address (too strict). This setting also applies to the game launch
  throttle and to the child-auth route throttle (20 a minute); the session read on every app load
  has its own scope (`child_session_read`). Left at 0 behind a proxy, every family would share one
  bucket, so production refuses to start with child sign-in on unless `LAI_NUM_PROXIES` is stated. It is a
  required deployment setting.
- **R9.** The password minimum (8) is below NIST SP 800-63B-4's 15 for a password used as the only
  factor (section 14). An owner decision is needed.
- **R10.** The child's password passes through Django in the sign-in request. It is marked
  sensitive, never logged or stored, and only sent on to the pool over TLS, but a Django compromise
  could see passwords in flight (the same is true of the parent-managed reset).
- **R11.** Cognito tokens are held in Django's memory for the length of one request and the
  refresh token is revoked; if revocation fails (logged), the refresh token expires after 60
  minutes and was never sent anywhere.
- **R12.** The arithmetic `ParentGate` is still in the parent UI until its retirement is verified
  (OD-12). It is not a security control for children: child sessions never reach parent routes.
- **R14.** Login names are unique across families, so "already taken" tells a parent that a name
  exists somewhere. Capped at 20 such answers per parent per day (`login_name_checks_paused`);
  names are never shown or searchable. Server-suffixed names would remove it at a usability cost.
- **R15.** If the pool applies a username change but the answer is lost, Django keeps the old
  name while the pool has the new one. The child can still sign in (with the new name), and the
  parent repeating the change fixes it. Low impact; no data is exposed.
- **R16.** Nothing deactivates a parent account today (Django Admin shows `is_active` read-only).
  Child sessions are refused while a parent is inactive, but a future tool that deactivates and
  reactivates parents must cut off the children's sessions, as turning a profile off now does.
- **R13.** Browser and end-to-end flows (Playwright), the live Cognito gate of ADR-043 and a load
  test of the shared limiter have not run. They are merge-readiness checks.

## 14. Security review: password length and threat protection (OD-6, OD-10)

**Minimum password length.** NIST SP 800-63B-4 (final, 2025) sets a minimum of 15 characters for
a password used as the only authentication factor, and allows 8 only when the password is part of
multi-factor authentication; it also requires a blocklist check, no composition rules and support
for at least 64 characters
([NIST SP 800-63B-4, passwords](https://pages.nist.gov/800-63-4/sp800-63b/passwords/)). Child
sign-in is single-factor, so 8 does not meet that bar. This branch keeps 8, as approved, with
these compensating controls: no self-service recovery, Django-only sign-in, per-name and
per-address limits, the common-password blocklist, short sessions and immediate parent
revocation. The risk is that an 8-character password chosen for a young child is weak against
targeted guessing over many windows.

Recommendation for the owner: raise the minimum to 15 for Explorers (ages 7 to 8) and allow a
parent-chosen passphrase of three short words for younger children (for example
"red-boat-sun"), which reaches 15 characters while staying easy to say aloud. Keep the
blocklist. This needs a decision (R9); the code reads one constant (`PASSWORD_MIN_LENGTH`) and
the pool's policy in `infra/lib/childIdentityStack.ts`.

**Cognito threat protection.** Threat protection (compromised-credential detection, risk-based
adaptive authentication, event export) is part of Cognito's Plus feature tier, billed per monthly
active user with no free tier; AWS's published example prices Plus at $0.020 per MAU
([Amazon Cognito pricing](https://aws.amazon.com/cognito/pricing/), checked 2026-11-29; confirm
before any decision). Its adaptive and compromised-credential features act on sign-ins from a
browser or device, while here every child sign-in comes from Django's server, which removes most
of the device and location signal those features rely on. The brute-force protection it would
add is now provided by Django's own shared limits at no per-user cost. **Recommendation: do not
adopt it now.** Revisit if child accounts grow large, if a breach-corpus check of child passwords
is wanted (an offline list is used today), or if the parent pool needs it (a separate decision).

## Signed-in devices and the local consent default (NAV01 Owner QA, 2026-12-20)

- **Why the owner saw "Not set up" with no way forward.** The management routes, the panel and
  the Django-owned sessions were already built (ADR-075). The setup form only appears after the
  parent's consent, and consent needs `LAI_CHILD_SIGN_IN_CONSENT_VERSION`. It was empty in local
  QA, so the feature failed closed (gate G9 is open). Local settings now default it to
  `local-development`. Production and every non-local environment are unchanged: an unset or
  unapproved version still refuses to start or to consent, and nothing in this change approves any
  consent text.
- **Sessions are Django's, so revocation is server-side.** Every child request checks the
  `ChildPlaySession` row (revoked, idle, absolute expiry, credential cut-off), so a revoked session
  stops working at once; no Cognito token reaches the browser. Cognito only verifies the password.
  Cognito's own limit (an access token stays valid until it expires) therefore does not apply to
  the app's sessions.
- **New:** `GET children/<id>/sign-in/sessions/` lists the last 20 sign-ins (status ACTIVE,
  EXPIRED or REVOKED, a coarse "Browser on System" label, sign-in and last-active times) and
  `DELETE children/<id>/sign-in/sessions/<session_id>/` ends one (audit action `SESSION_REVOKED`).
  The label comes from the user agent and only the label is stored: no raw user agent, address or
  device identifier. Migration `users.0011` adds `ChildPlaySession.client_label` and the audit
  action.
- **UI:** the existing entry point now shows "Independent sign-in" and "Signed-in devices"
  (sign out one, sign out of all devices, both confirmed).
