# GE-TIDY-01: live avatar id in the player-presentation test

- **Owner:** LAI-11 (Game Engine core)
- **Branch:** `test/GE-TIDY-01-live-avatar-id`, worktree `lai-11-ge-tidy-01`
- **Baseline:** main `66d91987`
- **Status:** Development Complete (draft PR); owner review pending

## Change

`game/src/camera/playerPresentation.test.ts` used `npc-harbor-master` as the example avatar asset
key. ASSET-LIC-09 (#419, OD-22) removes that model. The test now uses `npc-quill`, a live character.
`resolvePlayerAvatar` only trims and passes the key through, so behaviour and coverage are unchanged.
Requested by LAI-13 through the LAI 09–16 manager (Engine Completion Directive, 2026-12-13).

## Tests run

- `game`: `npx vitest run src/camera/playerPresentation.test.ts`: 8 passed.
