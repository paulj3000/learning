import { describe, expect, it } from 'vitest';
import {
  navigationFindingKey,
  resolvesNavigationTarget,
  validateNavigationGraph,
  validateNavigationScene,
  type NavigationDestinations,
  type NavigationGraphScene,
} from './graphValidation';
import type { WalkabilityInput } from './walkGrid';

const BOUNDS = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };

/** A 20 x 20 m room split by a wall at x = 0 with a gate collider in its 2 m doorway. */
function room(gateClosed: boolean): WalkabilityInput {
  return {
    bounds: BOUNDS,
    colliders: [
      { id: 'wall-north', min: { x: -0.2, y: 0, z: 1 }, max: { x: 0.2, y: 3, z: 10 } },
      { id: 'wall-south', min: { x: -0.2, y: 0, z: -10 }, max: { x: 0.2, y: 3, z: -1 } },
      ...(gateClosed
        ? [{ id: 'gate', min: { x: -0.2, y: 0, z: -1 }, max: { x: 0.2, y: 3, z: 1 } }]
        : []),
      // A sealed pocket: a box ring around (-6, 6).
      { id: 'pocket-n', min: { x: -8, y: 0, z: 8 }, max: { x: -4, y: 3, z: 8.4 } },
      { id: 'pocket-s', min: { x: -8, y: 0, z: 3.6 }, max: { x: -4, y: 3, z: 4 } },
      { id: 'pocket-w', min: { x: -8.4, y: 0, z: 3.6 }, max: { x: -8, y: 3, z: 8.4 } },
      { id: 'pocket-e', min: { x: -4, y: 0, z: 3.6 }, max: { x: -3.6, y: 3, z: 8.4 } },
    ],
    hazards: [{ id: 'pond', minX: -9, maxX: -7, minZ: -9, maxZ: -7 }],
    targets: [
      { id: 'near-sign', x: -5, z: -3, approachRange: 1 },
      { id: 'far-chest', x: 6, z: 0, approachRange: 1 },
      { id: 'sealed-gem', x: -6, z: 6, approachRange: 0.5 },
    ],
  };
}

const SPAWN = { id: 'spawn', x: -5, z: 0 };

const DESTINATIONS: NavigationDestinations = {
  routes: [
    { pattern: '' },
    { pattern: 'travel' },
    { pattern: 'locations/:locationSlug', params: { locationSlug: ['harbor', 'forest'] } },
    { pattern: 'stories/:storySlug' },
  ],
  regionFor: (to) => (to === 'world' ? 'hub' : to.startsWith('world/') ? to.slice(6) : null),
  regionIds: new Set(['hub', 'castle']),
};

function scene(overrides: Partial<NavigationGraphScene> = {}): NavigationGraphScene {
  return {
    id: 'test-room',
    states: [{ label: 'start', input: room(true) }],
    spawn: SPAWN,
    jumpingEnabled: false,
    ...overrides,
  };
}

