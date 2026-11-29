import { describe, expect, it } from 'vitest';
import {
  chooseNearestRecovery,
  RECOVERY_LIMITS,
  validateHazardsConfig,
  type HazardsConfig,
} from './hazards';
import { validateCheckpointsConfig } from './checkpoints';
import { validatePlatformsConfig } from './platforms';
import { pointOnUnstablePlatform } from './hazards';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import { signalBoard } from './common';
import { createHarness, type Harness } from './testHarness';

const harness = () => createHarness(registerGameplayComponents);

const checkpoints = {
  checkpoints: [
    { id: 'cp.a', courseId: 'c', position: { x: 0, y: 0, z: 0 }, label: 'the start' },
    { id: 'cp.b', courseId: 'c', position: { x: 0, y: 0, z: 20 }, label: 'the far bank' },
  ],
};
/** The creek runs along z from 4 to 16; the player falls in around z = 10. */
const creek = {
  id: 'hz.creek',
  kind: 'WATER',
  surface: 'WATER',
  rect: { minX: -10, maxX: 10, minZ: 4, maxZ: 16 },
  checkpointId: 'cp.a',
  messageKey: 'hazard.creek.splash',
};
const post = (id: string, x: number, z: number, extra: Record<string, unknown> = {}) => ({
  id,
  afterCheckpointId: 'cp.a',
  position: { x, y: 0, z },
  label: id,
  ...extra,
});

async function start(h: Harness, hazards: Record<string, unknown>, extra: unknown[] = []) {
  await h.start([
    { id: 'gameplay.checkpoints', config: checkpoints },
    ...extra.map((c) => c as { id: string; config: unknown }),
    { id: 'gameplay.hazards', config: { hazards: [creek], ...hazards } },
  ]);
}

/** The child stands at `from` (grounded), then is in the water at `into`. */
function fall(h: Harness, from: { x: number; z: number }, into = { x: from.x, z: 10 }) {
  h.setPlayer({ x: from.x, y: 0, z: from.z });
  h.advance(0.1);
  h.setPlayer({ x: into.x, y: -0.5, z: into.z });
  h.advance(0.1);
}

/** Out of the water and let the cooldown pass, so the next fall is a fresh one. */
function climbOut(h: Harness) {
  h.setPlayer({ x: 0, y: 0, z: 2 });
  h.advance(2);
}

describe('water entry event', () => {
  it('emits PlayerEnteredWater once per entry, with the position, for an opted-in hazard', async () => {
    const h = harness();
    await start(h, { recoveryCooldownSeconds: 0.5 });
    fall(h, { x: 0, z: 3 });
    h.advance(1); // still in the water, cooldown spans: no second splash
    expect(h.eventsNamed('PlayerEnteredWater')).toEqual([
      { hazardId: 'hz.creek', position: { x: 0, y: -0.5, z: 10 } },
    ]);
    h.setPlayer({ x: 0, y: 0, z: 3 });
    h.advance(0.1);
    fall(h, { x: 0, z: 3 });
    expect(h.eventsNamed('PlayerEnteredWater')).toHaveLength(2);
    h.dispose();
  });

  it('is off without surface: WATER, even for kind WATER (existing hazards unchanged)', async () => {
    const h = harness();
    await start(h, { hazards: [{ ...creek, surface: undefined }] });
    fall(h, { x: 0, z: 3 });
    expect(h.eventsNamed('PlayerEnteredWater')).toHaveLength(0);
    expect(h.eventsNamed('HazardRecoveryRequested')).toHaveLength(1);
    h.dispose();
  });

  it('adds no duplicate recovery event: one HazardRecoveryRequested per fall', async () => {
    const h = harness();
    await start(h, {});
    fall(h, { x: 0, z: 3 });
    expect(h.eventsNamed('HazardRecoveryRequested')).toHaveLength(1);
    expect(h.eventsNamed('PlayerEnteredWater')).toHaveLength(1);
    h.dispose();
  });

  it('rejects an unknown surface', () => {
    expect(validateHazardsConfig({ hazards: [{ ...creek, surface: 'LAVA' }] }).ok).toBe(false);
  });
});

