import { describe, expect, it } from 'vitest';
import { CarryService, carryRouteIssues, validateCarryConfig, type CarryConfig } from './carry';
import { PuzzlesService } from './puzzles';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import { createHarness } from './testHarness';
import { TriggersService, worldObjects } from './triggers';

const harness = () => createHarness(registerGameplayComponents);

/** A plank by the shore, a build zone 10 m away and a crate nobody's zone is limited to. */
const carryConfig = {
  objects: [
    { id: 'plank.a', spawn: { x: 0, y: 0, z: 0 } },
    { id: 'plank.b', spawn: { x: 0, y: 0, z: 3 } },
  ],
  zones: [{ id: 'zone.build', position: { x: 10, y: 0, z: 0 }, halfX: 1.5, halfZ: 1.5 }],
};

async function started(
  config: unknown = carryConfig,
  extra: { id: string; config?: unknown }[] = [],
) {
  const h = harness();
  await h.start([{ id: 'gameplay.carry', config }, ...extra]);
  return { h, api: h.runtime.services.require(CarryService) };
}

const objectNamed = (h: ReturnType<typeof harness>, id: string) =>
  worldObjects(h.runtime).find((o) => o.id === id)!;

describe('carry: pick up and hold', () => {
  it('picks up an object in reach, emits ObjectPickedUp once and holds it on the avatar', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 5, y: 0, z: 0 });
    expect(api.pickUp('plank.a')).toBe('TOO_FAR');
    expect(api.objectsInReach()).toEqual([]);
    h.setPlayer({ x: 0.5, y: 0, z: 0.5 });
    expect(api.objectsInReach()).toEqual(['plank.a']);
    expect(api.pickUp('plank.a')).toBe('PICKED_UP');
    expect(h.eventsNamed('ObjectPickedUp')).toEqual([{ objectId: 'plank.a' }]);
    expect(api.heldObjectId()).toBe('plank.a');
    expect(api.statusOf('plank.a')).toEqual({ status: 'HELD', zoneId: null });

    h.setPlayer({ x: 4, y: 0.5, z: -2 });
    h.advance(0.1);
    const plank = objectNamed(h, 'plank.a');
    expect(plank.held).toBe(true);
    expect(plank.position).toEqual({ x: 4, y: 0.5 + 1.2, z: -2 });
    expect(h.eventsNamed('ObjectPickedUp')).toHaveLength(1);
    h.dispose();
  });

  it('holds one object at a time and refuses unknown ids', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 1.5 });
    expect(api.pickUp('plank.a')).toBe('PICKED_UP');
    expect(api.pickUp('plank.b')).toBe('HANDS_FULL');
    expect(api.objectsInReach()).toEqual([]);
    expect(api.pickUp('plank.zzz')).toBe('UNKNOWN');
    expect(api.returnToSpawn('plank.zzz')).toBe('UNKNOWN');
    expect(api.statusOf('plank.zzz')).toBeUndefined();
    h.dispose();
  });

  it('adds no collider, held or resting: nothing to stand on', async () => {
    const { h, api } = await started();
    expect(h.physics.colliders()).toEqual([]);
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.advance(0.2);
    expect(h.physics.colliders()).toEqual([]);
    h.dispose();
  });
});

