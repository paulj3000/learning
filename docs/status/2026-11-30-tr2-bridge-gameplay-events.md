## LAI-04 TR2: the engine bridge forwards gameplay presentation events (#134; 2026-11-30, `feature/TR2-bridge-forward-gameplay-events`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #181), not owner-accepted. Found in the ER-01 to
ER-09 completion audit; `CollectiblePickedUp` requested by LAI 01 for Crocodile Creek doubloons.

- **Gap closed:** on region play the host never heard of a break (ER-02), a roller's warning
  (ER-03), an ability (ER-04), a water entry (ER-09) or an engine collectible pickup, because the
  bridge forwarded only `EnginePresentationEventMap` events.
- **What it adds:**
  - `FORWARDED_GAMEPLAY_EVENTS` in the bridge: BreakableBroken, RollerTelegraphed, RollerStarted,
    RollerEnded, AbilityGained, AbilityEnded and PlayerEnteredWater, forwarded unchanged and
    declared in `WorldEngineEventMap` with equal payloads (type-checked parity).
  - An engine collectible's `CollectiblePickedUp { collectibleId }` arrives as the host's
    `CollectiblePickedUp { entityId }`. No shipped Area has engine collectibles on the bridge.
  - Engine fix (ER-03): a roll with `restSeconds: 0` now ends with `RollerEnded` before the next
    warning (it was skipped, so a view could leave the log on screen).
  - Docs: `public-contracts.md` section 8, `breakables.md`, `rolling-movers.md`,
    `water-recovery.md`.
- **Tests:** `engineBridgeGameplayEvents.test.ts` (new, 5), `engineEventParity.test.ts` (gameplay
  parity), `rollers.test.ts` (no-rest cycle) and `rollers.engine.test.ts` (31), the bridge folder
  (58); `npm run typecheck`.
