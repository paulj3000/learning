import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { mountInstancedPickups, type PickupPlacement } from './instancedPickups';

/** ER-07: many identical pickups, instanced. Pure scene graph; no WebGL. */

function coin(): Group {
  const group = new Group();
  const material = new MeshBasicMaterial();
  const face = new Mesh(new BoxGeometry(0.3, 0.05, 0.3), material);
  const rim = new Mesh(new BoxGeometry(0.34, 0.03, 0.34), material);
  group.add(face, rim);
  return group;
}

function trail(count: number): PickupPlacement[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `d${i}`,
    position: { x: i * 2, y: 1, z: 0 },
  }));
}

function meshesOf(root: Group): InstancedMesh[] {
  return root.children.filter((c): c is InstancedMesh => (c as InstancedMesh).isInstancedMesh);
}

function scaleAt(mesh: InstancedMesh, index: number): number {
  const m = new Matrix4();
  mesh.getMatrixAt(index, m);
  return new Vector3().setFromMatrixScale(m).x;
}

describe('instanced pickups (ER-07)', () => {
  it('draws 60 identical pickups in a constant, small number of draw calls', () => {
    const one = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(1) }]]),
    );
    const sixty = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(60) }]]),
    );
    expect(sixty.drawCallCount()).toBe(one.drawCallCount());
    expect(sixty.drawCallCount()).toBeLessThanOrEqual(2);
    expect(meshesOf(sixty.root)).toHaveLength(2);
    expect(meshesOf(sixty.root)[0]!.count).toBe(60);
  });

  it('costs one batch per distinct model, not per pickup', () => {
    const mounted = mountInstancedPickups(
      'p',
      new Map([
        ['a', { template: coin(), placements: trail(30) }],
        ['b', { template: coin(), placements: trail(30).map((p) => ({ ...p, id: `b${p.id}` })) }],
      ]),
    );
    expect(mounted.drawCallCount()).toBe(4);
  });

  it('hides exactly one instance without rebuilding, and shows it again', () => {
    const mounted = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(5) }]]),
    );
    const before = meshesOf(mounted.root);
    expect(mounted.setHidden('d2', true)).toBe(true);
    expect(mounted.isHidden('d2')).toBe(true);
    for (const mesh of before) {
      expect([0, 1, 2, 3, 4].map((i) => scaleAt(mesh, i) === 0)).toEqual([
        false,
        false,
        true,
        false,
        false,
      ]);
    }
    // Same mesh objects: nothing was rebuilt.
    expect(meshesOf(mounted.root)).toEqual(before);
    // A hidden pickup stays hidden through frames.
    mounted.tick(0.5, false);
    expect(scaleAt(before[0]!, 2)).toBe(0);
    expect(scaleAt(before[0]!, 3)).toBeCloseTo(1);
    expect(mounted.setHidden('d2', false)).toBe(true);
    expect(mounted.isHidden('d2')).toBe(false);
    expect(scaleAt(before[0]!, 2)).toBeCloseTo(1);
  });

  it('refuses an unknown id', () => {
    const mounted = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(2) }]]),
    );
    expect(mounted.setHidden('nope', true)).toBe(false);
    expect(mounted.isHidden('nope')).toBe(false);
  });

  it('places each pickup where it was told, hovering and turning only when not still', () => {
    const mounted = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(3) }]]),
    );
    const mesh = meshesOf(mounted.root)[0]!;
    const at = (i: number) => {
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      return new Vector3().setFromMatrixPosition(m);
    };
    expect(at(2).x).toBeCloseTo(4);
    expect(at(2).z).toBeCloseTo(0);
    const rest = at(1).y;
    mounted.tick(0.3, true);
    expect(at(1).y).toBe(rest);
    mounted.tick(0.3, false);
    expect(at(1).y).not.toBe(rest);
    expect(Math.abs(at(1).y - 1)).toBeLessThanOrEqual(0.081);
    expect(at(1).x).toBeCloseTo(2);
  });

  it('keeps slots and hidden state when a model replaces the stand-in', () => {
    const mounted = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(4) }]]),
    );
    mounted.setHidden('d1', true);
    const model = new Group();
    model.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial()));
    mounted.setTemplate('k', model);
    expect(mounted.drawCallCount()).toBe(1);
    const mesh = meshesOf(mounted.root)[0]!;
    expect(mesh.count).toBe(4);
    expect(scaleAt(mesh, 1)).toBe(0);
    expect(scaleAt(mesh, 0)).toBeCloseTo(1);
  });

  it('disposes its meshes', () => {
    const scene = new Group();
    const mounted = mountInstancedPickups(
      'p',
      new Map([['k', { template: coin(), placements: trail(2) }]]),
    );
    scene.add(mounted.root);
    mounted.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
