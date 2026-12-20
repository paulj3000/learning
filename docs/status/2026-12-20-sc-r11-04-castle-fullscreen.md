## SC-R11-04: Storykeeper Castle full screen, Keeper Quill panel under the 3D view (P1, Owner QA)

**Status: Development Complete (LAI-11). Not integrated, not owner accepted.** Branch
`fix/SC-R11-04-castle-fullscreen`, baseline `main` `fef94117`. Reviewer and integrator: LAI-14.
Owner browser QA is separate. Trello: https://trello.com/c/rb5VvYVs

### Verified root cause

Full screen makes the world view's wrapper (`WorldView.module.css` `.wrapper:fullscreen`) a
viewport-high column. Its contract says dialogue and puzzle layers are *fixed over* the stage, and
anything left in the flow gets up to 45vh (`:where(.wrapper:fullscreen > :not([data-world-stage]))`).
Three castle surfaces broke that contract:

1. **The castle's story cards were in the flow.** `CastleTaleSession`, `CastlePaintedWordsSession`
   and `CastleSecretDoorStory` rendered `WorldView.module.css` `.panel`, a white in-flow card.
   `CastleTaleCompanion` mounts them as siblings after `WorldStage` (that is how
   `ThreeLocationWorldView` mounts every companion), so in full screen the card took up to 45vh
   from the stage. At 1080 high that is the owner's stage ending near y=745, with the white panel
   below it.
2. **The tale launched itself.** The panel's text ("Hello! Let us make a picture story together.",
   Continue) is the first step of Quill's Picture Story, a Sprout's tale. It opened without the
   child asking in two ways. The story-hall interaction `castle-story-hall` is an `APPROACH` zone
   (x -7 to -5), a few steps from the entrance spawn (x -12). And the resume effect reopened any
   session left open on the first frame.
3. **The guide sat outside the stage.** `CastleGuide` is `position: absolute` bottom-left, but it is
   mounted in the wrapper, not the stage. In full screen it landed at the viewport's bottom left,
   over the card and the stage toolbar.

`WorldActionPanel` (the generic interaction panel, for example the Writing Room door) had the same
in-flow `.panel` and shrank the stage the same way in every realm.

### Change

- **Stories over the stage:** the castle's stories render in the shared in-world dialogue layer
  (`RegionPlayPanels.module.css` `.panel`, Treasure Rush's TR-8/GE-101 layer: fixed, bounded,
  clear of the nav and of the stage's exits). One `<section aria-label="Castle story">` frames all
  three, non-modal, without taking focus, so a child can still walk to a portrait to answer. The
  sessions lost only their own in-flow frame.
- **No auto-launch (all bands; owner decision with LAI-NAV-02d, PR #564):** walking up to the hall
  shows Keeper Quill's invitation as the NPC Manager's own ambient bubble (`NpcAmbientLine`,
  inline in the stage speech slot): compact, non-modal, never takes focus, with "Start the story"
  and Close. The tale opens only on Start. A session left open still restores the room (portraits,
  window, easel) on entry. It reopens only when the child accepts, and then the entry gate asks
  Continue or Start over as before. Opening a left-open session still counts as a resume for Quill.
- **The guide is a stage menu:** `LocationCompanionProps` gains optional `setStageMenus`, and
  `ThreeLocationWorldView` appends a companion's menus to GE-101's `GameplayMenus` (toolbar beside
  Full screen, closed by default, one open at a time, Escape and Close). The castle registers a
  "Castle guide" menu, and `CastleGuide` draws its panel into it (`panelHost`). Room announcements
  stay in a visually hidden live region, and the ambient room line moves into the panel. The menu
  is withdrawn while a story or a requested Quill conversation is open, so the guide never covers
  dialogue. Without `panelHost`, the guide keeps its own button (unchanged for other callers).
- **`WorldActionPanel`** uses the same shared layer.

Not changed: `WorldStage`, `WorldView.module.css`, the NPC scene host, the exits, Treasure Rush
code, sessions, saved progress, audio and narration (the guide's open and close sounds still fire).

### Evidence (LAI-11, 2026-12-20)

- Vitest by path, 72 files, **991 passed**:
  - castleTale/;
  - storykeeperCastleParity;
  - castleWritingRoomParity;
  - ThreeLocationWorldView;
  - WorldActionPanel;
  - welcomeHarborDiscoveries;
  - harborPaths3d;
  - WorldStage;
  - WorldHud;
  - GameplayMenus;
  - regionPlay/ (Treasure Rush companion and fullscreen);
  - region-play/treasureCoveView;
  - portal/exit/;
  - npc-manager/ui/;
  - adventures/lifecycle/.
- New tests in `storykeeperCastleParity.test.tsx`, "full screen and what sits over the stage
  (SC-R11-04)", 6 tests:
  - the walk-in invitation is an on-stage, non-modal, dismissible bubble that starts nothing;
  - a story the child asked for opens in the shared layer, with no in-flow `.panel` anywhere;
  - the guide is a closed stage menu, withdrawn while a story is open and back after "Back to
    Storykeeper Castle";
  - full screen enter, exit, re-enter and Escape keep the same story node and put the ways back
    (Leave island plus the others) on the stage;
  - the guide menu works in full screen;
  - the Writing Room door opens in the shared layer, with its link through.
- Updated tests:
  - the parity and NPC tests now accept the invitation where the tale used to auto-open;
  - the resume tests assert that the tale is not reopened until the child accepts.
- Mutants, each caught by the new tests:
  - the story layer back in the flow;
  - the guide back to its own button;
  - walking in launching the tale.
- `npm run typecheck` passes. `prettier --check` on the changed files passes. ESLint: the repository
  has no `eslint.config.*`, so there is nothing to run.
- Not run (not authorized): Playwright, browser, WebGL, live AWS.

### Residual risk and owner checks

- The layout is checked only in jsdom. Owner browser QA should cover:
  - desktop 1920x1080, tablet and a narrow touch screen;
  - the story layer and Quill's NPC dialogue panel;
  - the bubble width in the speech slot;
  - the guide menu's height on a short screen.
- Treasure Rush code and CSS are unchanged. Owner QA should still compare a generic interaction
  panel (`WorldActionPanel`) in other realms, which now floats over the stage instead of sitting
  under it.
- The Explorer secret-door arc still opens when the child walks to the last bookshelf. That is
  unchanged, out of scope, and now shown in the fixed layer.
