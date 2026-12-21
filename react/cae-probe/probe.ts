import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import adaUrl from '../src/test/fixtures/models/cae/explorer-ada.gltf?url';
import boUrl from '../src/test/fixtures/models/cae/explorer-bo.gltf?url';
import { npcModelLoaderFrom } from '../src/features/npc-manager/api/npcModelLoader';
import { createAnimationLibrary } from '../src/features/npc-manager/engine/animationLibrary';
import {
  createNpcModelCache,
  ownedSkeletons,
} from '../src/features/npc-manager/engine/npcModelCache';
import { createNpcRuntime } from '../src/features/npc-manager/engine/createNpcRuntime';
import { buildCharacter } from '../src/features/npc-manager/engine/npcCharacter';
import { mountCharacterPreview } from '../src/features/npc-manager/preview/mountCharacterPreview';
import { parseServedAppearance } from '../src/features/npc-manager/engine/servedAppearance';
import clipsUrl from '../src/test/fixtures/models/cae/explorer-clips.gltf?url';
import hatUrl from '../src/test/fixtures/models/cae/hat-captain.gltf?url';
import {
  checkHumanoidRig,
  JOINT_PROFILES,
} from '../src/features/npc-manager/engine/rigCompatibility';
import { cloneAssetScene } from '../src/features/island-map/three/assets/cloneAsset';
import type { NpcSpawn } from '../src/features/npc-manager/contracts/engine';
import type { RuntimeVariant } from '../src/features/npc-manager/contracts/types';

/**
 * Developer probe for CAE-02 (never in the production build): renders real engine characters in
 * a real WebGL context and reports `renderer.info`, frame cost and dispose counts. Driven by
 * `run.mjs`; every number it reports comes from this page.
 */
const WIDTH = 960;
const HEIGHT = 540;

const loader = new GLTFLoader();
const parse = (url: string) => loader.loadAsync(url);

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(WIDTH, HEIGHT);
document.body.appendChild(renderer.domElement);
const scene = new Scene();
scene.add(new AmbientLight(0xffffff, 1.2));
const sun = new DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 3);
scene.add(sun);
const camera = new PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 100);
camera.position.set(0, 0.8, 3.4);
camera.lookAt(0, 0.7, 0);

const sources = new Map<string, GLTF>();
const disposed = { geometries: 0, materials: 0, textures: 0 };
const watched = new WeakSet<object>();

/** Counts `dispose` on the shared sources: the engine must never fire them. */
function watch(root: Object3D): void {
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const geometry: BufferGeometry = mesh.geometry;
    if (!watched.has(geometry)) {
      watched.add(geometry);
      geometry.addEventListener('dispose', () => (disposed.geometries += 1));
    }
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!watched.has(material)) {
        watched.add(material);
        material.addEventListener('dispose', () => (disposed.materials += 1));
      }
    }
  });
}

function accessory(id: string): GLTF {
  const group = new Group();
  const [w, h, d, color] =
    id === 'hat' ? [0.34, 0.12, 0.34, 0xd9a21b] : [0.28, 0.4, 0.14, 0x6b4a2b];
  const mesh = new Mesh(
    new BoxGeometry(w, h, d),
    new MeshStandardMaterial({ color, name: 'accent' }),
  );
  mesh.position.y = id === 'hat' ? 0.06 : -0.1;
  group.add(mesh);
  return { scene: group, animations: [] } as unknown as GLTF;
}

const library = createAnimationLibrary();
const cache = createNpcModelCache<GLTF>({ capacity: 12, ownsSources: false });
const diagnostics: string[] = [];

async function init(): Promise<void> {
  const ada = await parse(adaUrl);
  const bo = await parse(boUrl);
  sources.set('ada', ada);
  sources.set('bo', bo);
  watch(ada.scene);
  watch(bo.scene);
  library.register('LAI-Humanoid-v1', {
    clips: ada.animations,
    stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave', talk: 'Talk', jump: 'Jump' },
    jointMap: JOINT_PROFILES['d21-test-rig'],
  });
}

const loadModel = npcModelLoaderFrom(
  {
    loadAsset: async (id: string) => {
      const source = sources.get(id);
      if (source) return source;
      if (id === 'hat' || id === 'pack') {
        const made = accessory(id);
        watch(made.scene);
        return made;
      }
      throw new Error('missing');
    },
  },
  { cache },
);

function variant(model: string, extras: RuntimeVariant['extras'] = []): RuntimeVariant {
  return {
    variantKey: 'v',
    displayName: 'V',
    model: { assetId: model, version: null },
    portrait: null,
    scale: 1,
    rotationOffsetY: 0,
    positionOffsetY: 0,
    animationMap: model === 'ada' ? { idle: 'Idle', walk: 'Walk' } : {},
    extras,
  };
}

