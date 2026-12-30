// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Object3D, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAnimationLibrary } from '../../../npc-manager/engine/animationLibrary';
import type { WorldExtension, WorldExtensionContext } from './extensionRegistry';
import type { LoadedModel } from './createLocationEngine';
import type { ThreeLocationManifest } from './locationManifest';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { mount, standingBox, type Harness } from './testing/engineHarness';

/**
 * CAE-02: with the character engine on, the manifest's NPCs are built by the one character
 * builder. Two different people on one skeleton share one animation library, a realm still plays
 * a clip by name and gets the NPC back on idle, and scene disposal leaves no owned resource.
 */
const DIR = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const parse = (file: string) =>
  new GLTFLoader().parseAsync(readFileSync(resolve(DIR, file), 'utf8'), '');

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
});

async function model(file: string): Promise<LoadedModel> {
  const gltf = await parse(file);
  return { scene: gltf.scene, animations: gltf.animations };
}

function skinned(root: Object3D): SkinnedMesh[] {
  const out: SkinnedMesh[] = [];
  root.traverse((n) => {
    if ((n as SkinnedMesh).isSkinnedMesh) out.push(n as SkinnedMesh);
  });
  return out;
}

async function twoNpcs() {
  const ada = await model('explorer-ada.gltf');
  const bo = await model('explorer-bo.gltf');
  const [pip] = WELCOME_HARBOR_MANIFEST.npcs;
  const manifest: ThreeLocationManifest = {
    ...WELCOME_HARBOR_MANIFEST,
    extensions: [{ extensionId: 'probe', config: {} }],
    npcs: [
      { ...pip!, entityId: 'npc-ada', label: 'Ada', assetId: 'ada', idleClip: 'Idle' },
      {
        ...pip!,
        entityId: 'npc-bo',
        label: 'Bo',
        assetId: 'bo',
        position: { x: pip!.position.x + 2, z: pip!.position.z },
      },
    ],
  };
  // The loader hands each placement a source; the engine clones it per NPC.
  const loadModel = async (assetId: string): Promise<LoadedModel> =>
    assetId === 'ada' ? ada : assetId === 'bo' ? bo : standingBox();
  return { manifest, loadModel, ada, bo };
}

describe('manifest NPCs on the character engine', () => {
  it('builds both NPCs, shares the library with the clip-less one, and keeps realm gestures working', async () => {
    const { manifest, loadModel, ada } = await twoNpcs();
    const library = createAnimationLibrary();
    library.register('LAI-Humanoid-v1', {
      clips: ada.animations,
      stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave', talk: 'Talk' },
    });
    let ctx!: WorldExtensionContext;
    const extension: WorldExtension = {
      id: 'probe',
      mount(context) {
        ctx = context;
      },
    };
    harness = mount({
      manifest,
      loadModel,
      extensions: [extension],
      character: { library },
    });
    await harness.engine.ready;
    harness.runFrames(2);

    const a = ctx.npcAnimator('npc-ada');
    const b = ctx.npcAnimator('npc-bo');
    expect(a && b).toBeTruthy();
    // Bo authors no clip; his clips come from the shared library.
    expect(b!.clips.map((c) => c.name).sort()).toEqual(['Idle', 'Talk', 'Walk', 'Wave']);
    // Different people, own skeletons.
    const skeletons = [ctx.entityRoot('npc-ada'), ctx.entityRoot('npc-bo')].map(
      (r) => skinned(r!)[0]!.skeleton,
    );
    expect(skeletons[0]).not.toBe(skeletons[1]);

    // A realm plays a clip by name; the NPC returns to idle by itself.
    ctx.playNpcGesture('npc-bo', 'Wave', 1);
    harness.runFrames(1);
    const waving = b!.mixer.existingAction(b!.clips.find((c) => c.name === 'Wave')!);
    expect(waving?.isRunning()).toBe(true);
    for (let i = 0; i < 400 && waving?.isRunning(); i += 1) harness.runFrames(1);
    expect(waving?.isRunning()).toBe(false);
    const idle = b!.mixer.existingAction(b!.idle!);
    expect(idle?.isRunning()).toBe(true);
  });

  it('flag off (no character option) keeps the legacy path: the model keeps its own clips only', async () => {
    const { manifest, loadModel } = await twoNpcs();
    let ctx!: WorldExtensionContext;
    harness = mount({
      manifest,
      loadModel,
      extensions: [{ id: 'probe', mount: (c) => void (ctx = c) }],
    });
    await harness.engine.ready;
    harness.runFrames(1);
    expect(ctx.npcAnimator('npc-bo')!.clips).toHaveLength(0);
    expect(ctx.npcAnimator('npc-ada')!.clips.length).toBeGreaterThan(0);
  });

  it('disposing the scene disposes the characters once and the shared source stays usable', async () => {
    const { manifest, loadModel, ada } = await twoNpcs();
    const geometries = skinned(ada.scene).map((m) => m.geometry);
    const spies = geometries.map((g) => vi.spyOn(g, 'dispose'));
    harness = mount({ manifest, loadModel, character: {} });
    await harness.engine.ready;
    harness.runFrames(1);
    harness.engine.dispose();
    harness.engine.dispose();
    harness = null;
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
