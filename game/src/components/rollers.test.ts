import { describe, expect, it } from 'vitest';
import { PLAYER_ENTITY_ID, PlayerTransformComponent } from '../contracts/player';
import type { ValidationResult } from '../core/errors';
import { onPresentation } from './common';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import {
  createRollerLane,
  cycleSecondsOf,
  rollerStateAt,
  rollerTouches,
  RollersService,
  ROLLER_LIMITS,
  validateRollersAgainstLayout,
  validateRollersConfig,
  type RollerSpec,
  type RollersConfig,
} from './rollers';
import { validateCheckpointsConfig } from './checkpoints';
import { validateHazardsConfig } from './hazards';
import { createHarness, type Harness } from './testHarness';

/** The validated value of a result that must be valid. */
function valid<T>(result: ValidationResult<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value;
}

const harness = () => createHarness(registerGameplayComponents);

const CHECKPOINTS = {
  checkpoints: [
    {
      id: 'cp.start',
      courseId: 'ravine',
      position: { x: -4, y: 0, z: 0 },
      yaw: 0,
      label: 'the start',
    },
    {
      id: 'cp.alcove',
      courseId: 'ravine',
      position: { x: 40, y: 0, z: 0 },
      yaw: 0,
      label: 'an alcove',
    },
  ],
};

/** A straight 12 m lane along +x, 2 m/s: 6 s of rolling. Cycle: 2 rest + 2 telegraph + 6 roll. */
const LOG = {
  id: 'log.a',
  start: { x: 0, y: 0, z: 0 },
  path: [{ x: 12, y: 0, z: 0 }],
  speed: 2,
  radius: 0.3,
  width: 3,
  telegraphSeconds: 2,
  restSeconds: 2,
  checkpointId: 'cp.start',
  messageKey: 'hazard.log.bump',
};

function spec(extra: Record<string, unknown> = {}): RollerSpec {
  return valid(validateRollersConfig({ rollers: [{ ...LOG, ...extra }] })).rollers[0]!;
}

async function start(h: Harness, rollers: unknown[] = [LOG], extra: Record<string, unknown> = {}) {
  await h.start([
    { id: 'gameplay.checkpoints', config: CHECKPOINTS },
    { id: 'gameplay.rollers', config: { rollers, ...extra } },
  ]);
}

const names = (h: Harness) => h.events.map((e) => e.name).filter((n) => /^Roller|^Hazard/.test(n));

