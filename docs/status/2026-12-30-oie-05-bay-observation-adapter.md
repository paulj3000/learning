# OIE-05: Pirate Builder Bay, observation-only adapter (A2)

- **Agent:** LAI-11. **Date:** 2026-12-30. **Card:** #543 (OIE-05). Related: ADR-094, #632 (DS9
  adoption audit), runbook PR #639.
- **Status:** Development evidence, partial. Not Complete, not owner accepted, not merged.
- **Decision (manager, relaying the owner's directive):** adopt OIE in an existing realm without
  changing working functionality. Option A2: observation only, flag off by default, byte-identical
  when off, no replacement of the working HUD prompt. Option A1 (an OIE overlay replacing the HUD
  prompt) was rejected.

## What this PR adds

- `VITE_LAI_OIE_ENABLED` reader (`oieConfig.ts`): exact string `true` only, off by default, like
  `VITE_LAI_CAE_ENABLED`. Rollback: unset and rebuild the client. No saved state depends on it.
- `manifestInteractables.ts`: `manifestInteractableSpecs(manifest)` describes every NPC, prop and
  collectible the scene can focus as an OIE `InteractableSpec`, with the **same label and action word**
  as the scene's own `focusPrompt`. Pure; reads the manifest only.
- Tests: the flag (off unless exactly "true"); every focusable entity is described once; label and
  verb equal the scene prompt; only authored words, no em dash; the manifest is not changed.

## What it does not do (honest scope)

- **Nothing is wired into the scene yet.** The bay has no engine runtime (no `engineBridge`), so there is
  no registry to register into. Registering needs the engine bridge to host
  `oie.interactableRegistry` for the bay and a hook to hand it these specs. That touches the shared
  `engineBridge.ts` and the bay's extension list, so it needs a separate approval. Until then the flag
  has no effect on any scene, which is also why it is byte-identical on and off.
- **No visible change.** The scene's raycast focus, `WorldHud` prompt and `engine.interact()` stay the
  only thing a child sees and presses (Sprouts' tap and big button included).
- **Focus is not the same rule.** The scene focuses the entity aimed at (a raycast through the
  reticle); the registry focuses the nearest one within a radius. Labels and verbs match; which entity is
  focused at a given moment may not. Any overlay that replaced the HUD prompt must settle that first.
- **Deferred (C for this part):** replacing the HUD prompt with the OIE overlay, the chest demo
  (OIE-18 #556), the door demo (OIE-19 #557, needs OIE-12 and LAI-12's quest events) and the Playwright
  spec (OIE-28 #566, written later, not run by me). Revisit when OIE-12 quest events or the
  OIE-15..17 admin loader need the registry.

## Flag inventory row (for the DS9 flag runbook, PR #639)

| Flag | Default | Gates | Kill switch | Tested by |
|---|---|---|---|---|
| `VITE_LAI_OIE_ENABLED` | off (only `true` enables) | mirroring a scene's interactions into the OIE registry (nothing wired yet) | unset and rebuild the client | `manifestInteractables.test.ts` |

## Tests run (by path, no browser)

`src/features/game-engine/interaction`: 22 passed (the 8 prompt and 8 action tests already there plus
the new ones). `tsc -p tsconfig.app.json --noEmit` clean. Not run: browser, Playwright, device.

## Review follow-up (LAI-14, head 55408b2e): the collectibles loop

The bay manifest has no collectibles today (`collectibles: []`), so the original tests never ran the
collectibles loop and a mutant survived. Added tests over a manifest that has two collectibles. Each
mutation of `manifestInteractables.ts` below was applied alone, the file run, and the source restored:

| Mutant | Result |
|---|---|
| collectibles loop removed | 2 failed |
| collectibles typed `GENERIC` instead of `COLLECTIBLE` | 2 failed |
| collectible position replaced by 0,0 | 1 failed |

Tests now: 7 in the file (the flag, bay specs, plus the two collectible tests). `tsc` clean.
