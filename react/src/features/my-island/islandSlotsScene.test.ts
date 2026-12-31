import { Group, Mesh, Object3D, Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { WorldExtensionContext } from '../island-map/three/runtime/extensionRegistry';
import {
  FIXTURE_MODEL_ASSET_ID,
  SNAPSHOT_ALL_UNDEVELOPED,
  SNAPSHOT_LIBRARY_BUILT_ASSET,
  SNAPSHOT_LIGHTHOUSE_BUILT_PENDING,
  SNAPSHOT_LIGHTHOUSE_READY,
} from './islandSnapshot.fixtures';
import {
  createIslandSlotsExtension,
  MY_ISLAND_SLOTS_EXTENSION_ID,
  placeholderAllowed,
} from './islandSlotsScene';
import { BUILT_PLATE, D5_PLACEHOLDER_ASSET_ID, READY_PLATE } from './islandSlotView';
import { createIslandSnapshotSource } from './islandSnapshotSource';

function setup(
  options: {
    quality?: 'LOW' | 'MEDIUM' | 'HIGH';
    reducedMotion?: boolean;
    resolvePlaceholder?: boolean;
  } = {},
) {
  const scene = new Scene();
  const source = createIslandSnapshotSource();
  const loads: Array<{ assetId: string; resolve: (model: Object3D) => void; reject: () => void }> =
    [];
  const onFrame = vi.fn(() => () => undefined);
  const context = {
    scene,
    quality: options.quality,
    reducedMotion: options.reducedMotion ?? false,
    onFrame,
    loadModel: vi.fn(
      (assetId: string) =>
        new Promise<{ scene: Object3D; animations: [] }>((resolve, reject) => {
          loads.push({
            assetId,
            resolve: (model) => resolve({ scene: model, animations: [] }),
            reject: () => reject(new Error('no model')),
          });
        }),
    ),
    config: {},
  } as unknown as WorldExtensionContext;
  const mount = createIslandSlotsExtension(source, {
    resolvePlaceholder: options.resolvePlaceholder,
  }).mount(context) as { dispose(): void };
  const root = scene.getObjectByName('my-island-slots') as Group;
  const site = (slotId: string) => root.getObjectByName(`site:${slotId}`) as Group;
  const plate = (slotId: string) => site(slotId).children[0] as Mesh;
  return { scene, source, loads, onFrame, context, mount, root, site, plate };
}

const hexOf = (mesh: Mesh) =>
  (mesh.material as unknown as { color: { getHex(): number } }).color.getHex();

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('My Island slots scene extension (MLI-06)', () => {
  it('has the manifest-bound id', () => {
    expect(createIslandSlotsExtension(createIslandSnapshotSource()).id).toBe(
      MY_ISLAND_SLOTS_EXTENSION_ID,
    );
  });

  it('draws five sites and no overlay with no snapshot or an all-undeveloped one', () => {
    const t = setup();
    expect(t.root.children).toHaveLength(5);
    expect(t.root.children.every((g) => !(g.children[0] as Mesh).visible)).toBe(true);
    t.source.set(SNAPSHOT_ALL_UNDEVELOPED);
    expect(t.root.children.every((g) => !(g.children[0] as Mesh).visible)).toBe(true);
    expect(t.context.loadModel).not.toHaveBeenCalled();
  });

  it('ready shows the brighter plate, and only on the lighthouse site', () => {
    const t = setup();
    t.source.set(SNAPSHOT_LIGHTHOUSE_READY);
    expect(t.plate('lighthouse').visible).toBe(true);
    expect(hexOf(t.plate('lighthouse'))).toBe(READY_PLATE);
    expect(t.plate('library').visible).toBe(false);
  });

  it('a built asset loads its model once, then removes it when the slot goes back', async () => {
    const t = setup();
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    expect(t.context.loadModel).toHaveBeenCalledTimes(1);
    expect(t.context.loadModel).toHaveBeenCalledWith(FIXTURE_MODEL_ASSET_ID);
    const model = new Object3D();
    t.loads[0]!.resolve(model);
    await tick();
    expect(t.site('library').children).toContain(model);
    expect(hexOf(t.plate('library'))).toBe(BUILT_PLATE);
    t.source.set(SNAPSHOT_ALL_UNDEVELOPED);
    expect(t.site('library').children).not.toContain(model);
    expect(t.plate('library').visible).toBe(false);
  });

  it('the pending lighthouse (D5) loads nothing and draws no model', () => {
    const t = setup();
    t.source.set(SNAPSHOT_LIGHTHOUSE_BUILT_PENDING);
    expect(t.context.loadModel).not.toHaveBeenCalled();
    expect(t.site('lighthouse').children).toHaveLength(1);
    expect(t.plate('lighthouse').visible).toBe(false);
  });

  it('LOW quality fetches no model and keeps the settled plate (low-performance fallback)', () => {
    const t = setup({ quality: 'LOW' });
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    expect(t.context.loadModel).not.toHaveBeenCalled();
    expect(t.plate('library').visible).toBe(true);
  });

  it.each([true, false])(
    'registers no frame callback, so nothing moves (reduced motion %s)',
    (reducedMotion) => {
      const t = setup({ reducedMotion });
      t.source.set(SNAPSHOT_LIGHTHOUSE_READY);
      expect(t.onFrame).not.toHaveBeenCalled();
    },
  );

  it('a model that fails to load leaves the settled plate and raises nothing', async () => {
    const t = setup();
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    t.loads[0]!.reject();
    await tick();
    expect(t.site('library').children).toHaveLength(1);
    expect(t.plate('library').visible).toBe(true);
  });

  it('disposal removes the scene objects, frees the plates, stops listening, and drops a late model', async () => {
    const t = setup();
    const geometryDispose = vi.spyOn(t.plate('library').geometry, 'dispose');
    const materialDispose = vi.spyOn(t.plate('library').material as { dispose(): void }, 'dispose');
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    const late = new Object3D();
    const site = t.site('library');
    t.mount.dispose();
    expect(t.scene.getObjectByName('my-island-slots')).toBeUndefined();
    expect(geometryDispose).toHaveBeenCalled();
    expect(materialDispose).toHaveBeenCalled();
    t.loads[0]!.resolve(late);
    await tick();
    expect(site.children).not.toContain(late);
    // The listener is gone: a later snapshot loads nothing.
    t.source.set(SNAPSHOT_LIGHTHOUSE_READY);
    t.source.set(SNAPSHOT_LIBRARY_BUILT_ASSET);
    expect(t.context.loadModel).toHaveBeenCalledTimes(1);
  });

  it('two visits are independent: one child switch does not leak into another scene', () => {
    const a = setup();
    const b = setup();
    a.source.set(SNAPSHOT_LIGHTHOUSE_READY);
    expect(a.plate('lighthouse').visible).toBe(true);
    expect(b.plate('lighthouse').visible).toBe(false);
  });

  it('QA build: a built pending lighthouse loads the placeholder once and disposes it on exit', async () => {
    const t = setup({ resolvePlaceholder: true });
    t.source.set(SNAPSHOT_LIGHTHOUSE_BUILT_PENDING);
    expect(t.context.loadModel).toHaveBeenCalledTimes(1);
    expect(t.context.loadModel).toHaveBeenCalledWith(D5_PLACEHOLDER_ASSET_ID);
    const model = new Object3D();
    t.loads[0]!.resolve(model);
    await tick();
    expect(t.site('lighthouse').children).toContain(model);
    t.mount.dispose();
    expect(t.scene.getObjectByName('my-island-slots')).toBeUndefined();
  });

  it('production build: the same snapshot loads nothing', () => {
    const t = setup({ resolvePlaceholder: false });
    t.source.set(SNAPSHOT_LIGHTHOUSE_BUILT_PENDING);
    expect(t.context.loadModel).not.toHaveBeenCalled();
  });

  it('the placeholder is allowed in dev and test builds and never in a production build', () => {
    expect(placeholderAllowed({ PROD: false })).toBe(true);
    expect(placeholderAllowed(undefined)).toBe(true);
    expect(placeholderAllowed({ PROD: true })).toBe(false);
  });
});
