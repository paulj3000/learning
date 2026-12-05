// @vitest-environment jsdom
import { Box3, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  COLLISION_DEBUG_STORAGE_KEY,
  DEBUG_STORAGE_KEY,
  collisionDebugEnabled,
  createCollisionDebugOverlay,
  debugModeEnabled,
  formatDebugPosition,
} from './collisionDebug';
import { mount, type Harness } from './testing/engineHarness';

describe('the development collision view', () => {
  it('is off by default, off in production builds, and on only with an explicit flag', () => {
    const storage = (value: string | null) => ({ getItem: () => value });
    expect(collisionDebugEnabled(true, '', null)).toBe(false);
    expect(collisionDebugEnabled(true, '?collisionDebug=1', null)).toBe(true);
    expect(collisionDebugEnabled(true, '?collisionDebug=0', null)).toBe(false);
    expect(collisionDebugEnabled(true, '', storage('1'))).toBe(true);
    // A production build never shows it, whatever the URL or storage says.
    expect(collisionDebugEnabled(false, '?collisionDebug=1', storage('1'))).toBe(false);
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(collisionDebugEnabled(true, '', throwing)).toBe(false);
    expect(COLLISION_DEBUG_STORAGE_KEY).toBe('lai.collisionDebug');
  });

  it('draws the footprint, both positions and nearby colliders as copies, and reports drift', () => {
    const parent = document.createElement('div');
    const overlay = createCollisionDebugOverlay(parent);
    const near = new Box3(new Vector3(1, 0, 1), new Vector3(2, 3, 2));
    const far = new Box3(new Vector3(40, 0, 40), new Vector3(41, 3, 41));
    const before = near.clone();
    overlay.update(1, {
      feet: { x: 0, y: 0, z: 0 },
      avatar: { x: 0.5, y: 0, z: 0 },
      aim: { x: 0, y: 1.5, z: 0 },
      radius: 0.35,
      skin: 0.02,
      bodyHeight: 1.7,
      colliders: [near, far],
      jumpable: new Set(),
      movementState: 'IDLE',
      locomotionSpeed: 0,
      cameraMode: 'third-person',
      cameraDistance: 4,
    });
    const footprint = overlay.root.getObjectByName('collision-debug:footprint')!;
    expect(footprint.scale.x).toBeCloseTo(0.37);
    expect(footprint.scale.y).toBeCloseTo(1.7);
    expect(overlay.root.getObjectByName('collision-debug:colliders')!.children).toHaveLength(1);
    expect(overlay.status()).toContain('avatar drift 0.500 m');
    expect(parent.querySelector('[data-testid="collision-debug"]')?.textContent).toContain('IDLE');
    expect(near.equals(before)).toBe(true);
    overlay.dispose();
    expect(parent.querySelector('[data-testid="collision-debug"]')).toBeNull();
  });
});

