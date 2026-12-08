## LAI-NAV-16 standard exits (2026-12-08, `fix/LAI-NAV-16-standard-exits`, from `aabbdaa0`); MERGED to main, NOT owner accepted

**Merged (2026-12-08), with owner authorization:** PR #310 at `b564c075`, merge commit `d648ab73`;
main then took #311 (`cad6b88e`). This is Integration only: not Owner Accepted and not Complete.
The stacked follow-ups now target main: #313 (16g, `8d14a062`) and LAI 03's #289 (`60299f40`), each
with an unchanged diff that merges cleanly into `cad6b88e`; #323 and #328 stay stacked on #313.

P0 Navigation Engine work. Owner decisions D-NAV-16, D-NAV-16a, D-NAV-16b (option A), the door
rule and code-drawn icons, relayed by the manager on 2026-12-08. Design and rules:
[standard-exits.md](../engineering/game-engine/standard-exits.md).

- **Contract** `react/src/features/portal/destinations/standardExits.ts` (pure): step back within
  the adventure, "Back to <Realm>" only for a Realm with its own walkable hub, "Back to Welcome
  Harbor", "Leave island"; de-duplicated by target and the current page. Owner choices are data
  (`EXIT_POLICY`).
- **Harbor by context** `harborTarget.ts`: a 3D scene goes to the 3D harbor, any other page to
  `/island/:id`. GE-077's in-world harbor paths (`navigationTarget.ts`) call the same resolver.
- **Controls** `portal/exit/StandardExitControls.tsx` and `ExitIcons.tsx` (paths by LAI 07): one row
  in the top bar of every child-mode page, and in the 3D stage in full screen. Every exit goes
  through `IslandExitProvider`: bounded save flush, plain confirm only mid-encounter, no session
  action. Overlays register a step back with `useRegisterPreviousExit` (closes, never navigates).
- **Removed duplicates:** each 3D scene's own harbor link (kept only for an uncovered authored
  target such as the R6 "Prefer not to walk in 3D?" page), and AdventurePage's error "Back to this
  place" links. Raw `/island/${childId}` paths there now use `portalPath` (LAI 08).
- **Registry:** the Heart of Firepeak's step back is the volcano.
- **Welcome Harbor page** now offers "Leave island" (a distinct destination); the Realms pages do
  not.
- **Tests:** contract table (every destination, both harbor contexts, no duplicates, LAI 08 tamper
  table, a source check against hand-built `/island/` paths), every bundled scene (in-world harbor
  portal equals the button; no repeated exit), safe harbor landings with the bridge broken and
  mended, and the controls (save flush, failing and hanging saves, confirm, overlay close,
  keyboard).
- **Unchanged:** no Django, schema, seed, progression or asset change; no Phaser change.
- **Deferred to merge readiness:** full suites, lint and format gates, build, browser and tablet
  acceptance (LAI 05).
- **2026-12-08, owner hub rule:** "Back to <Realm>" is derived from the registry: the `realmHub`
  row (North Pole Village) or a Realm's own `/worlds/` hub (Creature Care Cove). None in the hub
  itself or on the Realms browsing pages; the home Realm is covered by the harbor. `EXIT_POLICY` no
  longer has a realm switch. Tests: hub vs child for North Pole, Creature Care Cove and home, one
  hub per Realm, and a synthetic future Realm. LAI 08 hardening also in (0fdf8d88).