function spawn(key: string, x: number, z: number, v: RuntimeVariant): NpcSpawn {
  return {
    placement: {
      placementKey: key,
      npcId: key,
      variant: 'v',
      behavior: null,
      position: { x, y: 0, z },
      rotationY: 0,
      scale: 1,
      interactionRadius: 2,
    },
    character: {
      npcId: key,
      displayName: key,
      role: 'AMBIENT',
      ageBands: [],
      personality: {},
      dialogueMode: 'AUTHORED',
      voiceProfile: null,
      defaultVariant: 'v',
      variants: [v],
    },
  };
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

interface FrameStats {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  meanMs: number;
  p95Ms: number;
}

async function measure(update: (dt: number) => void, frames = 120): Promise<FrameStats> {
  const times: number[] = [];
  for (let i = 0; i < frames; i += 1) {
    const start = performance.now();
    update(1 / 60);
    renderer.render(scene, camera);
    times.push(performance.now() - start);
  }
  const info = renderer.info;
  const sorted = [...times].sort((a, b) => a - b);
  return {
    calls: info.render.calls,
    triangles: info.render.triangles,
    geometries: info.memory.geometries,
    textures: info.memory.textures,
    meanMs: times.reduce((a, b) => a + b, 0) / times.length,
    p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
  };
}

function heapMb(): number | null {
  (window as unknown as { gc?: () => void }).gc?.();
  const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? memory.usedJSHeapSize / 1048576 : null;
}

function newRuntime(parent: Object3D, onDiagnostic = (c: string) => diagnostics.push(c)) {
  return createNpcRuntime({
    parent,
    loadModel,
    reducedMotion: () => false,
    loadTimeoutMs: 0,
    character: {
      library,
      onDiagnostic,
      // The rig spec's socket offsets: the head socket is the base of the head, so a hat is
      // raised to the crown; a pack sits behind the chest.
      socketOffsets: { head: { position: [0, 0.2, 0] }, back: { position: [0, -0.05, -0.14] } },
    },
  });
}

const api = {
  ready: init().then(() => true),

  /** Two distinct humanoids on one rig, one shared clip set: a screenshot and the stats. */
  async twoCharacters() {
    const stage = new Group();
    scene.add(stage);
    const runtime = newRuntime(stage);
    runtime.mount([
      spawn(
        'ada',
        -0.6,
        0,
        variant('ada', [
          { role: 'ACCESSORY', asset: { assetId: 'hat', version: null }, attachPoint: 'head' },
        ]),
      ),
      spawn(
        'bo',
        0.6,
        0,
        variant('bo', [
          { role: 'ACCESSORY', asset: { assetId: 'pack', version: null }, attachPoint: 'back' },
        ]),
      ),
    ]);
    await tick(300);
    runtime.send({ type: 'animate', placementKey: 'bo', state: 'wave', mode: 'loop' });
    const stats = await measure((dt) => runtime.update(dt, null), 60);
    const probes = ['ada', 'bo'].map(
      (k) =>
        (
          runtime.rootOf(k)!.userData.npcDiagnostics as () => {
            animation: { clip: string | null; base: string };
          }
        )().animation,
    );
    const bound = (id: string) => {
      const report = checkHumanoidRig(sources.get(id)!.scene);
      return { ok: report.ok, profile: report.profile, errors: report.errors.length };
    };
    const shot = renderer.domElement.toDataURL('image/png');
    const out = {
      stats,
      animation: probes,
      rig: { ada: bound('ada'), bo: bound('bo') },
      diagnostics: [...diagnostics],
      shot,
    };
    runtime.dispose();
    scene.remove(stage);
    return out;
  },

  /** N characters in view at once (the contract budget is 8). */
  async crowd(count: number) {
    const stage = new Group();
    scene.add(stage);
    const runtime = newRuntime(stage);
    const spawns: NpcSpawn[] = [];
    for (let i = 0; i < count; i += 1) {
      const col = i % 8;
      const row = Math.floor(i / 8);
      spawns.push(
        spawn(
          `c${i}`,
          (col - 3.5) * 0.7,
          -row * 0.8,
          variant(
            i % 2 ? 'bo' : 'ada',
            i % 3 === 0
              ? [
                  {
                    role: 'ACCESSORY',
                    asset: { assetId: 'hat', version: null },
                    attachPoint: 'head',
                  },
                ]
              : [],
          ),
        ),
      );
    }
    runtime.mount(spawns);
    await tick(500);
    camera.position.set(0, 1.4, 6 + Math.floor(count / 8));
    const stats = await measure((dt) => runtime.update(dt, null), 120);
    camera.position.set(0, 0.8, 3.4);
    runtime.dispose();
    scene.remove(stage);
    return {
      count,
      ...stats,
      drawCallsPerCharacter: stats.calls / count,
      trianglesPerCharacter: stats.triangles / count,
    };
  },

  /** Repeated appearance changes, accessory replacement, unload and realm transitions. */
  async leakCycle(rounds: number) {
    const before = {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      heap: heapMb(),
    };
    const disposedBefore = { ...disposed };
    const ada = sources.get('ada')!;
    let instancesBuilt = 0;
    // 1. Direct engine use: build, recolour, replace accessories, dispose.
    for (let i = 0; i < rounds; i += 1) {
      const scn = cloneAssetScene(ada.scene);
      const skeletons = ownedSkeletons(scn, ada.scene);
      const built = buildCharacter(
        {
          scene: scn,
          animations: ada.animations,
          // What the real loader's `release` does: dispose the clone's own skeletons.
          release: () => skeletons.forEach((skeleton) => skeleton.dispose()),
        },
        { idle: 'Idle' },
        { library },
        { reducedMotion: () => false },
      );
      instancesBuilt += 1;
      scene.add(scn);
      for (const name of ['skin', 'cloth', 'accent', 'hair'])
        built.instance.setColor(name, (i * 2654435761 + name.length * 40503) & 0xffffff);
      for (let a = 0; a < 5; a += 1) {
        const acc = accessory(a % 2 ? 'hat' : 'pack').scene;
        built.instance.wear(a % 2 ? 'head' : 'back', {
          id: `a${a}`,
          object: acc,
          dispose: () =>
            acc.traverse((n) => {
              const m = n as Mesh;
              if (m.isMesh) {
                m.geometry.dispose();
                (m.material as MeshStandardMaterial).dispose();
              }
            }),
        });
      }
      renderer.render(scene, camera);
      scene.remove(scn);
      built.instance.dispose();
    }
    // 2. Realm transitions through the NPC runtime: mount, show, leave.
    const stage = new Group();
    scene.add(stage);
    const runtime = newRuntime(stage);
    for (let i = 0; i < Math.min(rounds, 40); i += 1) {
      runtime.mount([
        spawn(
          'a',
          -0.5,
          0,
          variant('ada', [
            { role: 'ACCESSORY', asset: { assetId: 'hat', version: null }, attachPoint: 'head' },
          ]),
        ),
        spawn(
          'b',
          0.5,
          0,
          variant('bo', [
            { role: 'ACCESSORY', asset: { assetId: 'pack', version: null }, attachPoint: 'back' },
          ]),
        ),
      ]);
      await tick(10);
      renderer.render(scene, camera);
      runtime.mount([]);
    }
    runtime.dispose();
    scene.remove(stage);
    renderer.render(scene, camera);
    await tick(50);
    const after = {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      heap: heapMb(),
    };
    const sourceDisposals = {
      geometries: disposed.geometries - disposedBefore.geometries,
      materials: disposed.materials - disposedBefore.materials,
    };
    // The shared source must still render after all of it.
    const probe = cloneAssetScene(ada.scene);
    scene.add(probe);
    renderer.render(scene, camera);
    const stillRenders = renderer.info.render.triangles > 0;
    scene.remove(probe);
    ownedSkeletons(probe, ada.scene).forEach((skeleton) => skeleton.dispose());
    return { rounds, instancesBuilt, before, after, sourceDisposals, stillRenders };
  },

  /** A model that never arrives and a model that is not a humanoid rig. */
  async fallbacks() {
    const stage = new Group();
    scene.add(stage);
    const seen: string[] = [];
    const events: string[] = [];
    const runtime = newRuntime(stage, (c) => seen.push(c));
    runtime.subscribe((e) =>
      events.push(e.type + (e.type === 'npc.load_failed' ? `:${e.reason}` : '')),
    );
    runtime.mount([spawn('gone', 0, 0, variant('nothing'))]);
    await tick(100);
    renderer.render(scene, camera);
    const placeholderShown = (
      runtime.rootOf('gone')!.userData.npcDiagnostics as () => { placeholder: boolean }
    )().placeholder;
    runtime.dispose();
    scene.remove(stage);
    // A non-humanoid scene wrapped by the loader.
    sources.set('crate', {
      scene: (() => {
        const g = new Group();
        g.add(new Mesh(new BoxGeometry(0.5, 0.5, 0.5), new MeshStandardMaterial()));
        return g;
      })(),
      animations: [],
    } as unknown as GLTF);
    const stage2 = new Group();
    scene.add(stage2);
    const rt2 = newRuntime(stage2, (c) => seen.push(c));
    rt2.mount([spawn('crate', 0, 0, variant('crate'))]);
    await tick(100);
    renderer.render(scene, camera);
    const crateShown =
      (rt2.rootOf('crate')!.userData.npcDiagnostics as () => { placeholder: boolean })()
        .placeholder === false;
    rt2.dispose();
    scene.remove(stage2);
    return { placeholderShown, events, diagnostics: seen, incompatibleModelStillShown: crateShown };
  },

  /**
   * Reduced motion: a model with no clip to play gets a small procedural motion, which reduced
   * motion turns off. Measured on the same clip-less model both ways.
   */
  async reducedMotion() {
    sources.set('crate', {
      scene: (() => {
        const g = new Group();
        g.add(new Mesh(new BoxGeometry(0.5, 0.5, 0.5), new MeshStandardMaterial()));
        return g;
      })(),
      animations: [],
    } as unknown as GLTF);
    async function travelled(reduced: boolean): Promise<number> {
      const stage = new Group();
      scene.add(stage);
      const rt = createNpcRuntime({
        parent: stage,
        loadModel,
        reducedMotion: () => reduced,
        loadTimeoutMs: 0,
        character: { library },
      });
      rt.mount([spawn('c', 0, 0, variant('crate'))]);
      await tick(100);
      const model = rt.rootOf('c')!.children[0]!;
      let low = Infinity;
      let high = -Infinity;
      for (let i = 0; i < 90; i += 1) {
        rt.update(1 / 60, null);
        low = Math.min(low, model.position.y);
        high = Math.max(high, model.position.y);
      }
      rt.dispose();
      scene.remove(stage);
      return high - low;
    }
    return {
      normalMotionMetres: await travelled(false),
      reducedMotionMetres: await travelled(true),
    };
  },
};

/**
 * The admin and picker preview in real WebGL: its own canvas and context, Bo (no clips) takes the
 * shared animation file and a hat, a second look replaces the first, dispose frees it. Returns
 * what a person would check: the canvas draws (non-blank), the look changed, no errors.
 */
async function previewScenario() {
  const assets: Record<string, string> = { bo: boUrl, clips: clipsUrl, hat: hatUrl };
  const load = async (ref: string) => {
    const url = assets[ref];
    if (!url) throw new Error('missing');
    const gltf = await parse(url);
    const scene = cloneAssetScene(gltf.scene);
    const skeletons = ownedSkeletons(scene, gltf.scene);
    return {
      scene,
      animations: gltf.animations,
      release: () => skeletons.forEach((sk) => sk.dispose()),
    };
  };
  const canvas = document.createElement('canvas');
  canvas.id = 'preview';
  canvas.width = 320;
  canvas.height = 480;
  document.body.appendChild(canvas);
  const joints = Object.fromEntries(
    Object.entries(JOINT_PROFILES['d21-test-rig']).map(([k, v]) => [k, v]),
  );
  const served = (parts: unknown[]) =>
    parseServedAppearance({
      key: 'bo',
      baseRef: 'bo',
      rig: {
        key: 'LAI-Humanoid-v1',
        version: 1,
        joints,
        sockets: {},
        socketOffsets: { head: { position: [0, 0.3, 0] } },
        clips: { required: ['idle'], optional: ['wave'], names: {}, libraryRef: 'clips' },
      },
      parts,
    })!;
  const handle = await mountCharacterPreview(
    canvas,
    { baseRef: 'bo', load },
    {
      // Only difference from the product default: keep the drawing buffer so the probe can read it.
      createRenderer: (target) =>
        new WebGLRenderer({
          canvas: target,
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
        }),
    },
  );
  handle.resize(320, 480);
  const painted = () => {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 320;
    probeCanvas.height = 480;
    const ctx = probeCanvas.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0);
    const data = ctx.getImageData(0, 0, 320, 480).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) opaque += 1;
    return opaque;
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await wait(200);
  const bare = painted();
  const hat = {
    slot: 'hat',
    key: 'hat.captain',
    kind: 'MESH',
    ref: 'hat',
    colour: null,
    socket: 'head',
  };
  const withHat = await handle.setAppearance(served([hat]));
  handle.setAnimation('wave');
  await wait(300);
  const hatted = painted();
  const shotHat = canvas.toDataURL('image/png');
  const bareAgain = await handle.setAppearance(served([]));
  await wait(200);
  const afterReplace = painted();
  handle.dispose();
  handle.dispose();
  canvas.remove();
  return {
    bareOpaquePixels: bare,
    hatApplied: withHat.applied,
    hatRefused: withHat.refused,
    hattedOpaquePixels: hatted,
    replacedApplied: bareAgain.applied,
    afterReplaceOpaquePixels: afterReplace,
    shot: shotHat,
  };
}
Object.assign(api, { preview: previewScenario });

(window as unknown as { __cae: typeof api }).__cae = api;
