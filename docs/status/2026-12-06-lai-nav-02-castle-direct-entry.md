## LAI-NAV-02 P0: Storykeeper Castle and Wonderwild Forest entry and room navigation (2026-12-06, `feature/LAI-NAV-02-castle-direct-entry`, from `main` `125d95dc`)

Status: Development Complete (LAI 02). Not merged, not owner-accepted. Trello
[LAI-NAV-02](https://trello.com/c/VAihgsWo), parent [P0 navigation](https://trello.com/c/sicxnDVb).

- **Scope split:** the shared routing (Place cards and the harbor path open each band's
  destination directly, titles, return labels) is LAI 04's destination contract
  (`fix/LAI-NAV-04-destination-routing`), which carries the castle, Writing Room and forest entries
  this ticket specified. This branch holds the castle-local and forest-local fixes only. Shared
  files touched here were agreed with LAI 04 and LAI 05 first (`worldObjects.ts`: one castle row).
- **Owner decisions (relayed by the manager, 2026-12-06):** D-NAV-02-A, Sprouts enter the castle
  through Quill's Picture Story, offered "Walk inside the castle" at its end; Pathfinders and
  Explorers go straight into the 3D castle. D-NAV-02-B, an always-open Writing Room door in the
  Great Library for every band. D-NAV-02-C, the Phaser "from above" view leaves the primary flow
  (URLs kept, nothing deleted). D-NAV-02-D, the secret-door chapters stay story-only (no Place
  link, no export change). D-NAV-02-E, Sprouts enter the 3D Wonderwild Forest directly (owner
  waiver of ADR-008 for this entry). D-NAV-02-F, the forest content gap (no Sprout or Explorer
  adventure) is accepted for P0.
- **Castle:** the secret bookshelf leads into the 3D Writing Room, not its Place page; a new
  3D-only Writing Room door (`CASTLE_3D_EXIT_INTERACTIONS`, model on the library's north wall)
  opens for every band, and the Phaser castle's shared table is not extended (ADR-020). Every
  in-castle story panel (tale, Painted Words, Secret Door) closes in place: "Not now" while it
  runs, "Back to Storykeeper Castle" at the end and on its error state; they used to leave the
  castle for the Place page, labelled "Back to the map". A Sprout's unfinished Picture Story now
  resumes (it looked up the Pathfinder tale). Mission spots that are not this band's are scenery
  with at most one calm line (an Explorer is pointed to the secret door), instead of "not
  available for your age yet", Quill's Picture Story launched at the painted wall for a Sprout, or
  a story page that refused a younger child.
- **Writing Room:** every band's writing screen has "Not now"; a story with no steps shows a calm
  way back, not a blank page; the page's error link returns to the room, not "the map".
- **Forest:** arrival copy names what to explore. Sprout entry, the hive's calm other-band line
  (`OTHER_BAND_COPY`) and P/E entry are in LAI 04's branch. The forest is a bundled manifest with
  no Django Area, so a Sprout needs no `load_content` change (checked for LAI 06).
- **Shared adventure UI:** `AdventureStepCard` takes an optional `onBackToMap` (a hosted card
  closes in place; omitted, it links as before). `AdventureRunner`'s refused-start state now has
  the same way back as the finished card.
- **Progression:** reviewed by LAI 06: no new writes; closing a panel leaves the session open and
  re-entry resumes it; no reward path changes. Secret-door chapters keep `castle-secret-passage`,
  so world changes, the Great Storybook and saves are untouched (pinned by test).
- **Tests:** targeted vitest over `island-map/three/extensions/castleTale`, the castle layout,
  exits, region, rooms and reboot contracts, `runtime/manifests`, `navigationTarget`,
  `writing-room` and the new `AdventureStepCard` and `AdventureRunner` tests: 903 passed and 7
  failed in the batch run (6 were 5 s timeouts under host load, 1 a test bug since fixed); the 7
  files rerun alone with a 30 s timeout: 97 passed. Typecheck passed. Prettier check and oxlint
  on the changed files: clean (warnings only, on pre-existing lines).
- **Not run:** full suites, full lint, build, Playwright and browser/WebGL checks, and the local
  Django and React acceptance run (merge readiness, LAI 05). Visual placement of the new Writing
  Room door in the library needs a browser look.