describe('carry: deposit', () => {
  it('walking into the zone deposits once; staying, leaving and coming back never re-sends', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    for (let x = 1; x <= 10; x += 1) {
      h.setPlayer({ x, y: 0, z: 0 });
      h.advance(1 / 60);
    }
    expect(h.eventsNamed('ObjectDeposited')).toEqual([
      { objectId: 'plank.a', zoneId: 'zone.build' },
    ]);
    expect(api.heldObjectId()).toBeNull();
    expect(api.statusOf('plank.a')).toEqual({ status: 'DEPOSITED', zoneId: 'zone.build' });
    expect(api.depositedIn('zone.build')).toEqual(['plank.a']);
    const plank = objectNamed(h, 'plank.a');
    expect(plank.held).toBe(false);
    expect(plank.position).toEqual({ x: 10, y: 0, z: 0 });

    h.advance(1);
    h.setPlayer({ x: 20, y: 0, z: 0 });
    h.advance(0.5);
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.5);
    expect(api.pickUp('plank.a')).toBe('DEPOSITED');
    expect(api.drop()).toBe('NOT_HOLDING');
    expect(h.eventsNamed('ObjectDeposited')).toHaveLength(1);
    h.dispose();
  });

  it('emits no claim, awards nothing and grades nothing', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.5);
    expect(h.eventsNamed('ObjectDeposited')).toHaveLength(1);
    expect(h.claims).toEqual([]);
    h.dispose();
  });

  it('respects capacity and accepts; a full zone leaves the object held', async () => {
    const { h, api } = await started({
      objects: carryConfig.objects,
      zones: [
        { id: 'zone.a.only', position: { x: 10, y: 0, z: 0 }, accepts: ['plank.a'] },
        { id: 'zone.any', position: { x: -10, y: 0, z: 0 } },
      ],
    });
    h.setPlayer({ x: 0, y: 0, z: 3 });
    api.pickUp('plank.b');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.2);
    expect(api.heldObjectId()).toBe('plank.b');
    h.setPlayer({ x: -10, y: 0, z: 0 });
    h.advance(0.2);
    expect(api.statusOf('plank.b')).toEqual({ status: 'DEPOSITED', zoneId: 'zone.any' });

    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: -10, y: 0, z: 0 });
    h.advance(0.2);
    expect(api.heldObjectId()).toBe('plank.a'); // zone.any is full (capacity 1)
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.2);
    expect(api.statusOf('plank.a')).toEqual({ status: 'DEPOSITED', zoneId: 'zone.a.only' });
    expect(h.eventsNamed('ObjectDeposited')).toHaveLength(2);
    h.dispose();
  });

  it('an autoDeposit: false zone deposits only on drop(); a drop outside any zone returns it', async () => {
    const { h, api } = await started({
      objects: carryConfig.objects,
      zones: [{ id: 'zone.build', position: { x: 10, y: 0, z: 0 }, autoDeposit: false }],
    });
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 5, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.drop()).toBe('RETURNED');
    expect(h.eventsNamed('ObjectReturned')).toEqual([{ objectId: 'plank.a', reason: 'DROPPED' }]);
    expect(objectNamed(h, 'plank.a').position).toEqual({ x: 0, y: 0, z: 0 });

    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.5);
    expect(api.heldObjectId()).toBe('plank.a');
    expect(api.drop()).toBe('DEPOSITED');
    expect(h.eventsNamed('ObjectDeposited')).toEqual([
      { objectId: 'plank.a', zoneId: 'zone.build' },
    ]);
    h.dispose();
  });

  it('a zone counts only feet within its height', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 10, y: 3, z: 0 }); // on a bridge above the zone
    h.advance(0.2);
    expect(api.heldObjectId()).toBe('plank.a');
    h.dispose();
  });

  it('alreadyDeposited restores a deposit silently', async () => {
    const { h, api } = await started({
      ...carryConfig,
      alreadyDeposited: [{ objectId: 'plank.a', zoneId: 'zone.build' }],
    });
    expect(api.statusOf('plank.a')).toEqual({ status: 'DEPOSITED', zoneId: 'zone.build' });
    expect(objectNamed(h, 'plank.a').position).toEqual({ x: 10, y: 0, z: 0 });
    expect(h.eventsNamed('ObjectDeposited')).toEqual([]);
    h.dispose();
  });
});

