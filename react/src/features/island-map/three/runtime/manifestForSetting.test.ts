import { describe, expect, it } from 'vitest';
import type { ThreeLocationManifest } from './locationManifest';
import { manifestForBand } from './manifestForBand';
import {
  DEFAULT_COMMIT_DWELL_BY_SETTING,
  manifestForSetting,
  normalizePlatformingRange,
  normalizePlatformingSetting,
  resolveVisitPlatformingSetting,
  validatePlatformingBySetting,
  visitPlatformingChoices,
} from './manifestForSetting';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { validateLocationManifest } from './validateLocationManifest';
import { SOURCE_MANIFEST_REGISTRIES } from './sourceManifestRegistries';

/** TR2 ER-06: the platforming setting patches the manifest; the band variants stay as they were. */

const raft = {
  id: 'raft',
  size: { width: 2, height: 0.5, depth: 2 },
  position: { x: 6, y: 0, z: -2 },
  motion: { path: [{ x: 3, y: 0, z: 0 }], speed: 1, pauseSeconds: 2 },
};
const sproutRaft = { ...raft, id: 'sprout-raft', motion: { ...raft.motion, speed: 2 } };
const ladder = {
  id: 'ladder',
  size: { width: 1, height: 1.6, depth: 1 },
  position: { x: -6, y: 0, z: -2 },
};
const water = { id: 'water', rect: { id: 'water', minX: 4, maxX: 5, minZ: -4, maxZ: 0 } };

function targetsConfig(dwell?: number): ThreeLocationManifest['extensions'] {
  return [
    {
      extensionId: 'engineBridge',
      config: {
        capabilities: [
          {
            id: 'gameplay.targets',
            config: { targets: [], ...(dwell ? { commitDwellSeconds: dwell } : {}) },
          },
          {
            id: 'gameplay.hazards',
            config: { hazards: [{ id: 'engine-lava' }, { id: 'engine-pit' }], telegraphed: [] },
          },
          {
            id: 'gameplay.platforms',
            config: {
              platforms: [
                { id: 'engine-raft', moving: { speed: 1, path: [] } },
                { id: 'engine-bonus' },
              ],
            },
          },
        ],
      },
    },
  ];
}

const AUTHORED: ThreeLocationManifest = {
  ...WELCOME_HARBOR_MANIFEST,
  extensions: [],
  platforming: {
    platforms: [raft],
    hazards: [water],
    checkpoints: [{ id: 'start', x: 0, z: -4, label: 'the steps' }],
  },
  platformingByBand: { SPROUT: { platforms: [sproutRaft] } },
  platformingBySetting: {
    RELAXED: {
      jump: { coyoteTimeMs: 200, jumpBufferMs: 250 },
      platformSpeedScale: 0.5,
      hazards: { water: { enabled: false } },
      addPlatforms: [ladder],
    },
    CHALLENGE: { platformSpeedScale: 1.5, removePlatforms: ['raft'] },
  },
};

const speedOf = (m: ThreeLocationManifest, id: string) =>
  m.platforming?.platforms.find((p) => p.id === id)?.motion?.speed;

