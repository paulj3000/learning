## OIE-00 Object Interaction Engine (2026-12-17, `feature/OIE-00-object-interaction-engine`, base `5f871cec`)

Development Complete. Opens pull request on `main`.

### What was built

Introduces the Object Interaction Engine (OIE-00), an opt-in engine capability
(`oie.interactable-registry`) that centralises focus detection, prompt rendering, and interaction
dispatch for all interactable 3D objects. ADR-094 reserved in `docs/DECISIONS.md`.

**New game engine files:**
- `game/src/interaction/interactableRegistry.ts` — `InteractableRegistryCapability`, `InteractableRegistryService`, focus system (simulation-phase), `InteractionType` taxonomy, `InteractionLifecycleState`, `InteractableSpec`, module-augmented presentation events (`InteractableFocused`, `InteractableUnfocused`, `InteractableActionRequested`, `InteractableActionResult`).
- `game/src/interaction/interactableRegistry.test.ts` — unit and integration tests.
- `game/src/interaction/index.ts` — re-exports.

**New React files:**
- `react/src/features/game-engine/interaction/InteractionPromptOverlay.tsx` — prompt UI: verb, label, `[E]` / "Tap" hint, locked state with reason, `aria-live="polite"`.
- `react/src/features/game-engine/interaction/InteractionPromptOverlay.module.css` — CSS Module with `prefers-reduced-motion` support.
- `react/src/features/game-engine/interaction/useInteractAction.ts` — E-key / touch dispatch hook; routes by `InteractionType` to `ChestsService`, `DoorsService`, `TriggersService`, `CarryService`, or `CollectiblesService`; calls `reportResult()`.
- `react/src/features/game-engine/interaction/InteractionPromptOverlay.test.tsx` — 8 tests.
- `react/src/features/game-engine/interaction/useInteractAction.test.ts` — 8 tests.
- `react/src/features/game-engine/interaction/index.ts` — re-exports.

**Modified engine components (backward-compatible, all guard with `?.`):**
- `game/src/components/chests.ts` — registers chests; syncs locked state on `unlock()`.
- `game/src/components/collectibles.ts` — registers non-collected collectibles; unregisters on collection.
- `game/src/components/doors.ts` — registers doors.
- `game/src/components/triggers.ts` — registers switches.
- `game/src/components/carry.ts` — registers AT_SPAWN objects; unregisters on `pickUp()`; re-registers on `sendHome()`.
- `game/src/components/registerGameplayComponents.ts` — adds `interactableRegistryCapability` in alphabetical sort position (between `hazardsCapability` and `jumpChallengesCapability`).
- `game/src/components/registration.test.ts` — adds to `LEGACY_ORDER`.
- `game/src/index.ts` — exports `./interaction`.
- `game/package.json` — adds `"./interaction"` export.

**Documentation:**
- `docs/DECISIONS.md` — ADR-094 Reserved row + decision text; "Next free" updated to 095.
- `docs/interaction/OIE-00-object-interaction-engine.md` — architecture audit and design.
- `docs/interaction/migration-matrix.md` — realm adoption matrix.
- `docs/interaction/ticket-manifest.md` — OIE-00 through OIE-28.
- `docs/interaction/qpe-integration-contract.md` — QPE cross-engine contract.
- `docs/interaction/nbde-integration-contract.md` — NBDE cross-engine contract.
- `docs/interaction/lwe-integration-contract.md` — LWE cross-engine contract.

### Tests

Tests are written and ready for CI. Local `vitest` / `tsc` not installed in this environment;
typecheck and test run deferred to CI merge-readiness gate per `docs/TESTING_STRATEGY.md`.

**Deferred to merge readiness:** full test suites, `npm run typecheck`, lint/format gates, build,
browser/WebGL checks, Playwright E2E (OIE-28).

### Security

- No child profile data, quest answers, or correctness verdicts pass through OIE events.
- Registry entries hold only spatial and label metadata authored in area config.
- All progression claims flow through the existing Django-graded claim channel.
- `InteractableActionResult` is a presentation event only; it drives UI, not scoring.

### Remaining gates

- Owner acceptance (separate gate).
- Integration and merge (owner approval required, per CLAUDE.md and integration-policy).
- Realm adoption tickets OIE-05 through OIE-11 (follow-on, Tier 1 priority).
- Cross-engine contract tickets OIE-12 to OIE-14 depend on QPE-00, NBDE-00, LWE-00.
