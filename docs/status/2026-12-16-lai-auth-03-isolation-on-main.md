## LAI-AUTH-03 / AUTH-09 isolation tests on main (2026-12-16, `test/LAI-AUTH-03-isolation-main`, base main `5d1653fa`), NOT merged

Status: draft PR. This is the main-applicable part of PR #238, modernized against main by LAI-09
for the QA Stabilization Sprint. The child-session part of #238 needs independent child sign-in
(PR #119, being rebuilt by LAI-13) and stacks on that replacement branch. #238 stays open until
both parts are replaced and verified.

- **Backend, generated from the URL configuration**
  (`lai/apps/users/tests/test_route_isolation_sweep.py`). A new child route or method is covered
  the moment it exists.
  - **Cross-family:** every child-scoped route and every implemented method, called with one
    parent's token for the other family's child, answers 404. No child-owned table changes. The
    test runs both ways (a to b1, b to a2).
  - **Foreign equals unknown:** on every route and method, another family's child and an unknown
    id get the same status.
  - **Cross-child and cross-family with the game runtime cookie** (ADR-036, the only child-bound
    credential on main). A cookie for one child, aimed at a sibling or at another family's child,
    gets:
    - 404 on every route that accepts the cookie;
    - 401 on every other child route, including the bearer-only NPC Place and catalog routes.

    In both cases nothing is written.
  - **Inventory guard:** the test fails if the route walk comes back empty.
- **Client, on a shared device** (`react/src/api/principalCaches.ts`, ported from #238).
  - Modules that cache one person's answers register a clear function.
  - `AuthProvider` reports the signed-in parent. A sign-out, or a different parent signing in,
    clears every registered cache before any screen reads it. A re-read of the same parent keeps
    them.
  - **Defect fixed:** the Realm catalog cache (`useRealmCatalog`, 30 s per child id) was never
    cleared on sign-out, although its comment said it was. A second parent opening the first
    parent's child URL from browser history within 30 s was shown the cached catalog without a
    server call. It is now registered.
  - The child principal kind is kept for the #119 stack.
  - The checkpoint savers are deliberately not cleared, because that could drop a child's pending
    progress save.
- **Covered already on main (re-run as evidence, not duplicated):**
  - parent-token expiry and invalid tokens: `test_tenant_isolation.py::test_invalid_and_expired_tokens_are_denied`;
  - game session expiry and deactivation: `test_game_launch.py::test_expiry_and_deactivation_end_the_game_session`;
  - switching devices: a new redemption revokes the earlier game session
    (`test_game_launch.py::test_a_new_redemption_revokes_the_parents_previous_game_session`), and
    native revoke ends every session (`::test_native_revoke_ends_every_game_session_and_voids_tickets`);
  - parent and child roles: the cookie cannot reach native, parent or management routes
    (`::test_the_cookie_does_not_authenticate_native_routes`,
    `::test_the_cookie_cannot_launch_revoke_or_manage_children`).
- **Proof the tests would fail if broken** (local mutations, reverted, never committed):
  - Dropping `owned_by(parent)` from `services.get_owned_child_profile` fails 3 of the backend
    tests.
  - Dropping the child check from `GameRuntimeAccessMixin._grant_covers` fails the cookie sibling
    test. It catches `children/<id>/assets/` serving a sibling.
  - Removing the Realm catalog registration fails the Realm Explorer test.
  - Removing `notePrincipal` from `AuthProvider` fails the AuthContext test.
- **Tests, run by path:**
  - Django on PostgreSQL 18 (own database `lai_lai09b`): `test_route_isolation_sweep.py`,
    `test_tenant_isolation.py` and `test_game_launch.py`, 75 passed.
  - Vitest (`--maxWorkers=2`): `principalCaches.test.ts`, `AuthContext.test.tsx`,
    `features/realms` and `RealmExplorerPage.test.tsx`, all passed.
  - `npm run typecheck`, Prettier on the changed files, and Ruff check and format on the new
    test: all clean.
- **No auth or authorization check was changed.** Production changes are client-side only:
  `AuthContext.tsx` and `useRealmCatalog.ts`.
- **Deferred to merge readiness:** full CI, and an independent peer review.
