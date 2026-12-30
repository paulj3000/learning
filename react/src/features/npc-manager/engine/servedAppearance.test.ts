// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoxGeometry, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { applyAppearance } from './applyAppearance';
import { createAnimationLibrary } from './animationLibrary';
import { buildCharacter } from './npcCharacter';
import { SEMANTIC_JOINTS, JOINT_PROFILES } from './rigCompatibility';
import {
  parseServedAppearance,
  registerServedLibrary,
  servedLibraryLoadsInFlight,
  type LoadAsset,
  type ServedAppearance,
} from './servedAppearance';

/**
 * The served rig and appearance (cae.v0 section 16) reaching the runtime: parsed defensively, the
 * shared animation file registered in the library, the parts applied to a built character.
 * Uses the two original reference humanoids (Ada authors clips; Bo has none).
 */
const DIR = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const parse = (file: string) =>
  new GLTFLoader().parseAsync(readFileSync(resolve(DIR, file), 'utf8'), '');

let ada: GLTF;
let bo: GLTF;
beforeAll(async () => {
  [ada, bo] = await Promise.all([parse('explorer-ada.gltf'), parse('explorer-bo.gltf')]);
});

const JOINTS = Object.fromEntries(
  SEMANTIC_JOINTS.map((j) => [j, (JOINT_PROFILES['d21-test-rig'] as Record<string, string>)[j]]),
);

function doc(over: Partial<ServedAppearance['rig']['clips']> = {}, parts = [] as unknown[]) {
  return {
    key: 'explorer-ada',
    baseRef: 'explorer-ada',
    rig: {
      key: 'LAI-Humanoid-v1',
      version: 1,
      joints: JOINTS,
      sockets: { head: 'Head' },
      socketOffsets: { head: { position: [0, 0.2, 0], rotation: [0, 90, 0], scale: [1, 1, 1] } },
      clips: {
        required: ['idle', 'walk'],
        optional: ['wave', 'talk'],
        names: {},
        libraryRef: 'lai-humanoid-v1-clips',
        ...over,
      },
    },
    parts,
  };
}

const loaderOf = (
  table: Record<
    string,
    () => { scene: Object3D; animations: readonly never[] | readonly unknown[] }
  >,
) =>
  (async (ref: string) => {
    const make = table[ref];
    if (!make) throw new Error('404');
    return make();
  }) as unknown as LoadAsset;

describe('parseServedAppearance', () => {
  it('reads the server document', () => {
    const parsed = parseServedAppearance(doc());
    expect(parsed?.rig.key).toBe('LAI-Humanoid-v1');
    expect(parsed?.rig.clips.libraryRef).toBe('lai-humanoid-v1-clips');
  });
  it('returns null, never throws, for anything else', () => {
    for (const bad of [
      null,
      1,
      {},
      { key: 'a' },
      { ...doc(), parts: 'x' },
      { ...doc(), rig: { key: 'a' } },
    ]) {
      expect(parseServedAppearance(bad)).toBeNull();
    }
  });
});

describe('registerServedLibrary', () => {
  it('registers the shared file once, finding clips by name case-insensitively', async () => {
    const rig = parseServedAppearance(doc())!.rig;
    const library = createAnimationLibrary();
    const release = vi.fn();
    const load = vi.fn(async () => ({
      scene: cloneAssetScene(ada.scene),
      animations: ada.animations,
      release,
    }));
    expect(await registerServedLibrary(library, rig, load)).toBe(4);
    expect(library.states('LAI-Humanoid-v1').sort()).toEqual(['idle', 'talk', 'walk', 'wave']);
    expect(release).toHaveBeenCalledTimes(1);
    // Again: no second load.
    expect(await registerServedLibrary(library, rig, load)).toBe(4);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('loads the shared file once when two characters on the same rig ask at the same time', async () => {
    // Ada-body and Bo-body share one rig key, so two NPCs spawning together must not load the
    // library twice: one load, one registration, one set of GPU-side clip data.
    const rig = parseServedAppearance(doc())!.rig;
    const library = createAnimationLibrary();
    const release = vi.fn();
    const load = vi.fn(async () => ({
      scene: cloneAssetScene(ada.scene),
      animations: ada.animations,
      release,
    }));
    const [first, second] = await Promise.all([
      registerServedLibrary(library, rig, load),
      registerServedLibrary(library, rig, load),
    ]);
    expect([first, second]).toEqual([4, 4]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);
  });
  it('lets a second character try on its own when the shared attempt failed', async () => {
    const rig = parseServedAppearance(doc())!.rig;
    const library = createAnimationLibrary();
    let calls = 0;
    const load = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('network');
      return { scene: cloneAssetScene(ada.scene), animations: ada.animations };
    });
    const [first, second] = await Promise.all([
      registerServedLibrary(library, rig, load),
      registerServedLibrary(library, rig, load),
    ]);
    expect(first).toBe(0);
    expect(second).toBe(4);
    expect(library.has('LAI-Humanoid-v1')).toBe(true);
  });
  it('clears the in-flight entry when a load settles, so a later request retries after a failure', async () => {
    const rig = parseServedAppearance(doc())!.rig;
    const library = createAnimationLibrary();
    let calls = 0;
    const load = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('network');
      return { scene: cloneAssetScene(ada.scene), animations: ada.animations };
    });
    const first = registerServedLibrary(library, rig, load);
    expect(servedLibraryLoadsInFlight(library)).toBe(1);
    expect(await first).toBe(0);
    expect(servedLibraryLoadsInFlight(library)).toBe(0); // cleared on failure
    expect(await registerServedLibrary(library, rig, load)).toBe(4); // a later request retries
    expect(load).toHaveBeenCalledTimes(2);
    expect(servedLibraryLoadsInFlight(library)).toBe(0); // and on success
  });
  it('registers nothing when there is no file, it fails, or it has no usable clip', async () => {
    const library = createAnimationLibrary();
    const none = parseServedAppearance(doc({ libraryRef: null }))!.rig;
    expect(await registerServedLibrary(library, none, loaderOf({}))).toBe(0);
    const rig = parseServedAppearance(doc())!.rig;
    expect(await registerServedLibrary(library, rig, loaderOf({}))).toBe(0);
    const empty = loaderOf({
      'lai-humanoid-v1-clips': () => ({ scene: ada.scene.clone(), animations: [] }),
    });
    expect(await registerServedLibrary(library, rig, empty)).toBe(0);
    expect(library.has('LAI-Humanoid-v1')).toBe(false);
  });
});

