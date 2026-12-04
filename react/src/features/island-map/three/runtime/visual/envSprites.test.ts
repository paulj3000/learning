import {
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Texture,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ImageRender } from '../../assets/envAssets';
import {
  createDecalBatch,
  createSpriteBatch,
  frameOffset,
  GROUND_LIFT_METRES,
  spriteSize,
  thinPlacements,
} from './envSprites';

const SPRITE: ImageRender = {
  role: 'SPRITE',
  colourSpace: 'srgb',
  alphaMode: 'BLEND',
  alphaCutoff: 0.5,
  sprite: { widthM: 0.3, anchor: [0.5, 1], placement: 'BILLBOARD_Y' },
};

function textureOf(width: number, height: number): Texture {
  const texture = new Texture();
  texture.image = { width, height };
  return texture;
}

function instancePosition(mesh: { getMatrixAt(i: number, m: Matrix4): void }, index: number) {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  const position = new Vector3();
  const rotation = new Quaternion();
  matrix.decompose(position, rotation, new Vector3());
  return { position, rotation };
}

describe('sprite sizing and sheets (LAI-ENV-05)', () => {
  it('takes both sides, or one side and the image aspect, or 1 m wide', () => {
    expect(spriteSize(0.3, 0.6, 2)).toEqual({ width: 0.3, height: 0.6 });
    expect(spriteSize(0.3, undefined, 0.5)).toEqual({ width: 0.3, height: 0.6 });
    expect(spriteSize(undefined, 2, 2)).toEqual({ width: 4, height: 2 });
    expect(spriteSize(undefined, undefined, 4)).toEqual({ width: 1, height: 0.25 });
  });

  it('offsets sheet frames left to right, top to bottom', () => {
    expect(frameOffset(0, 4, 2)).toEqual([0, 0.5]);
    expect(frameOffset(5, 4, 2)).toEqual([0.25, 0]);
  });

  it('thins decor for the LOW tier', () => {
    expect(thinPlacements([1, 2, 3, 4, 5, 6], 0.5)).toEqual([1, 3, 5]);
    expect(thinPlacements([1, 2], 1)).toEqual([1, 2]);
    expect(thinPlacements([1, 2], 0)).toEqual([]);
  });
});