describe('rollers: deterministic state', () => {
  const s = spec();
  const lane = createRollerLane(s);

  it('is a pure function of time: same time, same state, in any order', () => {
    const times = [0, 1.9, 2, 3.99, 4, 5.5, 9.99, 10, 25.3];
    const first = times.map((t) => rollerStateAt(s, lane, t));
    const again = [...times]
      .reverse()
      .map((t) => rollerStateAt(s, lane, t))
      .reverse();
    expect(again).toEqual(first);
  });

  it('cycles REST, TELEGRAPH, ROLLING and repeats', () => {
    expect(cycleSecondsOf(s, lane)).toBeCloseTo(10);
    const phase = (t: number) => rollerStateAt(s, lane, t).phase;
    expect([phase(0), phase(1.99), phase(2), phase(3.99), phase(4), phase(9.99)]).toEqual([
      'REST',
      'REST',
      'TELEGRAPH',
      'TELEGRAPH',
      'ROLLING',
      'ROLLING',
    ]);
    expect([phase(10), phase(12), phase(14)]).toEqual(['REST', 'TELEGRAPH', 'ROLLING']);
  });

  it('rolls along the lane at the authored speed, with angle = distance / radius', () => {
    const state = rollerStateAt(s, lane, 4 + 2.5);
    expect(state.distance).toBeCloseTo(5);
    expect(state.position.x).toBeCloseTo(5);
    expect(state.rollAngle).toBeCloseTo(5 / 0.3);
    expect(state.heading).toBeCloseTo(Math.PI / 2);
    expect(state.visible).toBe(true);
    const resting = rollerStateAt(s, lane, 1);
    expect(resting.visible).toBe(false);
    expect(resting.rollAngle).toBe(0);
    expect(resting.position).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('follows a bent lane and turns its heading with the leg', () => {
    const bent = spec({
      path: [
        { x: 4, y: 0, z: 0 },
        { x: 4, y: 0, z: 6 },
      ],
    });
    const bentLane = createRollerLane(bent);
    expect(bentLane.length).toBeCloseTo(10);
    const first = rollerStateAt(bent, bentLane, 4 + 1);
    expect(first.position.x).toBeCloseTo(2);
    expect(first.heading).toBeCloseTo(Math.PI / 2);
    const second = rollerStateAt(bent, bentLane, 4 + 3);
    expect(second.position.x).toBeCloseTo(4);
    expect(second.position.z).toBeCloseTo(2);
    expect(second.heading).toBeCloseTo(0);
  });

  it('is dormant before startDelaySeconds, then starts with a telegraph', () => {
    const late = spec({ startDelaySeconds: 5, restSeconds: 0 });
    const lateLane = createRollerLane(late);
    expect(rollerStateAt(late, lateLane, 4.9).phase).toBe('REST');
    expect(rollerStateAt(late, lateLane, 5).phase).toBe('TELEGRAPH');
    expect(rollerStateAt(late, lateLane, 7).phase).toBe('ROLLING');
  });

  it('a disabled roller is always at rest', () => {
    const off = spec({ enabled: false });
    const offLane = createRollerLane(off);
    for (const t of [0, 3, 5, 12]) {
      expect(rollerStateAt(off, offLane, t).phase).toBe('REST');
    }
  });
});

describe('rollers: contact geometry', () => {
  const s = spec();
  const lane = createRollerLane(s);
  const rolling = rollerStateAt(s, lane, 4 + 2.5); // at x = 5

  it('touches a child on the log, not one beside, ahead of, or above it', () => {
    expect(rollerTouches(s, rolling, { x: 5, y: 0, z: 0 })).toBe(true);
    expect(rollerTouches(s, rolling, { x: 5.4, y: 0, z: 1 })).toBe(true);
    expect(rollerTouches(s, rolling, { x: 5, y: 0, z: 2.5 })).toBe(false); // beside the lane
    expect(rollerTouches(s, rolling, { x: 7, y: 0, z: 0 })).toBe(false); // ahead of it
    expect(rollerTouches(s, rolling, { x: 5, y: 0.6, z: 0 })).toBe(false); // jumped clear
  });

  it('never touches while resting or telegraphing', () => {
    for (const t of [0, 1, 2, 3.5]) {
      expect(rollerTouches(s, rollerStateAt(s, lane, t), { x: 0, y: 0, z: 0 })).toBe(false);
    }
  });
});

describe('rollers: telegraph and events', () => {
  it('a telegraph precedes every roll by the authored lead time, for three cycles', async () => {
    const h = harness();
    await start(h, [{ ...LOG, telegraphSeconds: 2.5 }]);
    h.advance(32);
    const seen = h.events.filter((e) => /^Roller/.test(e.name));
    expect(seen.map((e) => e.name).slice(0, 6)).toEqual([
      'RollerTelegraphed',
      'RollerStarted',
      'RollerEnded',
      'RollerTelegraphed',
      'RollerStarted',
      'RollerEnded',
    ]);
    const telegraphed = seen[0]!.payload as {
      rollerId: string;
      laneId: string;
      secondsToRoll: number;
    };
    expect(telegraphed.rollerId).toBe('log.a');
    expect(telegraphed.laneId).toBe('log.a');
    expect(telegraphed.secondsToRoll).toBeGreaterThanOrEqual(2.4);
    h.dispose();
  });

  it('closes every roll with RollerEnded also with no rest (the next warning follows at once)', async () => {
    const h = harness();
    await start(h, [{ ...LOG, telegraphSeconds: 1.5, restSeconds: 0 }]);
    h.advance(32);
    const names = h.events.filter((e) => /^Roller/.test(e.name)).map((e) => e.name);
    expect(names.slice(0, 6)).toEqual([
      'RollerTelegraphed',
      'RollerStarted',
      'RollerEnded',
      'RollerTelegraphed',
      'RollerStarted',
      'RollerEnded',
    ]);
    h.dispose();
  });

  it('measures the lead from event to start in simulated time', async () => {
    const h = harness();
    await start(h, [{ ...LOG, telegraphSeconds: 1.5, restSeconds: 1 }]);
    const marks: { name: string; step: number }[] = [];
    let step = 0;
    for (const n of ['RollerTelegraphed', 'RollerStarted'] as const) {
      onPresentation(h.runtime, n, () => marks.push({ name: n, step }));
    }
    for (let i = 0; i < 60 * 24; i += 1) {
      step += 1;
      h.advance(1 / 60);
    }
    const telegraphs = marks.filter((m) => m.name === 'RollerTelegraphed');
    const starts = marks.filter((m) => m.name === 'RollerStarted');
    expect(starts.length).toBeGreaterThanOrEqual(2);
    starts.forEach((started, i) => {
      expect((started.step - telegraphs[i]!.step) / 60).toBeGreaterThanOrEqual(1.5 - 1 / 30);
    });
    h.dispose();
  });

  it('announces the first telegraph even with no rest and no start delay', async () => {
    const h = harness();
    await start(h, [{ ...LOG, restSeconds: 0 }]);
    h.advance(0.1);
    expect(h.eventsNamed('RollerTelegraphed')).toHaveLength(1);
    h.dispose();
  });

  it('shares a steady warning under reduced motion', async () => {
    const h = harness();
    h.settings.reducedMotion = true;
    await start(h);
    h.advance(2.5);
    const e = h.eventsNamed('RollerTelegraphed')[0] as { steadyWarning: boolean };
    expect(e.steadyWarning).toBe(true);
    h.dispose();
  });

  it('exposes the live state for the renderer through the service', async () => {
    const h = harness();
    await start(h);
    const api = h.runtime.services.require(RollersService);
    h.advance(6);
    const state = api.stateOf('log.a')!;
    expect(state.phase).toBe('ROLLING');
    expect(state.position.x).toBeCloseTo((6 - 4) * 2, 1);
    expect(api.states().map((r) => r.id)).toEqual(['log.a']);
    h.dispose();
  });

  it('a disabled roller emits nothing and never recovers the child', async () => {
    const h = harness();
    await start(h, [{ ...LOG, enabled: false }]);
    h.setPlayer({ x: 5, y: 0, z: 0 });
    h.advance(30);
    expect(names(h)).toEqual([]);
    h.dispose();
  });

  it('with no rollers configured nothing is emitted', async () => {
    const h = harness();
    await start(h, []);
    h.advance(5);
    expect(names(h)).toEqual([]);
    h.dispose();
  });
});

describe('rollers: contact is a hazard recovery request', () => {
  it('requests recovery to the named checkpoint once', async () => {
    const h = harness();
    await start(h);
    // Stand where the log will be at t = 6.5 (x = 5): untouched until it arrives.
    h.setPlayer({ x: 5, y: 0, z: 0 });
    h.advance(5.9);
    expect(h.eventsNamed('HazardRecoveryRequested')).toEqual([]);
    h.advance(1.5);
    const requests = h.eventsNamed('HazardRecoveryRequested') as {
      hazardId: string;
      hazardKind: string;
      reason: string;
      checkpointId: string;
      messageKey: string;
    }[];
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      hazardId: 'log.a',
      hazardKind: 'LOG',
      reason: 'HAZARD',
      checkpointId: 'cp.start',
      messageKey: 'hazard.log.bump',
    });
    expect(h.claims).toEqual([]);
    h.dispose();
  });

  it('a child left in the log is asked again only after the cooldown', async () => {
    const h = harness();
    // A slow log (0.5 m/s) stays on the child for about 2.2 s.
    await start(h, [{ ...LOG, speed: 0.5, path: [{ x: 4, y: 0, z: 0 }] }]);
    h.setPlayer({ x: 1, y: 0, z: 0 });
    const marks: number[] = [];
    let elapsed = 0;
    onPresentation(h.runtime, 'HazardRecoveryRequested', () => marks.push(elapsed));
    for (let i = 0; i < 60 * 12; i += 1) {
      elapsed += 1 / 60;
      h.advance(1 / 60);
    }
    expect(marks.length).toBeGreaterThanOrEqual(2);
    expect(marks[1]! - marks[0]!).toBeGreaterThanOrEqual(1.5 - 1 / 30);
    h.dispose();
  });

  it('a child jumping over the log is not touched', async () => {
    const h = harness();
    await start(h);
    h.setPlayer({ x: 5, y: 0.7, z: 0 });
    h.advance(8);
    expect(h.eventsNamed('HazardRecoveryRequested')).toEqual([]);
    h.dispose();
  });

  it('a child in the declared alcove is safe even beside a rolling log', async () => {
    const h = harness();
    await start(h, [
      { ...LOG, route: 'REQUIRED', safeLane: { minX: 4, maxX: 6, minZ: -3, maxZ: -1.6 } },
    ]);
    h.setPlayer({ x: 5, y: 0, z: -1.7 });
    h.advance(8);
    expect(h.eventsNamed('HazardRecoveryRequested')).toEqual([]);
    h.dispose();
  });

  it('prefers the latest checkpoint reached, as every hazard does', async () => {
    const h = harness();
    await start(h);
    h.setPlayer({ x: 40, y: 0, z: 0 }); // standing in cp.alcove
    h.advance(0.1);
    h.setPlayer({ x: 6.5, y: 0, z: 0 });
    h.advance(8);
    const requests = h.eventsNamed('HazardRecoveryRequested') as { checkpointId: string }[];
    expect(requests[0]?.checkpointId).toBe('cp.alcove');
    h.dispose();
  });

  it('never moves the player itself (the host recovers)', async () => {
    const h = harness();
    await start(h);
    h.setPlayer({ x: 5, y: 0, z: 0 });
    h.advance(8);
    const entity = h.runtime.world.bySemanticId(PLAYER_ENTITY_ID)!;
    expect(h.runtime.world.get(entity, PlayerTransformComponent)!.position.x).toBe(5);
    h.dispose();
  });
});

