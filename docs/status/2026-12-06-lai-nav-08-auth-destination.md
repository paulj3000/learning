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
- **Shared rule (done 2026-12-07):** one primitive with two policies, as agreed with LAI 04.
  Once LAI 04's #296 reached `main`, the branch merged `main` (`aabbdaa0`), and
  `safeRememberedPath` now delegates to `isSafeInAppPath` in
  `features/portal/destinations/safePath.ts`. It rejects `//` anywhere and any path over 2048
  characters, and it keeps its own two rules: never an auth page, and a search or hash only with
  its marker.
- **No shared navigation file, Django or schema change.** `AppRoutes.tsx` and
  `useAdventureLaunch.ts` are untouched.
- **Session-expiry round trip (owner decision D-NAV-08-A, second commit):** before this, when
  Django refused the session mid-play, the page showed an error. Now the parent goes to sign in
  and comes back to the same URL.
  - `react/src/api/sessionExpiry.ts` (new) is one app-wide signal with no React or Cognito in it.
    It fires at most once per signed-in session and re-arms on the next sign-in, so ten refused
    requests produce one sign-out and nothing loops.
  - `api/client.ts` reports to it:
    - when Django still answers 401 after the forced token refresh;
    - when the token disappeared mid-session.
    It never reports a slow token read, a 403, a 404 or a 503. The report is the client's
    default, so all 19 places that create a client are covered, the 3D gameplay client
    (`playApi`) included, not only `djangoClient`. The web app calls Django only with the
    bearer token; the ADR-036 game cookie belongs to the game WebView, and no web code sends it.
  - `AuthContext.tsx` listens. If the parent is signed in and no recent sign-in verification
    (LAI-0209) is running, it signs out locally and sets `sessionExpired`. Only re-reading the
    session would not be enough: Django refused a token Cognito had just refreshed, so the local
    Cognito session still looks valid.
  - `RequireParent` then sends the parent to `/sign-in` with the whole location remembered.
    `SignInForm` says "You were signed out. Sign in again to go back to where you were."
    `afterSignInPath` (first commit) returns them to the same URL, and an unsafe stored path
    still falls back to `/home`.
  - Progress (LAI 06, checked against `main` `125d95dc`): nothing is lost or duplicated.
    - Every progress write is one transactional Django request, and a 401 wrote nothing.
    - Nothing is queued or batched. Re-entry resumes the same session, because sessions are
      unique per child and adventure or region.
    - Answers, rewards and ledger awards are idempotent.
  - Known minor gaps (LAI 06):
    - A pickup or character-met write refused with 401 shows as collected until re-entry. It is
      then collectable again and recorded once.
    - A sound preference changed within 500 ms of the expiry may not be saved. It is a
      preference, not progress.
    - The step answer being submitted when the session expired is answered again.
- **CI race fix (2026-12-08, `e1bf2f42`):** CI failed the round-trip test on `b8b8956c`. It was
  a real race, not only load: AuthContext's status ref lagged one render, so an expiry reported
  right after sign-in was ignored and the once-per-session signal was used up anyway. Fixes:
  - the ref changes together with the state;
  - a report that no listener acted on no longer uses up the signal.
  The regression test fails on the old code and passes now. Targeted Vitest: 15 files, 205
  passed. `npm run typecheck`: exit 0.
- **Tests (development checks, 2026-12-06):**
  - Vitest, through `scripts/dev/test_gate.py`:
    - First commit: `safeRedirect`, `RequireGuest`, `SignInForm` and `RequireAdmin`. 4 files,
      51 passed.
    - Second commit: `src/api/client.test.ts`, `src/api/sessionExpiry.test.ts` and all of
      `src/features/auth`, including the new `sessionExpiryRoundTrip.test.tsx`. 14 files, 150
      passed. This covers: expiry fires once (no loop), it re-arms after sign-in, the return
      lands on the same adventure URL with its query, and slow, 403, 404 and 503 answers are
      never reported.
  - Third change (shared primitive, after merging `main` `aabbdaa0`): `src/features/auth`,
    `src/features/portal/destinations`, `client.test.ts` and `sessionExpiry.test.ts`. 15 files,
    203 passed.
  - `npm run typecheck`: exit 0 on each commit, the last after merging `main`.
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
  2. Child sign-in (#119, ADR-075) is not on `main`. The same rule will be applied to the child
     guard in a follow-up after #119 merges.