describe('resolvesNavigationTarget', () => {
  it('accepts known routes, catalogued params and regions; rejects the rest', () => {
    expect(resolvesNavigationTarget('', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('travel', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('locations/forest', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('locations/forest?from=map', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('stories/anything', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('world', DESTINATIONS)).toBe(true);
    expect(resolvesNavigationTarget('world/castle', DESTINATIONS)).toBe(true);

    expect(resolvesNavigationTarget('locations/moon', DESTINATIONS)).toBe(false);
    expect(resolvesNavigationTarget('locations', DESTINATIONS)).toBe(false);
    expect(resolvesNavigationTarget('travel/extra', DESTINATIONS)).toBe(false);
    expect(resolvesNavigationTarget('world/volcano', DESTINATIONS)).toBe(false);
  });
});

describe('validateNavigationScene', () => {
  it('reports nothing for a sound scene', () => {
    const findings = validateNavigationScene(
      scene({
        states: [{ label: 'start', input: room(false) }],
        checkpoints: [{ id: 'cp-east', x: 5, z: 5 }],
        requiredInteractionIds: ['near-sign', 'far-chest'],
        links: [{ sourceId: 'exit', to: 'world' }],
      }),
      DESTINATIONS,
    );
    expect(findings).toEqual([]);
  });

  it('reports an orphaned NAVIGATE target with its source', () => {
    const findings = validateNavigationScene(
      scene({ links: [{ sourceId: 'old-exit', to: 'world/volcano' }] }),
      DESTINATIONS,
    );
    expect(findings.map(navigationFindingKey)).toEqual([
      'ORPHANED_NAVIGATE_TARGET|test-room|old-exit',
    ]);
  });

  it('reports a spawn inside a wall and checkpoints in a hazard or out of bounds', () => {
    const findings = validateNavigationScene(
      scene({
        spawn: { id: 'bad-spawn', x: 0, z: 5 },
        checkpoints: [
          { id: 'in-pond', x: -8, z: -8 },
          { id: 'outside', x: 50, z: 0 },
          { id: 'fine', x: 5, z: -5 },
        ],
      }),
      DESTINATIONS,
    );
    expect(findings.map(navigationFindingKey)).toEqual([
      'SPAWN_OFF_WALKABLE|test-room|bad-spawn',
      'CHECKPOINT_OFF_WALKABLE|test-room|in-pond',
      'CHECKPOINT_OFF_WALKABLE|test-room|outside',
    ]);
  });

  it('counts a target reachable when any world state reaches it (a gate is progression)', () => {
    const required = ['near-sign', 'far-chest', 'sealed-gem'];
    const gatedOnly = validateNavigationScene(
      scene({ requiredInteractionIds: required }),
      DESTINATIONS,
    );
    expect(gatedOnly.map((finding) => finding.subjectId)).toEqual(['far-chest', 'sealed-gem']);

    const withOpenState = validateNavigationScene(
      scene({
        states: [
          { label: 'start', input: room(true) },
          { label: 'gate-open', input: room(false) },
        ],
        requiredInteractionIds: required,
      }),
      DESTINATIONS,
    );
    expect(withOpenState.map(navigationFindingKey)).toEqual([
      'REQUIRED_INTERACTION_UNREACHABLE|test-room|sealed-gem',
    ]);
  });

  it('reports an id no state places as unreachable rather than throwing', () => {
    const findings = validateNavigationScene(
      scene({ requiredInteractionIds: ['never-placed'] }),
      DESTINATIONS,
    );
    expect(findings.map((finding) => finding.subjectId)).toEqual(['never-placed']);
  });

  it('checks required steps for a non-jump route only where jumping is enabled', () => {
    const steps = [
      { id: 'quest:pick:gem', targetId: 'sealed-gem' },
      { id: 'quest:pick:sign', targetId: 'near-sign' },
    ];
    expect(validateNavigationScene(scene({ requiredSteps: steps }), DESTINATIONS)).toEqual([]);

    const jumping = validateNavigationScene(
      scene({ requiredSteps: steps, jumpingEnabled: true }),
      DESTINATIONS,
    );
    expect(jumping.map(navigationFindingKey)).toEqual([
      'REQUIRED_STEP_NO_WALK_ROUTE|test-room|quest:pick:gem',
    ]);
  });

  it('a jumpable log across the only path leaves the step with no non-jump route', () => {
    const input: WalkabilityInput = {
      bounds: { minX: -3, maxX: 3, minZ: -1, maxZ: 1 },
      colliders: [
        { id: 'log', min: { x: -0.3, y: 0, z: -1 }, max: { x: 0.3, y: 0.5, z: 1 }, jumpable: true },
      ],
      targets: [{ id: 'goal', x: 2.5, z: 0, approachRange: 0.3 }],
    };
    const findings = validateNavigationScene(
      {
        id: 'log-room',
        states: [{ label: 'start', input }],
        spawn: { id: 'spawn', x: -2.5, z: 0 },
        requiredSteps: [{ id: 'cross', targetId: 'goal' }],
        jumpingEnabled: true,
      },
      DESTINATIONS,
    );
    expect(findings.map((finding) => finding.kind)).toEqual(['REQUIRED_STEP_NO_WALK_ROUTE']);
  });
});

describe('validateNavigationGraph', () => {
  it('runs every scene and keys findings by scene', () => {
    const findings = validateNavigationGraph(
      [
        scene({ id: 'a', links: [{ sourceId: 'x', to: 'nowhere' }] }),
        scene({ id: 'b', links: [{ sourceId: 'x', to: 'nowhere' }] }),
      ],
      DESTINATIONS,
    );
    expect(findings.map(navigationFindingKey)).toEqual([
      'ORPHANED_NAVIGATE_TARGET|a|x',
      'ORPHANED_NAVIGATE_TARGET|b|x',
    ]);
  });
});
