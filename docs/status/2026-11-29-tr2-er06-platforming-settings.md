## TR2 ER-06 platforming settings, `platformingBySetting` (2026-11-29, GitHub #134, Trello #287, `feature/TR2-ER06-platforming-settings`, base `0f54ae49`)

Status: Development Complete, merged to `main` in #157 (`771240e8`, 2026-11-29), NOT owner accepted.

- Files: new `react/src/features/island-map/three/runtime/manifestForSetting.ts` (selection,
  resolution, validation) and its tests `manifestForSetting.test.ts` and
  `platformingSetting.engine.test.ts`; changed `locationManifest.ts` (`platformingBySetting`,
  `PlatformingSettingVariant`), `createLocationEngine.ts` (`platformingSetting` option),
  `ThreeLocationWorldView.tsx` (optional prop), `validateLocationManifest.ts`,
  `testing/engineHarness.ts`; docs `docs/engineering/game-engine/platforming-settings.md` and
  its README row. No Django change.
- Behaviour: a setting patches coyote, buffer, commit dwell (defaults 0.8, 0.5, 0.4), platform
  speed scale (0.5 to 1.5), hazard enabled and optional platforms, in the order base, band
  variant, setting variant. No `platformingBySetting`: the same manifest object, so existing
  realms are unchanged. Unknown setting is STANDARD.
- Tests: 21 new (manifestForSetting.test.ts 19, platformingSetting.engine.test.ts 2). game 63 files,
  822 passed; react `features/island-map/three`, `features/region-play`, `features/game-engine` and
  `src/test` 254 files, 3129 passed; typecheck clean; content and golden checks up to date;
  docs-check passed. Deferred to merge readiness: Playwright and browser.
- Gap: the setting is not yet passed to `createLocationEngine` by the route (it arrives in the
  region bootstrap after the engine exists). Engine bridge platforms cannot be added per setting.