describe('carry: return to spawn', () => {
  it('a recovery while holding returns the object to its spawn, once', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 6, y: -3, z: 0 });
    h.advance(0.1);
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'FELL_OUT_OF_WORLD' } as never);
    expect(api.heldObjectId()).toBeNull();
    expect(api.statusOf('plank.a')).toEqual({ status: 'AT_SPAWN', zoneId: null });
    const plank = objectNamed(h, 'plank.a');
    expect(plank.held).toBe(false);
    expect(plank.position).toEqual({ x: 0, y: 0, z: 0 });
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    expect(h.eventsNamed('ObjectReturned')).toEqual([{ objectId: 'plank.a', reason: 'RECOVERY' }]);
    h.dispose();
  });

  it('a hazard recovery request returns the held object (hazards integration)', async () => {
    const { h, api } = await started(carryConfig, [
      {
        id: 'gameplay.checkpoints',
        config: {
          checkpoints: [
            { id: 'cp.dock', courseId: 'course.a', position: { x: 0, y: 0, z: -4 }, label: 'dock' },
          ],
        },
      },
      {
        id: 'gameplay.hazards',
        config: {
          hazards: [
            {
              id: 'hz.water',
              kind: 'WATER',
              rect: { minX: 3, maxX: 6, minZ: -5, maxZ: 5 },
              checkpointId: 'cp.dock',
              messageKey: 'hazard.water.kind',
            },
          ],
        },
      },
    ]);
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 4, y: -0.5, z: 0 });
    h.advance(0.1);
    expect(h.eventsNamed('HazardRecoveryRequested').length).toBeGreaterThan(0);
    expect(h.eventsNamed('ObjectReturned')).toEqual([{ objectId: 'plank.a', reason: 'RECOVERY' }]);
    expect(objectNamed(h, 'plank.a').position).toEqual({ x: 0, y: 0, z: 0 });
    // A recovery does not touch a deposited object.
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.1);
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    expect(api.statusOf('plank.a')?.status).toBe('DEPOSITED');
    h.dispose();
  });

  it('returnToSpawn (host: Django ruled it does not fit) releases a deposit; a new deposit counts again', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.returnToSpawn('plank.a')).toBe('RETURNED');
    expect(h.eventsNamed('ObjectReturned')).toEqual([{ objectId: 'plank.a', reason: 'HOST' }]);
    expect(api.depositedIn('zone.build')).toEqual([]);
    expect(objectNamed(h, 'plank.a').position).toEqual({ x: 0, y: 0, z: 0 });
    expect(api.returnToSpawn('plank.a')).toBe('ALREADY_AT_SPAWN');
    expect(h.eventsNamed('ObjectReturned')).toHaveLength(1);

    h.setPlayer({ x: 0, y: 0, z: 0 });
    expect(api.pickUp('plank.a')).toBe('PICKED_UP');
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.1);
    expect(h.eventsNamed('ObjectDeposited')).toHaveLength(2);
    h.dispose();
  });

  it('returnToSpawn on a held object frees the hands', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    expect(api.returnToSpawn('plank.a')).toBe('RETURNED');
    expect(api.heldObjectId()).toBeNull();
    h.setPlayer({ x: 0, y: 0, z: 3 });
    expect(api.pickUp('plank.b')).toBe('PICKED_UP');
    h.dispose();
  });
});

describe('carry: dispose (LAI-14 review)', () => {
  it('puts a held object back at its spawn and frees the hands on dispose, with no event', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    h.setPlayer({ x: 4, y: 0, z: -2 });
    h.advance(0.1);
    expect(objectNamed(h, 'plank.a').held).toBe(true);
    const plank = objectNamed(h, 'plank.a');
    h.dispose();
    expect(plank.held).toBe(false);
    expect(plank.position).toEqual({ x: 0, y: 0, z: 0 });
    expect(h.eventsNamed('ObjectReturned')).toEqual([]);
  });
});

describe('carry: plates and sockets', () => {
  it('a held object presses no plate and fills no socket; deposited, it fills the socket', async () => {
    const { h, api } = await started(
      {
        objects: [{ id: 'gear.1', spawn: { x: 0, y: 0, z: 0 } }],
        zones: [{ id: 'zone.socket', position: { x: 10, y: 0, z: 0 }, autoDeposit: false }],
      },
      [
        {
          id: 'gameplay.triggers',
          config: { plates: [{ id: 'plate.1', position: { x: 5, y: 1.2, z: 0 }, halfSize: 1 }] },
        },
        {
          id: 'gameplay.puzzles',
          config: {
            puzzles: [
              {
                id: 'puz.gear',
                kind: 'SOCKETS',
                alternativeActionId: 'action.place.gear',
                sockets: [{ id: 's1', x: 10, z: 0, radius: 0.5, accepts: 'gear.1' }],
              },
            ],
          },
        },
      ],
    );
    const triggers = h.runtime.services.require(TriggersService);
    const puzzles = h.runtime.services.require(PuzzlesService);
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('gear.1');
    // The held gear rides at y 1.2, level with this raised plate: still no press.
    h.setPlayer({ x: 5, y: 0, z: 0 });
    h.advance(0.2);
    expect(objectNamed(h, 'gear.1').position.y).toBeCloseTo(1.2);
    expect(triggers.isPressed('plate.1')).toBe(false);
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.2);
    expect(puzzles.isCompleted('puz.gear')).toBe(false);
    expect(api.drop()).toBe('DEPOSITED');
    h.advance(0.1);
    expect(puzzles.isCompleted('puz.gear')).toBe(true);
    h.dispose();
  });
});

