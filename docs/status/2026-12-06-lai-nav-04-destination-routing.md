## LAI-NAV-04 destination-routing contract and Welcome Harbor hub repair (2026-12-06, `fix/LAI-NAV-04-destination-routing`, from `125d95dc`); in development, NOT owner accepted

P0 Navigation and Adventure Entry initiative (Trello sicxnDVb, LfqK8nos; LAI-2201 rework 66qzX8EF).
Owner decisions applied as relayed by the manager on 2026-12-06: D1, D1-R, D-NAV-01-A, D-NAV-02-A,
D24.

- **Root cause of owner findings 1 to 3.** The hub was correct but unidentifiable. "Go back to the
  harbor" opened `/island/:id`, whose heading said "Welcome back, <name>!" under a small "Adventure
  Island" label. Nothing on the page said Welcome Harbor. The 3D harbor with the bridge (#126) was
  reachable only from the last "More to explore" tile.
- **Contract module** `react/src/features/portal/destinations/`, pure TypeScript:
  - `PlayableDestination` registry keyed by destination id. LAI 05's matrix uses the same ids.
  - Per-band entries: a Sprout starts the Sprout card adventure for Pirate Builder Bay and
    Storykeeper Castle.
  - `resolveDestination` returns open, locked or unknown, and never returns a link for a locked
    destination.
  - The origin is carried as `?returnTo`.
  - Exits are named ("Back to <place>"). Only a link to the Welcome Harbor page says "harbor", and
    an exit to the Realm Explorer is left to "Leave island".
  - Client mirrors of server prerequisites (Heart of Firepeak, the Dragon's Sanctuary, Fossil Ridge
    Camp) fail closed.
  - One safe-path primitive, `isSafeInAppPath`, is shared with LAI 08. The return policy,
    `safeReturnPath`, accepts only the same child, allowlisted shapes, no query and no fragment.
    `useAdventureLaunch` re-exports it, so there is one validator.
- **Welcome Harbor page (D1).** The not-found and error states now link "Back to your family page"
  (LAI 08). The text is the same for a missing child and another family's child.
- **Welcome Harbor page heading and entry.** The h1 is "Welcome Harbor". Pathfinders and Explorers get a primary
  "Walk the harbor and fix the bridge" entry to `explore/welcome-harbor`. Sprouts keep the card hub,
  with the 3D harbor as a tile.
- **3D scenes (R3, D1-R).**
  - Each scene has an h1 title (the destination's title) and sets `document.title`.
  - Each scene has one exit: the HUD's under `interactionAssist`, otherwise the link under the stage.
    It is derived from the registry or the carried `returnTo`.
  - The not-found and locked screens say "Back to Welcome Harbor" instead of "Back to the map".
- **In-world paths (M-WH-3).** A `NAVIGATE locations/<slug>` to a registered destination opens that
  destination's band entry and returns to the scene. The bridge crossing goes to Pirate Builder Bay;
  the castle entrance goes to the castle. Other Places keep the GE-077 resolution.
- **Adventure page.** The finish link accepts the wider allowlist and names its target, for example
  "Walk inside the castle".
- **Sign text (D24).**
  - `signCopy.ts` holds the localizable keys agreed with LAI 07.
  - `sign?: { textKey }` is allowed on MODEL scenery and props, and the validator rejects unknown
    keys.
  - The words render as a canvas-texture face, with no asset.
  - The 3D view lists visible signs for screen readers.
- **Registered destinations:** Welcome Harbor (page and 3D walk), Pirate Builder Bay, Treasure
  Cove, Crocodile Creek, Storykeeper Castle, the Writing Room, Wonderwild Forest, Firepeak Volcano,
  Heart of Firepeak, North Pole Village, Clockwork Harbor, the Dragon's Sanctuary and Fossil Ridge
  Camp.
  - Owner rule (2026-12-06): no primary entry goes to a Phaser view. A test asserts this for every
    row.
  - Bolt's Workshop is not registered until its 3D world (LAI-NAV-04B) is verified. Its Phaser
    route still works.
- **Clockwork Harbor tile** on the Welcome Harbor page (owner decision). Client-only, with no schema
  change.
- **Exits that are kept:** a scene's authored non-harbor alternative, such as "Prefer not to walk in
  3D? Use the location page instead", stays as the accessible 2D route.
- **Walk-ups for another band:** a walk-up whose adventure is for another age band now says, calmly,
  "This one is for another age group. Keep exploring: there is more to find nearby."
- **Unchanged:** no Django, schema, progression or asset change; no Phaser feature change. Phaser
  routes and legacy URLs keep working.
