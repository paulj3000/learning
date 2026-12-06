## LAI-04 TR2 ER-01 and ER-04 on the engine bridge: live movement events and the ability override (#134; 2026-11-30, `feature/TR2-ER04-bridge-ability-override`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #167), not owner-accepted. Found in the ER-01 to
ER-09 completion audit (Crocodile Creek runs on the bridge).

- **Gaps closed:**
  - ER-04: on region play the bridge computed a zone ability's jump height but nothing applied it to
    the live controller, so the Bouncing Coconut would do nothing.
  - ER-01 and ER-04: the live controller's PlayerLanded, PlayerBounced and PlayerRecovered never
    reached the bridge runtime. A straight-down landing on a target did not commit, a live bounce
    pad did not reach a BOUNCE target, and a recovery did not withdraw abilities.
- **What it adds:**
  - Optional host `setJumpHeightOverride(height | null, weight)` on `WorldExtensionContext` and
    `LocationBridgeHost`; `api.support.jumpOverride`; `HOST_JUMP_OVERRIDE_UNSUPPORTED`.
  - The bridge relays PlayerLanded, PlayerBounced and PlayerRecovered into its runtime, with a guard
    so an event it forwards is never relayed back.
  - Docs: `abilities.md` and `target-commits.md`, bridge sections.
- Opt-in by data: nothing changes for an Area without `gameplay.targets` or `gameplay.abilities`
  (only those two listen to the relayed events). No `game/` change.
- **Tests:** Vitest by path: `engineBridgeMovementRelay.test.ts` (new, 7; 4 fail with the relay
  removed), `extensionHostContract.engine.test.ts` (the live controller's jump height),
  the bridge folder and all of `region-play` (524 passed), `island-map/three` (2519 of 2520; the
  one failure, `AreaPuzzleLayer.test.tsx` hint timing, passes alone, 20 of 20: host timer load);
  `npm run typecheck`.
