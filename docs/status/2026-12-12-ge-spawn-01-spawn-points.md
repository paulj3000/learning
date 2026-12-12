## GE-SPAWN-01 engine spawn points (2026-12-12, `feature/GE-SPAWN-01-spawn-points`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Trello: https://trello.com/c/aGAvu7Y3. Parent ENG-V1-00. LAI-11 engine audit, queue item 4, step 3 of
3. The planned shared-engine change was recorded on the card before editing. Step 2 (the location
runtime's controller on the physics provider) is a plan awaiting coordination:
https://trello.com/c/9Yk90Iol (GE-PHYS-01).

- **Gap closed.** The engine host started the child from a raw `startPosition`: no named spawn
  points, no spawn event, no way to put the child back at a spawn. Recovery already existed (latest
  checkpoint, else the last safe ground) and is unchanged.
- **New opt-in capability `gameplay.spawn`** (`game/src/components/spawn.ts`): `points` (`id`,
  `position`, `yaw` in the controller's convention, optional child-facing `label`; at most 32) and
  `defaultId` (required and must exist when there are points). `SpawnService.resolve(id?)` gives the
  named point, else the default; inert (null) with no points, so the capability validates at its
  defaults.
- **New gameplay presentation event** `PlayerSpawned { spawnId, reason: 'START' | 'RESPAWN' }`,
  declared by module augmentation in `spawn.ts` (engine-only, outside the island-map parity test).
- **Engine host (`game/src/engine/standardEngine.ts`), additive:** option `startSpawnId`; with
  points and no `startPosition`, the child starts at the resolved spawn with its yaw (`startYaw`
  still wins), and one `PlayerSpawned START` is emitted on the first step (hosts subscribe after the
  handle exists). `handle.respawn(spawnId?)` teleports, stops the child, resets the camera rig, emits
  `PlayerSpawned RESPAWN`, and returns false with no points. Without the capability nothing changes.
- **Wiring** (sorted registration spots): `components/index.ts`, `layout.ts`,
  `registerGameplayComponents.ts`, `registration.test.ts`. **Docs:** `public-contracts.md`.
- **Tests (by path, local, Node 26 with `NODE_OPTIONS=--no-webstorage` until #368 lands):**
  `components/spawn.test.ts` (6), `engine/spawn.engine.test.ts` (6), `registration.test.ts`,
  `standardEngine.test.ts` (defaults resolve for every capability); full engine suite 76 files,
  976 passed; engine `tsc` clean; Prettier and oxlint pass.
- **Not in this ticket:** the React runtime's `resolveSpawnCheckpoint` is unchanged (adoption is
  LAI-14's).
