## LAI-04 TR2 ER-06: the child's platforming setting reaches the engine on region play (#134; 2026-11-30, `feature/TR2-ER06-host-setting`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #183), not owner-accepted. Closes the gap left by
ER-06 (#157): no route passed the child's setting. Agreed with LAI 01, LAI 05 and LAI 06.

- **What it adds:**
  - `LocationManifestRepository.platformingSettingFor(regionId)` (optional); the Django-backed
    region repository remembers each bootstrap's `platforming.setting` (LAI 06, ADR-077).
  - `ThreeLocationWorldView` hands it to `createLocationEngine` (a `platformingSetting` prop
    still wins); source regions get none (STANDARD).
  - `regionManifest.ts` carries `scene.platformingBySetting` into the manifest, so a Django-authored
    Area (Crocodile Creek) can opt in; validated with the manifest as before.
  - Docs: `docs/engineering/game-engine/platforming-settings.md`.
- **Not in this PR:** the per-visit easier choice (never below `easiestAllowed`, client-only) and a
  parent settings control: no UI exists; LAI 06 lists both on TR2-06.
- Opt-in: an Area without `platformingBySetting` is unchanged by any setting (`manifestForSetting`
  returns it as is). Motor-only; never grading.
- **Tests:** `regionManifestRepository.test.ts` (setting served, older server STANDARD, source
  region none, `scene.platformingBySetting` carried), `testExplorerCove.test.tsx` (the engine
  receives the served setting; the prop wins; none without either); `region-play`,
  `manifestForSetting`, `platformingSetting.engine`, `ThreeLocationWorldView` suites;
  `npm run typecheck`.
