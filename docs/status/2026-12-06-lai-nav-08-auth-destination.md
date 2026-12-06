## LAI-NAV-08 safe post-sign-in destination (2026-12-06, `fix/LAI-NAV-08-auth-destination` from `main` `125d95dc`, Trello LAI-NAV-08), NOT merged

Status: Development Complete is pending LAI 05 integration (LAI 08, P0 Navigation and Adventure Entry
initiative, Trello sicxnDVb). Not owner-accepted, and no owner QA has been performed.

- **What:** after signing in, a parent returns to the page they asked for, including its query
  and hash, but only when that page is a safe path inside this app. Before this change, only the
  pathname survived, so a deep link such as `/adventures/x?returnTo=...` lost its return path.
  Nothing checked that the remembered value stayed in the app.
  - `react/src/features/auth/safeRedirect.ts` (new): `safeRememberedPath` and `afterSignInPath`.
    They deny by default. A value is accepted only if it:
    - is a path that starts with exactly one `/`;
    - has no `//` prefix, backslash, control character or whitespace;
    - is not an auth page (`/sign-in`, `/sign-up`, `/confirm`, `/forgot-password`), which would
      loop;
    - keeps a search or hash only when it starts with its own marker;
    - stays same-origin under the URL parser.
    Anything else goes to `/home`.
  - `SignInForm.tsx` and `RequireGuest.tsx` both use `afterSignInPath`, so they agree.
    `RequireParent` and `RequireAdmin` already remember the whole location and are unchanged.
- **Access is unchanged.** A remembered path decides only where to go, never who may see it.
  - The destination's own guard and Django authorize every request.
  - Another family's child is a 404 that reads as a missing child. This is already enforced on
    `main` (`apps/users/scoping.py`) and tested structurally: every real route must be
    public, parent-scoped or child-scoped.
  - The client shows "We could not find that child profile." with no data.
- **Shared rule:** the agreed design with LAI 04 is one primitive with two policies. LAI 04's
  `features/portal/destinations/safePath.ts` (`isSafeInAppPath`, on
  `fix/LAI-NAV-04-destination-routing`) is the single primitive. Once it reaches `main`, a
  follow-up makes `safeRememberedPath` delegate to it. Until then this branch stays independent,
  as the manager instructed.
- **No shared navigation file, Django or schema change.** `AppRoutes.tsx` and
  `useAdventureLaunch.ts` are untouched.
- **Tests (development checks, 2026-12-06):**
  - Vitest, through `scripts/dev/test_gate.py`: `safeRedirect.test.ts`,
    `RequireGuest.test.tsx`, `SignInForm.test.tsx` and `RequireAdmin.test.tsx`. 4 files, 51
    tests passed.
  - `npm run typecheck`: exit 0.
  - pytest on PostgreSQL 18 (slot 5468, `uv` python3.12 image), cross-family isolation evidence:
    `users/tests/test_tenant_isolation.py`, `progression/tests/test_child_state_api.py`,
    `quests/tests/test_quest_state_api.py` and `progression/tests/test_protected_world_changes.py`.
    96 passed.
- **Deferred to merge readiness:**
  - full lint, format, Vitest and pytest suites;
  - build;
  - LAI 05's browser acceptance against real local Django and React (matrix section 6:
    cross-family deep links, signed-out deep link round trip).
- **Open findings, not changed here:**
  1. The not-found and error states of `WelcomeHarbor.tsx` had no link back to the parent home.
     LAI 04 folded the proposed "Back to your family page" link into
     `fix/LAI-NAV-04-destination-routing` (a gated file), with tests for both states. This branch
     does not edit `WelcomeHarbor.tsx`.
  2. After a second 401, `api/client.ts` reports `unauthenticated` to the page. The page does not
     send the parent to sign in with the page remembered.
  3. Child sign-in (#119, ADR-075) is not on `main`. The same rule will be applied to the child
     guard in a follow-up after #119 merges.