describe('nearest recovery point', () => {
  const points = {
    recovery: 'NEAREST_POINT',
    recoveryPoints: [post('bank.west', -8, 2), post('bank.east', 8, 2)],
  };

  it('chooses the nearest of the latest checkpoint and the authored points, from the last grounded spot', async () => {
    const h = harness();
    await start(h, points);
    // Jumped from the east bank, fell in mid-creek: the east post is nearest the takeoff.
    fall(h, { x: 7, z: 3 }, { x: 0, z: 10 });
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).toMatchObject({
      position: { x: 8, y: 0, z: 2 },
      checkpointId: 'cp.a',
      recoveryPointId: 'bank.east',
    });
    // From the middle of the start bank the checkpoint itself is nearest.
    climbOut(h);
    fall(h, { x: 0.5, z: 3 });
    expect(h.eventsNamed('HazardRecoveryRequested').at(-1)).toMatchObject({
      position: { x: 0, y: 0, z: 0 },
      checkpointId: 'cp.a',
    });
    expect(h.eventsNamed('HazardRecoveryRequested').at(-1)).not.toHaveProperty('recoveryPointId');
    h.dispose();
  });

  it('measures from the last grounded position, not the splash spot', async () => {
    const h = harness();
    await start(h, points);
    fall(h, { x: -7, z: 3 }, { x: 9, z: 10 }); // landed far east, took off from the west
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).toMatchObject({
      recoveryPointId: 'bank.west',
    });
    h.dispose();
  });

  it('never selects a point supported by a moving platform at runtime', async () => {
    const h = harness();
    const raft = {
      id: 'raft',
      position: { x: 7, y: 0.6, z: 1 },
      size: { x: 4, y: 0.4, z: 4 },
      route: 'OPTIONAL',
      moving: { path: [{ x: 0, y: 0, z: 6 }], mode: 'PING_PONG', speed: 2, pauseSeconds: 0 },
    };
    await start(
      h,
      {
        recovery: 'NEAREST_POINT',
        recoveryPoints: [post('bank.east', 8, 2, { position: { x: 8, y: 1, z: 2 } })],
      },
      [{ id: 'gameplay.platforms', config: { platforms: [raft] } }],
    );
    fall(h, { x: 7, z: 3 });
    // The east post (on the raft top) is skipped; the checkpoint is used.
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).toMatchObject({
      position: { x: 0, y: 0, z: 0 },
    });
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).not.toHaveProperty('recoveryPointId');
    h.dispose();
  });

  it('GE-L13: never goes backwards. Points after an earlier checkpoint are ignored once a later one is reached', async () => {
    const h = harness();
    await start(h, {
      recovery: 'NEAREST_POINT',
      hazards: [{ ...creek, checkpointId: 'cp.b' }],
      recoveryPoints: [
        post('bank.near', 0, 17),
        post('bank.beyond', 0, 22, { afterCheckpointId: 'cp.b' }),
      ],
    });
    // Reach cp.b (z 20): the post anchored after cp.a is no longer a candidate, however near.
    h.setPlayer({ x: 0, y: 0, z: 20 });
    h.advance(0.1);
    fall(h, { x: 0, z: 17 });
    const first = h.eventsNamed('HazardRecoveryRequested')[0] as { checkpointId: string };
    expect(first.checkpointId).toBe('cp.b');
    expect(first).not.toHaveProperty('recoveryPointId');
    expect(first).toMatchObject({ position: { x: 0, y: 0, z: 20 } });
    h.dispose();
  });

  it('uses only points anchored after the checkpoint recovery would use (no skipping ahead)', async () => {
    const h = harness();
    await start(h, {
      recovery: 'NEAREST_POINT',
      recoveryPoints: [post('bank.ahead', 0, 5, { afterCheckpointId: 'cp.b' })],
    });
    fall(h, { x: 0, z: 3 });
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).toMatchObject({
      position: { x: 0, y: 0, z: 0 },
    });
    h.dispose();
  });

  it('a signal-gated point is a candidate only while its signal is on', async () => {
    const h = harness();
    await start(h, {
      recovery: 'NEAREST_POINT',
      recoveryPoints: [post('bank.east', 8, 2, { requiresSignalId: 'sig.stone3' })],
    });
    fall(h, { x: 7, z: 3 });
    expect(h.eventsNamed('HazardRecoveryRequested')[0]).not.toHaveProperty('recoveryPointId');
    climbOut(h);
    signalBoard(h.runtime).set('sig.stone3', true);
    fall(h, { x: 7, z: 3 });
    expect(h.eventsNamed('HazardRecoveryRequested').at(-1)).toMatchObject({
      recoveryPointId: 'bank.east',
    });
    h.dispose();
  });

  it('breaks distance ties toward the checkpoint, then authored order', () => {
    const picked = chooseNearestRecovery({ x: 0, z: 0 }, [
      { id: 'cp', position: { x: 2, y: 0, z: 0 } },
      { id: 'a', position: { x: -2, y: 0, z: 0 } },
    ]);
    expect(picked?.id).toBe('cp');
    expect(chooseNearestRecovery({ x: 0, z: 0 }, [])).toBeNull();
    expect(
      chooseNearestRecovery(
        { x: 0, z: 0 },
        [{ id: 'x', position: { x: 1, y: 0, z: 0 } }],
        () => false,
      ),
    ).toBeNull();
  });
});

