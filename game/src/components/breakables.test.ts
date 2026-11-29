import { describe, expect, it } from 'vitest';
import { createCapabilityRegistry } from '../core/capabilities';
import { createEngineRuntime } from '../core/runtime';
import type { EventMap } from '../core/eventBus';
import {
  createPlayerTransform,
  PLAYER_ENTITY_ID,
  PlayerTransformComponent,
  type PlayerTransform,
  type Vec3Like,
} from '../contracts/player';
import { PhysicsProviderService } from '../contracts/physics';
import { createAabbPhysicsProvider } from '../physics/aabbProvider';
import { FirstPersonController } from '../movement/firstPersonController';
import { installMovementSystem } from '../movement/movementSystem';
import {
  BreakablesService,
  validateBreakablesAgainstLayout,
  validateBreakablesConfig,
  type BreakablesConfig,
} from './breakables';
import { CollectiblesService } from './collectibles';
import { GameplaySettingsService } from './common';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import { createHarness, type Harness } from './testHarness';

const harness = () => createHarness(registerGameplayComponents);

const CRATE = {
  id: 'crate.c1',
  position: { x: 0, y: 0, z: 0 },
  size: { x: 1, y: 0.6, z: 1 },
  reveals: ['coin.c1'],
};
const COIN = { id: 'coin.c1', position: { x: 0, y: 0.6, z: 0 }, pickupRadius: 1 };

async function start(h: Harness, breakables: unknown[], extra: Record<string, unknown> = {}) {
  await h.start([
    {
      id: 'gameplay.collectibles',
      config: { collectibles: [COIN, { id: 'coin.far', position: { x: 50, y: 0, z: 50 } }] },
    },
    { id: 'gameplay.breakables', config: { breakables, ...extra } },
  ]);
}

/** Sets the player transform with explicit grounded and support (the harness helper is grounded). */
function place(h: Harness, position: Vec3Like, grounded: boolean, supportId: string | null) {
  const entity = h.runtime.world.bySemanticId(PLAYER_ENTITY_ID)!;
  h.runtime.world.set(entity, PlayerTransformComponent, {
    ...createPlayerTransform(position),
    grounded,
    supportId,
  } satisfies PlayerTransform);
}

const broken = (h: Harness) => h.eventsNamed('BreakableBroken');

describe('breakables: stomp', () => {
  it('breaks on a landing from above, once, and emits BreakableBroken', async () => {
    const h = harness();
    await start(h, [CRATE]);
    expect(h.physics.hasCollider('crate.c1')).toBe(true);
    place(h, { x: 0, y: 1.5, z: 0 }, false, null);
    h.advance(0.1);
    expect(broken(h)).toHaveLength(0);
    place(h, { x: 0, y: 0.6, z: 0 }, true, 'crate.c1');
    h.advance(0.1);
    expect(broken(h)).toEqual([{ breakableId: 'crate.c1', by: 'STOMP' }]);
    expect(h.physics.hasCollider('crate.c1')).toBe(false);
    // Landing again (it is gone) never breaks it twice.
    place(h, { x: 0, y: 1.5, z: 0 }, false, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0.6, z: 0 }, true, 'crate.c1');
    h.advance(0.1);
    expect(broken(h)).toHaveLength(1);
    expect(h.claims.filter((c) => c.type !== 'collectible.collected')).toHaveLength(0);
    h.dispose();
  });

  it('does not break when the child walks into the side', async () => {
    const h = harness();
    await start(h, [CRATE]);
    place(h, { x: -1, y: 0, z: 0 }, true, null);
    h.advance(0.5);
    expect(broken(h)).toHaveLength(0);
    h.dispose();
  });

  it('does not break from a head bump from below (airborne, never grounded on it)', async () => {
    const h = harness();
    const raised = { ...CRATE, position: { x: 0, y: 2, z: 0 } };
    await start(h, [raised]);
    place(h, { x: 0, y: 0.3, z: 0 }, false, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0.5, z: 0 }, false, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0, z: 0 }, true, null);
    h.advance(0.1);
    expect(broken(h)).toHaveLength(0);
    h.dispose();
  });

  it('does not break when the child stands still on it, or steps up onto it', async () => {
    const h = harness();
    await start(h, [CRATE]);
    // Stepped up: grounded on the ground, then grounded on the crate, never airborne between.
    place(h, { x: -1, y: 0, z: 0 }, true, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0.6, z: 0 }, true, 'crate.c1');
    h.advance(1);
    expect(broken(h)).toHaveLength(0);
    expect(h.physics.hasCollider('crate.c1')).toBe(true);
    h.dispose();
  });

  it('ignores STOMP when the breakable is action-only', async () => {
    const h = harness();
    await start(h, [{ ...CRATE, breakBy: ['ACTION'] }]);
    place(h, { x: 0, y: 1.5, z: 0 }, false, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0.6, z: 0 }, true, 'crate.c1');
    h.advance(0.1);
    expect(broken(h)).toHaveLength(0);
    h.dispose();
  });

  it('understands the bridge engine: prefix on the support id', async () => {
    const h = harness();
    await start(h, [CRATE]);
    place(h, { x: 0, y: 1.5, z: 0 }, false, null);
    h.advance(0.1);
    place(h, { x: 0, y: 0.6, z: 0 }, true, 'engine:crate.c1');
    h.advance(0.1);
    expect(broken(h)).toHaveLength(1);
    h.dispose();
  });
});

