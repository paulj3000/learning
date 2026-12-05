import { JUMP_LIMITS } from '@lai/game-engine/movement';
import { isValidCommitDwell } from '@lai/game-engine/components';
import {
  PLATFORM_LIMITS,
  validatePlatforming,
  type PlatformingContext,
  type PlatformSpec,
  type PlatformTuning,
  type PlatformingSpec,
} from '../platforms/platformSpec';
import type {
  JsonValue,
  PlatformingSettingValue,
  PlatformingSettingVariant,
  ThreeLocationManifest,
} from './locationManifest';

/**
 * Treasure Rush 2 ER-06 (owner decision O-3, ADR-077): the parent's per-child platforming setting
 * as the engine and manifest layer sees it. Independent of the age band and of mastery. The
 * setting changes how forgiving the movement and the course are; it never changes learning
 * content or grading (the engine never grades). LAI 06 stores the setting, this file selects.
 *
 * Resolution order (`docs/engineering/game-engine/platforming-settings.md`):
 *   1. the base manifest as authored;
 *   2. the band variant (`manifestForBand`, `platformingByBand`), which replaces `platforming`
 *      whole;
 *   3. the setting variant (`platformingBySetting`), a patch over the result of 1 and 2.
 * A manifest with no `platformingBySetting` is returned as is, whatever the setting.
 *
 * Pure and deterministic; never throws; never mutates its input.
 */

export type { PlatformingSettingValue };

export const PLATFORMING_SETTINGS: readonly PlatformingSettingValue[] = [
  'RELAXED',
  'STANDARD',
  'CHALLENGE',
];
export const DEFAULT_PLATFORMING_SETTING: PlatformingSettingValue = 'STANDARD';

/** Seconds on a target before a landing commits, per setting, unless the manifest authors one. */
export const DEFAULT_COMMIT_DWELL_BY_SETTING: Readonly<Record<PlatformingSettingValue, number>> =
  Object.freeze({ RELAXED: 0.8, STANDARD: 0.5, CHALLENGE: 0.4 });

/** The bounded platform speed scale a setting variant may ask for. */
export const PLATFORM_SPEED_SCALE_LIMITS = Object.freeze({ min: 0.5, max: 1.5 });

/** Anything that is not one of the three values is STANDARD. Never throws. */
export function normalizePlatformingSetting(value: unknown): PlatformingSettingValue {
  return PLATFORMING_SETTINGS.find((setting) => setting === value) ?? DEFAULT_PLATFORMING_SETTING;
}

