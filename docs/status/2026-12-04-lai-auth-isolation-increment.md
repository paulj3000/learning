## LAI-AUTH-03 and AUTH-05 deny-by-default increment (2026-12-04, `feature/family-auth-isolation-increment`, stacked on `feature/family-child-authentication` / PR #119, draft PR #238), NOT merged

Status: in development. Tests only, no production code change. Development Complete is not
claimed until AUTH-06 to AUTH-08 are in this increment too.

- **AUTH-03, child sessions** (`lai/apps/users/tests/test_child_session_isolation.py`). The
  requests are generated from the URL configuration: 97 child routes, giving 110 allowlisted
  and 37 refused requests.
  - Every allowlisted request aimed at a sibling or at another family's child gets 404.
  - Every route or method outside the allowlist answers a child session with 401, even for the
    child's own id.
  - No child session can DELETE.
  - Progress written through a child session belongs to that child. Owner fields sent by the
    client are refused with 400 and nothing is written.
- **AUTH-05, parent controls for child accounts**
  (`lai/apps/users/tests/test_child_account_management_isolation.py`). These are also generated
  from the URL configuration: 9 routes and 14 requests covering sign-in, password, remember-me,
  pause, resume, sign out everywhere, devices and consent. Every refused request leaves the
  child's credential, devices, sessions, consents and audit events unchanged.
  - No credentials: 401.
  - Another family's parent: 404.
  - The child's own session, or a sibling's, even with a valid CSRF token: 401.
  - A device addressed through another child: 404.
  - A parent acting on one child leaves the sibling's account and session alone.
  - A control case proves the parent who owns the child does reach the controls, and that the
    state snapshot detects a change.
- **AUTH-06 and AUTH-09, shared-device switching in the client** (`react/src/api/principalCaches.ts`).
  A module that caches one person's answers registers its clear function in one registry.
  - `ChildSessionProvider` records the signed-in child, and `AuthProvider` records the signed-in
    parent, at the moment each learns who it is.
  - A different child, a sign-out, or a parent signing in or out clears every registered cache
    before any screen can read it.
  - The Realm catalog cache (`useRealmCatalog`, kept for 30 seconds per child) is registered.
    Its comment said sign-out cleared it, but nothing called the clear function.
  - The server already scopes every answer, so this is defence in depth. No production Django
    code changed.
- **Tests:**
  - Django: these two files plus `test_child_session_routes.py`, 18 passed on PostgreSQL 18.
    Ruff check and format are clean.
  - Vitest: `principalCaches.test.ts`, `features/child-auth/`, `features/auth/` and
    `RealmExplorerPage.test.tsx`, 141 passed. This includes a sibling replacing the child, and a
    sign-out, each clearing the caches.
  - `npm run typecheck` is clean. Prettier is clean on the changed files. oxlint adds no new
    warning.
- **Next:** AUTH-07 (parental controls), then AUTH-08 (sign-in UX).