describe('breakables: action', () => {
  it('breaks by the action when in reach, and not when too far or already broken', async () => {
    const h = harness();
    await start(h, [CRATE]);
    const api = h.runtime.services.require(BreakablesService);
    place(h, { x: 10, y: 0, z: 0 }, true, null);
    expect(api.requestBreak('crate.c1')).toBe('TOO_FAR');
    expect(api.requestBreak('nope')).toBe('UNKNOWN');
    expect(broken(h)).toHaveLength(0);
    place(h, { x: 1.5, y: 0, z: 0 }, true, null);
    expect(api.requestBreak('crate.c1')).toBe('BROKEN');
    expect(broken(h)).toEqual([{ breakableId: 'crate.c1', by: 'ACTION' }]);
    expect(api.requestBreak('crate.c1')).toBe('ALREADY_BROKEN');
    expect(broken(h)).toHaveLength(1);
    expect(api.brokenIds()).toEqual(['crate.c1']);
    h.dispose();
  });

  it('refuses the action on a stomp-only breakable', async () => {
    const h = harness();
    await start(h, [{ ...CRATE, breakBy: ['STOMP'] }]);
    place(h, { x: 1, y: 0, z: 0 }, true, null);
    expect(h.runtime.services.require(BreakablesService).requestBreak('crate.c1')).toBe(
      'NOT_BREAKABLE_BY_ACTION',
    );
    h.dispose();
  });
});

