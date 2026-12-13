import { Box3, Vector3 } from 'three';
import { FirstPersonController } from '../movement/firstPersonController';
import { createAabbPhysicsProvider } from './aabbProvider';

const b = (min: [number, number, number], max: [number, number, number]) =>
  new Box3(new Vector3(...min), new Vector3(...max));

describe('AABB physics provider: adopted boxes (GE-PHYS-01)', () => {
  it('keeps an adopted box by reference in the live arrays, with its kind', () => {
    const p = createAabbPhysicsProvider();
    const wall = b([1, 0, -1], [2, 3, 1]);
    const crate = b([3, 0, -1], [4, 1, 1]);
    p.adoptBox({ id: 'wall', kind: 'SOLID' }, wall);
    p.adoptBox({ id: 'crate', kind: 'JUMPABLE' }, crate);
    expect(p.boxes[0]).toBe(wall);
    expect(p.boxes[1]).toBe(crate);
    expect(p.jumpableBoxes.has(crate)).toBe(true);
    expect(p.jumpableBoxes.has(wall)).toBe(false);
    expect(p.idOfBox(crate)).toBe('crate');
  });

  it('reports live bounds after the owner moves the box in place', () => {
    const p = createAabbPhysicsProvider();
    const platform = b([0, 0, 0], [1, 1, 1]);
    p.adoptBox({ id: 'lift', kind: 'JUMPABLE', surfaceId: 'wood' }, platform);
    platform.min.set(0, 2, 0);
    platform.max.set(1, 3, 1);
    expect(p.getCollider('lift')).toEqual({
      id: 'lift',
      kind: 'JUMPABLE',
      surfaceId: 'wood',
      min: { x: 0, y: 2, z: 0 },
      max: { x: 1, y: 3, z: 1 },
    });
    expect(p.overlaps({ x: 0.2, y: 0, z: 0.2 }, { x: 0.8, y: 1, z: 0.8 })).toEqual([]);
    expect(p.overlaps({ x: 0.2, y: 2.2, z: 0.2 }, { x: 0.8, y: 2.8, z: 0.8 })).toEqual(['lift']);
    const hit = p.raycast({ x: 0.5, y: 10, z: 0.5 }, { x: 0, y: -1, z: 0 }, 20);
    expect(hit?.colliderId).toBe('lift');
    expect(hit?.distance).toBeCloseTo(7);
  });

  it('lets updateCollider move an adopted box, which the owner then sees', () => {
    const p = createAabbPhysicsProvider();
    const door = b([0, 0, 0], [1, 2, 0.2]);
    p.adoptBox({ id: 'door', kind: 'SOLID', gate: true }, door);
    p.updateCollider('door', { x: 0, y: 3, z: 0 }, { x: 1, y: 5, z: 0.2 });
    expect(door.min.y).toBe(3);
    expect(p.getCollider('door')?.max.y).toBe(5);
  });

  it('treats an empty adopted box (a hidden platform) as absent but still registered', () => {
    const p = createAabbPhysicsProvider();
    const hidden = new Box3(); // empty
    p.adoptBox({ id: 'hidden', kind: 'JUMPABLE' }, hidden);
    expect(p.hasCollider('hidden')).toBe(true);
    expect(p.colliders()).toEqual([]);
    expect(p.raycast({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 10)).toBeNull();
    expect(p.overlaps({ x: -1, y: -1, z: -1 }, { x: 1, y: 1, z: 1 })).toEqual([]);
    hidden.set(new Vector3(-1, 0, -1), new Vector3(1, 1, 1));
    expect(p.colliders().map((c) => c.id)).toEqual(['hidden']);
  });

  it('applies the addCollider rules: unique id, no jumpable gate, one registration per box', () => {
    const p = createAabbPhysicsProvider();
    const box = b([0, 0, 0], [1, 1, 1]);
    expect(() => p.adoptBox({ id: 'g', kind: 'JUMPABLE', gate: true }, box)).toThrowError(
      expect.objectContaining({ code: 'VALIDATION_FAILED' }),
    );
    p.adoptBox({ id: 'a', kind: 'SOLID' }, box);
    expect(() => p.adoptBox({ id: 'a', kind: 'SOLID' }, b([2, 0, 0], [3, 1, 1]))).toThrowError(
      expect.objectContaining({ code: 'DUPLICATE_ID' }),
    );
    expect(() => p.adoptBox({ id: 'b', kind: 'SOLID' }, box)).toThrowError(
      expect.objectContaining({ code: 'DUPLICATE_ID' }),
    );
    expect(p.removeCollider('a')).toBe(true);
    expect(p.boxes).toEqual([]);
    // Once removed, the same box may be adopted again (an extension re-adding its collider).
    p.adoptBox({ id: 'b', kind: 'SOLID' }, box);
    expect(p.boxes[0]).toBe(box);
  });

  it('keeps adopted triggers out of the blocking arrays and out of rays', () => {
    const p = createAabbPhysicsProvider();
    p.adoptBox({ id: 'zone', kind: 'TRIGGER' }, b([0, 0, 0], [2, 2, 2]));
    expect(p.boxes).toEqual([]);
    expect(p.raycast({ x: 1, y: 5, z: 1 }, { x: 0, y: -1, z: 0 }, 10)).toBeNull();
    expect(p.overlaps({ x: 0.5, y: 0.5, z: 0.5 }, { x: 1, y: 1, z: 1 })).toEqual(['zone']);
  });

  it('notifies listeners on adoption', () => {
    const p = createAabbPhysicsProvider();
    let calls = 0;
    p.onChange(() => (calls += 1));
    p.adoptBox({ id: 'a', kind: 'SOLID' }, b([0, 0, 0], [1, 1, 1]));
    expect(calls).toBe(1);
  });

  it('blocks the shared controller with an adopted box it keeps moving', () => {
    const p = createAabbPhysicsProvider();
    const wall = b([10, 0, -5], [11, 3, 5]);
    p.adoptBox({ id: 'wall', kind: 'SOLID' }, wall);
    const controller = new FirstPersonController({
      colliders: p.boxes,
      jumpableColliders: p.jumpableBoxes,
    });
    // Slide the wall from x 10 to x 2, in place; without the move the child would reach x 8.
    wall.min.x = 2;
    wall.max.x = 3;
    controller.yaw = Math.PI / 2; // forward is +x
    for (let i = 0; i < 120; i += 1) controller.update(1 / 60, { forward: 1, strafe: 0 });
    expect(controller.position.x).toBeLessThan(2);
  });
});