const BRIDGE_ID = 'engineBridge';
const isRecord = (value: unknown): value is Record<string, JsonValue> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const inRange = (value: unknown, min: number, max: number): value is number =>
  finite(value) && value >= min && value <= max;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * ADR-077 decision 5 (TR2-06, GitHub #187): the parent's range for one child. `setting` is the
 * parent's saved setting; `easiestAllowed` is the easiest setting the child may pick for the
 * current visit. Equal values turn the child's choice off.
 */
export interface PlatformingRange {
  setting: PlatformingSettingValue;
  easiestAllowed: PlatformingSettingValue;
}

/** Easiest first: RELAXED 0, STANDARD 1, CHALLENGE 2. */
const rankOf = (setting: PlatformingSettingValue) => PLATFORMING_SETTINGS.indexOf(setting);

/**
 * The range as the engine trusts it. Unknown values are STANDARD (as everywhere). A missing
 * `easiestAllowed` is RELAXED (the ADR-077 default). An `easiestAllowed` harder than the setting
 * is clamped to the setting, so the child is never offered something harder than the parent
 * chose. Pure; never throws.
 */
export function normalizePlatformingRange(value: unknown): PlatformingRange {
  const record = isRecord(value) ? value : {};
  const setting = normalizePlatformingSetting(record.setting);
  const easiest =
    record.easiestAllowed === undefined
      ? 'RELAXED'
      : normalizePlatformingSetting(record.easiestAllowed);
  return { setting, easiestAllowed: rankOf(easiest) > rankOf(setting) ? setting : easiest };
}

/**
 * The settings the child may pick for this visit, easiest first, from `easiestAllowed` up to the
 * parent's setting. One entry means there is no choice to offer (hide the control).
 */
export function visitPlatformingChoices(range: unknown): readonly PlatformingSettingValue[] {
  const { setting, easiestAllowed } = normalizePlatformingRange(range);
  return PLATFORMING_SETTINGS.slice(rankOf(easiestAllowed), rankOf(setting) + 1);
}

/**
 * The setting the engine plays for this visit: the child's choice when it is inside the parent's
 * range, else the parent's setting. A choice outside the range is ignored, never clamped into a
 * value the child did not pick. Grading never reads it (ADR-077 decision 6).
 */
export function resolveVisitPlatformingSetting(
  range: unknown,
  choice?: unknown,
): PlatformingSettingValue {
  const normalized = normalizePlatformingRange(range);
  return (
    visitPlatformingChoices(normalized).find((setting) => setting === choice) ?? normalized.setting
  );
}

/** A scale outside its limits (or not a number) is not applied. */
function validScale(variant: PlatformingSettingVariant): number | undefined {
  const scale = variant.platformSpeedScale;
  return inRange(scale, PLATFORM_SPEED_SCALE_LIMITS.min, PLATFORM_SPEED_SCALE_LIMITS.max)
    ? scale
    : undefined;
}

function scaledSpeed(speed: number, scale: number): number {
  return clamp(speed * scale, PLATFORM_LIMITS.minSpeed, PLATFORM_LIMITS.maxSpeed);
}

// --- live platforming (`manifest.platforming`) -------------------------------------------------

function patchPlatforming(
  base: PlatformingSpec | undefined,
  variant: PlatformingSettingVariant,
): PlatformingSpec | undefined {
  const removed = new Set(variant.removePlatforms ?? []);
  const disabled = new Set(
    Object.entries(variant.hazards ?? {})
      .filter(([, value]) => value?.enabled === false)
      .map(([id]) => id),
  );
  const scale = validScale(variant);
  const added = variant.addPlatforms ?? [];
  const tuning = variant.platformTuning;
  const touches =
    removed.size > 0 || disabled.size > 0 || scale !== undefined || added.length > 0 || tuning;
  if (!touches) return base;

  const scalePlatform = (platform: PlatformSpec): PlatformSpec =>
    scale !== undefined && platform.motion
      ? {
          ...platform,
          motion: { ...platform.motion, speed: scaledSpeed(platform.motion.speed, scale) },
        }
      : platform;
  const existing = (base?.platforms ?? []).filter((platform) => !removed.has(platform.id));
  const known = new Set(existing.map((platform) => platform.id));
  // An added id that already exists is skipped (the validator reports it), never doubled.
  const extra = added.filter((platform) => !known.has(platform.id));

  let mergedTuning: Record<string, PlatformTuning> | undefined = base?.tuning
    ? Object.fromEntries(
        Object.entries(base.tuning).map(([id, tune]) => [
          id,
          scale !== undefined && finite(tune.speed)
            ? { ...tune, speed: scaledSpeed(tune.speed, scale) }
            : tune,
        ]),
      )
    : undefined;
  // The setting's own tuning is explicit: applied over the scaled values, never scaled again.
  if (tuning) {
    mergedTuning = { ...mergedTuning };
    for (const [id, tune] of Object.entries(tuning)) {
      mergedTuning[id] = { ...mergedTuning[id], ...tune };
    }
  }
  return {
    ...(base ?? { platforms: [] }),
    platforms: [...existing.map(scalePlatform), ...extra],
    ...(base?.hazards
      ? { hazards: base.hazards.filter((hazard) => !disabled.has(hazard.id)) }
      : {}),
    ...(mergedTuning ? { tuning: mergedTuning } : {}),
  };
}

// --- engine bridge capabilities (`extensions[engineBridge].config.capabilities`) ---------------

function patchCapability(
  id: string,
  config: Record<string, JsonValue> | undefined,
  variant: PlatformingSettingVariant,
  setting: PlatformingSettingValue,
): Record<string, JsonValue> | undefined {
  const scale = validScale(variant);
  const removed = new Set(variant.removePlatforms ?? []);
  const disabled = new Set(
    Object.entries(variant.hazards ?? {})
      .filter(([, value]) => value?.enabled === false)
      .map(([hazardId]) => hazardId),
  );
  if (id === 'gameplay.targets') {
    // An explicit setting dwell wins, then the dwell the manifest authored, then the default.
    const own = config?.commitDwellSeconds;
    const dwell = isValidCommitDwell(variant.commitDwellSeconds)
      ? variant.commitDwellSeconds
      : isValidCommitDwell(own)
        ? own
        : DEFAULT_COMMIT_DWELL_BY_SETTING[setting];
    return { ...config, commitDwellSeconds: dwell };
  }
  if (id === 'gameplay.hazards' && config && disabled.size > 0) {
    const keep = (list: JsonValue | undefined) =>
      Array.isArray(list)
        ? list.filter((item) => !(isRecord(item) && disabled.has(String(item.id))))
        : list;
    return {
      ...config,
      ...(config.hazards !== undefined ? { hazards: keep(config.hazards) ?? [] } : {}),
      ...(config.telegraphed !== undefined ? { telegraphed: keep(config.telegraphed) ?? [] } : {}),
    };
  }
  // TR2 ER-03 / ER-06: a rolling mover is a hazard too. Switched off for a setting, it stays in the
  // config with `enabled: false` (inert: no warning, no roll, no contact, not drawn).
  if (id === 'gameplay.rollers' && config && disabled.size > 0 && Array.isArray(config.rollers)) {
    return {
      ...config,
      rollers: config.rollers.map((item) =>
        isRecord(item) && disabled.has(String(item.id)) ? { ...item, enabled: false } : item,
      ),
    };
  }
  if (id === 'gameplay.platforms' && config && Array.isArray(config.platforms)) {
    if (removed.size === 0 && scale === undefined) return config;
    return {
      ...config,
      platforms: config.platforms
        .filter((item) => !(isRecord(item) && removed.has(String(item.id))))
        .map((item) =>
          scale !== undefined &&
          isRecord(item) &&
          isRecord(item.moving) &&
          finite(item.moving.speed)
            ? { ...item, moving: { ...item.moving, speed: scaledSpeed(item.moving.speed, scale) } }
            : item,
        ),
    };
  }
  return config;
}

function patchExtensions(
  extensions: ThreeLocationManifest['extensions'],
  variant: PlatformingSettingVariant,
  setting: PlatformingSettingValue,
): ThreeLocationManifest['extensions'] {
  return extensions.map((binding) => {
    const list = binding.config.capabilities;
    if (binding.extensionId !== BRIDGE_ID || !Array.isArray(list)) return binding;
    const capabilities: JsonValue[] = list.map((entry) => {
      if (!isRecord(entry) || typeof entry.id !== 'string') return entry;
      const own = isRecord(entry.config) ? entry.config : undefined;
      if (entry.id === 'gameplay.targets' || own) {
        const patched = patchCapability(entry.id, own, variant, setting);
        return patched === own ? entry : { ...entry, config: patched ?? null };
      }
      return entry;
    });
    // The setting's own platform tuning reaches the engine platforms the way staff tuning does.
    const tuning = variant.platformTuning;
    const hasPlatforms = capabilities.some((c) => isRecord(c) && c.id === 'gameplay.platforms');
    const staff = isRecord(binding.config.platformTuning) ? binding.config.platformTuning : {};
    const merged: Record<string, JsonValue> = { ...staff };
    for (const [id, tune] of Object.entries(tuning ?? {})) {
      const before = staff[id];
      merged[id] = { ...(isRecord(before) ? before : {}), ...tune } as Record<string, JsonValue>;
    }
    const platformTuning: Record<string, JsonValue> =
      tuning && hasPlatforms ? { platformTuning: merged } : {};
    return { ...binding, config: { ...binding.config, capabilities, ...platformTuning } };
  });
}

/**
 * The manifest a child with `setting` plays. Identity (the same object) when the manifest authors
 * no `platformingBySetting`, so no existing realm changes. Otherwise `platformingBySetting[setting]`
 * (an absent entry is an empty patch) is applied over the manifest (which `manifestForBand` has
 * already resolved), and the setting's default commit dwell fills any `gameplay.targets`
 * capability that authored none.
 */
export function manifestForSetting(
  manifest: ThreeLocationManifest,
  setting?: unknown,
): ThreeLocationManifest {
  const variants = manifest.platformingBySetting;
  if (variants === undefined || variants === null) return manifest;
  const resolved = normalizePlatformingSetting(setting);
  const variant = variants[resolved] ?? {};
  const jump = variant.jump;
  const jumpOverride = {
    ...(inRange(jump?.coyoteTimeMs, JUMP_LIMITS.coyoteTimeMs.min, JUMP_LIMITS.coyoteTimeMs.max)
      ? { coyoteTimeMs: jump.coyoteTimeMs }
      : {}),
    ...(inRange(jump?.jumpBufferMs, JUMP_LIMITS.jumpBufferMs.min, JUMP_LIMITS.jumpBufferMs.max)
      ? { jumpBufferMs: jump.jumpBufferMs }
      : {}),
  };
  const platforming = patchPlatforming(manifest.platforming, variant);
  return {
    ...manifest,
    ...(platforming !== manifest.platforming ? { platforming } : {}),
    ...(Object.keys(jumpOverride).length > 0
      ? {
          movement: { ...manifest.movement, jump: { ...manifest.movement?.jump, ...jumpOverride } },
        }
      : {}),
    extensions: patchExtensions(manifest.extensions, variant, resolved),
  };
}

export interface PlatformingSettingIssue {
  path: string;
  message: string;
}

/**
 * Checks every authored setting variant against the existing limits, and runs the platforming
 * each setting would resolve to (over the base and over every band variant) through
 * `validatePlatforming`, so an added platform, a scaled speed or a removed route that breaks a
 * rule is reported at authoring time. Pure; never throws.
 */
export function validatePlatformingBySetting(
  manifest: ThreeLocationManifest,
  context: PlatformingContext,
): PlatformingSettingIssue[] {
  const variants = manifest.platformingBySetting;
  if (variants === undefined) return [];
  const issues: PlatformingSettingIssue[] = [];
  const report = (path: string, message: string) => issues.push({ path, message });
  if (!isRecord(variants)) {
    return [{ path: 'platformingBySetting', message: 'must be an object keyed by setting' }];
  }
  const liveIds = new Set<string>();
  const hazardIds = new Set<string>();
  for (const spec of [manifest.platforming, ...Object.values(manifest.platformingByBand ?? {})]) {
    spec?.platforms.forEach((platform) => liveIds.add(platform.id));
    spec?.hazards?.forEach((hazard) => hazardIds.add(hazard.id));
  }
  for (const binding of manifest.extensions) {
    const list = binding.config.capabilities;
    if (binding.extensionId !== BRIDGE_ID || !Array.isArray(list)) continue;
    for (const entry of list) {
      const config = isRecord(entry) && isRecord(entry.config) ? entry.config : undefined;
      for (const key of ['platforms'] as const) {
        const items = config?.[key];
        if (Array.isArray(items)) items.forEach((i) => isRecord(i) && liveIds.add(String(i.id)));
      }
      for (const key of ['hazards', 'telegraphed', 'rollers'] as const) {
        const items = config?.[key];
        if (Array.isArray(items)) items.forEach((i) => isRecord(i) && hazardIds.add(String(i.id)));
      }
    }
  }
  for (const [key, variant] of Object.entries(variants)) {
    const path = `platformingBySetting.${key}`;
    if (!PLATFORMING_SETTINGS.includes(key as PlatformingSettingValue)) {
      report(path, 'must be RELAXED, STANDARD or CHALLENGE');
      continue;
    }
    if (!isRecord(variant)) {
      report(path, 'must be an object');
      continue;
    }
    const v = variant as PlatformingSettingVariant;
    for (const [field, limit] of [
      ['coyoteTimeMs', JUMP_LIMITS.coyoteTimeMs],
      ['jumpBufferMs', JUMP_LIMITS.jumpBufferMs],
    ] as const) {
      const value = v.jump?.[field];
      if (value !== undefined && !inRange(value, limit.min, limit.max)) {
        report(`${path}.jump.${field}`, `must be ${limit.min} to ${limit.max}`);
      }
    }
    if (v.commitDwellSeconds !== undefined && !isValidCommitDwell(v.commitDwellSeconds)) {
      report(`${path}.commitDwellSeconds`, '0.2 to 2.0 seconds');
    }
    if (
      v.platformSpeedScale !== undefined &&
      !inRange(
        v.platformSpeedScale,
        PLATFORM_SPEED_SCALE_LIMITS.min,
        PLATFORM_SPEED_SCALE_LIMITS.max,
      )
    ) {
      report(
        `${path}.platformSpeedScale`,
        `must be ${PLATFORM_SPEED_SCALE_LIMITS.min} to ${PLATFORM_SPEED_SCALE_LIMITS.max}`,
      );
    }
    for (const [id, value] of Object.entries(v.hazards ?? {})) {
      if (typeof value?.enabled !== 'boolean')
        report(`${path}.hazards.${id}`, 'needs enabled: true or false');
      if (!hazardIds.has(id)) report(`${path}.hazards.${id}`, 'is not a hazard of this location');
    }
    for (const id of v.removePlatforms ?? []) {
      if (!liveIds.has(id))
        report(`${path}.removePlatforms`, `"${id}" is not a platform of this location`);
    }
    for (const platform of v.addPlatforms ?? []) {
      if (liveIds.has(platform.id)) {
        report(`${path}.addPlatforms`, `"${platform.id}" already exists; an added id must be new`);
      }
    }
    const bases: [string, PlatformingSpec | undefined][] = [
      ['platforming', manifest.platforming],
      ...Object.entries(manifest.platformingByBand ?? {}).map(
        ([band, spec]): [string, PlatformingSpec | undefined] => [
          `platformingByBand.${band}`,
          spec,
        ],
      ),
    ];
    for (const [label, spec] of bases) {
      const patched = patchPlatforming(spec, v);
      if (patched === spec) continue;
      for (const issue of validatePlatforming(patched, context)) {
        report(`${path} over ${label}`, `${issue.path}: ${issue.message}`);
      }
    }
  }
  return issues;
}
