# LAI-CORE-T139 P0 hotfix: backing into a solid no longer raises the camera (2026-12-20)

Branch `fix/T139-camera-wall-rise`, base `origin/main` `c2c3b5dc`. Draft PR, not merged. Owner directive 2026-12-20.

**Defect.** Walking backward into a solid object made the third-person view rise and look downward.

**Root cause.** `PlayerCameraController` (`game/src/camera/playerCamera.ts`) had a "boom lift": when a wall behind the child left under 3 m of room it eased the camera pitch down to -1.45 rad to look over the wall, so the view rose and tilted. The player's movement was correct: the controller stops at the collider and the feet never leave the ground (new tests assert both).

**Fix, centrally in the shared engine** (every realm and adventure): the camera pitch is the child's own pitch on every frame. A wall or ceiling only shortens the boom. Kept: the camera is never inside a collider, the clearance pull-in, world-edge walls ignored, the avatar hides when the camera is pressed to the child (under `AVATAR_HIDE_DISTANCE`), jumping, platforming, walk/run/sprint and existing collisions. Removed: the `BOOM_LIFT_*` constants and lift state.

**Trade-off to know about.** Flush against a tall wall the camera sits at the child's shoulder, so the avatar is hidden there instead of the view being raised over the wall. That is the existing hide rule; it is what "only shortens its distance" means.

**Tests (by path).**
- New `game/src/camera/playerCameraSolidContact.test.ts`: backward, forward, sideways and diagonal (corner) into solids at pitches -0.25, 0, 0.3 and -0.9; the child stops at the boundary and stays on the ground; the pitch and yaw never change; the camera never rises above the child's view line and is never inside a collider. 53 tests. Against the old camera 18 fail; with a lift re-added as a mutant 14 fail.
- Updated to the new contract: `cameraRig.test.ts`, React `avatarSync.test.ts` (lift tests replaced) and `runtime/avatarSync.engine.test.ts`.
- Ran: `game` `npx vitest run src/camera src/movement` 346 passed; React avatarSync, runtime/locations, game-engine, extensions/regionPlay: 58 files, 631 passed; `tsc` for game and `react` app config clean; prettier clean on the changed files.
- Not run: browser, Playwright, full suites, lint of the whole repo.

**Docs.** `docs/PLAYER_AVATAR_AND_CAMERA.md`, `docs/DECISIONS.md` (ADR note 5 marked superseded), `docs/engine/TREASURE_RUSH_ENGINE_HANDOFF.md`, `docs/engineering/game-engine/camera-assist.md`.

**Owner QA still needed (not done by an agent):** walk backward, forward, sideways and diagonally into walls, fences and props in Treasure Cove, the castle and Firepeak, on desktop and touch, with the camera at several pitches.
