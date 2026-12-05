## LAI-04 TR2 ER-02 and ER-03 on the engine bridge: crate and roller views, the crate action route (#134; 2026-11-30, `feature/TR2-bridge-breakable-roller-views`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #185), not owner-accepted. Found in the ER-01 to
ER-09 completion audit (Crocodile Creek runs on the bridge).

- **Gaps closed:** on region play the bridge drew neither breakables nor rollers, so a crate was an
  invisible collider and a rolling log had no visible warning; and the interact button never
  reached `BreakablesApi.requestBreak` (the ACTION route).
- **What it adds:**
  - `bridgeMoverViews.ts`: a crate box per breakable, hidden once broken (or the Area's own
    entity with the same id, hidden instead); a log and a lane strip per roller, shown from the
    warning to the end of the roll, the strip pulsing (steady under reduced motion).
  - Optional `LocationBridgeHost.entityRoot` and `interceptInteract` (the live context already has
    both); the interact button on a focused breakable breaks it when in reach.
  - `WorldExtensionContext.interceptUnfocusedInteract` (new, optional on the bridge host): the
    interact button with nothing in focus breaks the nearest breakable in reach, so crates the
    bridge draws (no placement) keep the ACTION route (asked by LAI 01 for #191).
  - An engine collectible the Area drew as an entity with the same id (the Bouncing Coconut's
    stand-in) is hidden once picked up.
  - Docs: bridge sections in `breakables.md` and `rolling-movers.md`.
- Opt-in by data: only an Area with `gameplay.breakables` or `gameplay.rollers` draws anything. No
  `game/` change.
- **Tests:** `engineBridgeMoverViews.test.ts` (new, 7: the nearest crate in reach breaks with
  nothing in focus, one per press; a placed collectible stand-in hides on pickup; crate drawn and hidden on an ACTION break,
  out of reach and other entities untouched, a placed entity used instead of a box, the roller's
  log and lane across a cycle, the warning pulse and its reduced-motion steady form),
  `extensionHostContract.engine.test.ts` (the live unfocused press), the bridge folder, `region-play` and the bridge engine tests; `npm run typecheck`.