describe('createSpriteBatch', () => {
  it('draws every placement in one instanced mesh, anchored bottom centre, sized from the profile', () => {
    const batch = createSpriteBatch({
      name: 'starfish',
      texture: textureOf(256, 512),
      render: SPRITE,
      placements: [
        { x: 1, z: 2 },
        { x: 3, z: 4, y: 0.5 },
      ],
      reducedMotion: false,
    })!;
    expect(batch.mesh.count).toBe(2);
    expect(batch.mesh.name).toBe('env-sprites:starfish');
    const box =
      batch.mesh.geometry.boundingBox ??
      (batch.mesh.geometry.computeBoundingBox(), batch.mesh.geometry.boundingBox!);
    expect(box.min.y).toBeCloseTo(0); // standing on the ground
    expect(box.max.y).toBeCloseTo(0.6); // 0.3 wide at 1:2
    expect(box.max.x - box.min.x).toBeCloseTo(0.3);
    expect(batch.mesh.material).toMatchObject({ transparent: true, depthWrite: false });
    batch.dispose();
  });

  it('turns BILLBOARD_Y instances about the vertical to face the camera', () => {
    const batch = createSpriteBatch({
      name: 'flower',
      texture: textureOf(64, 64),
      render: SPRITE,
      placements: [{ x: 0, z: 0 }],
      reducedMotion: false,
    })!;
    const camera = new PerspectiveCamera();
    camera.position.set(5, 3, 0);
    camera.updateMatrixWorld();
    batch.update(camera, 0.016);
    const { rotation } = instancePosition(batch.mesh, 0);
    const facing = new Vector3(0, 0, 1).applyQuaternion(rotation);
    expect(facing.x).toBeCloseTo(1);
    expect(facing.y).toBeCloseTo(0);
    batch.dispose();
  });

  it('lays GROUND sprites flat, lifted, with polygon offset', () => {
    const batch = createSpriteBatch({
      name: 'shells',
      texture: textureOf(64, 64),
      render: { ...SPRITE, sprite: { widthM: 0.2, anchor: [0.5, 0.5], placement: 'GROUND' } },
      placements: [{ x: 0, z: 0, y: 1 }],
      reducedMotion: false,
    })!;
    batch.mesh.geometry.computeBoundingBox();
    const box = batch.mesh.geometry.boundingBox!;
    expect(box.max.y - box.min.y).toBeCloseTo(0);
    expect(instancePosition(batch.mesh, 0).position.y).toBeCloseTo(1 + GROUND_LIFT_METRES);
    expect(batch.mesh.material).toMatchObject({ polygonOffset: true });
    batch.dispose();
  });

  it('is never hit by a ray (non-blocking, never focused)', () => {
    const batch = createSpriteBatch({
      name: 'card',
      texture: textureOf(64, 64),
      render: {
        ...SPRITE,
        sprite: { widthM: 2, heightM: 2, anchor: [0.5, 1], placement: 'UPRIGHT' },
      },
      placements: [{ x: 0, z: 0 }],
      reducedMotion: false,
    })!;
    batch.mesh.updateMatrixWorld();
    const ray = new Raycaster(new Vector3(0, 1, 5), new Vector3(0, 0, -1));
    expect(ray.intersectObject(batch.mesh)).toEqual([]);
    batch.dispose();
  });

  it('defaults a profile-less sprite to a cut-out', () => {
    const batch = createSpriteBatch({
      name: 'x',
      texture: textureOf(64, 64),
      render: undefined,
      placements: [{ x: 0, z: 0 }],
      reducedMotion: false,
    })!;
    expect(batch.mesh.material).toMatchObject({ alphaTest: 0.5, transparent: false });
    batch.dispose();
  });

  it('animates a sheet, and holds the first frame under reduced motion', () => {
    const sheet: ImageRender = {
      ...SPRITE,
      sheet: { columns: 4, rows: 1, frameCount: 4, framesPerSecond: 10, loop: true },
    };
    const make = (reducedMotion: boolean) =>
      createSpriteBatch({
        name: 'flame',
        texture: textureOf(256, 64),
        render: sheet,
        placements: [{ x: 0, z: 0 }],
        reducedMotion,
      })!;
    const camera = new PerspectiveCamera();
    const moving = make(false);
    const map = () => (moving.mesh.material as MeshStandardMaterial).map!;
    expect(map().repeat.x).toBeCloseTo(0.25);
    moving.update(camera, 0.25);
    expect(map().offset.x).toBeCloseTo(0.5);
    const still = make(true);
    still.update(camera, 0.25);
    expect((still.mesh.material as MeshStandardMaterial).map!.offset.x).toBe(0);
    moving.dispose();
    still.dispose();
  });

  it('dispose frees its geometry, material and texture clone, never the shared texture', () => {
    const shared = textureOf(64, 64);
    const sharedDisposed = vi.fn();
    shared.addEventListener('dispose', sharedDisposed);
    const batch = createSpriteBatch({
      name: 'x',
      texture: shared,
      render: SPRITE,
      placements: [{ x: 0, z: 0 }],
      reducedMotion: false,
    })!;
    const material = batch.mesh.material as MeshStandardMaterial;
    const freed = { geometry: vi.fn(), material: vi.fn(), clone: vi.fn() };
    batch.mesh.geometry.addEventListener('dispose', freed.geometry);
    material.addEventListener('dispose', freed.material);
    material.map!.addEventListener('dispose', freed.clone);
    expect(material.map).not.toBe(shared);
    batch.dispose();
    expect(freed).toEqual({
      geometry: expect.objectContaining({
        mock: expect.objectContaining({ calls: [expect.anything()] }),
      }),
      material: expect.objectContaining({
        mock: expect.objectContaining({ calls: [expect.anything()] }),
      }),
      clone: expect.objectContaining({
        mock: expect.objectContaining({ calls: [expect.anything()] }),
      }),
    });
    expect(sharedDisposed).not.toHaveBeenCalled();
  });

  it('draws nothing for no placements', () => {
    expect(
      createSpriteBatch({
        name: 'x',
        texture: textureOf(1, 1),
        render: SPRITE,
        placements: [],
        reducedMotion: false,
      }),
    ).toBeNull();
  });
});

describe('createDecalBatch', () => {
  it('lays decals flat on the ground, turned, with polygon offset and no depth write', () => {
    const batch = createDecalBatch({
      name: 'treasure-x',
      texture: textureOf(256, 256),
      render: {
        role: 'DECAL',
        colourSpace: 'srgb',
        alphaMode: 'BLEND',
        alphaCutoff: 0.5,
        decal: { widthM: 1, heightM: 1, depthM: 0.1, opacity: 0.8, rotationDegrees: 90 },
      },
      placements: [{ x: 2, z: 3 }],
      reducedMotion: false,
    })!;
    batch.mesh.geometry.computeBoundingBox();
    const box = batch.mesh.geometry.boundingBox!;
    expect(box.max.y - box.min.y).toBeCloseTo(0);
    const { position, rotation } = instancePosition(batch.mesh, 0);
    expect(position.y).toBeGreaterThan(0);
    expect(position.y).toBeLessThan(0.02);
    const turned = new Vector3(1, 0, 0).applyQuaternion(rotation);
    expect(turned.z).toBeCloseTo(-1);
    expect(batch.mesh.material).toMatchObject({
      polygonOffset: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.8,
    });
    expect(batch.mesh.renderOrder).toBe(1);
    batch.dispose();
  });
});
