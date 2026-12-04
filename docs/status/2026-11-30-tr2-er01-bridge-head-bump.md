## LAI-04 TR2 ER-01: head bumps reach BUMP targets on the engine bridge (#134; 2026-11-30, `feature/TR2-ER01-bridge-head-bump`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #164), not owner-accepted. Requested by LAI 01 for
Crocodile Creek's grotto bells (#136).

- **Gap closed:** on region play the live controller's `HEAD_BUMPED` was dropped, so a `BUMP`
  target never committed on the bridge (only the standard engine wired it).
- **What it adds:**
  - `WorldExtensionContext.onHeadBumped(listener)`: the live loop resolves the bumped box to its
    collider id and tells subscribers.
  - `LocationBridgeHost.onHeadBumped` (optional) and `api.support.headBump`; the bridge forwards
    bumps to `TargetCommitsService.headBumped` and warns `HOST_HEAD_BUMP_UNSUPPORTED` without the
    hook.
  - Docs: `docs/engineering/game-engine/target-commits.md`, "On the engine bridge".
- Opt-in by data: only an Area with a `BUMP` target sees an event. No engine (`game/`) change; no
  new public-bus event.
- **Tests:** Vitest by path: `engineBridgeHeadBump.test.ts` (new, 6),
  `extensionHostContract.engine.test.ts` (a real jump into an overhead collider, 18 in the file),
  the bridge folder (57); `npm run typecheck`.
