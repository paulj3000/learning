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
