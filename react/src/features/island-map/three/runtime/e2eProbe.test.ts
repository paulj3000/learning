// @vitest-environment jsdom
import {
  Color,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
} from 'three';
import { describe, expect, it } from 'vitest';
import { installE2EProbe } from './e2eProbe';

function setup(walkable: (x: number, z: number) => boolean = () => true) {
  const root = new Object3D();
  root.position.set(4, 0, 2);
  root.updateMatrixWorld();
  const position = {
    x: 0,
    y: 0,
    z: 0,
    set(x: number, y: number, z: number) {
      this.x = x;
      this.y = y;
      this.z = z;
    },
  };
  const controller = { position, yaw: 0, pitch: 0.4 };
  const uninstall = installE2EProbe({
    controller,
    targets: [{ entityId: 'pip', kind: 'NPC', root, focusable: true }],
    walkable,
    focused: () => 'pip',
  });
  return { controller, uninstall };
}

describe('installE2EProbe', () => {
  it('stands the player near the entity on walkable ground, facing it', () => {
    const { controller, uninstall } = setup();
    expect(window.__laiE2E?.standFacing('pip', 2)).toBe(true);
    const { x, z, yaw } = window.__laiE2E!.player();
    expect(Math.hypot(4 - x, 2 - z)).toBeCloseTo(2);
    // Forward at `yaw` is (sin, cos); it points at the entity.
    expect(Math.sin(yaw) * (4 - x) + Math.cos(yaw) * (2 - z)).toBeCloseTo(2);
    expect(controller.pitch).toBe(0);
    uninstall();
  });

  it('skips blocked spots and refuses when nowhere around the entity is walkable', () => {
    const { uninstall } = setup((x) => x < 4);
    expect(window.__laiE2E?.standFacing('pip')).toBe(true);
    expect(window.__laiE2E!.player().x).toBeLessThan(4);
    uninstall();
    const blocked = setup(() => false);
    expect(window.__laiE2E?.standFacing('pip')).toBe(false);
    expect(window.__laiE2E?.standFacing('nobody')).toBe(false);
    blocked.uninstall();
  });

  it('lists entities and focus, and removes itself on uninstall', () => {
    const { uninstall } = setup();
    expect(window.__laiE2E?.entities()).toEqual([
      { entityId: 'pip', kind: 'NPC', x: 4, z: 2, focusable: true },
    ]);
    expect(window.__laiE2E?.focused()).toBe('pip');
    window.__laiE2E?.standAt(1, -2, Math.PI);
    expect(window.__laiE2E?.player()).toEqual({ x: 1, z: -2, yaw: Math.PI });
    expect(window.__laiE2E?.height()).toBe(0);
    window.__laiE2E?.standAt(1, -2, Math.PI, 0.3);
    expect(window.__laiE2E?.height()).toBe(0.3);
    expect(window.__laiE2E?.object('nothing')).toBeNull();
    uninstall();
    expect(window.__laiE2E).toBeUndefined();
  });

  it('LAI-ENV-04: reports the drawn material under a named object, maps and colour spaces', () => {
    const scene = new Object3D();
    const group = new Object3D();
    group.name = 'env-plane';
    const map = new Texture();
    map.colorSpace = SRGBColorSpace;
    map.repeat.set(0.5, 0.5);
    const normalMap = new Texture();
    normalMap.colorSpace = NoColorSpace;
    const material = new MeshStandardMaterial({ map, normalMap, roughness: 0.8, color: 0xffffff });
    material.name = 'env-material:x';
    group.add(new Mesh(new PlaneGeometry(), material));
    scene.add(group);
    const uninstall = installE2EProbe({
      controller: { position: { x: 0, z: 0, set: () => undefined }, yaw: 0, pitch: 0 },
      targets: [],
      walkable: () => true,
      focused: () => null,
      scene,
    });
    expect(window.__laiE2E?.material('env-plane')).toEqual({
      name: 'env-material:x',
      type: 'MeshStandardMaterial',
      color: 0xffffff,
      roughness: 0.8,
      map: { colorSpace: 'srgb', repeat: [0.5, 0.5] },
      normalMap: { colorSpace: '', repeat: [1, 1] },
    });
    expect(window.__laiE2E?.material('nothing')).toBeNull();
    uninstall();
  });

  it('LAI-ENV-06: reports the scene background kind', () => {
    const scene = new Scene();
    scene.background = new Color(0x123456);
    const uninstall = installE2EProbe({
      controller: { position: { x: 0, z: 0, set: () => undefined }, yaw: 0, pitch: 0 },
      targets: [],
      walkable: () => true,
      focused: () => null,
      scene,
    });
    expect(window.__laiE2E?.background()).toEqual({ kind: 'colour', colorSpace: null });
    const sky = new Texture();
    sky.colorSpace = SRGBColorSpace;
    scene.background = sky;
    expect(window.__laiE2E?.background()).toEqual({ kind: 'texture', colorSpace: 'srgb' });
    scene.background = null;
    expect(window.__laiE2E?.background()).toEqual({ kind: 'none', colorSpace: null });
    uninstall();
  });
});
