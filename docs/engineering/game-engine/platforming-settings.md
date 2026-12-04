# Platforming settings (`platformingBySetting`)

- **Status:** Implemented (`main`): merged to `main` in #157 (`771240e8`, 2026-11-29); not owner-accepted.
- **Last reviewed:** 2026-11-29
- **Decision:** owner decision O-3 and ADR-077: Relaxed, Standard, Challenge, default Standard, parent-owned, independent of age band and mastery
- **Source:** `react/src/features/island-map/three/runtime/manifestForSetting.ts`, tests in `manifestForSetting.test.ts` and `platformingSetting.engine.test.ts`

LAI 06 stores the child's setting (`lai/apps/game_sessions/gameplay_settings.py`, served as
`platforming.setting` on the region bootstrap). LAI 04 owns the selection in the engine and
manifest layer, described here. The setting changes how forgiving movement and a course are. It
never changes learning content, the question asked or grading: the engine never grades.

## Host option

`createLocationEngine(parent, bus, manifest, { platformingSetting })` takes `'RELAXED' | 'STANDARD' | 'CHALLENGE'`.
Absent or unknown (including a wrong case) is STANDARD; it never throws. `ThreeLocationWorldView`
forwards an optional `platformingSetting` prop. The engine reads the option once, at creation.

**Where the setting comes from on region play** (2026-11-30): the region bootstrap carries
`platforming.setting` (`RegionPlatforming`, `react/src/api/play`; STANDARD from an older server).
The Django-backed manifest repository remembers it per region
(`LocationManifestRepository.platformingSettingFor`, optional), and `ThreeLocationWorldView`
reads it after `getPublished` resolves, before the engine is created. A `platformingSetting` prop
wins; a source region (no per-child data) gets none, so STANDARD.

**How a Django-authored Area opts in:** `scene.platformingBySetting` (the same shape as a source
manifest's `platformingBySetting`) is carried into the manifest by `regionManifest.ts` and
validated with it. An Area with no such key is unchanged by any setting. An Area that authors
`{}` gets only the per-setting commit dwell for `gameplay.targets` (Relaxed 0.8 s, Standard 0.5 s,
Challenge 0.4 s, unless a target config authors its own).

## Resolution order

1. **Base manifest**, as authored.
2. **Band variant** (`platformingByBand[band]`, `manifestForBand`): replaces `platforming` whole.
3. **Setting variant** (`platformingBySetting[setting]`, `manifestForSetting`): a patch over the
   result of 1 and 2.

The setting is last because it is the parent's explicit, per-child choice, and a patch (not a
replacement) keeps one setting variant valid for every band. A band variant is never altered
unless a setting variant is authored; with no `platformingBySetting`, `manifestForSetting`
returns the very same manifest object whatever the setting, so no existing realm changes (proved
over every source manifest in `manifestForSetting.test.ts`).

## What a variant may override

```ts
platformingBySetting?: Partial<Record<'RELAXED' | 'STANDARD' | 'CHALLENGE', {
  jump?: { coyoteTimeMs?: number; jumpBufferMs?: number }; // JUMP_LIMITS, 0 to 400 ms
  commitDwellSeconds?: number;      // 0.2 to 2.0 s (TARGET_COMMIT_LIMITS)
  platformSpeedScale?: number;      // 0.5 to 1.5
  hazards?: Record<string, { enabled: boolean }>;   // enabled: false removes the hazard
  removePlatforms?: string[];       // optional platforms absent for this setting
  addPlatforms?: PlatformSpec[];    // optional platforms present only for this setting
  platformTuning?: Record<string, PlatformTuning>;  // per-platform pause, speed, bounce
}>>
```

| Field | Applied to |
|---|---|
| `jump` | `manifest.movement.jump` (coyote, buffer), over the authored jump values |
| `commitDwellSeconds` | `commitDwellSeconds` of the `gameplay.targets` capability inside the `engineBridge` extension config |
| `platformSpeedScale` | `motion.speed` of live platforms, `moving.speed` of engine bridge `gameplay.platforms`, and `speed` in staff tuning; result clamped to 0.2 to 4 m/s. Turntable spin is not scaled |
| `hazards` | live `platforming.hazards` and engine bridge `gameplay.hazards` (`hazards` and `telegraphed`), by id; an engine bridge `gameplay.rollers` roller with that id is kept with `enabled: false` (inert: no warning, roll, contact or view) |
| `removePlatforms` | live platforms and engine bridge platforms, by id |
| `addPlatforms` | live platform system only (a new id; an id that already exists is skipped) |
| `platformTuning` | merged last over the scaled values, live `tuning` and the bridge `platformTuning`; never scaled again |

**Commit dwell order:** an explicit `commitDwellSeconds` in the variant, else the dwell the
manifest authored on `gameplay.targets`, else the setting default (Relaxed 0.8, Standard 0.5,
Challenge 0.4). The default only applies once a manifest authors `platformingBySetting` (it opts
the location in), so a location without it keeps the engine's 0.5.

## Validation

- Runtime: a value outside its limit is ignored (not applied, not clamped, except the speed
  result clamp), so a bad variant plays as if the field were absent.
- Authoring: `validatePlatformingBySetting` (called by `validateLocationManifest`) reports an
  unknown setting key, out-of-limit jump, dwell or scale, an unknown hazard or platform id, an
  added id that already exists, and every `validatePlatforming` issue in the platforming each
  setting resolves to over the base and over every band variant.

## Limits and open items

- `addPlatforms` does not reach engine bridge platforms; a location that uses engine platforms
  authors the optional stones in the base and removes them per setting.
- There is no `enabled` field on hazards in the engine; `enabled: false` means the hazard is not
  built for that setting.
- The per-visit "easier this time" choice (never below `easiestAllowed`, never saved) and the
  parent's settings control have no UI yet (LAI 06 tracks both on TR2-06).
