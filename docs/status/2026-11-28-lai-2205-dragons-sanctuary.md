## LAI-2205 Dragon's Sanctuary parity: egg, harbor exit, unlock guard (2026-11-28, `feature/LAI-2205-dragons-sanctuary`, base `fd3d3974`); Development Complete, merged to `main` in #125 (`1c965925`, 2026-11-29), NOT owner accepted

- The 3D Dragon's Sanctuary now has `dragons-sanctuary-egg` (a tappable prop beside Ember, drawn by
  the `sanctuary-art` extension from primitives) and `dragons-sanctuary-harbor-exit` (a walk-on
  floor strip at the south end of the valley), each with `action` and `requirements` identical to
  the Phaser table. Both sit on open floor, so neither needs a jump. The exit keeps
  `NAVIGATE 'world'`; GE-077 retargets it. No new assets, no Phaser or Django change.
- Unlock guard: the manifest declares `entryRequirements` from the location registry's
  `unlockRequirement` (`DRAGON_OF_EMBER_MOUNTAIN_COMPLETE`). A direct URL before the story is
  finished shows the calm "not discovered yet" line and a link back to the map, builds no engine,
  and stays shut if the progress read fails.
- Owner decision, 2026-11-29 (relayed by the owner's PR review session; recorded on Trello #266):
  "Dragon's Sanctuary stays locked until the child has unlocked it. Keep the unlock guard." This
  branch already behaves this way, so no code changed: `dragonsSanctuaryParity.test.tsx` tests
  "refuses a direct visit before the Ember Mountain story is finished, kindly" and "keeps the
  sanctuary shut when the progress read fails (the unlock guard fails closed)".
- Both `GAPS` entries removed from `phaserParity.test.ts`. The `meet-ember-dragon` rename is kept.
- Tests: see the audit section 8 row. Deferred: full suites, lint, format, browser, Playwright.
