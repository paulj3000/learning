## LAI-11 LAI-JMP-01d camera-view preference sync: reconciliation (2026-12-05, `feature/lai-11-game-engine-mechanics`)

Status: BLOCKED. Nothing implemented; this file records the reconciliation against `main`
(`21569647`) only. Not Development Complete, not merged, not owner-accepted (Trello
LAI-JMP-01d #133, follow-up to LAI-JMP-01a).

- **Already on `main`:** a per-child gameplay settings store exists. `ChildGameplaySettings`
  (`lai/apps/game_sessions/models.py`, TR2-06, ADR-077 Proposed, migration `0010`) holds
  `platforming` and `easiest_allowed`, one row per child, served by
  `GET|PATCH /api/v1/children/<child_id>/gameplay-settings/`
  (`lai/apps/game_sessions/gameplay_settings.py`) and read into the region bootstrap through
  `platforming_payload`. The ticket's first scope item ("decide where gameplay preferences live")
  is therefore largely answered: per ADR-033 the camera view extends this model rather than adding
  a second store.
- **Still missing (the whole acceptance criterion):**
  1. A `camera_view` field (`first-person` / `third-person`, nullable for "location default") on
     `ChildGameplaySettings`, plus a reviewed migration (`0011`) per the Django migration roadmap
     gates. Path: `lai/apps/game_sessions/`.
  2. A child-writable route or play-API action. The existing gameplay settings route is
     parent-only by design (child sessions and the game runtime get 401), but the camera view is
     chosen by the child in-game. Letting a child session write one field is an authorization
     change to a parent-owned model. Path: `lai/apps/game_sessions/` (and the child-session route
     allowlist, ADR-075).
  3. Exposing the saved value in the play bootstrap, and React wiring: hydrate from the server,
     fall back to `game/src/camera/cameraPreference.ts` browser storage offline, save on change.
     The only consumer is
     `react/src/features/island-map/three/runtime/ThreeLocationWorldView.tsx` (lines 307, 321).
- **Why blocked:**
  - **Paths:** items 1 to 3 touch `lai/apps/game_sessions/` and
    `react/src/features/island-map/`, neither of which is approved for this assignment
    (approved: `game/src/camera`, `react/src/features/player-avatar`, `lai/apps/users`, `docs`).
    A new model in `lai/apps/users` would be a second child-preference store, which ADR-033
    forbids. An engine-only sync adapter in `game/src/camera` would have no caller and no server,
    so it was not written.
  - **Decision:** someone must decide whether a child session may write `camera_view` on the
    parent-owned `ChildGameplaySettings`, or whether only the parent sets it. This touches ADR-077
    (Proposed) and ADR-075, so it needs an owner decision or an ADR amendment before code.
- **To unblock:** approve `lai/apps/game_sessions/` and
  `react/src/features/island-map/three/runtime/` for this ticket, and decide who may write the
  camera view. Then: field and migration with a constraint test; deny-by-default tests (no token
  401, another family's child 404, the child can write only `camera_view` and only for their own
  profile); bootstrap exposure; React hydrate and fallback tests; update
  `docs/PLAYER_AVATAR_AND_CAMERA.md` ("The preference is per browser") and ADR-077's text.
- **Child safety:** the planned design stores one enum value per child and nothing else; no
  name, free text or identifier beyond the existing child foreign key.
- **Tests:** none run; no code changed.
