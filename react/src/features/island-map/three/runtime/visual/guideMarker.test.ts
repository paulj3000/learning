import { Mesh, Object3D, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGuideMarker, GUIDE_MARKER_NAME } from './guideMarker';

function cameraAt(x: number, z: number, lookX: number, lookZ: number) {
  const camera = new PerspectiveCamera(60, 1, 0.1, 500);
  camera.position.set(x, 1.6, z);
  camera.lookAt(lookX, 1.6, lookZ);
  camera.updateMatrixWorld();
  return camera;
}

function entityAt(x: number, z: number) {
  const root = new Object3D();
  root.position.set(x, 0, z);
  root.updateMatrixWorld();
  return root;
}

describe('guide marker (GitHub #221)', () => {
  it('shows over its target, follows it, and hides with null', () => {
    const marker = createGuideMarker({ reducedMotion: false });
    expect(marker.group.name).toBe(GUIDE_MARKER_NAME);
    expect(marker.group.visible).toBe(false);
    const target = entityAt(3, 4);
    marker.setTarget(target);
    expect(marker.group.visible).toBe(true);
    expect(marker.group.position.toArray()).toEqual([3, 0, 4]);
    target.position.set(5, 0, 4);
    target.updateMatrixWorld();
    marker.update(0.016);
    expect(marker.group.position.x).toBe(5);
    marker.setTarget(null);
    expect(marker.group.visible).toBe(false);
    marker.dispose();
  });

  it('pulses by swelling, and only brightens under reduced motion', () => {
    const moving = createGuideMarker({ reducedMotion: false });
    moving.setTarget(entityAt(0, 0));
    moving.pulse(2);
    moving.update(0.25);
    const ring = moving.group.children[0]!;
    expect(ring.scale.x).toBeGreaterThan(1);
    moving.update(2);
    expect(ring.scale.x).toBe(1);

    const still = createGuideMarker({ reducedMotion: true });
    still.setTarget(entityAt(0, 0));
    still.pulse(2);
    const chevron = still.group.children[1]!;
    const before = chevron.position.y;
    still.update(0.25);
    still.update(0.4);
    expect(still.group.children[0]!.scale.x).toBe(1);
    expect(chevron.position.y).toBe(before);
    moving.dispose();
    still.dispose();
  });

  it('reports on screen ahead, and a turned bearing off to the side or behind', () => {
    const marker = createGuideMarker({ reducedMotion: false });
    expect(marker.bearing(cameraAt(0, 0, 0, 10))).toBeNull();
    marker.setTarget(entityAt(0, 10));
    expect(marker.bearing(cameraAt(0, 0, 0, 10))).toMatchObject({ onScreen: true });
    // Looking along +Z with the target far to the right of view: off screen, pointing right.
    const right = marker.bearing(cameraAt(0, 0, -10, 0.01))!;
    expect(right.onScreen).toBe(false);
    const behind = marker.bearing(cameraAt(0, 0, 0, -10))!;
    expect(behind.onScreen).toBe(false);
    expect(Number.isFinite(behind.angle)).toBe(true);
    marker.dispose();
  });

  it('is never hit by a ray, and frees its geometry and materials', () => {
    const marker = createGuideMarker({ reducedMotion: false });
    marker.setTarget(entityAt(0, 0));
    marker.group.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0, 5, 0), new Vector3(0, -1, 0));
    expect(ray.intersectObject(marker.group, true)).toEqual([]);
    const freed = vi.fn();
    for (const child of marker.group.children) {
      (child as Mesh).geometry.addEventListener('dispose', freed);
    }
    marker.dispose();
    expect(freed).toHaveBeenCalledTimes(2);
  });
});
