## LAI-AUTH-03 child-session isolation sweep (2026-12-16, `test/LAI-AUTH-03-child-session-isolation`, stacked on #506 `1bf3db00`), NOT merged

Status: draft PR. This is the child-session half of PR #238, rebuilt by LAI-09 on LAI-13's child
sign-in v2 (#506, the replacement of #119). The main-applicable half is draft PR #494. #238
stays open until both replacements are verified. Tests only: no production code changes.

`lai/apps/users/tests/test_child_session_isolation_sweep.py` generates its requests from the URL
configuration: 141 child-scoped route-and-method pairs (100 allowlisted, 41 not) and 9 non-child
API routes. It uses a real child session (the child's own cookie and CSRF token, never a parent
token):

1. **Cross-child and cross-family.** A session aimed at a sibling, another family's child or an
   unknown id gets 404 on every allowlisted route and method and 401 on every other route. A
   sibling, a stranger and an unknown id answer alike. No child-owned table changes.
2. **Parent versus child.** On the child's own id, every route or method outside the allowlist
   (profile edits, deletion, photos, launches, sign-in management, learning insights) is 401 and
   writes nothing.
3. **Outside child routes, the cookie is worth no more than anonymous.**
4. **No leak through the parent identity.** A child session authenticates as the parent
   (`request.user`), so every allowlisted read of the child's own id is checked for the
   sibling's and the other family's ids and nicknames. At least 20 of those reads return 200.
5. **Revocation and expiry.** After the parent signs the child out everywhere, or once the
   session has expired, every allowlisted read is 401.

The lifecycle cases are already covered by #506's own tests (`test_child_sign_in.py`): idle and
absolute expiry, sign-out, pause and resume, resets, deletion, consent withdrawal, and devices
(a second child on the same browser replaces the first; remember-me rotation and revocation).
They are not duplicated here.

Tests (by path, own database): the sweep gives 10 passed. Mutation checks, each restored:

| Mutant | Failed |
|---|---|
| No sibling check in `ChildScopedMixin.initial` | 2 |
| Enforcement ignores the allowlist (the authenticator is always added and the permission skips the route check) | 4 |
| The session lookup ignores revocation, expiry and idle | 2 |
| `ChildDetailView` returns the parent's other children | 1 (it names `Zephyr-A2`) |

Adding the cookie authenticator to `MeView` is an equivalent mutant: `IsProvisionedParent`
requires a verified parent token, so the cookie still gets 401 there. That is defence in depth,
recorded as evidence.

Deferred:
- **Client half: child principal on a shared device.** It needs #494's `principalCaches`
  registry, which is not on #506. Once #494 merges, `ChildSessionProvider` calls
  `notePrincipal('child', childId)`, so a cached realm catalog never crosses from a parent to a
  child, or from one child to another. Until then the cache is keyed by child id and the server
  still refuses every cross-child request (proved here).
- Full suites and CI, at merge readiness.