describe('manifestForSetting', () => {
  it('returns the very same manifest when none authors platformingBySetting, for any setting', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      if (manifest.platformingBySetting) continue;
      for (const setting of ['RELAXED', 'STANDARD', 'CHALLENGE', 'bogus', undefined, null]) {
        expect(manifestForSetting(manifest, setting)).toBe(manifest);
      }
    }
    expect(SOURCE_LOCATION_MANIFESTS.some((m) => m.platformingBySetting)).toBe(false);
  });

  it('falls back to STANDARD for an unknown value and never throws', () => {
    for (const bad of [undefined, null, 'relaxed', 'EASY', 3, {}, []]) {
      expect(normalizePlatformingSetting(bad)).toBe('STANDARD');
      expect(() => manifestForSetting(AUTHORED, bad)).not.toThrow();
      expect(manifestForSetting(AUTHORED, bad)).toEqual(manifestForSetting(AUTHORED, 'STANDARD'));
    }
  });

  it('STANDARD with no STANDARD variant leaves platforming and movement as authored', () => {
    const out = manifestForSetting(AUTHORED, 'STANDARD');
    expect(out.platforming).toBe(AUTHORED.platforming);
    expect(out.movement).toBe(AUTHORED.movement);
  });

  it('RELAXED overrides coyote and buffer, scales speed, drops a hazard and adds a platform', () => {
    const out = manifestForSetting(AUTHORED, 'RELAXED');
    expect(out.movement?.jump).toMatchObject({ coyoteTimeMs: 200, jumpBufferMs: 250 });
    expect(speedOf(out, 'raft')).toBe(0.5);
    expect(out.platforming?.hazards).toEqual([]);
    expect(out.platforming?.platforms.map((p) => p.id)).toEqual(['raft', 'ladder']);
  });

  it('CHALLENGE scales up and removes an optional platform', () => {
    const out = manifestForSetting(AUTHORED, 'CHALLENGE');
    expect(out.platforming?.platforms).toEqual([]);
    expect(out.platforming?.hazards).toEqual([water]);
    expect(out.movement).toBe(AUTHORED.movement);
  });

  it('does not mutate its input', () => {
    const before = JSON.stringify(AUTHORED);
    manifestForSetting(AUTHORED, 'RELAXED');
    manifestForSetting(AUTHORED, 'CHALLENGE');
    expect(JSON.stringify(AUTHORED)).toBe(before);
  });

  it('clamps a scaled speed to the platform limits and ignores a scale outside 0.5 to 1.5', () => {
    const fast = {
      ...AUTHORED,
      platformingBySetting: { CHALLENGE: { platformSpeedScale: 1.5 } },
      platforming: { platforms: [{ ...raft, motion: { ...raft.motion, speed: 3.5 } }] },
    };
    expect(speedOf(manifestForSetting(fast, 'CHALLENGE'), 'raft')).toBe(4);
    const slow = {
      ...AUTHORED,
      platformingBySetting: { RELAXED: { platformSpeedScale: 0.5 } },
      platforming: { platforms: [{ ...raft, motion: { ...raft.motion, speed: 0.3 } }] },
    };
    expect(speedOf(manifestForSetting(slow, 'RELAXED'), 'raft')).toBe(0.2);
    const wild = {
      ...AUTHORED,
      platformingBySetting: { RELAXED: { platformSpeedScale: 9, jump: { coyoteTimeMs: 9999 } } },
    };
    const out = manifestForSetting(wild, 'RELAXED');
    expect(speedOf(out, 'raft')).toBe(1);
    expect(out.movement).toBe(AUTHORED.movement);
  });

  it('applies the setting over the band variant, and band variants are untouched without a setting patch', () => {
    const sprouts = manifestForBand(AUTHORED, 'SPROUT');
    expect(speedOf(sprouts, 'sprout-raft')).toBe(2);
    expect(speedOf(manifestForSetting(sprouts, 'STANDARD'), 'sprout-raft')).toBe(2);
    // RELAXED patches the band's own platforms, not the base ones.
    const relaxed = manifestForSetting(sprouts, 'RELAXED');
    expect(speedOf(relaxed, 'sprout-raft')).toBe(1);
    expect(relaxed.platforming?.platforms.some((p) => p.id === 'raft')).toBe(false);
    expect(AUTHORED.platformingByBand?.SPROUT?.platforms[0]).toBe(sproutRaft);
    // A manifest with a band variant and no setting variant is identical to before.
    const bandOnly = { ...AUTHORED, platformingBySetting: undefined };
    expect(manifestForSetting(manifestForBand(bandOnly, 'SPROUT'), 'RELAXED').platforming).toBe(
      bandOnly.platformingByBand?.SPROUT,
    );
  });

  it('skips an added platform whose id already exists', () => {
    const dup = { ...AUTHORED, platformingBySetting: { RELAXED: { addPlatforms: [raft] } } };
    expect(manifestForSetting(dup, 'RELAXED').platforming?.platforms).toHaveLength(1);
  });

  it('merges the setting tuning last, over the scaled values', () => {
    const m: ThreeLocationManifest = {
      ...AUTHORED,
      platforming: { platforms: [raft], tuning: { raft: { speed: 1, pauseSeconds: 2 } } },
      platformingBySetting: {
        RELAXED: { platformSpeedScale: 0.5, platformTuning: { raft: { pauseSeconds: 3 } } },
      },
    };
    expect(manifestForSetting(m, 'RELAXED').platforming?.tuning?.raft).toEqual({
      speed: 0.5,
      pauseSeconds: 3,
    });
  });

  describe('commit dwell and the engine bridge', () => {
    const base = (
      dwell: number | undefined,
      variants: ThreeLocationManifest['platformingBySetting'],
    ) => ({
      ...AUTHORED,
      extensions: targetsConfig(dwell),
      platformingBySetting: variants,
    });
    const dwellOf = (m: ThreeLocationManifest) => {
      const caps = m.extensions[0]!.config.capabilities as {
        id: string;
        config: Record<string, unknown>;
      }[];
      return caps.find((c) => c.id === 'gameplay.targets')!.config.commitDwellSeconds;
    };

    it('uses 0.8, 0.5 and 0.4 by default when the manifest authors a platformingBySetting', () => {
      const m = base(undefined, {});
      expect(DEFAULT_COMMIT_DWELL_BY_SETTING).toEqual({
        RELAXED: 0.8,
        STANDARD: 0.5,
        CHALLENGE: 0.4,
      });
      expect(dwellOf(manifestForSetting(m, 'RELAXED'))).toBe(0.8);
      expect(dwellOf(manifestForSetting(m, 'STANDARD'))).toBe(0.5);
      expect(dwellOf(manifestForSetting(m, 'CHALLENGE'))).toBe(0.4);
    });

    it('keeps an authored dwell, and an explicit setting dwell wins over it', () => {
      expect(dwellOf(manifestForSetting(base(0.9, {}), 'CHALLENGE'))).toBe(0.9);
      const m = base(0.9, { CHALLENGE: { commitDwellSeconds: 0.3 } });
      expect(dwellOf(manifestForSetting(m, 'CHALLENGE'))).toBe(0.3);
    });

    it('ignores a dwell outside 0.2 to 2.0', () => {
      const m = base(undefined, { RELAXED: { commitDwellSeconds: 9 } });
      expect(dwellOf(manifestForSetting(m, 'RELAXED'))).toBe(0.8);
    });

    it('leaves a manifest without gameplay.targets alone and does not invent one', () => {
      const m = {
        ...AUTHORED,
        extensions: [{ extensionId: 'engineBridge', config: { capabilities: [] } }],
      };
      expect(JSON.stringify(manifestForSetting(m, 'RELAXED').extensions)).toBe(
        JSON.stringify(m.extensions),
      );
    });

    it('scales and removes engine platforms and removes engine hazards', () => {
      const m = base(undefined, {
        RELAXED: {
          platformSpeedScale: 0.5,
          hazards: { 'engine-lava': { enabled: false } },
          removePlatforms: ['engine-bonus'],
        },
      });
      const caps = manifestForSetting(m, 'RELAXED').extensions[0]!.config.capabilities as {
        id: string;
        config: {
          platforms?: { id: string; moving?: { speed: number } }[];
          hazards?: { id: string }[];
        };
      }[];
      const platforms = caps.find((c) => c.id === 'gameplay.platforms')!.config.platforms!;
      expect(platforms.map((p) => p.id)).toEqual(['engine-raft']);
      expect(platforms[0]!.moving!.speed).toBe(0.5);
      expect(
        caps.find((c) => c.id === 'gameplay.hazards')!.config.hazards!.map((h) => h.id),
      ).toEqual(['engine-pit']);
    });
  });
});