describe('breakables: effects', () => {
  it('removes named colliders to open a passage, but never a gate', async () => {
    const h = harness();
    h.physics.addCollider({
      id: 'tunnel.rock',
      kind: 'SOLID',
      min: { x: 5, y: 0, z: 0 },
      max: { x: 6, y: 2, z: 1 },
    });
    h.physics.addCollider({
      id: 'locked.gate',
      kind: 'SOLID',
      gate: true,
      min: { x: 7, y: 0, z: 0 },
      max: { x: 8, y: 2, z: 1 },
    });
    await start(h, [{ ...CRATE, removesColliders: ['tunnel.rock', 'locked.gate'] }]);
    place(h, { x: 1, y: 0, z: 0 }, true, null);
    h.runtime.services.require(BreakablesService).requestBreak('crate.c1');
    expect(h.physics.hasCollider('tunnel.rock')).toBe(false);
    expect(h.physics.hasCollider('locked.gate')).toBe(true);
    h.dispose();
  });

  it('keeps revealed collectibles hidden and uncollectable until the break', async () => {
    const h = harness();
    await start(h, [CRATE]);
    const coins = h.runtime.services.require(CollectiblesService);
    expect(coins.isHidden('coin.c1')).toBe(true);
    // Standing at the coin before the break claims nothing.
    place(h, { x: 0, y: 0.6, z: 0 }, true, null);
    h.advance(0.3);
    expect(h.claimsOfType('collectible.collected')).toHaveLength(0);
    h.runtime.services.require(BreakablesService).requestBreak('crate.c1');
    expect(coins.isHidden('coin.c1')).toBe(false);
    h.advance(0.1);
    const claims = h.claimsOfType('collectible.collected');
    expect(claims).toHaveLength(1);
    expect(claims[0]!.payload).toEqual({ collectibleId: 'coin.c1', setId: null });
    h.dispose();
  });

  it('leaves collectibles without a reveal exactly as before', async () => {
    const h = harness();
    await start(h, [CRATE]);
    place(h, { x: 50, y: 0, z: 50 }, true, null);
    h.advance(0.2);
    expect(h.claimsOfType('collectible.collected')).toHaveLength(1);
    expect(h.runtime.services.require(CollectiblesService).isHidden('coin.far')).toBe(false);
    h.dispose();
  });

  it('starts already broken from the host: no collider, no event, reveals visible', async () => {
    const h = harness();
    await start(h, [CRATE], { alreadyBroken: ['crate.c1'] });
    expect(h.physics.hasCollider('crate.c1')).toBe(false);
    expect(h.runtime.services.require(BreakablesService).isBroken('crate.c1')).toBe(true);
    expect(h.runtime.services.require(CollectiblesService).isHidden('coin.c1')).toBe(false);
    place(h, { x: 0, y: 0, z: 0 }, true, null);
    h.advance(0.3);
    expect(broken(h)).toHaveLength(0);
    expect(h.runtime.services.require(BreakablesService).requestBreak('crate.c1')).toBe(
      'ALREADY_BROKEN',
    );
    h.dispose();
  });

  it('does nothing without the component (opt-in)', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.collectibles', config: { collectibles: [COIN] } }]);
    expect(h.runtime.services.get(BreakablesService)).toBeUndefined();
    place(h, { x: 0, y: 0.6, z: 0 }, true, null);
    h.advance(0.2);
    expect(h.claimsOfType('collectible.collected')).toHaveLength(1);
    h.dispose();
  });
});

describe('breakables: validation', () => {
  const ok = { id: 'a', position: { x: 0, y: 0, z: 0 }, size: { x: 1, y: 1, z: 1 } };
  const messages = (input: unknown) => {
    const result = validateBreakablesConfig(input);
    return result.ok ? [] : result.issues.map((i) => `${i.path}: ${i.message}`);
  };

  it('accepts a minimal breakable with defaults', () => {
    const result = validateBreakablesConfig({ breakables: [ok] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.breakables[0]!.breakBy).toEqual(['STOMP', 'ACTION']);
    }
  });

  it('reports readable problems', () => {
    expect(messages({ breakables: [{ ...ok, size: { x: 0, y: 1, z: 1 } }] })[0]).toContain(
      'breakables[0].size.x',
    );
    expect(messages({ breakables: [{ ...ok, breakBy: [] }] })[0]).toContain('breakBy');
    expect(messages({ breakables: [{ ...ok, breakBy: ['KICK'] }] })[0]).toContain('breakBy[0]');
    expect(messages({ breakables: [ok, ok] }).join()).toContain('duplicate id');
    expect(messages({ breakables: [{ ...ok, removesColliders: ['a'] }] }).join()).toContain(
      'removes itself',
    );
    expect(messages({ breakables: [{ ...ok, reveals: ['x', 'x'] }] }).join()).toContain('twice');
    expect(
      messages({
        breakables: [{ ...ok, reveals: Array.from({ length: 9 }, (_, i) => `c${i}`) }],
      }).join(),
    ).toContain('more than 8');
    expect(messages({ breakables: [ok], alreadyBroken: ['ghost'] })[0]).toContain('no breakable');
    expect(messages({ breakables: [{ ...ok, interactRadius: 99 }] })[0]).toContain(
      'interactRadius',
    );
  });

  it('refuses removing a door, a required platform or a missing reveal across the layout', () => {
    const breakables: BreakablesConfig = {
      alreadyBroken: [],
      breakables: [
        {
          ...ok,
          breakBy: ['STOMP'],
          interactRadius: 2,
          removesColliders: ['door.main', 'plat.req', 'rock'],
          reveals: ['coin.missing', 'coin.here'],
        },
      ],
    };
    const issues = validateBreakablesAgainstLayout({
      breakables,
      collectibleIds: new Set(['coin.here']),
      doorIds: new Set(['door.main']),
      requiredPlatformIds: new Set(['plat.req']),
    });
    const text = issues.map((i) => i.message).join('\n');
    expect(text).toContain('"door.main" is a door');
    expect(text).toContain('"plat.req" is a door');
    expect(text).not.toContain('"rock"');
    expect(text).toContain('collectible "coin.missing" does not exist');
    expect(text).not.toContain('"coin.here"');
    // Through the layout entry point too.
    expect(
      validateGameplayLayout({
        breakables,
        collectibles: { collectibles: [], alreadyCollected: [] },
        doors: { doors: [] },
      }).length,
    ).toBeGreaterThan(0);
  });
});

