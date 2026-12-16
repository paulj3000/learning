# LAI-08 child sign-in v2: PR #119 reconciled with main (ADR-075)

- Agent: LAI-13 (covering LAI-08's #119 for the QA Stabilization Sprint, QA-STAB-01). Manager: LAI 01-08.
- Branch: `feature/LAI-08-child-signin-v2`, worktree `lai-13-asset-processing`. Base: main `ec2c2198`.
- Replaces: PR #119 (`feature/family-child-authentication`, head `1d737a23`). #119 and its branch are
  untouched until this replacement is verified.
- Gate reached: Development Complete for the reconciliation (targeted checks below). Not merged, not
  deployed, not Owner Accepted. Production stays off: `LAI_CHILD_IDENTITY_PROVIDER` defaults to
  `disabled`, and no credential can be created while `LAI_CHILD_SIGN_IN_CONSENT_VERSION` is empty.
  G9 consent stays open (#274, LAI-09).

## Method

#119 was 19 commits on top of main as of 2026-12-04 (merge base `9dbbc6e2`); the "1,212 behind" was
unrelated main work. Two of the 19 are merges of old main, so a commit-by-commit rebase would have
re-resolved old conflicts. Instead #119's head is merged onto main `ec2c2198`: every original commit
keeps its SHA, and one merge commit holds the conflict resolutions and the reconciliation. Only
additive migrations (`users/0009_child_sign_in`, which follows main's latest users migration); no data
is reset.

## Comparison of #119 with main

| Area                                                                             | On main already?                                                                            | Disposition                                                                                                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Child identity, credentials, devices, child sessions, rate limits, migration 0009 | No                                                                                          | Applies unchanged (users models, auth, scoping and urls are untouched on main since the base)                                                                     |
| Parent sign-in management API and page                                           | No                                                                                          | Applies unchanged                                                                                                                                                 |
| Child CDK stack (`childIdentityStack`)                                           | No                                                                                          | Applies unchanged; no deploy                                                                                                                                      |
| ADR-075 text                                                                     | Reserved row only                                                                           | Applies; already numbered 075 on #119. Registry row now names this branch                                                                                        |
| API client child mode (`client.ts`)                                              | Main added session-expired reporting (LAI-NAV-08)                                           | Merged: parent mode keeps main's session-expired report; child mode keeps #119's cookie, CSRF and device restore and never raises the parent's session expiry      |
| App root (`App.tsx`)                                                             | Main moved to a data router (LAI-NAV-16h)                                                   | Merged: `ChildSessionProvider` sits inside main's router root, around the audio sync and routes                                                                   |
| Sign-in form                                                                     | Main added the safe return path and the session-expired notice (LAI-NAV-08)                 | Merged: #119's shared form layout with main's notice and `afterSignInPath`                                                                                        |
| Island and adventure page guards                                                 | Main's new pages exist                                                                      | Every `/island/:childId/...` route is `RequireChildOrParent` after the merge                                                                                      |
| Child-session API allowlist                                                      | 11 child routes were added on main after the base                                           | **Reconciled**: 8 allowed, 3 denied (below)                                                                                                                       |
| World-change integrity frozen route list, portal CSS sources                     | Main added lines in the same places                                                         | Both sides kept                                                                                                                                                   |
| Adventure lifecycle (entry contract v1, #490)                                    | Yes                                                                                         | A signed-in child goes through the same entry gate; nothing in #119 superseded                                                                                    |

## Allowlist reconciliation (manager-accepted, 2026-12-16)

- Allowed: the 6 lifecycle entry routes (`adventures/<slug>/entry/` read; `start`, `continue`,
  `start-over`, `play-again`, `checkpoint` POST), `destinations/` (read), `adventure/director/` (POST).
- Denied (deny by default): `learning-profile/` (owner privacy decision pending), `learning-profile/preferences/`,
  `learning-insights/`.
- New drift guard: `DENIED_TO_CHILD_SESSIONS` records every child-scoped route a child session may not
  use, with its reason. `test_every_child_scoped_route_is_either_allowed_or_explicitly_denied` fails
  when a child-scoped route is on neither list, on both, or when a deny entry is stale. Checked in
  memory against all three mutations (each caught); no mutant was written to disk.

## Checks (by path, `POSTGRES_DB=lai_lai13`)

| Check                                                                                                                                                                                                                                                | Result                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| pytest: #119's users tests (sign-in, session routes, settings, Cognito identity, no live Cognito, authentication), new `test_child_session_lifecycle.py`, tenant isolation, API conventions, world-change audit, the three adventure lifecycle files | 335 passed                     |
| `npm run typecheck`                                                                                                                                                                                                                                  | clean                          |
| Vitest: `src/api/`, `src/app/`, `features/auth/`, `features/child-auth/`, `SignIn`, `AdventurePage`, `features/adventures/lifecycle/`, both entry guards                                                                                             | 51 files, 494 passed           |
| infra `childIdentityStack.test.ts`                                                                                                                                                                                                                   | 4 passed                       |

Deferred to merge readiness: full pytest and Vitest suites, lint and format, build, Playwright
(`child-sign-in.spec.ts`, smoke), docs and ADR checks. Full CI runs once, when the draft PR is pushed.

## Review follow-ups

- LAI-12 (entry and routing) approved at `1bf3db00`. Should-fix taken: "Adults: exit to parent space"
  is hidden while a child is signed in on their own (it could only bounce back to the child's
  Realms); a grown-up reaches parent sign-in through the child's Sign out. New
  `IslandLayout.childSession.test.tsx`; Vitest island, child-auth and portal: 35 files, 463 passed;
  typecheck clean.

- LAI-09 (security) reviewed `1bf3db00` and `6d4185f4`: no blocker while sign-in is off. Both
  pre-enablement items fixed (manager-directed), with tests and mutants:
  - Deletion after a rollback no longer 503s: cleanup reaches a configured child pool even when
    sign-in is off, and anything it cannot delete moves to `ChildPoolDeletion` (no link to the
    child; additive migration `users/0010_child_pool_deletion`), so child and account deletion
    always complete; `retry_provider_cleanup` drains it. Mutants: no queue (3 fail), cleanup
    provider equal to the sign-in provider (1 fails).
  - Production refuses `cognito` without an explicit `LAI_NUM_PROXIES` (mutant: 1 fails); `GET
    session/` has its own throttle scope `child_session_read`, 120/min (mutant: 2 fail).
  - The two surviving mutants from the review now fail: lockout key without `.strip().lower()`,
    and sign-out without CSRF.
  - Not changed (nits, recorded): the password-reset cut-off taken before the pool call; non-ASCII
    look-alike names get their own lockout counter; `_digest` ascii/ignore; lockout-as-denial is an
    owner trade-off.
  - Checks: users child-auth, deletion, settings, session, tenant isolation and core settings
    tests, 324 passed (plus 2 new); `makemigrations --check` clean; ruff clean.

## Open

- Owner: `learning-profile/` for child sessions (privacy); G9 consent text (#274); pool creation, the
  production flag and any deploy.
- Peer review: LAI-09 (security), LAI-12 (entry and routing).
- LAI-09's #238 child-session sweep stacks on this branch.
- Carried from #119: co-op stays parent-only for child sessions (LAI 04 review pending).