describe('TR2 ER-03 / ER-06: a setting switches rolling movers off', () => {
  const withRollers = (
    variants: ThreeLocationManifest['platformingBySetting'],
  ): ThreeLocationManifest => ({
    ...AUTHORED,
    extensions: [
      {
        extensionId: 'engineBridge',
        config: {
          capabilities: [
            {
              id: 'gameplay.rollers',
              config: {
                rollers: [
                  { id: 'cc-log-1', speed: 2 },
                  { id: 'cc-log-2', speed: 2 },
                ],
              },
            },
          ],
        },
      },
    ],
    platformingBySetting: variants,
  });
  const rollersOf = (m: ThreeLocationManifest) =>
    (
      m.extensions[0]!.config.capabilities as {
        config: { rollers: { id: string; enabled?: boolean }[] };
      }[]
    )[0]!.config.rollers;

  it('hazards[id].enabled false makes that roller inert for the setting, and keeps the others', () => {
    const m = withRollers({ RELAXED: { hazards: { 'cc-log-1': { enabled: false } } } });
    expect(rollersOf(manifestForSetting(m, 'RELAXED'))).toEqual([
      { id: 'cc-log-1', speed: 2, enabled: false },
      { id: 'cc-log-2', speed: 2 },
    ]);
    expect(rollersOf(manifestForSetting(m, 'STANDARD'))).toEqual(rollersOf(m));
    expect(rollersOf(m)[0]).not.toHaveProperty('enabled'); // the input is never mutated
  });

  it('validation accepts a roller id as a hazard of this location', () => {
    const m = withRollers({ RELAXED: { hazards: { 'cc-log-1': { enabled: false } } } });
    const issues = validatePlatformingBySetting(m, {
      propIds: new Set<string>(),
      zoneIds: new Set<string>(),
      bounds: m.bounds,
      solids: [],
    });
    expect(issues).toEqual([]);
  });
});