describe('the ?debug mode', () => {
  it('is on for ?debug, ?debug=1 and ?debug=true, off for 0 or false, never in production', () => {
    const storage = (value: string | null) => ({ getItem: () => value });
    expect(debugModeEnabled(true, '', null)).toBe(false);
    expect(debugModeEnabled(true, '?debug', null)).toBe(true);
    expect(debugModeEnabled(true, '?debug=1', null)).toBe(true);
    expect(debugModeEnabled(true, '?x=2&debug=true', null)).toBe(true);
    expect(debugModeEnabled(true, '?debug=0', storage('1'))).toBe(false);
    expect(debugModeEnabled(true, '?debug=FALSE', null)).toBe(false);
    expect(debugModeEnabled(true, '', storage('1'))).toBe(true);
    expect(debugModeEnabled(false, '?debug=1', storage('1'))).toBe(false);
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(debugModeEnabled(true, '', throwing)).toBe(false);
    expect(DEBUG_STORAGE_KEY).toBe('lai.debug');
  });

  it('formats coordinates and facing', () => {
    expect(formatDebugPosition({ x: 1.254, y: 0, z: -3.4 }, Math.PI / 2)).toBe(
      'pos 1.25 0.00 -3.40 | yaw 90°',
    );
    expect(formatDebugPosition({ x: 0, y: 0, z: 0 }, -Math.PI / 2)).toBe(
      'pos 0.00 0.00 0.00 | yaw 270°',
    );
    expect(formatDebugPosition({ x: Number.NaN, y: 0, z: 0 })).toBe('pos ? 0.00 0.00');
  });

  it('draws trigger zones once and names the zones the child stands in', () => {
    const parent = document.createElement('div');
    const overlay = createCollisionDebugOverlay(parent);
    const zones = [
      { id: 'dock', minX: -1, maxX: 1, minZ: -1, maxZ: 1 },
      { id: 'hill', minX: 5, maxX: 9, minZ: 5, maxZ: 9 },
    ];
    const frame = {
      feet: { x: 0.5, y: 0.25, z: 0 },
      avatar: null,
      aim: { x: 0, y: 1.5, z: 0 },
      radius: 0.35,
      skin: 0.02,
      bodyHeight: 1.7,
      colliders: [],
      jumpable: new Set<Box3>(),
      movementState: 'IDLE',
      locomotionSpeed: 0,
      cameraMode: 'third-person',
      cameraDistance: 4,
      yaw: 0,
      velocity: { horizontal: 1.5, vertical: -2 },
      grounded: false,
      zones,
    };
    overlay.update(0.016, frame);
    const group = overlay.root.getObjectByName('collision-debug:zones')!;
    expect(group.children.map((child) => child.name)).toEqual([
      'collision-debug:zone:dock',
      'collision-debug:zone:hill',
    ]);
    const first = group.children[0];
    overlay.update(0.016, { ...frame, feet: { x: 7, y: 0.25, z: 7 } });
    expect(group.children[0]).toBe(first); // not rebuilt
    expect(overlay.status()).toContain(
      'pos 7.00 0.25 7.00 | yaw 0° | vel h 1.50 v -2.00 m/s | air',
    );
    expect(overlay.status()).toContain('zones: hill');
    overlay.update(0.016, { ...frame, feet: { x: 3, y: 0, z: 3 }, grounded: true });
    expect(overlay.status()).toContain('zones: none');
    expect(overlay.status()).toContain('| grounded');
    overlay.dispose();
    expect(group.children).toHaveLength(0);
  });
});

describe('the collision view in the runtime', () => {
  let harness: Harness | null = null;
  afterEach(() => {
    harness?.engine.dispose();
    harness = null;
    vi.restoreAllMocks();
  });

  it('is not in the scene unless asked for', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    harness = mount({});
    await harness.engine.ready;
    harness.runFrames(2);
    expect(harness.scene().getObjectByName('collision-debug')).toBeUndefined();
  });

  it('when asked for, follows the child and shows the avatar in sync with them', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    harness = mount({ collisionDebug: true, cameraMode: 'third-person' });
    await harness.engine.ready;
    harness.setDrive((controller, delta) => controller.update(delta, { forward: 1, strafe: 0 }));
    harness.runFrames(30);
    const root = harness.scene().getObjectByName('collision-debug');
    expect(root).toBeDefined();
    const label = harness.parent.querySelector('[data-testid="collision-debug"]');
    expect(label?.textContent).toMatch(/WALK .* \| r 0\.35\+0\.02 \| avatar drift 0\.000 m/);
    harness.engine.dispose();
    harness = null;
    expect(label?.isConnected).toBe(false);
  });

  it('?debug turns on the view with coordinates and logs every gameplay event until disposed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    harness = mount({ debug: true });
    await harness.engine.ready;
    harness.setDrive((controller, delta) => controller.update(delta, { forward: 1, strafe: 0 }));
    harness.runFrames(30);
    expect(harness.scene().getObjectByName('collision-debug')).toBeDefined();
    const label = harness.parent.querySelector('[data-testid="collision-debug"]');
    expect(label?.textContent).toMatch(/^pos -?\d+\.\d\d -?\d+\.\d\d -?\d+\.\d\d \| yaw \d+°/);
    expect(label?.textContent).toContain('zones:');
    const logged = log.mock.calls.filter(([tag]) => tag === '[lai-debug]').map(([, name]) => name);
    const emitted = harness.events.map((event) => event.name);
    expect(emitted.length).toBeGreaterThan(0);
    expect(logged).toEqual(expect.arrayContaining([...new Set(emitted)]));
  });

  it('without ?debug nothing is logged', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    harness = mount({});
    await harness.engine.ready;
    harness.setDrive((controller, delta) => controller.update(delta, { forward: 1, strafe: 0 }));
    harness.runFrames(30);
    expect(log.mock.calls.filter(([tag]) => tag === '[lai-debug]')).toHaveLength(0);
  });
});
