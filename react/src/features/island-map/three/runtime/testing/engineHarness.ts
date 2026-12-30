import type { CameraMode } from '@lai/game-engine/camera';
import { vi, type Mock } from 'vitest';
import {
  AnimationClip,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import {
  createLocationEngine,
  type LocationEngineOptions,
  type LocationEngineDeps,
  type LoadedModel,
} from '../createLocationEngine';
import { createWorldExtensionRegistry, type WorldExtension } from '../extensionRegistry';
import { WELCOME_HARBOR_MANIFEST } from '../manifests/welcomeHarbor';
import type { ThreeLocationManifest } from '../locationManifest';
import type { PlatformingSettingValue } from '../manifestForSetting';
import type { RendererInfoLike } from '../diagnostics';
import type { RenderQuality } from '../visual/renderQuality';
import type { FirstPersonController } from '@lai/game-engine/movement';
import type { WorldInteractionContext } from '../../../worldObjects';
import type { AgeBandValue } from '../../../../child-profile/constants';
import { WorldEngineEventBus, type WorldEngineEventMap } from '../../worldEngineEvents';

/**
 * Test-only harness for `createLocationEngine`: a renderer that records
 * `render` calls, assets that resolve to simple boxes, manual frame stepping
 * and a manual clock, and "controls" that let each test move the player
 * directly. Everything else (scene graph, colliders, raycasts, triggers,
 * disposal) is the real runtime. Never imported by production code.
 */

/** A 1.8 m tall box standing on the ground, so an eye-height ray hits it. */
export function standingBox(): LoadedModel {
  const geometry = new BoxGeometry(0.6, 1.8, 0.6);
  geometry.translate(0, 0.9, 0);
  return {
    scene: new Mesh(geometry, new MeshBasicMaterial()),
    animations: [new AnimationClip('Idle', 1, [])],
  };
}

export type Drive = (controller: FirstPersonController, deltaSeconds: number) => void;

export interface Harness {
  engine: ReturnType<typeof createLocationEngine>;
  parent: HTMLDivElement;
  deps: LocationEngineDeps<FakeRenderer>;
  renderer: FakeRenderer;
  controls: {
    update: Mock<(deltaSeconds: number) => void>;
    resetInput: Mock<() => void>;
    dispose: Mock<() => void>;
  };
  stopFitting: Mock<() => void>;
  /** What the runtime handed `attachControls` (LAI-2104S: `freeLook`, `onTap`, `shapeInput`). */
  attached: Parameters<LocationEngineDeps<FakeRenderer>['attachControls']>[2] | null;
  events: { name: keyof WorldEngineEventMap; detail: unknown }[];
  runFrames(count: number, milliseconds?: number): void;
  setDrive(drive: Drive): void;
  pressInteractKey(): void;
  /** LAI-JMP-01a: what V (or the gamepad camera button) does. */
  pressCameraKey(): void;
  camera(): PerspectiveCamera;
  scene(): Scene;
}

export interface FakeRenderer {
  domElement: HTMLCanvasElement;
  setSize: Mock<(width: number, height: number) => void>;
  render: Mock<(scene: Scene, camera: PerspectiveCamera) => void>;
  dispose: Mock<() => void>;
  /** Optional, as on `RendererLike`; a test assigns a spy to assert it is called on dispose. */
  forceContextLoss?: Mock<() => void>;
  info?: RendererInfoLike;
}

export function mount(
  options: {
    manifest?: ThreeLocationManifest;
    startCheckpointId?: string;
    startIsPortalArrival?: boolean;
    loadModel?: (assetId: string) => Promise<LoadedModel>;
    /** Overrides the instanced-mesh loader (tiled ground, clusters, building pieces). */
    instanced?: LocationEngineDeps<FakeRenderer>['assets']['instanced'];
    /** Overrides the LOD-aware model loader (ASSET-EVICT-01 measures it on a real loader). */
    withLod?: LocationEngineDeps<FakeRenderer>['assets']['withLod'];
    /** The assets' renderer hook (KTX2 support, ADR-070). */
    attachRenderer?: LocationEngineDeps<FakeRenderer>['assets']['attachRenderer'];
    extensions?: readonly WorldExtension[];
    parent?: HTMLDivElement;
    worldState?: WorldInteractionContext;
    quality?: RenderQuality;
    reducedMotion?: boolean;
    /**
     * LAI-JMP-01a. Defaults to first-person, so every test that reads the
     * camera as the player's eye keeps guarding the first-person experience;
     * third-person tests pass `'third-person'` (or `null` for the location's own default).
     */
    cameraMode?: CameraMode | null;
    avatarKey?: string | null;
    onCameraModeChange?: (mode: CameraMode) => void;
    /** LAI-JMP-01c: the play API's published avatar model, and how avatar models load. */
    publishedAvatar?: LocationEngineOptions['publishedAvatar'];
    /** CAE-02: the character-engine options (the flag on); absent is the legacy path. */
    character?: LocationEngineOptions['character'];
    loadAvatarModel?: LocationEngineOptions['loadAvatarModel'];
    /** Asset Manager collision profiles, as the asset resolver would answer them. */
    collisionProfiles?: LocationEngineDeps<FakeRenderer>['assets']['collisionProfiles'];
    /** LAI-ENV-04: Asset Library materials for `materialAssetId` surfaces. */
    envMaterials?: LocationEngineDeps<FakeRenderer>['assets']['envMaterials'];
    /** ASSET-ADOPT-01: the scene-entry preload. Absent: no preload, as before. */
    preloadScene?: LocationEngineDeps<FakeRenderer>['assets']['preloadScene'];
    /** Development collision view (`collisionDebug.ts`). */
    collisionDebug?: boolean;
    /** The whole `?debug` mode (`collisionDebug.ts`, `debugModeEnabled`). */
    debug?: boolean;
    /** LAI-2104S: the child's age band (Sprouts select the guided tap-to-move mode). */
    ageBand?: AgeBandValue;
    /** TR2 ER-06: the child's platforming setting. */
    platformingSetting?: PlatformingSettingValue;
  } = {},
): Harness {
  const parent = options.parent ?? document.createElement('div');
  const queued: (() => void)[] = [];
  let handle = 0;
  let clock = 0;
  let drive: Drive = () => undefined;
  let onInteract: () => void = () => undefined;
  let onToggleCamera: () => void = () => undefined;
  let controller: FirstPersonController | null = null;
  let attached: Harness['attached'] = null;

  const renderer: FakeRenderer = {
    domElement: document.createElement('canvas'),
    setSize: vi.fn<(width: number, height: number) => void>(),
    render: vi.fn<(scene: Scene, camera: PerspectiveCamera) => void>(),
    dispose: vi.fn<() => void>(),
  };
  const controls = {
    update: vi.fn((delta: number) => {
      if (controller) drive(controller, delta);
    }),
    resetInput: vi.fn<() => void>(),
    dispose: vi.fn<() => void>(),
  };
  const stopFitting = vi.fn<() => void>();
  const deps: LocationEngineDeps<FakeRenderer> = {
    createRenderer: () => renderer,
    assets: {
      loadModel: options.loadModel ?? (async () => standingBox()),
      instanced:
        options.instanced ??
        // Held by the scope, as `acquireInstancedMesh` holds a real one.
        vi.fn(async (_assetId, _placements, scope) => {
          const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
          scope.track(() => mesh.geometry.dispose());
          return mesh;
        }),
      withLod: options.withLod ?? vi.fn(async () => new Group()),
      ...(options.collisionProfiles ? { collisionProfiles: options.collisionProfiles } : {}),
      ...(options.attachRenderer ? { attachRenderer: options.attachRenderer } : {}),
      ...(options.envMaterials ? { envMaterials: options.envMaterials } : {}),
      ...(options.preloadScene ? { preloadScene: options.preloadScene } : {}),
    },
    attachControls: (_renderer, attachedController, attachOptions) => {
      controller = attachedController;
      attached = attachOptions;
      onInteract = attachOptions.onInteract;
      onToggleCamera = attachOptions.onToggleCamera ?? (() => undefined);
      return controls;
    },
    fitToParent: () => stopFitting,
    requestFrame: (callback) => {
      queued.push(callback);
      handle += 1;
      return handle;
    },
    cancelFrame: vi.fn(),
    now: () => clock,
    extensions: createWorldExtensionRegistry(options.extensions ?? []),
  };

  const bus = new WorldEngineEventBus();
  const events: Harness['events'] = [];
  for (const name of [
    'NpcApproached',
    'InteractableFocused',
    'PlayerEnteredZone',
    'PlayerLeftZone',
    'ObjectInteracted',
    'CollectiblePickedUp',
    'BuildActionRequested',
    'PlayerJumped',
    'PlayerLanded',
    'PlayerRecovered',
    'PlayerGaitChanged',
    'PlayerFootstep',
    'PlatformActivated',
    'PlatformMoving',
    'PlatformStopped',
    'PlatformVanished',
    'PlatformAppeared',
    'PlayerBounced',
    'PressurePlatePressed',
    'PressurePlateReleased',
    'PlatformSwitchToggled',
    'CourseCheckpointReached',
    'PlatformGoalReached',
    'SpawnFellBack',
  ] as const) {
    bus.on(name, (detail) => events.push({ name, detail }));
  }

  const engine = createLocationEngine(
    parent,
    bus,
    options.manifest ?? WELCOME_HARBOR_MANIFEST,
    {
      startCheckpointId: options.startCheckpointId,
      startIsPortalArrival: options.startIsPortalArrival,
      worldState: options.worldState,
      quality: options.quality,
      reducedMotion: options.reducedMotion,
      cameraMode:
        options.cameraMode === undefined ? 'first-person' : (options.cameraMode ?? undefined),
      avatarKey: options.avatarKey,
      platformingSetting: options.platformingSetting,
      onCameraModeChange: options.onCameraModeChange,
      publishedAvatar: options.publishedAvatar,
      ...(options.character ? { character: options.character } : {}),
      loadAvatarModel: options.loadAvatarModel,
      ...(options.collisionDebug !== undefined ? { collisionDebug: options.collisionDebug } : {}),
      ...(options.debug !== undefined ? { debug: options.debug } : {}),
      ...(options.ageBand !== undefined ? { ageBand: options.ageBand } : {}),
    },
    deps,
  );

  const lastRender = () => {
    const call = renderer.render.mock.calls.at(-1);
    if (!call) throw new Error('nothing rendered yet');
    return call;
  };

  return {
    engine,
    parent,
    deps,
    renderer,
    controls,
    stopFitting,
    get attached() {
      return attached;
    },
    events,
    runFrames(count, milliseconds = 16) {
      for (let index = 0; index < count; index += 1) {
        clock += milliseconds;
        queued.shift()?.();
      }
    },
    setDrive(next) {
      drive = next;
    },
    pressInteractKey: () => onInteract(),
    pressCameraKey: () => onToggleCamera(),
    camera: () => lastRender()[1],
    scene: () => lastRender()[0],
  };
}

/** Puts the player at a spot facing a direction, without walking there. */
export function standAt(x: number, z: number, yaw: number): Drive {
  return (controller) => {
    controller.position.set(x, 0, z);
    controller.yaw = yaw;
    controller.pitch = 0;
  };
}

export function walk(yaw: number): Drive {
  return (controller, delta) => {
    controller.yaw = yaw;
    controller.update(delta, { forward: 1, strafe: 0 });
  };
}

export const named = (events: Harness['events'], name: keyof WorldEngineEventMap) =>
  events.filter((event) => event.name === name).map((event) => event.detail);

/** Heights of what stands at Pip's spot: 0.6 is the placeholder box, 1.8 the loaded model. */
export function pipChildHeights(scene: Scene): number[] {
  const pip = scene.getObjectByName('Pip');
  if (!pip) throw new Error('Pip is not in the scene');
  return pip.children.map((child) => ((child as Mesh).geometry as BoxGeometry).parameters.height);
}

/** yaw 0 faces +Z and PI faces -Z (`firstPersonController.ts`). */
export const FACE_SOUTH = Math.PI;
export const FACE_NORTH = 0;
