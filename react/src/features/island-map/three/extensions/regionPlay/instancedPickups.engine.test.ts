// @vitest-environment jsdom
import { InstancedMesh, Matrix4, Vector3, type Object3D } from 'three';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import { coveSceneJson, pipsBootstrapJson } from '../../../../../test/playFixtures';
import {
  publishRegionCheckpoints,
  unpublishRegionCheckpoints,
} from '../../../../discovery/checkpoints';
import { buildRegionManifest } from '../../../../region-play/regionManifest';
import { toRegionSceneModel } from '../../../../region-play/sceneModel';
import { mount, type Harness } from '../../runtime/testing/engineHarness';
import { PICKUP_NAME, regionPlaySceneExtension, type RegionPlaySceneApi } from './regionPlayScene';

/**
 * ER-07 in the region-play scene: a course of 60 doubloons, drawn instanced when the region
 * opts in, and exactly as before when it does not.
 */

const REGION = 'treasure-rush-cove';
const COUNT = 60;

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  unpublishRegionCheckpoints(REGION);
});

async function course(instanced: boolean) {
  const base = pipsBootstrapJson();
  const objects = Array.from({ length: COUNT }, (_, i) => ({
    ...base.objects[0]!,
    entityId: `doubloon-${i}`,
    label: `Doubloon ${i}`,
    x: -30 + i * 0.4,
    z: -30,
    elevation: 0.9,
    assetId: '',
    kind: 'COLLECTIBLE',
    pickup: true,
    collected: false,
    placeholder: { width: 0.4, height: 0.3, depth: 0.4 },
  }));
  const data = read(
    {
      ...base,
      region: { ...base.region, scene: await coveSceneJson() },
      objects: [...base.objects, ...objects],
    },
    parse.regionBootstrap,
  );
  const built = buildRegionManifest(toRegionSceneModel(data), {
    worldSlug: 'learning-adventure-island',
  });
  const binding = built.manifest.extensions?.[0];
  if (instanced && binding) {
    (binding.config as { instancedPickups?: boolean }).instancedPickups = true;
  }
  publishRegionCheckpoints(REGION, built.checkpoints);
  harness = mount({ manifest: built.manifest, extensions: [regionPlaySceneExtension] });
  await harness.engine.ready;
  await new Promise((resolve) => setTimeout(resolve, 0));
  harness.runFrames(1);
  const h = harness;
  const instancedMeshes = () => {
    const found: InstancedMesh[] = [];
    h.scene().traverse((o: Object3D) => {
      if ((o as InstancedMesh).isInstancedMesh && o.name.startsWith('region-play:pickups')) {
        found.push(o as InstancedMesh);
      }
    });
    return found;
  };
  const holders = () => {
    let n = 0;
    h.scene().traverse((o: Object3D) => {
      if (o.name.startsWith(`${PICKUP_NAME}:doubloon-`)) n += 1;
    });
    return n;
  };
  const api = () => h.engine.extensionApi('region-play') as RegionPlaySceneApi;
  return { instancedMeshes, holders, api };
}

const scaleAt = (mesh: InstancedMesh, i: number) => {
  const m = new Matrix4();
  mesh.getMatrixAt(i, m);
  return new Vector3().setFromMatrixScale(m).x;
};

describe('instanced pickups in the region-play scene (ER-07)', () => {
  it('draws 60 pickups in a few draw calls when the region opts in', async () => {
    const { instancedMeshes, holders } = await course(true);
    const meshes = instancedMeshes();
    // The 60 doubloons share one gem batch; the cove's own few other pickups add one batch per
    // look. Draw calls stay a small constant, nowhere near one per pickup.
    expect(meshes.some((m) => m.count >= COUNT)).toBe(true);
    expect(meshes.length).toBeLessThanOrEqual(12);
    expect(holders()).toBe(0);
  });

  it('collecting hides exactly that pickup, and it stays hidden', async () => {
    const { instancedMeshes, api } = await course(true);
    api().setPickupCollected('doubloon-7');
    api().setPickupCollected('doubloon-7');
    const mesh = instancedMeshes().find((m) => m.count >= COUNT)!;
    const hiddenSlots = Array.from({ length: mesh.count }, (_, i) => i).filter(
      (i) => scaleAt(mesh, i) === 0,
    );
    expect(hiddenSlots).toHaveLength(1);
    harness!.runFrames(3);
    expect(
      Array.from({ length: mesh.count }, (_, i) => i).filter((i) => scaleAt(mesh, i) === 0),
    ).toEqual(hiddenSlots);
  });

  it('is unchanged by default: one holder per pickup, no instancing', async () => {
    const { instancedMeshes, holders, api } = await course(false);
    expect(instancedMeshes()).toHaveLength(0);
    expect(holders()).toBe(COUNT);
    api().setPickupCollected('doubloon-7');
    expect(holders()).toBe(COUNT - 1);
  });
});