describe('default behaviour is unchanged', () => {
  const requestsFor = async (hazards: Record<string, unknown>) => {
    const h = harness();
    await start(h, hazards);
    fall(h, { x: 7, z: 3 }, { x: 0, z: 10 });
    climbOut(h);
    h.setPlayer({ x: 0, y: 0, z: 20 });
    h.advance(0.1);
    fall(h, { x: 1, z: 17 });
    const out = h.eventsNamed('HazardRecoveryRequested');
    h.dispose();
    return out;
  };

  it('LATEST_CHECKPOINT (default) recovers exactly as before, ignoring recovery points', async () => {
    const baseline = await requestsFor({});
    const explicit = await requestsFor({ recovery: 'LATEST_CHECKPOINT' });
    expect(explicit).toEqual(baseline);
    expect(baseline).toHaveLength(2);
    expect(baseline[0]).toEqual({
      hazardId: 'hz.creek',
      hazardKind: 'WATER',
      reason: 'HAZARD',
      checkpointId: 'cp.a',
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
      messageKey: 'hazard.creek.splash',
    });
    expect(baseline[1]).toMatchObject({ checkpointId: 'cp.b' });
  });

  it('recovery points are refused unless NEAREST_POINT is on', () => {
    expect(validateHazardsConfig({ hazards: [creek], recoveryPoints: [post('p', 1, 1)] }).ok).toBe(
      false,
    );
    const ok = validateHazardsConfig({ hazards: [creek] });
    expect(ok.ok && (ok.value as HazardsConfig).recovery).toBe('LATEST_CHECKPOINT');
  });
});

describe('recovery point validation', () => {
  it('bounds the count and the fields', () => {
    const many = Array.from({ length: RECOVERY_LIMITS.maxRecoveryPoints + 1 }, (_, i) =>
      post(`p${i}`, i, 1),
    );
    expect(validateHazardsConfig({ recovery: 'NEAREST_POINT', recoveryPoints: many }).ok).toBe(
      false,
    );
    expect(
      validateHazardsConfig({
        recovery: 'NEAREST_POINT',
        recoveryPoints: many.slice(0, RECOVERY_LIMITS.maxRecoveryPoints),
      }).ok,
    ).toBe(true);
    for (const bad of [
      { ...post('p', 1, 1), label: '' },
      { ...post('p', 1, 1), afterCheckpointId: '' },
      { ...post('p', 1, 1), position: { x: 'a' } },
      { ...post('p', 1, 1), yaw: 99 },
    ]) {
      expect(validateHazardsConfig({ recovery: 'NEAREST_POINT', recoveryPoints: [bad] }).ok).toBe(
        false,
      );
    }
    expect(validateHazardsConfig({ recovery: 'SOMEWHERE', recoveryPoints: [] }).ok).toBe(false);
    expect(
      validateHazardsConfig({
        recovery: 'NEAREST_POINT',
        recoveryPoints: [post('p', 1, 1), post('p', 2, 2)],
      }).ok,
    ).toBe(false);
  });

  const layout = (recoveryPoints: unknown[], platforms: unknown[] = []) => {
    const hz = validateHazardsConfig({
      hazards: [creek],
      recovery: 'NEAREST_POINT',
      recoveryPoints,
    });
    const cp = validateCheckpointsConfig(checkpoints);
    const pl = validatePlatformsConfig({ platforms });
    if (!hz.ok || !cp.ok || !pl.ok) throw new Error('fixture invalid');
    return validateGameplayLayout({
      hazards: hz.value,
      checkpoints: cp.value,
      platforms: pl.value,
    });
  };
  const raft = {
    id: 'raft',
    position: { x: 6, y: 0.1, z: 20 },
    size: { x: 3, y: 0.4, z: 3 },
    route: 'OPTIONAL',
    moving: { path: [{ x: 0, y: 0, z: -12 }], mode: 'PING_PONG', speed: 2, pauseSeconds: 0 },
  };

  it('accepts safe ground posts', () => {
    expect(layout([post('bank', 0, 2)], [raft])).toEqual([]);
  });

  it('rejects a point anywhere along a moving platform path, not only at its waypoints', () => {
    // Mid-path (z 14 is neither the start 20 nor the end 8).
    const issues = layout([post('mid', 6, 14, { position: { x: 6, y: 0.5, z: 14 } })], [raft]);
    expect(issues.map((i) => i.message).join()).toMatch(/unstable platform "raft"/);
    expect(pointOnUnstablePlatform({ x: 6, y: 0.5, z: 14 }, validRaft())).toBe(true);
    expect(pointOnUnstablePlatform({ x: 6, y: 0.5, z: 30 }, validRaft())).toBe(false);
  });

  it('rejects a post on a bounce pad, an unknown anchor and a post inside the water', () => {
    const pad = {
      id: 'pad',
      position: { x: 8, y: 0, z: 2 },
      size: { x: 2, y: 0.4, z: 2 },
      route: 'OPTIONAL',
      bounceHeight: 3,
    };
    expect(layout([post('onpad', 8, 2, { position: { x: 8, y: 0.4, z: 2 } })], [pad])).not.toEqual(
      [],
    );
    expect(layout([post('lost', 8, 2, { afterCheckpointId: 'cp.zzz' })]).length).toBe(1);
    expect(layout([post('wet', 0, 10, { position: { x: 0, y: -0.2, z: 10 } })]).length).toBe(1);
  });

  function validRaft() {
    const r = validatePlatformsConfig({ platforms: [raft] });
    if (!r.ok) throw new Error('raft invalid');
    return r.value.platforms[0]!;
  }
});
