# Route matrix test (LAI-NAV-00 / #371 acceptance)

- **Agent:** LAI-11. **Date:** 2026-12-30. **Base:** main `2e096f48` or newer.
- **Status:** Development evidence only. Not owner accepted, not Complete.

## What is covered

`react/src/features/portal/destinations/routeMatrix.test.ts` asserts, for every registered destination
(14) times every age band (3), 171 checks in all:

- it opens at this child's own in-app route (never another child's id, never a Phaser `/world` page);
- a 3D entry opens its own scene, never another destination's (the bay never opens Treasure Cove);
- unavailable resolves to locked with no link;
- its exit is a safe route of this child with a non-empty label, and does not change with band;
- no two destinations share the same primary entry for a band (the harbor page and its 3D walk are
  the one registered exception);
- a second child gets that child's own routes, nothing of the first.

It adds no rule; it asserts the existing registry (`destinations.ts`) so a new destination or band
entry that breaks a column fails by name.

## Not covered (still open for #371)

- Click-through from Realm Explorer and each location page in a browser, locked and deep-link
  behaviour on the server, refresh, and desktop and tablet touch checks. These need a browser or
  device; none was run.
- Server-side access (Django `canAccessDestination`) is its own tests, unchanged here.

## Browser-level retest list for #371 (for LAI-14's Owner QA checklist)

Not run by any agent. Use one Sprout, one Pathfinder and one Explorer child; write the tested SHA and
device on every result. Desktop and a tablet (landscape, touch).

1. **Click each entry** from Realm Explorer and from the Welcome Harbor page, for each band. Expected:
   the destination's own title, the 3D scene (never another place's), no unrelated button.
2. **Every exit** in each destination ("Back to <place>", "Back to Welcome Harbor", "Leave island"):
   lands where its label says; the harbor exit lands in the 3D harbor.
3. **Refresh** in the middle of each 3D scene and on each adventure entry dialog: the same place
   returns, progress is kept, Continue is offered at the same step.
4. **Deep links:** paste a destination URL for a locked place (calm locked state, no scene), for
   another child's id (refused), and for a destination the band cannot open. Expected: no bypass.
5. **Pirate Builder Bay for all three bands:** opens the 3D bay directly; no "See the bay from above"
   (PB01, PB02); the replay link shows Play Again / Go Back (PB08).
6. **Tablet touch:** each entry and exit is reachable with large targets; Sprouts' tap-to-walk works.
7. **Existing progress:** a child with saves sees the same repaired bridge, opened chests and unlocks.

## Mutant check (LAI-14 review of 94245bce)

The locked column now requires no link of any kind: the answer's keys are exactly `status`,
`destination` and `hint`, with no `href` or `entry`, and the hint holds no path. Each mutation of
`destinations.ts` below was applied alone, the matrix run, and the source restored:

| Mutant | Result |
|---|---|
| locked answer carries `/island/x` | 42 failed |
| locked answer carries `/explore/x` | 42 failed |
| entry built with another child's id | 1 failed (child isolation) |
| open href ends in `/world` | 42 failed |
| open href rewritten to a `/world/x` page | 39 failed |
| every band and destination shares one entry | 40 failed |
