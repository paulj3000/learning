# BR20: a 3D scene's progress reads stand alone; the mended bridge seats the child by the way back

**Status:** Development Complete (LAI 12, technical lead and Navigation Engine for BR19/BR20).
Branch `fix/BR20-world-snapshot-resilience`, baseline `main` `86865e2f`. Not merged, not
owner-accepted. Cards: https://trello.com/c/KEcFgIgI (primary), https://trello.com/c/TQhTRsNP.

- **Root cause (F2):** `loadWorldSnapshot` (`ThreeLocationWorldView.tsx`) read the world state,
  companion, backpack, quests and world changes with `Promise.all`. Any rejection, whether a network
  error or one row a strict parser refused, returned an empty context. Welcome Harbor then built
  the broken bridge, its gap collider and the broken-bridge adventure entry for a child whose
  `BRIDGE_REPAIRED` was saved. Reopening that entry resumed the finished session, which is BR19's
  repeated error, fixed on the runner side by #480.
- **Fix:**
  - Each read settles on its own. A failed one never discards the others.
  - A refresh whose read fails keeps what this visit last read. No key is invented.
  - A scene that depends on world changes (a `WORLD_CHANGE_*` requirement or a `world:` platform
    signal) is not built while they are unknown. The child sees a calm "We could not load your
    island progress just now." with Try again, and the standard exits. A scene with no such
    dependency (the Writing Room) still opens.
- **Navigation (NAV-ENGINE-04b):** a destination portal that opens another 3D scene now carries
  `?from=`, so crossing the mended bridge arrives at `pirate-builder-bay:dock` even when an older
  bay checkpoint was saved. Sprouts' bridge adventure entry and the standard harbor exit are
  unchanged. `portals.md` is updated.
- **Behaviour changes owners should know:** Fossil Ridge Camp, Dragon's Sanctuary and Wonderwild
  Forest show the calm retry state, not "not discovered" or an unvisited-looking scene, when the
  world changes cannot be read.
- **Not in this PR:** the scene does not rebuild when a key arrives mid-visit (LAI-11's note on
  #481). This is not on BR20's path, because the bridge is mended on the adventure page and the
  return remounts the scene. It is a follow-up.
- **Tests (written first; all failed on `86865e2f`):**
  - New: `ThreeLocationWorldView.test.tsx` "world snapshot (BR20)" (6) and the `arrival.test.ts`
    mended-bridge portal test (1).
  - Updated pins: `portalGate.test.ts`, `WorldActionPanel.test.tsx`, and the three parity tests above.
  - `src/features/island-map`, `region-play`, `portal`, `adventures`, `src/routes`, `src/test`:
    402 files, 4791 passed.
  - `tsc -p tsconfig.app.json` clean; Prettier and the engineering docs check clean.
