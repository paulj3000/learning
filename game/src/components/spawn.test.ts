import { describe, expect, it } from 'vitest';
import { registerGameplayComponents } from './registerGameplayComponents';
import { SpawnService, validateSpawnConfig } from './spawn';
import { createHarness } from './testHarness';

// GE-SPAWN-01: named spawn points with a default.

const POINTS = [
  { id: 'spawn.steps', position: { x: 1, y: 0, z: 2 }, yaw: 0.5, label: 'the harbour steps' },
  { id: 'spawn.pier', position: { x: -4, y: 0, z: 9 }, yaw: -1 },
];

describe('gameplay.spawn (GE-SPAWN-01)', () => {
  it('resolves a named point, and the default for none or an unknown id', async () => {
    const h = createHarness(registerGameplayComponents);
    await h.start([{ id: 'gameplay.spawn', config: { points: POINTS, defaultId: 'spawn.steps' } }]);
    const spawn = h.runtime.services.require(SpawnService);
    expect(spawn.resolve('spawn.pier')).toEqual({
      id: 'spawn.pier',
      position: { x: -4, y: 0, z: 9 },
      yaw: -1,
    });
    expect(spawn.resolve()?.id).toBe('spawn.steps');
    expect(spawn.resolve(null)?.id).toBe('spawn.steps');
    expect(spawn.resolve('spawn.gone')?.id).toBe('spawn.steps');
    expect(spawn.resolve()?.label).toBe('the harbour steps');
    expect(spawn.has('spawn.pier')).toBe(true);
    expect(spawn.points().map((p) => p.id)).toEqual(['spawn.steps', 'spawn.pier']);
    h.dispose();
  });

  it('is inert at its defaults: no points, resolve gives null', async () => {
    const h = createHarness(registerGameplayComponents);
    await h.start([{ id: 'gameplay.spawn' }]);
    expect(h.runtime.services.require(SpawnService).resolve()).toBeNull();
    h.advance(0.2);
    expect(h.eventsNamed('PlayerSpawned')).toEqual([]);
    h.dispose();
  });

  it('removes its service on dispose', async () => {
    const h = createHarness(registerGameplayComponents);
    await h.start([{ id: 'gameplay.spawn', config: { points: POINTS, defaultId: 'spawn.pier' } }]);
    h.dispose();
    expect(h.runtime.services.get(SpawnService)).toBeUndefined();
  });
});

describe('validateSpawnConfig (GE-SPAWN-01)', () => {
  const paths = (input: unknown) => {
    const result = validateSpawnConfig(input);
    return result.ok ? [] : result.issues.map((issue) => issue.path);
  };

  it('accepts a valid config', () => {
    expect(validateSpawnConfig({ points: POINTS, defaultId: 'spawn.pier' }).ok).toBe(true);
  });

  it('needs a defaultId naming one of the points when there are points', () => {
    expect(paths({ points: POINTS })).toContain('defaultId');
    expect(paths({ points: POINTS, defaultId: 'spawn.gone' })).toContain('defaultId');
  });

  it('rejects duplicate ids, a missing position and an empty label, with paths', () => {
    const found = paths({
      points: [POINTS[0], POINTS[0], { id: 'spawn.nowhere', yaw: 0 }, { ...POINTS[1], label: ' ' }],
      defaultId: 'spawn.steps',
    });
    expect(found).toContain('points[1].id');
    expect(found).toContain('points[2].position');
    expect(found).toContain('points[3].label');
  });
});
