# CAE-02: Character runtime (LAI-10)

- **Status:** Development Complete for the runtime pieces listed below. **Not Ready for Owner QA.**
  Reasons are under "Open before Owner QA".
- **Branch / worktree:** `feature/CAE-02-character-runtime`, `../lai-10-cae`. PR #570 into
  `feature/CAE-00-character-avatar-engine`. Baseline `f9c676b9`.
- **Contracts:** cae.v0 rev 2 plus section 16 (LAI-09, `feature/CAE-01-character-infrastructure`).
  No contract was changed by this branch.
- **Flag:** `VITE_LAI_CAE_ENABLED=true` in the browser (mirror of the server's `LAI_CAE_ENABLED`).
  Default off. Off means the NPC and player code paths run as before.

## What was built

| Piece | File |
|---|---|
| One character: copy-on-write materials, sockets, skinned parts bound to own bones, budget, one disposal | `react/src/features/npc-manager/engine/characterInstance.ts` |
| LAI-Humanoid-v1 check (17 joints, ancestry, 60 joints, skin) and clip check (no root motion, no scale, no unknown joint) | `engine/rigCompatibility.ts` |
| Shared animation library by rig id; retargeting only by declared joint map; cached copies | `engine/animationLibrary.ts` |
| The single builder for NPCs and the player; accessory extras on canonical sockets | `engine/npcCharacter.ts` |
| Server rig answer to runtime input (socket offsets in degrees, joint map) | `engine/rigSpecAdapter.ts` |
| NPC runtime option `character`; player avatar option `character`, `wear`, `remove`, `character()` | `engine/createNpcRuntime.ts`, `island-map/three/playerAvatar.ts` |
| The one place realms read the flag | `npc-manager/api/caeConfig.ts` |
| Engine sockets gain `feet`, `hand.left` to `hand_left` adapter (N4) | `game/src/character/avatar.ts` |
| Two original reference humanoids and their generator | `react/src/test/fixtures/models/cae/`, `scripts/generate-cae-reference-humanoids.ts` |
| Browser probe (developer tool, not in any build) | `react/cae-probe/` |

## Requirement by requirement

1. **Slots, extras, accessories, library, rig validation:** done as above. Appearance slots in the
   runtime are the five skinned slots (`hair face top pants shoes`) plus the five sockets. The
   `skin tone` slots are material colours (`setColor`); `hat backpack accessory held` are sockets.
   Texture swap is `setMap` (caller owns the texture). NPC `extras`: only role `ACCESSORY` is
   attached; `TEXTURE`, `PORTRAIT` and `AUDIO` extras are not (no asset-kind rule exists for them).
2. **NPC and player both go through `buildCharacter`:** done behind the flag. The **legacy manifest
   NPCs, collectibles and props in `createLocationEngine` are not migrated** (they still clone and
   run their own mixer). A source-scanning test names them as the one exception.
3. **Backward compatibility:** flag off keeps the old paths (code not touched on that branch). Full
   React suite and game suite pass. Browser smoke passes with the flag off and on. Acceptance
   NPC suites: see results.
4. **Independent instances on one source rig:** tested (animation state, pose, accessories) in unit
   tests and in the browser (Bo waves while Ada idles).
5. **Leaks and shared resources:** see browser numbers. Source geometry and materials are never
   disposed by the engine (counted by `dispose` listeners).
6. **Fallbacks:** incompatible rig keeps the model's own clips and reports `rig_incompatible`; a
   failed or unknown-socket extra is skipped; a missing model keeps the placeholder; a clip that
   does not fit is left out so the animator falls back to idle then procedural motion.
7. **Centralized:** `characterCentralization.test.ts` pins who may create animators, mixers, NPC
   runtimes and player avatars.
8. **Browser measurements:** below.
9. **Two distinct, licensed humanoids on one rig and one library:** original generated fixtures,
   see `CAE-02-reference-humanoids.md`. Licence question is owner decision D1.
10. **Finn:** pinned by test: a per-joint map with arbitrary joint names works with no engine change.
    **No Finn acceptance is claimed**; no Finn asset exists yet.

## Browser measurements (real WebGL, headless Chromium)

Renderer: ANGLE on **SwiftShader (software rasteriser, no GPU)**. Draw calls, triangles,
geometries and textures are exact and hardware independent. **Frame times are CPU time of
update + render under software GL and are not a GPU frame rate.**

| Characters in view | Draw calls | Triangles | Mean ms | p95 ms |
|---|---|---|---|---|
| 2 (+ a hat on 1) | 13 | 516 | 0.10 | 0.2 |
| 8 (the N5 limit) | 51 | 2052 | 0.42 | 0.7 |
| 24 | 152 | 6144 | 0.96 | 1.8 |

- About 6.4 draw calls and 257 triangles per character, against N5's 12 and 30,000.
- `renderer.info.memory.textures` rises by 6 per character: those are bone textures (one per skinned
  primitive), not image textures. The fixtures have **no image textures**, so the 8 MB texture
  budget and 2048 px side were **not exercised**. N5 stays advisory.
- Leak cycle: 200 rounds of build, recolour 4 materials, wear 5 accessories (replacing), dispose,
  then 40 realm transitions through the NPC runtime. Geometries 15 to 15, textures 1 to 1,
  source geometry/material disposals 0, source still renders. Three more identical rounds: heap
  22.65, 22.57, 22.62 MB after forced GC (flat). Two earlier runs showed growth; both were bugs in
  the probe itself (a stub `release` and an undisposed probe clone), fixed, and the engine path
  was clean in both.
- Reduced motion: a clip-less model moves 0.0145 m normally and 0 when reduced.
- Fallbacks in browser: a missing model stays a placeholder (`npc.load_failed:model_unavailable`
  then `npc.loaded`); a non-humanoid model still shows, with `rig_incompatible`.
- Screenshot: Ada (hat) and Bo (waving with Ada's clip). Re-create with
  `node react/cae-probe/run.mjs <outDir>` (needs Chromium and WebGL).

## Checks actually run

| Check | Result |
|---|---|
| `react` full vitest (746 files) | 8521 passed |
| `game` vitest (98 files) | 1286 passed |
| `tsc -b` (react), `tsc` game, `tsc -p scripts` | clean |
| `oxlint` (repo lint) | 0 errors; warnings are pre-existing, none in new files |
| `prettier --check` on every file this branch changes | clean. The repo as a whole has 24 unformatted `game/` files that this branch does not touch |
| `vite build`, flag off and `VITE_LAI_CAE_ENABLED=true` | both built |
| Playwright `e2e` (smoke) | 7 passed, 11 skipped (Firepeak needs a backend), flag off and on |
| Acceptance `npc-2`, `npc-3`, `npc-4` (desktop), flag **on**, disposable Django on `lai_e2e_lai10` | 16 passed, 2 failed, 2 did not run |
| The 2 failures with flag **off** | fail the same way: not caused by the engine. Not checked against a pristine baseline checkout |
| Server rig validator on both humanoids | pass |

Failing specs: `npc-2-treasure.spec.ts:345` (legacy Pip placeholder: entity reported visible) and
`npc-3-castle.spec.ts:172` (the dialogue button "Yes, I will help!" never appears).

**Not run:** Django/pytest (no backend change here), the other acceptance suites, tablet project,
a real GPU, a real texture, the live rig registry and asset upload path.

## Open before Owner QA

1. **No in-app gameplay run with a CAE-published rig.** LAI-09's registry and `libraryRef` clips are
   not served to the client yet, so with the flag on, characters use their own clips and the
   library is empty in the app. The library is proven in unit tests and the probe, not in a
   playthrough.
2. **Legacy manifest NPCs are not migrated** (see 2 above). Decision D3.
3. The two NPC acceptance failures above need an owner (NBDE or QA) to confirm they are
   pre-existing.
4. `sit climb swim pickup` live only in `characters.vocabulary.ANIMATION_STATES` (18). The client
   library is keyed on the 13 NPC states. A mirror of the 18 in `game/src/character` with its own
   mirror test is still to do.
5. Perf was measured with software GL and untextured fixtures.
6. Wiring `rigSpecAdapter` to `appearance.rig` (socket offsets, joint map, `libraryRef` clip file)
   needs the API response in the client, which is LAI-11's data layer.

## Follow-ups from this audit

Cloned skeletons of the player's legacy path are not disposed (bone textures leak per avatar swap
with the flag off). Left unchanged to keep flag-off behaviour identical; the flag-on path disposes
them.


## Flag retirement (recorded 2026-12-20, LAI-14 review of 399a62ad)

When `VITE_LAI_CAE_ENABLED` is retired (it is off by default, owner decision 12), these flag-off paths are removed in the same change:
- the legacy manifest-NPC branch in `createLocationEngine.ts` (`loopIdle` and the per-NPC `AnimationMixer` for humanoids; props and collectibles keep theirs);
- the `createNpcAnimator` fallback in `createNpcRuntime.ts` (`newAnimator`) and the flag-off path in `playerAvatar.ts`;
- the named exception for `createLocationEngine.ts` and `playerAvatar.ts` in `characterCentralization.test.ts`.

## Evidence status

`cae-shared-rig.spec.ts` is a staged client test (model files and the area answer rewritten at the network edge); it is not gameplay evidence. Required before integration: one real-server run, after the owner confirms the seeded assets' licences, in the four realms with the flag on and off, showing a realm NPC drawn on the published rig with the shared library.