describe('carry: non-jump route', () => {
  it('carrying changes no movement override, and the route helper proves a walking route', () => {
    const config = validateCarryConfig(carryConfig);
    expect(config.ok).toBe(true);
    const value = (config as { value: CarryConfig }).value;
    const open = { colliders: [], bounds: { minX: -5, maxX: 15, minZ: -5, maxZ: 5 } };
    expect(carryRouteIssues(value, open, { x: -4, z: 0 })).toEqual([]);

    // A wall from edge to edge between the planks and the zone: only a jump (or nothing) crosses.
    const walled = {
      ...open,
      colliders: [{ id: 'wall', min: { x: 6, y: 0, z: -6 }, max: { x: 6.5, y: 3, z: 6 } }],
    };
    const issues = carryRouteIssues(value, walled, { x: -4, z: 0 });
    expect(issues.map((i) => i.path)).toEqual(['carry.objects.plank.a', 'carry.objects.plank.b']);
    expect(issues[0]!.message).toMatch(/no zone/);
  });

  it('the carry service exposes no movement override (walking, steps and jumps stay as they were)', async () => {
    const { h, api } = await started();
    h.setPlayer({ x: 0, y: 0, z: 0 });
    api.pickUp('plank.a');
    expect(Object.keys(api).some((k) => /movement|override|speed|jump/i.test(k))).toBe(false);
    h.dispose();
  });
});

describe('carry: validation', () => {
  it('fills defaults and refuses broken configs', () => {
    const ok = validateCarryConfig(carryConfig);
    expect(ok.ok).toBe(true);
    const value = (ok as { value: CarryConfig }).value;
    expect(value.objects[0]).toMatchObject({ pickupRadius: 1.5 });
    expect(value.zones[0]).toMatchObject({
      halfX: 1.5,
      halfZ: 1.5,
      height: 2.5,
      accepts: [],
      capacity: 1,
      autoDeposit: true,
    });

    const bad = validateCarryConfig({
      objects: [{ id: 'obj.a', spawn: { x: 0, y: 0, z: 0 } }],
      zones: [
        { id: 'zone.z', position: { x: 1, y: 0, z: 0 }, accepts: ['obj.nope'], capacity: 1.5 },
      ],
      alreadyDeposited: [{ objectId: 'obj.a', zoneId: 'zone.missing' }],
    });
    expect(bad.ok).toBe(false);
    const paths = bad.issues.map((i) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'zones[0].accepts[0]',
        'zones[0].capacity',
        'objects[0]',
        'alreadyDeposited[0].zoneId',
      ]),
    );
  });

  it('refuses a spawn inside an auto-deposit zone that takes the object (LAI-14 review)', () => {
    const inside = validateCarryConfig({
      objects: [{ id: 'obj.a', spawn: { x: 0, y: 0, z: 0 } }],
      zones: [{ id: 'zone.z', position: { x: 0.5, y: 0, z: 0 } }],
    });
    expect(inside.ok).toBe(false);
    expect(inside.issues.map((i) => i.path)).toContain('objects[0].spawn');
    // A zone that deposits only on drop(), or that does not take the object, is fine there.
    for (const zone of [
      { id: 'zone.z', position: { x: 0.5, y: 0, z: 0 }, autoDeposit: false },
      { id: 'zone.z', position: { x: 0.5, y: 0, z: 0 }, accepts: ['obj.b'] },
    ]) {
      const result = validateCarryConfig({
        objects: [
          { id: 'obj.a', spawn: { x: 0, y: 0, z: 0 } },
          { id: 'obj.b', spawn: { x: 9, y: 0, z: 0 } },
        ],
        zones: [zone, { id: 'zone.far', position: { x: 20, y: 0, z: 0 } }],
      });
      expect(result.issues.map((i) => i.path)).not.toContain('objects[0].spawn');
    }
  });

  it('refuses a spawn or zone inside a hazard (layout check)', () => {
    const carry = (validateCarryConfig(carryConfig) as { value: CarryConfig }).value;
    const issues = validateGameplayLayout({
      carry,
      hazards: {
        hazards: [
          {
            id: 'hz.pond',
            kind: 'WATER',
            rect: { minX: 9, maxX: 12, minZ: -1, maxZ: 1 },
            checkpointId: 'cp.x',
          },
        ],
      } as never,
      checkpoints: {
        checkpoints: [{ id: 'cp.x', courseId: 'c', position: { x: -3, y: 0, z: 0 }, label: 'x' }],
      } as never,
    });
    expect(issues.map((i) => i.path)).toEqual(['carry.zones.zone.build']);
  });
});