/** A runtime with the real controller, the AABB provider and one breakable. */
async function realWorld(breakable: unknown) {
  const registry = createCapabilityRegistry<ReturnType<typeof createEngineRuntime>>();
  registerGameplayComponents(registry as never);
  const runtime = createEngineRuntime<EventMap>({
    id: 'test.real',
    capabilities: registry as never,
  });
  const physics = createAabbPhysicsProvider();
  runtime.services.provide(PhysicsProviderService, physics);
  runtime.services.provide(GameplaySettingsService, { reducedMotion: false });
  const controller = new FirstPersonController({
    colliders: physics.boxes,
    jumpableColliders: physics.jumpableBoxes,
  });
  installMovementSystem(runtime as never, {
    controller,
    input: () => ({ move: { forward: controllerForward.value, strafe: 0 } }),
    physics,
  });
  await runtime.start([{ id: 'gameplay.breakables', config: { breakables: [breakable] } }]);
  const events: { name: string; payload: unknown }[] = [];
  runtime.events.onAny((name, payload) => events.push({ name, payload }));
  return { runtime, controller, physics, events };
}
const controllerForward = { value: 0 };

describe('breakables with the real controller', () => {
  it('does not break when the child walks up onto a low crate or stands on it', async () => {
    const { runtime, controller, physics, events } = await realWorld({
      id: 'crate.low',
      position: { x: 1.5, y: 0, z: 0 },
      size: { x: 1, y: 0.2, z: 1 },
    });
    controllerForward.value = 1;
    controller.teleport(-1, 0, Math.PI / 2); // forward is +x
    for (let i = 0; i < 150; i += 1) {
      runtime.tick(1 / 60);
    }
    controllerForward.value = 0;
    expect(controller.position.x).toBeGreaterThan(1);
    expect(events.filter((e) => e.name === 'BreakableBroken')).toHaveLength(0);
    expect(physics.hasCollider('crate.low')).toBe(true);
    runtime.dispose();
  });

  it('breaks when the controller lands on the crate and the child then settles', async () => {
    const { runtime, controller, physics, events } = await realWorld({
      id: 'crate.real',
      position: { x: 0, y: 0, z: 0 },
      size: { x: 1.5, y: 0.6, z: 1.5 },
    });
    controller.teleport(0, 0, 0);
    controller.position.y = 2;
    let supportWhileFalling: string | null = null;
    for (let i = 0; i < 120; i += 1) {
      runtime.tick(1 / 60);
      const entity = runtime.world.bySemanticId(PLAYER_ENTITY_ID)!;
      const t = runtime.world.get(entity, PlayerTransformComponent)!;
      if (!t.grounded && t.supportId) {
        supportWhileFalling = t.supportId;
      }
    }
    expect(supportWhileFalling).toBeNull();
    expect(events.filter((e) => e.name === 'BreakableBroken')).toEqual([
      { name: 'BreakableBroken', payload: { breakableId: 'crate.real', by: 'STOMP' } },
    ]);
    expect(physics.hasCollider('crate.real')).toBe(false);
    // The crate is gone, so the child settled on the ground rather than being teleported.
    expect(controller.position.y).toBeCloseTo(0, 3);
    expect(events.some((e) => e.name === 'PlayerRecovered')).toBe(false);
    runtime.dispose();
  });
});