describe('rollers: validation', () => {
  const issuesOf = (rollers: unknown[], extra: Record<string, unknown> = {}) =>
    validateRollersConfig({ rollers, ...extra }).issues.map((i) => `${i.path}: ${i.message}`);

  it('accepts a minimal roller and applies defaults', () => {
    const s = spec();
    expect(s).toMatchObject({ kind: 'LOG', laneId: 'log.a', enabled: true, route: 'OPTIONAL' });
    expect(s.startDelaySeconds).toBe(0);
  });

  it('enforces a warning of at least 1.5 s', () => {
    expect(issuesOf([{ ...LOG, telegraphSeconds: 1.4 }])).toEqual([
      'rollers[0].telegraphSeconds: must be a number from 1.5 to 10',
    ]);
    expect(issuesOf([{ ...LOG, telegraphSeconds: 1.5 }])).toEqual([]);
  });

  it('bounds speed, radius, width, waypoints, lane length and count', () => {
    expect(issuesOf([{ ...LOG, speed: 4.5 }])).toHaveLength(1);
    expect(issuesOf([{ ...LOG, speed: 0.1 }])).toHaveLength(1);
    expect(issuesOf([{ ...LOG, radius: 2 }])).toHaveLength(1);
    expect(issuesOf([{ ...LOG, width: 20 }])).toHaveLength(1);
    expect(issuesOf([{ ...LOG, path: [] }])).not.toEqual([]);
    expect(
      issuesOf([{ ...LOG, path: Array.from({ length: 9 }, (_, i) => ({ x: i + 1, y: 0, z: 0 })) }]),
    ).not.toEqual([]);
    expect(issuesOf([{ ...LOG, path: [{ x: 0.2, y: 0, z: 0 }] }])[0]).toMatch(/at least 1 m/);
    expect(
      issuesOf([
        {
          ...LOG,
          path: [
            { x: 50, y: 0, z: 0 },
            { x: 50, y: 0, z: 50 },
            { x: 0, y: 0, z: 50 },
          ],
        },
      ])[0],
    ).toMatch(/longer than 120 m/);
    const many = Array.from({ length: ROLLER_LIMITS.maxCount + 1 }, (_, i) => ({
      ...LOG,
      id: `log.${i}`,
    }));
    expect(issuesOf(many)[0]).toMatch(/more than 16/);
  });

  it('reports duplicate ids, bad kinds and non-boolean enabled', () => {
    expect(issuesOf([LOG, LOG])).toEqual(['rollers[1].id: duplicate id "log.a"']);
    expect(issuesOf([{ ...LOG, kind: 'log' }])[0]).toMatch(/UPPER_SNAKE/);
    expect(issuesOf([{ ...LOG, enabled: 'no' }])[0]).toMatch(/true or false/);
  });

  it('requires an alcove on a required route that does not overlap the lane', () => {
    expect(issuesOf([{ ...LOG, route: 'REQUIRED' }])[0]).toMatch(/must declare a safe lane/);
    expect(
      issuesOf([
        { ...LOG, route: 'REQUIRED', safeLane: { minX: 4, maxX: 6, minZ: -0.5, maxZ: 0.5 } },
      ])[0],
    ).toMatch(/must not overlap the roller lane/);
    expect(
      issuesOf([{ ...LOG, route: 'REQUIRED', safeLane: { minX: 4, maxX: 6, minZ: 2, maxZ: 3 } }]),
    ).toEqual([]);
  });

  it('layout validation needs a real checkpoint and no hazard id clash', () => {
    const rollers = valid<RollersConfig>(validateRollersConfig({ rollers: [LOG] }));
    const cps = valid(validateCheckpointsConfig(CHECKPOINTS));
    const ok = validateGameplayLayout({ checkpoints: cps, rollers });
    expect(ok).toEqual([]);
    const missing = validateGameplayLayout({
      checkpoints: valid(validateCheckpointsConfig({ checkpoints: [CHECKPOINTS.checkpoints[1]!] })),
      rollers,
    });
    expect(missing.map((i) => i.path)).toEqual(['rollers.log.a.checkpointId']);
    const clash = validateRollersAgainstLayout({
      rollers,
      checkpointIds: new Set(['cp.start']),
      hazardIds: new Set(['log.a']),
    });
    expect(clash.map((i) => i.path)).toEqual(['rollers.log.a.id']);
    const hazards = valid(
      validateHazardsConfig({
        hazards: [
          {
            id: 'log.a',
            rect: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 },
            checkpointId: 'cp.start',
            messageKey: 'hazard.water.splash',
          },
        ],
      }),
    );
    expect(
      validateGameplayLayout({ checkpoints: cps, hazards, rollers }).map((i) => i.path),
    ).toEqual(['rollers.log.a.id']);
  });
});
