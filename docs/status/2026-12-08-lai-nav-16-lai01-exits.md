## LAI-NAV-16, LAI 01 destinations: standard exits (2026-12-08, `fix/LAI-NAV-16-lai01-exits`, stacked on LAI 04's `fix/LAI-NAV-16-standard-exits` `8c15dd48`); merged to main, NOT owner accepted, NOT Complete

Owner decisions D-NAV-16, D-NAV-16a, D-NAV-16b option A and BAY-FALLBACK (2026-12-08, relayed by
the manager). LAI 04's contract (draft PR #310) resolves every exit centrally. This branch adds no
runtime code: LAI 04's contract already removed the scene links it replaces, so this work pins my
destinations' exits with tests. Not deployed.

**Merge state (2026-12-08).** On the owner's authorization, the manager merged LAI 04's PR #310
(`d648ab73`). They then retargeted PR #311 to `main` and merged it at head `7b528f97`, as
`cad6b88e`. LAI 01 merged neither. Merged is not Complete: owner QA and acceptance are separate
and still open.

- **Exits per destination** (`react/src/features/portal/destinations/treasureRushExits.test.ts`):
  - 3D Pirate Builder Bay and Treasure Cove (with Pirate's Leap, a course inside the cove's
    scene): Back to Welcome Harbor (the 3D harbor) and Leave island.
  - Crocodile Creek: Back to Treasure Cove, Back to Welcome Harbor (3D) and Leave island.
  - The three bridge Adventures, launched from the 3D bay or the cove's signpost: Back to that
    scene first; from an app page, the harbor exit is the Welcome Harbor page.
  - A Sprout's Three Planks for the Bridge, chosen from a card: Back to Pirate Builder Bay (its
    Place), never the card's page (Q-16c).
  - Creature Care Cove Places and Adventures: Back to Creature Care Cove (its `/worlds` hub). Its
    Adventures also step back to their Place.
  - Each set has one exit per target, and none to the page itself (D-NAV-16a: no home-realm exit).
- **Bay:** the walkable `bay-harbor-exit` path stays and resolves through the same `harborHref`
  as the button (door rule). "Prefer not to walk in 3D? Use the location page instead" stays (owner
  BAY-FALLBACK) and repeats no standard exit.
- **Creek:** its #194 way back (`copy.altNav` to the cove) is now the standard step back, so the
  scene adds no link of its own. This is checked on the real Django scene
  (`crocodileCreekRegion.test.ts`). The seed's `altNavLabel` and `altNavRegionId` data is
  unchanged: changing it would need a scene version bump for no visible effect.
- **Leaving keeps progress** (`react/src/features/adventures/leaveMidAdventure.test.tsx`): from the
  Tide Gate halfway, each standard exit leaves at once, with no dialog and no answer sent. Coming
  back shows the same step. Django resumes the session
  (`test_starting_again_resumes_the_same_session`).
- **GE-077 is preserved:** from a 3D scene, the harbor exit and the bay's path are both the 3D
  harbor.
- **Tests (development checks):**
  - `npm run typecheck` passes.
  - Vitest passes: treasureRushExits, crocodileCreekRegion and leaveMidAdventure, together with
    LAI 04's standardExits (4 files, 55 tests).
  - Prettier and oxlint pass on the changed files.
  - Deferred to merge readiness: browser checks, full lint and build. #303's Treasure Cove exit
    test (LAI-11) is extended only after it is on `main`.
- **Follow-up (not changed here):** Crocodile Creek's Django seed still carries `copy.altNavLabel`
  and `copy.altNavRegionId` (#194). They no longer render: the standard step back covers them.
  Drop them with the creek's next scene version bump (manager, 2026-12-08: fine to leave).
- **Owner QA**, in each band:
  - From the 3D bay, the cove and the creek, use each exit. Each should land where its words say,
    and the harbor exit should land in the 3D harbor.
  - Leave the Tide Gate or Three Planks halfway through, then come back: the same step should show.