describe('validatePlatformingBySetting', () => {
  const ctx = (m: ThreeLocationManifest) => ({
    propIds: new Set<string>(),
    zoneIds: new Set<string>(),
    bounds: m.bounds,
    solids: [],
  });

  it('accepts the authored fixture, and nothing for a manifest without settings', () => {
    expect(validatePlatformingBySetting(AUTHORED, ctx(AUTHORED))).toEqual([]);
    expect(validatePlatformingBySetting(WELCOME_HARBOR_MANIFEST, ctx(AUTHORED))).toEqual([]);
  });

  it('reports every kind of out-of-limit value', () => {
    const bad = {
      ...AUTHORED,
      platformingBySetting: {
        RELAXED: {
          jump: { coyoteTimeMs: 500, jumpBufferMs: -1 },
          commitDwellSeconds: 5,
          platformSpeedScale: 2,
          hazards: { nope: { enabled: false } },
          removePlatforms: ['nope'],
          addPlatforms: [raft],
        },
        EASY: {},
      },
    } as unknown as ThreeLocationManifest;
    const paths = validatePlatformingBySetting(bad, ctx(bad)).map((i) => i.path);
    for (const expected of [
      'platformingBySetting.RELAXED.jump.coyoteTimeMs',
      'platformingBySetting.RELAXED.jump.jumpBufferMs',
      'platformingBySetting.RELAXED.commitDwellSeconds',
      'platformingBySetting.RELAXED.platformSpeedScale',
      'platformingBySetting.RELAXED.hazards.nope',
      'platformingBySetting.RELAXED.removePlatforms',
      'platformingBySetting.RELAXED.addPlatforms',
      'platformingBySetting.EASY',
    ]) {
      expect(paths).toContain(expected);
    }
  });

  it('checks the platforming a setting resolves to (an added platform too thin to land on)', () => {
    const bad = {
      ...AUTHORED,
      platformingBySetting: {
        RELAXED: {
          addPlatforms: [{ ...ladder, id: 'sliver', size: { width: 0.2, height: 1, depth: 0.2 } }],
        },
      },
    };
    expect(validatePlatformingBySetting(bad, ctx(bad)).length).toBeGreaterThan(0);
  });

  it('is part of validateLocationManifest', () => {
    const bad = { ...AUTHORED, platformingBySetting: { RELAXED: { platformSpeedScale: 7 } } };
    const issues = validateLocationManifest(bad, SOURCE_MANIFEST_REGISTRIES);
    expect(issues.some((i) => i.path === 'platformingBySetting.RELAXED.platformSpeedScale')).toBe(
      true,
    );
  });
});

