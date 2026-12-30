import {
  AmbientLight,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';
import type { AnimationState } from '../contracts/vocabulary';
import { createAnimationLibrary, type AnimationLibrary } from '../engine/animationLibrary';
import { applyAppearance, type ApplyReport } from '../engine/applyAppearance';
import type { CharacterInstance } from '../engine/characterInstance';
import { buildCharacter } from '../engine/npcCharacter';
import { socketOffsetsFromRig } from '../engine/rigSpecAdapter';
import {
  registerServedLibrary,
  type LoadAsset,
  type ServedAppearance,
} from '../engine/servedAppearance';

/**
 * A character preview for the admin and the picker (CAE-02): one canvas, its own renderer and its
 * own WebGL context, so it never shares a scene or a resource with gameplay.
 *
 * The preview builds the character exactly as gameplay does (`buildCharacter`, then
 * `applyAppearance`), so what the picker shows is what a realm draws. `setAppearance` replaces the
 * whole look: the previous character is disposed (parts, accessories, material copies, skeletons)
 * before the new one is shown. With `reducedMotion` it draws still frames only and runs no loop.
 *
 * `dispose()` is idempotent and frees the renderer, the character and the lights.
 */

export interface PreviewSource {
  /** The rig's base model, an asset reference (`id` or `id@n`) the loader understands. */
  baseRef: string;
  /** The app's asset loader (the same one gameplay uses); the preview owns what it returns. */
  load: LoadAsset;
}

/** The part of a renderer the preview uses; a test passes a fake. */
export interface PreviewRenderer {
  setSize(width: number, height: number, updateStyle?: boolean): void;
  setPixelRatio?(ratio: number): void;
  render(scene: Scene, camera: PerspectiveCamera): void;
  dispose(): void;
  /** Releases the WebGL context itself; only safe when the canvas is not reused afterwards. */
  forceContextLoss?(): void;
}

export interface PreviewOptions {
  reducedMotion?: boolean;
  /** Also release the WebGL context on dispose. Only for a canvas this mount owns outright. */
  releaseContext?: boolean;
  /** Share the app's animation library; default: a private one for this preview. */
  library?: AnimationLibrary;
  createRenderer?: (canvas: HTMLCanvasElement) => PreviewRenderer;
  requestFrame?: (callback: (time: number) => void) => number;
  cancelFrame?: (handle: number) => void;
}

export interface PreviewHandle {
  /** Replaces the look. Never throws; refused parts are in the report. */
  setAppearance(served: ServedAppearance | null): Promise<ApplyReport>;
  setAnimation(state: AnimationState): void;
  setYaw(radians: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export class PreviewUnavailableError extends Error {
  constructor() {
    super('preview_model_unavailable');
  }
}

export async function mountCharacterPreview(
  canvas: HTMLCanvasElement,
  source: PreviewSource,
  options: PreviewOptions = {},
): Promise<PreviewHandle> {
  const reduced = options.reducedMotion === true;
  const library = options.library ?? createAnimationLibrary();
  const renderer: PreviewRenderer =
    options.createRenderer?.(canvas) ?? new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio?.(
    typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio, 2),
  );

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.0, 4.2);
  camera.lookAt(0, 0.85, 0);
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 3);
  const fill = new AmbientLight(0xffffff, 0.9);
  scene.add(key, fill);
  const stage = new Group();
  scene.add(stage);

  let instance: CharacterInstance | null = null;
  let state: AnimationState = 'idle';
  let disposed = false;
  let generation = 0;
  let frame: number | null = null;
  let last = 0;

  const request =
    options.requestFrame ?? ((cb: (time: number) => void) => requestAnimationFrame(cb));
  const cancel = options.cancelFrame ?? ((h: number) => cancelAnimationFrame(h));

  function draw(): void {
    if (!disposed) renderer.render(scene, camera);
  }

  function tick(time: number): void {
    frame = null;
    if (disposed) return;
    const dt = last === 0 ? 0 : Math.min((time - last) / 1000, 0.1);
    last = time;
    instance?.update(dt);
    draw();
    frame = request(tick);
  }

  function drop(): void {
    if (!instance) return;
    stage.remove(instance.root);
    instance.dispose();
    instance = null;
  }

  /** Builds the character for `served` (or the bare base model); false when a newer call won. */
  async function build(served: ServedAppearance | null): Promise<ApplyReport | null> {
    const mine = ++generation;
    const loaded = await source.load(source.baseRef);
    if (disposed || mine !== generation) {
      loaded.release?.();
      return null;
    }
    if (served) await registerServedLibrary(library, served.rig, source.load);
    if (disposed || mine !== generation) {
      loaded.release?.();
      return null;
    }
    drop();
    const built = buildCharacter(
      loaded,
      {},
      served
        ? {
            library,
            rigId: served.rig.key,
            socketOffsets: socketOffsetsFromRig(served.rig.socketOffsets),
          }
        : { library },
      { reducedMotion: () => reduced },
    );
    instance = built.instance;
    stage.add(built.instance.root);
    built.instance.animator.setBase(state);
    const report: ApplyReport = served
      ? await applyAppearance(built.instance, served, source.load)
      : { applied: [], refused: [] };
    if (!disposed && mine === generation) draw();
    return report;
  }

  try {
    await build(null);
  } catch {
    renderer.dispose();
    if (options.releaseContext) renderer.forceContextLoss?.();
    throw new PreviewUnavailableError();
  }
  if (disposed || instance === null) {
    // `build(null)` only returns null when the preview was disposed meanwhile.
    renderer.dispose();
    if (options.releaseContext) renderer.forceContextLoss?.();
    throw new PreviewUnavailableError();
  }
  draw();
  if (!reduced) frame = request(tick);

  return {
    async setAppearance(served) {
      if (disposed) return { applied: [], refused: [] };
      try {
        return (await build(served)) ?? { applied: [], refused: [] };
      } catch {
        return { applied: [], refused: [{ id: 'base', reason: 'load_failed' }] };
      }
    },
    setAnimation(next) {
      state = next;
      instance?.animator.setBase(next);
      if (reduced) draw();
    },
    setYaw(radians) {
      stage.rotation.y = radians;
      if (reduced) draw();
    },
    resize(width, height) {
      if (disposed || width <= 0 || height <= 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reduced) draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      generation += 1;
      if (frame !== null) cancel(frame);
      frame = null;
      // This preview owns its WebGL context, so the GPU copies of everything it drew (the shared
      // base model's geometry included) are freed here: `renderer.dispose()` alone leaves them.
      freeGpuResources(stage);
      drop();
      scene.remove(key, fill, stage);
      key.dispose();
      renderer.dispose();
      // The canvas is owned by this mount alone (the picker makes a fresh one each time), so the
      // context can go now instead of lingering until the browser collects it.
      if (options.releaseContext) renderer.forceContextLoss?.();
    },
  };
}

/** Frees the GPU buffers, textures and programs of every mesh under `root` (CPU data stays). */
function freeGpuResources(root: Object3D): void {
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value && (value as Texture).isTexture) (value as Texture).dispose();
      }
      material.dispose();
    }
  });
}
