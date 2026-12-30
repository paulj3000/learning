// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import type { NpcSpawn } from '../contracts/engine';
import { Reader } from '../../../api/parse';
import { readCharacter } from '../contracts/parse';
import { createNpcRuntime, type NpcModelLoader } from './createNpcRuntime';
import { CAE_CHARACTER_REPORT, type CaeCharacterReport } from './npcCharacter';
import { JOINT_PROFILES, SEMANTIC_JOINTS } from './rigCompatibility';
import { ownedSkeletons } from './npcModelCache';

/**
 * A release snapshot that carries the served appearance (cae.v0 section 16): Bo, who authors no
 * clip, takes the rig's shared animation file by reference and wears the default hat; with the
 * option off the appearance is ignored and the whole model is drawn as before.
 */
const DIR = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const parse = (file: string) =>
  new GLTFLoader().parseAsync(readFileSync(resolve(DIR, file), 'utf8'), '');
let ada: GLTF;
let bo: GLTF;
beforeAll(async () => {
  [ada, bo] = await Promise.all([parse('explorer-ada.gltf'), parse('explorer-bo.gltf')]);
});

const joints = Object.fromEntries(
  SEMANTIC_JOINTS.map((j) => [j, (JOINT_PROFILES['d21-test-rig'] as Record<string, string>)[j]]),
);

const RAW_CHARACTER = {
  npcId: 'npc-bo',
  displayName: 'Bo',
  role: 'AMBIENT',
  ageBands: [],
  personality: {},
  dialogueMode: 'AUTHORED',
  voiceProfile: null,
  defaultVariant: 'v',
  variants: [
    {
      variantKey: 'v',
      displayName: 'Bo',
      model: { assetId: 'explorer-bo', version: null },
      portrait: null,
      scale: 1,
      rotationOffsetY: 0,
      positionOffsetY: 0,
      animationMap: {},
      extras: [],
      appearance: {
        key: 'explorer-bo',
        baseRef: 'explorer-bo',
        rig: {
          key: 'LAI-Humanoid-v1',
          version: 1,
          joints,
          sockets: {},
          socketOffsets: { head: { position: [0, 0.3, 0] } },
          clips: {
            required: ['idle', 'walk'],
            optional: ['wave'],
            names: {},
            libraryRef: 'clips@2',
          },
        },
        parts: [
          {
            slot: 'hat',
            key: 'hat.captain',
            kind: 'MESH',
            ref: 'hat',
            colour: null,
            socket: 'head',
          },
        ],
      },
    },
  ],
};

function spawnOf(raw: unknown): NpcSpawn {
  const character = readCharacter(new Reader(raw, 'character'));
  return {
    placement: {
      placementKey: 'bo',
      npcId: character.npcId,
      variant: 'v',
      behavior: null,
      position: { x: 0, y: 0, z: 0 },
      rotationY: 0,
      scale: 1,
      interactionRadius: 2,
    },
    character,
  };
}

function loader(seen: string[]): NpcModelLoader {
  return async (ref) => {
    seen.push(ref.version === null ? ref.assetId : `${ref.assetId}@${ref.version}`);
    if (ref.assetId === 'hat') {
      const scene = new Group();
      scene.add(new Mesh(new BoxGeometry(0.2, 0.1, 0.2), new MeshStandardMaterial()));
      return { scene, animations: [] };
    }
    const source = ref.assetId === 'clips' ? ada : bo;
    const scene = cloneAssetScene(source.scene);
    const skeletons = ownedSkeletons(scene, source.scene);
    return {
      scene,
      animations: source.animations,
      release: () => skeletons.forEach((s) => s.dispose()),
    };
  };
}
const flush = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
};

describe('NPC runtime with a served appearance', () => {
  it('parses the variant appearance and drops a malformed one without failing the release', () => {
    expect(spawnOf(RAW_CHARACTER).character.variants[0]!.appearance?.rig.key).toBe(
      'LAI-Humanoid-v1',
    );
    const broken = structuredClone(RAW_CHARACTER);
    (broken.variants[0] as { appearance: unknown }).appearance = { key: 7 };
    expect(spawnOf(broken).character.variants[0]!.appearance).toBeUndefined();
  });

  it('flag on: the shared file is loaded by reference, the clip-less NPC animates, the hat is worn', async () => {
    const seen: string[] = [];
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel: loader(seen),
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: {},
    });
    runtime.mount([spawnOf(RAW_CHARACTER)]);
    await flush();
    expect(seen).toEqual(expect.arrayContaining(['explorer-bo', 'clips@2', 'hat']));
    const read = () => {
      let report: CaeCharacterReport | undefined;
      runtime.rootOf('bo')!.traverse((n) => {
        const fn = n.userData[CAE_CHARACTER_REPORT] as (() => CaeCharacterReport) | undefined;
        if (fn) report = fn();
      });
      return report!;
    };
    expect(read().usedLibrary).toBe(true);
    expect(read().clips.sort()).toEqual(['Idle', 'Walk', 'Wave']);
    expect(read().worn).toEqual({ head: 'hat.captain' });
    runtime.send({ type: 'animate', placementKey: 'bo', state: 'wave' });
    expect(read().clip).toBe('Wave');
    runtime.dispose();
  });

  it('flag off: the appearance is ignored, nothing extra is loaded', async () => {
    const seen: string[] = [];
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel: loader(seen),
      reducedMotion: () => false,
      loadTimeoutMs: 0,
    });
    runtime.mount([spawnOf(RAW_CHARACTER)]);
    await flush();
    expect(seen).toEqual(['explorer-bo']);
    runtime.dispose();
  });
});