describe('ADR-077 decision 5: the child per-visit easier choice (GitHub #187)', () => {
  it('normalizes the served range: defaults, unknown values, and never harder than the parent', () => {
    expect(normalizePlatformingRange(undefined)).toEqual({
      setting: 'STANDARD',
      easiestAllowed: 'RELAXED',
    });
    expect(normalizePlatformingRange({ setting: 'CHALLENGE' })).toEqual({
      setting: 'CHALLENGE',
      easiestAllowed: 'RELAXED',
    });
    expect(normalizePlatformingRange({ setting: 'nope', easiestAllowed: 'bad' })).toEqual({
      setting: 'STANDARD',
      easiestAllowed: 'STANDARD',
    });
    // An easiest-allowed harder than the setting is clamped: no choice, never harder.
    expect(normalizePlatformingRange({ setting: 'RELAXED', easiestAllowed: 'CHALLENGE' })).toEqual({
      setting: 'RELAXED',
      easiestAllowed: 'RELAXED',
    });
  });

  it('offers the settings from easiest allowed up to the parent setting, easiest first', () => {
    expect(visitPlatformingChoices({ setting: 'CHALLENGE', easiestAllowed: 'RELAXED' })).toEqual([
      'RELAXED',
      'STANDARD',
      'CHALLENGE',
    ]);
    expect(visitPlatformingChoices({ setting: 'CHALLENGE', easiestAllowed: 'STANDARD' })).toEqual([
      'STANDARD',
      'CHALLENGE',
    ]);
    // Equal values turn the choice off: one entry, the control is hidden.
    expect(visitPlatformingChoices({ setting: 'STANDARD', easiestAllowed: 'STANDARD' })).toEqual([
      'STANDARD',
    ]);
    expect(visitPlatformingChoices({ setting: 'RELAXED', easiestAllowed: 'RELAXED' })).toEqual([
      'RELAXED',
    ]);
  });

  it('plays the child choice only inside the range, else the parent setting', () => {
    const range = { setting: 'STANDARD', easiestAllowed: 'RELAXED' } as const;
    expect(resolveVisitPlatformingSetting(range)).toBe('STANDARD');
    expect(resolveVisitPlatformingSetting(range, 'RELAXED')).toBe('RELAXED');
    expect(resolveVisitPlatformingSetting(range, 'STANDARD')).toBe('STANDARD');
    // Never harder than the parent chose, and never easier than allowed.
    expect(resolveVisitPlatformingSetting(range, 'CHALLENGE')).toBe('STANDARD');
    expect(
      resolveVisitPlatformingSetting(
        { setting: 'CHALLENGE', easiestAllowed: 'STANDARD' },
        'RELAXED',
      ),
    ).toBe('CHALLENGE');
    expect(resolveVisitPlatformingSetting(range, 'nonsense')).toBe('STANDARD');
    expect(resolveVisitPlatformingSetting(undefined, 'RELAXED')).toBe('RELAXED');
  });
});
