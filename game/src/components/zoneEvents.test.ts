import { describe, expect, it } from 'vitest';
import { registerGameplayComponents } from './registerGameplayComponents';
import { createHarness } from './testHarness';
import { validateZonesConfig, zoneColliderId, zoneContains, ZonesService } from './zoneEvents';

// GE-ZONE-01: the engine emits the declared PlayerEnteredZone / PlayerLeftZone events.

const harness = () => createHarness(registerGameplayComponents);

const DOCK = { id: 'zone.dock', min: { x: 0, y: -1, z: 0 }, max: { x: 4, y: 3, z: 4 } };
const PIER = { id: 'zone.pier', min: { x: 2, y: -1, z: 2 }, max: { x: 6, y: 3, z: 6 } };

const entered = (h: ReturnType<typeof harness>) =>
  h.eventsNamed('PlayerEnteredZone') as { zoneId: string }[];
const left = (h: ReturnType<typeof harness>) =>
  h.eventsNamed('PlayerLeftZone') as { zoneId: string }[];

describe('gameplay.zones (GE-ZONE-01)', () => {
  it('emits one PlayerEnteredZone on entry and one PlayerLeftZone on exit, never per frame', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.zones', config: { zones: [DOCK] } }]);
    h.advance(0.5);
    expect(entered(h)).toEqual([]);

    h.setPlayer({ x: 1, y: 0, z: 1 });
    h.advance(1);
    expect(entered(h)).toEqual([{ zoneId: 'zone.dock' }]);
    expect(left(h)).toEqual([]);
    expect(h.runtime.services.require(ZonesService).isInside('zone.dock')).toBe(true);

    h.setPlayer({ x: 10, y: 0, z: 10 });
    h.advance(1);
    expect(left(h)).toEqual([{ zoneId: 'zone.dock' }]);
    expect(entered(h)).toHaveLength(1);
    expect(h.runtime.services.require(ZonesService).inside()).toEqual([]);

    // Re-entry is a new entry.
    h.setPlayer({ x: 2, y: 0, z: 2 });
    h.advance(0.2);
    expect(entered(h)).toHaveLength(2);
    h.dispose();
  });

  it('a child who starts inside gets one entry on the first step', async () => {
    const h = harness();
    h.setPlayer({ x: 1, y: 0, z: 1 });
    await h.start([{ id: 'gameplay.zones', config: { zones: [DOCK] } }]);
    h.advance(1 / 60);
    expect(entered(h)).toEqual([{ zoneId: 'zone.dock' }]);
    h.advance(1);
    expect(entered(h)).toHaveLength(1);
    h.dispose();
  });

  it('tracks overlapping zones independently, reported in authored order', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.zones', config: { zones: [PIER, DOCK] } }]);
    h.setPlayer({ x: 3, y: 0, z: 3 });
    h.advance(0.1);
    expect(entered(h).map((e) => e.zoneId)).toEqual(['zone.pier', 'zone.dock']);
    expect(h.runtime.services.require(ZonesService).inside()).toEqual(['zone.pier', 'zone.dock']);

    // Out of the dock only; still on the pier.
    h.setPlayer({ x: 5, y: 0, z: 5 });
    h.advance(0.1);
    expect(left(h)).toEqual([{ zoneId: 'zone.dock' }]);
    expect(h.runtime.services.require(ZonesService).isInside('zone.pier')).toBe(true);
    h.dispose();
  });

  it('emits every entry before every exit in one step, as the runtime tracker does (LAI-14)', async () => {
    // Two zones side by side; one step carries the child from the first straight into the second.
    const WEST = { id: 'zone.west', min: { x: 0, y: -1, z: 0 }, max: { x: 2, y: 3, z: 2 } };
    const EAST = { id: 'zone.east', min: { x: 3, y: -1, z: 0 }, max: { x: 5, y: 3, z: 2 } };
    const h = harness();
    await h.start([{ id: 'gameplay.zones', config: { zones: [WEST, EAST] } }]);
    h.setPlayer({ x: 1, y: 0, z: 1 });
    h.advance(1 / 60);
    h.events.length = 0;
    h.setPlayer({ x: 4, y: 0, z: 1 });
    h.advance(1 / 60);
    const zoneEvents = h.events.filter(
      (e) => e.name.startsWith('Player') && e.name.endsWith('Zone'),
    );
    // `zone.west` is authored first, yet its exit comes after the entry into `zone.east`.
    expect(zoneEvents).toEqual([
      { name: 'PlayerEnteredZone', payload: { zoneId: 'zone.east' } },
      { name: 'PlayerLeftZone', payload: { zoneId: 'zone.west' } },
    ]);
    h.dispose();
  });

  it('emits nothing on dispose, even while the child is inside a zone (LAI-14)', async () => {
    const h = harness();
    h.setPlayer({ x: 1, y: 0, z: 1 });
    await h.start([{ id: 'gameplay.zones', config: { zones: [DOCK] } }]);
    h.advance(1 / 60);
    expect(entered(h)).toHaveLength(1);
    h.dispose();
    expect(left(h)).toEqual([]);
    expect(entered(h)).toHaveLength(1);
  });

  it('uses the full box with edges included, like WorldTriggerTracker', async () => {
    expect(zoneContains(DOCK, { x: 4, y: 3, z: 0 })).toBe(true);
    expect(zoneContains(DOCK, { x: 4.01, y: 0, z: 1 })).toBe(false);
    const h = harness();
    await h.start([{ id: 'gameplay.zones', config: { zones: [DOCK] } }]);
    // Right x/z but above the box: not inside (a jump over a low zone does not enter it).
    h.setPlayer({ x: 1, y: 5, z: 1 });
    h.advance(0.2);
    expect(entered(h)).toEqual([]);
    h.dispose();
  });

  it('claims exploration.area.entered once per visit for a zone with an areaId', async () => {
    const h = harness();
    await h.start([
      { id: 'gameplay.zones', config: { zones: [{ ...DOCK, areaId: 'area.dock' }, PIER] } },
    ]);
    h.setPlayer({ x: 1, y: 0, z: 1 });
    h.advance(0.1);
    h.setPlayer({ x: 10, y: 0, z: 10 });
    h.advance(0.1);
    h.setPlayer({ x: 1, y: 0, z: 1 });
    h.advance(0.1);
    expect(entered(h)).toHaveLength(2);
    const claims = h.claimsOfType('exploration.area.entered');
    expect(claims).toHaveLength(1);
    expect(claims[0]!.payload).toEqual({ areaId: 'area.dock' });
    // The pier has no areaId: walking onto it claims nothing.
    h.setPlayer({ x: 5, y: 0, z: 5 });
    h.advance(0.1);
    expect(h.claimsOfType('exploration.area.entered')).toHaveLength(1);
    h.dispose();
  });

  it('registers each zone as a TRIGGER collider and removes it on dispose', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.zones', config: { zones: [DOCK, PIER] } }]);
    const collider = h.physics.getCollider(zoneColliderId('zone.dock'));
    expect(collider).toMatchObject({ kind: 'TRIGGER', min: DOCK.min, max: DOCK.max });
    expect(h.physics.hasCollider(zoneColliderId('zone.pier'))).toBe(true);
    h.dispose();
    expect(h.physics.hasCollider(zoneColliderId('zone.dock'))).toBe(false);
    expect(h.physics.hasCollider(zoneColliderId('zone.pier'))).toBe(false);
  });

  it('does nothing when no zones are configured', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.zones' }]);
    h.setPlayer({ x: 1, y: 0, z: 1 });
    h.advance(0.5);
    expect(entered(h)).toEqual([]);
    expect(h.physics.colliders()).toEqual([]);
    h.dispose();
  });
});

describe('validateZonesConfig (GE-ZONE-01)', () => {
  it('accepts a valid config and keeps an areaId', () => {
    const result = validateZonesConfig({ zones: [{ ...DOCK, areaId: 'area.dock' }] });
    expect(result.ok).toBe(true);
  });

  it('rejects an empty or inverted box, a missing id and duplicates, with paths', () => {
    const result = validateZonesConfig({
      zones: [
        { id: 'zone.flat', min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 0, z: 1 } },
        { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
        DOCK,
        DOCK,
      ],
    });
    expect(result.ok).toBe(false);
    const paths = result.ok ? [] : result.issues.map((issue) => issue.path);
    expect(paths).toContain('zones[0]');
    expect(paths).toContain('zones[1].id');
    expect(paths).toContain('zones[3].id');
  });

  it('rejects a zone without a box', () => {
    const result = validateZonesConfig({ zones: [{ id: 'zone.nowhere' }] });
    expect(result.ok).toBe(false);
  });
});
