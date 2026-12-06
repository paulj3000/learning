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

**The child's per-visit easier choice** (ADR-077 decision 5, GitHub #187, 2026-12-01). The
bootstrap's whole range, `{setting, easiestAllowed}`, is kept too
(`LocationManifestRepository.platformingRangeFor`). Pure helpers in `manifestForSetting.ts`:

- `normalizePlatformingRange(value)`: unknown values are STANDARD, a missing `easiestAllowed` is
  RELAXED, and an `easiestAllowed` harder than the setting is clamped to the setting (the server
  enforces the same rule).
- `visitPlatformingChoices(range)`: the settings the child may pick, easiest first, from
  `easiestAllowed` up to the parent's setting. One entry means there is no choice: hide the control.
- `resolveVisitPlatformingSetting(range, choice)`: the choice when it is inside the range, else the
  parent's setting. A choice outside the range is ignored, never moved to a value the child did
  not pick.

`ThreeLocationWorldView` takes the child's pick as `visitPlatformingChoice` and reports
`onPlatformingChoices(choices, current)` once the region is loaded and whenever either changes. The
pick is client state the host keeps: never saved, never sent to Django, never read by grading.
Changing the played setting rebuilds the scene: the engine reads its setting once, at creation. The
child starts again at the latest checkpoint saved this visit (else the saved one), so a child is
never sent further back than where they were. A `platformingSetting` prop is final: no choices are
reported and the pick is ignored.

**The child's in-world control** (`PlatformingChoiceControl`, GitHub #187, assigned to LAI 04 by
LAI 05 on 2026-12-01). When the host passes no `visitPlatformingChoice`, the view keeps the pick
itself and draws a "How tricky?" group in the stage's control column: one large button per allowed
setting (Gentle, Usual, Tricky; copy in `platformCopy.ts`), the one being played pressed. It shows
only when all of these hold: no `platformingSetting` prop, a served range with at least two
choices, and a manifest that authors `platformingBySetting` (elsewhere a pick would change
nothing). It hides while an interaction, a claimed interaction or an extension overlay is open, so
a rebuild never interrupts one. The pick resets when the region or child changes. A host that
passes `visitPlatformingChoice` owns the control and the view draws none. The parent dashboard
control (setting and `easiestAllowed`) is a separate owner decision.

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
- The engine and host contract for the per-visit choice is in place (above). The in-world control
  that sets `visitPlatformingChoice` and the parent's settings control in the dashboard have no UI
  yet; GitHub #187 tracks both, and LAI 05 assigns them.
- A rebuild for a new setting resets what the scene alone remembers since the last checkpoint
  (a broken crate, a moving platform's phase). Everything Django keeps (answers, doubloons,
  checkpoints) is unchanged.
