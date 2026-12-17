# OIE-00 Standalone Acceptance Matrix

**Branch:** `feature/OIE-00-object-interaction-engine`
**Date:** 2026-12-17
**Status:** Development Complete — awaiting CI verification and owner acceptance

This matrix maps the 24 acceptance requirements from the OIE-00 specification to the
implementation evidence.

| # | Requirement | Evidence | Status |
|---|---|---|---|
| 1 | `InteractableRegistryCapability` with ID `'oie.interactable-registry'` exists and can be installed in a game runtime | `game/src/interaction/interactableRegistry.ts`: `interactableRegistryCapability.id === 'oie.interactable-registry'` | Implemented |
| 2 | `InteractableRegistryService` token is exported from `@lai/game-engine` | `game/src/interaction/index.ts` → `game/src/index.ts` → `game/package.json` `"./interaction"` export | Implemented |
| 3 | `InteractionType` covers all 17 required object types | `interactableRegistry.ts` line: `type InteractionType = 'CHEST' | 'COLLECTIBLE' | ... | 'GENERIC'` (17 variants) | Implemented |
| 4 | `InteractableSpec` has all required fields: id, type, position, focusRadius, verb, label, questRef, educationalRef, locked, lockedReasonKey | `interactableRegistry.ts` `InteractableSpec` interface | Implemented |
| 5 | `InteractionLifecycleState` has all 6 states: AVAILABLE, FOCUSED, INTERACTING, COMPLETED, CANCELLED, FAILED | `interactableRegistry.ts` `InteractionLifecycleState` type | Implemented |
| 6 | Focus system emits `InteractableFocused` when nearest object enters focus radius | `interactableRegistry.test.ts`: "focuses nearest interactable" test; simulation-phase system in capability | Implemented |
| 7 | Focus system emits `InteractableUnfocused` when player moves out of radius | `interactableRegistry.test.ts`: "unfocuses when player moves away" test | Implemented |
| 8 | `findNearest()` returns null when no objects within radius | `interactableRegistry.test.ts`: "findNearest returns null when nothing in range" test | Implemented |
| 9 | Locked objects can be focused; `InteractionPromptOverlay` shows lock icon and reason when locked | `InteractionPromptOverlay.tsx`: locked state branch; `InteractionPromptOverlay.test.tsx`: "shows locked state" test | Implemented |
| 10 | `useInteractAction` dispatches E-key to `ChestsService.requestOpen` for CHEST type | `useInteractAction.ts`; `useInteractAction.test.ts`: "dispatches to ChestsService for CHEST" test | Implemented |
| 11 | `useInteractAction` dispatches E-key to `DoorsService.requestOpen` for DOOR type | `useInteractAction.ts`; `useInteractAction.test.ts`: "dispatches to DoorsService for DOOR" test | Implemented |
| 12 | `useInteractAction` dispatches E-key to `TriggersService.toggle` for SWITCH/LEVER/BUTTON/VALVE types | `useInteractAction.ts`; `useInteractAction.test.ts`: "dispatches toggle to TriggersService for SWITCH" test | Implemented |
| 13 | `useInteractAction` dispatches E-key to `CarryService.pickUp` for CARRIABLE type | `useInteractAction.ts`: CARRIABLE → `CarryService.pickUp` | Implemented |
| 14 | `useInteractAction` returns `SERVICE_UNAVAILABLE` when required service is not provided | `useInteractAction.ts`; `useInteractAction.test.ts`: "returns SERVICE_UNAVAILABLE when service missing" test | Implemented |
| 15 | `useInteractAction` calls `reportResult()` after interaction | `useInteractAction.ts`; `useInteractAction.test.ts`: "reports result to registry" test | Implemented |
| 16 | Chests auto-register when OIE is installed; existing chest tests still pass without OIE | `chests.ts`: `oie?.register(...)` guard; `interactableRegistry.test.ts`: "chests auto-register when OIE installed first" and "chests work without OIE" tests | Implemented |
| 17 | Collectibles auto-register at install and auto-unregister on collection | `collectibles.ts`: `oie?.register(...)` and `oie?.unregister(...)` guards; `interactableRegistry.test.ts`: "collectibles auto-register and unregister on collection" test | Implemented |
| 18 | Doors auto-register when OIE is installed | `doors.ts`: `oie?.register(...)` guard; `interactableRegistry.test.ts`: "doors auto-register" test | Implemented |
| 19 | Switches auto-register when OIE is installed | `triggers.ts`: `oie?.register(...)` guard | Implemented |
| 20 | Carriable objects register at AT_SPAWN; unregister on `pickUp`; re-register on `sendHome` | `carry.ts`: registration on install, `oie?.unregister` in `pickUp`, `oie?.register` in `sendHome` | Implemented |
| 21 | `interactableRegistryCapability` appears in `GAMEPLAY_CAPABILITIES` in alphabetical order | `registerGameplayComponents.ts`: between `hazardsCapability` and `jumpChallengesCapability`; `registration.test.ts` enforces sort | Implemented |
| 22 | `InteractionPromptOverlay` uses `aria-live="polite"` and `role="status"` | `InteractionPromptOverlay.tsx`: accessibility attributes | Implemented |
| 23 | ADR-094 is reserved in `docs/DECISIONS.md` with correct title and status | `docs/DECISIONS.md`: ADR-094 row and decision text section | Implemented |
| 24 | No child profile data, quest answers, or correctness verdicts are present in OIE event payloads | `interactableRegistry.ts`: event payloads contain only `InteractableSpec` (authored config) and result strings; no child ids, free text, or answer fields | Implemented |

## Owner QA checklist

- [ ] OIE capability can be installed in a test adventure alongside chests, collectibles, doors, switches, and carry.
- [ ] Focused prompt appears with correct verb and label when player approaches a registered object.
- [ ] Locked prompt shows lock icon and does not trigger interaction on E-key.
- [ ] E-key / tap triggers correct service and prompt disappears on success.
- [ ] `InteractableActionResult` event is emitted with the correct `lifecycleState`.
- [ ] Removing `interactableRegistryCapability` from an adventure leaves all existing behaviour unchanged.
- [ ] Screen reader announces prompt appearance (manual test with VoiceOver / NVDA).
- [ ] `prefers-reduced-motion` suppresses the fade-in animation.
- [ ] Touch mode shows "Tap" hint, not "[E]".
