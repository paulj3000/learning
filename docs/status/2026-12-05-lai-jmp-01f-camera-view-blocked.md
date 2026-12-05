# LAI-JMP-01f: camera view through ChildGameplaySettings (BLOCKED)

Date: 2026-12-05. Agent: LAI-11. Branch: `feature/lai-11-game-engine-mechanics` (at `main`,
`21569647`). Retry of LAI-JMP-01e (interrupted; WIP reference `906d03b9`).

## Status: BLOCKED, no code changed

Scope item 3 requires a write for "the authenticated child session of that same child", allowed
for `camera_view` only and denied by default, and acceptance requires tests that prove the child
may write and that parents are denied. That credential does not exist on this branch:

- The ADR-075 child session (`ChildPlaySession`, `ChildSessionAuthentication`,
  `ChildSessionGrant`, `IsChildSession` and the `CHILD_SESSION_ROUTES` allowlist in
  `lai/apps/users/child_session.py`) exists only on the unmerged branches
  `origin/feature/family-child-authentication` and `origin/feature/family-auth-isolation-increment`
  (for example `35e684a7`, `cda004d8`). `main` has no child-session authenticator; ADR-075 is still
  `Reserved` in `docs/DECISIONS.md`. The docstring of
  `lai/apps/game_sessions/gameplay_settings.py` refers to the allowlist in anticipation.
- Even with that code merged, enabling the route means adding an entry to `CHILD_SESSION_ROUTES`
  (and its pinned test) in `lai/apps/users`, which is outside this ticket's allowed paths.
- The only child-bound credential on `main` is the game runtime cookie (`GameRuntimeGrant`,
  ADR-036): it is issued to the parent's launch and scoped to one child and one region. Treating it
  as "the child session" would be an architecture decision, not this ticket's to make. The React web
  3D world calls the API with the parent's bearer token, which the acceptance says must be denied.

Doing items 1, 2, 4 and 5 without item 3 would leave a stored field nobody can write from play,
and a React save path with no endpoint, so they were not started.

## To unblock (owner or integrator choice)

1. Merge the ADR-075 child-session work to `main` first, then re-run this ticket with
   `lai/apps/users/child_session.py` and `lai/apps/users/tests/test_child_session_routes.py`
   added to the allowed paths (one allowlist entry: `children/<id>/gameplay-settings/camera-view/`
   with `PATCH` and `GET`); or
2. Decide that the game runtime grant (own child, any region) may write `camera_view`, recorded in
   the ADR-077 amendment, and re-issue the ticket on that basis; or
3. Decide that the child's own parent bearer may write `camera_view` from the web 3D world (this
   contradicts the "parents denied" acceptance line, so it needs the owner).

## Planned implementation once unblocked (for the next attempt)

- `CameraView` TextChoices (`first-person`, `third-person`, the engine's `CameraMode`) and a
  nullable `camera_view` on `ChildGameplaySettings`, with migration `0011` and a check constraint
  on known values; docstring as in `906d03b9`.
- `cameraView` added to the region bootstrap next to `platforming` (read through
  `settings_for`), and to the parent GET payload read-only; the parent PATCH stays unchanged and
  still rejects unknown fields.
- A separate view accepting `{"cameraView": "first-person" | "third-person" | null}` only;
  everything else is 400 and nothing is saved; deny-by-default permission that admits only the
  agreed credential for its own child (others are 404, anonymous 401).
- React: `ThreeLocationWorldView.tsx` prefers the bootstrap value, falls back to
  `loadCameraPreference`, writes both on change, and keeps local storage when the request fails.
- ADR-077 amendment note recording the owner decision of 2026-12-05.

## Tests

None run: no code was changed.