describe('the served library gives a clip-less character the shared animations', () => {
  it('Bo has no clips of his own and waves with the library Ada authored', async () => {
    const served = parseServedAppearance(doc())!;
    const library = createAnimationLibrary();
    await registerServedLibrary(library, served.rig, async () => ({
      scene: cloneAssetScene(ada.scene),
      animations: ada.animations,
    }));
    const built = buildCharacter(
      { scene: cloneAssetScene(bo.scene), animations: bo.animations },
      {},
      { library, rigId: served.rig.key },
      { reducedMotion: () => false },
    );
    expect(built.usedLibrary).toBe(true);
    expect(built.instance.clips.map((c) => c.name).sort()).toEqual([
      'Idle',
      'Talk',
      'Walk',
      'Wave',
    ]);
    expect(built.instance.animator.play('wave')).toBe(true);
    expect(built.instance.animator.snapshot().clip).toBe('Wave');
    built.instance.dispose();
  });
});

describe('applyAppearance', () => {
  function character() {
    return buildCharacter(
      { scene: cloneAssetScene(ada.scene), animations: ada.animations },
      { idle: 'Idle' },
      { socketOffsets: { head: { position: [0, 0.2, 0] } } },
      { reducedMotion: () => false },
    ).instance;
  }
  const hat = () => ({
    scene: new Mesh(new BoxGeometry(0.2, 0.1, 0.2), new MeshStandardMaterial()),
    animations: [],
    release: vi.fn(),
  });

  it('wears a hat, binds a skinned part, colours a role; refuses the rest and keeps going', async () => {
    const instance = character();
    const hatLoaded = hat();
    const topLoaded = { scene: cloneAssetScene(bo.scene), animations: [], release: vi.fn() };
    const texture = { release: vi.fn() };
    const served = parseServedAppearance(
      doc({}, [
        { slot: 'hat', key: 'hat.captain', kind: 'MESH', ref: 'hat', colour: null, socket: 'head' },
        { slot: 'top', key: 'top.stripe', kind: 'MESH', ref: 'top', colour: null, socket: null },
        {
          slot: 'hair',
          key: 'hair.red',
          kind: 'COLOUR',
          ref: null,
          colour: '#aa3322',
          socket: null,
        },
        { slot: 'face', key: 'face.tex', kind: 'TEXTURE', ref: 'tex', colour: null, socket: null },
        { slot: 'hat', key: 'hat.bad', kind: 'MESH', ref: 'hat', colour: null, socket: 'tail' },
        {
          slot: 'backpack',
          key: 'pack.gone',
          kind: 'MESH',
          ref: 'missing',
          colour: null,
          socket: 'back',
        },
        { slot: 'skin', key: 'skin.mesh', kind: 'MESH', ref: 'hat', colour: null, socket: null },
      ]),
    )!;
    const load = loaderOf({
      hat: () => hatLoaded,
      top: () => topLoaded,
      tex: () => texture as never,
    });
    const report = await applyAppearance(instance, served, load);
    expect(report.applied.sort()).toEqual(['hair.red', 'hat.captain', 'top.stripe']);
    expect(Object.fromEntries(report.refused.map((r) => [r.id, r.reason]))).toEqual({
      'face.tex': 'unsupported_kind',
      'hat.bad': 'unknown_socket',
      'pack.gone': 'load_failed',
      'skin.mesh': 'unknown_slot',
    });
    expect(instance.worn()).toEqual({ head: 'hat.captain' });
    expect(instance.parts()).toEqual({ top: 'top.stripe' });
    // Nothing is released while worn; disposing the character releases each item once.
    expect(hatLoaded.release).not.toHaveBeenCalled();
    instance.dispose();
    expect(hatLoaded.release).toHaveBeenCalledTimes(1);
    expect(topLoaded.release).toHaveBeenCalledTimes(1);
  });

  it('releases a part the character refuses (socket not on this rig) and stops on abort', async () => {
    const instance = character();
    const loaded = hat();
    const served = parseServedAppearance(
      doc({}, [
        { slot: 'backpack', key: 'pack.a', kind: 'MESH', ref: 'hat', colour: null, socket: 'back' },
      ]),
    )!;
    // The test character was built without a `back` offset but the rig still has the socket; use
    // a disposed character to force the refusal path instead.
    instance.dispose();
    const refused = await applyAppearance(instance, served, loaderOf({ hat: () => loaded }));
    expect(refused.applied).toEqual([]);
    expect(refused.refused[0]?.reason).toBe('socket_missing');
    expect(loaded.release).toHaveBeenCalledTimes(1);

    const live = character();
    const controller = new AbortController();
    controller.abort();
    const stopped = await applyAppearance(
      live,
      served,
      loaderOf({ hat: () => hat() }),
      controller.signal,
    );
    expect(stopped.refused).toEqual([{ id: 'pack.a', reason: 'aborted' }]);
    live.dispose();
  });
});
