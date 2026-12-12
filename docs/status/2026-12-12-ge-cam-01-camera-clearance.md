## GE-CAM-01 camera clearance (2026-12-12, `feature/GE-CAM-01-camera-clearance`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Trello: https://trello.com/c/fEbpfYF5. Parent ENG-V1-00. From LAI-11's engine audit (queue item 4,
camera obstruction and clipping first). The planned shared-engine change was recorded on the card
before editing.

- **Gap closed.** The engine's camera rig already ran a final safety pass
  (`keepCameraOutOfColliders`). The live location runtime, which every island-map location uses,
  did not: it had only the one-ray `colliderObstruction`, so at a corner, a thin post beside the
  boom or after the ground clamp the camera could end inside a box or clip it with the near plane.
- **Engine (`game/src/camera/playerCamera.ts`), additive:**
  - `PlayerCameraOptions.clearance?: CameraClearance`, the last step of a third-person frame
    while `collisionEnabled`. It pulls in at once, and the stored distance shrinks only when the
    camera really moved, so `avatarVisible` and the ease back out stay truthful. No option means
    the old behaviour.
  - `colliderClearance(colliders, ignored?, radius = CAMERA_CLEARANCE_RADIUS)` for `Box3` lists,
    with the rig's rules (boundary boxes and a box the follow point is inside never count).
    Allocates nothing per frame; a clear camera costs one pass over the colliders.
  - `cameraRig.ts` is unchanged.
- **Runtime (`createLocationEngine.ts`):** one line passes
  `clearance: colliderClearance(colliders, boundaryBoxes)`.
- **Docs:** `docs/engineering/game-engine/raised-solid-clearance.md`, camera row.
- **Tests (by path, local, Node 26 with `NODE_OPTIONS=--no-webstorage`, see the CI PR #352 note):**
  - new `game/src/camera/playerCameraClearance.test.ts`, 12 tests: the defect reproduced without
    clearance; the camera pulled clear along the boom, at once; clear for 120 frames; eases back
    out; boundaries and a box containing the follow point are ignored; not called in first-person or
    with collision off; distance kept when the camera is not moved; the helper's own cases.
  - full engine suite: 75 files, 976 passed.
  - React: `island-map/three/runtime` (all location parity and third-person tests),
    `extensions/regionPlay`, `test/engineBoundary`, `region-play/treasureCoveView`: 142 files,
    1669 passed.
  - `npm run typecheck` (engine and React) passes; Prettier and oxlint pass on the changed files.
- **Deferred to merge readiness:** browser and visual checks of the camera in a real location.
- **Coordination:** shared camera option and one shared runtime line; reported to the LAI 09 to 16
  manager. No dependency, no AWS.
