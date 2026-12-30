import {
  PlatformSystem,
  type PlatformEvent,
  type PlatformState,
} from '../platforms/platformSystem';
import { createSignFace, type SignFace } from './signFace';
import { signText, type SignSpec } from './signCopy';
import { createPlatformPresentation } from '../platforms/platformPresentation';
import type { CollisionProfiles } from './collisionProfile';
import { locationAssetIds } from './locationAssetUsage';
import {
  AmbientLight,
  AnimationMixer,
  Box3,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type AnimationAction,
  type AnimationClip,
  type BufferGeometry,
  type Camera,
  type Material,
  type Object3D,
} from 'three';
import { createResourceScope, type ResourceScope } from '@lai/game-engine/core';
import {
  acquireInstancedMesh,
  enableKtx2Textures,
  instantiateWithLod,
  loadAsset,
  type InstancePlacement,
} from '../assets/assetLoader';
import { cloneAssetScene } from '../assets/cloneAsset';
import { preloadScene } from '../assets/scenePreload';
import { settleSceneHandoff } from './sceneHandoff';
import {
  createMissingModelPlaceholder,
  MISSING_MODEL_COLOR,
  MISSING_MODEL_SIZE,
} from '../assets/missingAsset';
import { ALL_CHECKPOINTS, resolveSpawnCheckpoint } from '../../../discovery/checkpoints';
import { chooseSafeSpawn, type SpawnDecision } from './safeSpawn';
import { areRequirementsMet, type WorldInteractionContext } from '../../worldObjects';
import {
  DEFAULT_BODY_HEIGHT,
  FirstPersonController,
  type Gait,
  type LocomotionConfiguration,
  type JumpConfiguration,
  type MoveInput,
} from '@lai/game-engine/movement';
import {
  type SprintMode,
  attachPointerControls,
  type PointerControls,
  type PointerControlsOptions,
} from '@lai/game-engine/input';
import { isGuidedBand, type WalkCollider, type WalkPlatform } from '@lai/game-engine/navigation';
import { createAabbPhysicsProvider } from '@lai/game-engine/physics';
import type { AgeBandValue } from '../../../child-profile/constants';
import { manifestForSetting, type PlatformingSettingValue } from './manifestForSetting';
import { createGuidedWalk, type GuidedWalk } from './guidedWalk';
import { isFixedPlatform, walkHazardsOf } from './manifestWalkability';
import {
  CameraAssist,
  colliderClearance,
  colliderObstruction,
  lookDirection,
  PlayerCameraController,
  THIRD_PERSON_ENTRY_PITCH,
  thirdPersonPitch,
  type PlayerCameraFrame,
  initialCameraMode,
  resolvePlayerAvatar,
  resolvePlayerCamera,
  type CameraMode,
  type PlayerCameraConfiguration,
} from '@lai/game-engine/camera';
import { buildCharacter, type NpcCharacterOptions } from '../../../npc-manager/engine/npcCharacter';
import { ownedSkeletons } from '../../../npc-manager/engine/npcModelCache';
import { ANIMATION_STATES, type AnimationState } from '../../../npc-manager/contracts/vocabulary';
import { AvatarFacing, createPlayerAvatar, type PlayerAvatar } from '../playerAvatar';
import {
  collisionDebugEnabled,
  debugModeEnabled,
  createCollisionDebugOverlay,
  type CollisionDebugOverlay,
} from './collisionDebug';
import type { PlayerAvatarModel } from '../playerAvatarCatalog';
import {
  APPROACH_RANGE_METERS,
  EYE_HEIGHT,
  fitRendererToParent,
  RAYCAST_RANGE_METERS,
  runPlacements,
} from '../sceneKit';
import type { ThreeEngineHandle } from '../engineHandle';
import type { WorldEngineEventBus } from '../worldEngineEvents';
import { SOURCE_WORLD_EXTENSIONS } from '../extensions';
import type {
  ChildPlacement,
  HostPhysicsView,
  LoadedModel,
  WorldExtensionMount,
  WorldExtensionRegistry,
} from './extensionRegistry';
import type {
  LightingSpec,
  ModelAnchor,
  PlaceholderSize,
  ScaleSpec,
  ScenerySpec,
  ThreeLocationManifest,
} from './locationManifest';
import {
  buildingDoorPlacement,
  buildingRoofPlacement,
  buildingWallPlacements,
  NO_WORLD_STATE,
  resolveEnvironment,
  scatterPlacements,
  solidColliders,
  tiledGroundPlacements,
  triggerVolumes,
  walkableProbe,
  type BoxBounds,
} from './sceneLayout';
import { groupStaticBoxes, mergeStaticBoxGeometry } from './staticBoxBatches';
import { WorldTriggerTracker } from './worldTriggerTracker';
import { nearestStandableSpot } from './nearestStandableSpot';
import { installE2EProbe } from './e2eProbe';
import {
  createEngineDiagnostics,
  diagnosticsRequested,
  type EngineDiagnostics,
} from './diagnostics';
import { createMaterialLibrary } from './visual/materialLibrary';
import { createEnvMaterialLibrary, type EnvMaterialLibrary } from './visual/envMaterials';
import { createMediaAssetLoader } from '../assets/mediaAssets';
import type { EnvMaterialResolver } from '../assets/envAssets';
import type { AssetResolver } from '../assets/assetResolver';
import { boxUvsToMetres, planeUvsToMetres } from './visual/metreUvs';
import { createSkyBackground, type SkyBackground } from './visual/envSky';
import {
  createDecalBatch,
  createSpriteBatch,
  thinPlacements,
  type EnvPlacement,
  type EnvSpriteBatch,
} from './visual/envSprites';
import { createGuideMarker, type GuideBearing, type GuideMarker } from './visual/guideMarker';
import {
  applyFog,
  createPrecipitation,
  createSkyRibbon,
  RIBBON_CAMERA_FAR,
  type Precipitation,
  type SkyRibbon,
} from './visual/atmosphere';
import { createMoteField, type MoteField } from './visual/motes';
import {
  DEFAULT_RENDER_QUALITY,
  pixelRatioFor,
  RENDER_QUALITY_PRESETS,
  selectLightsForQuality,
  type RenderQuality,
} from './visual/renderQuality';
import { buildSurfaceGeometry } from './visual/surfaceGeometry';

export type { ChildPlacement, LoadedModel } from './extensionRegistry';

/**
 * The generic Three.js location runtime (`docs/engine/03_GENERIC_3D_WORLD_RUNTIME.md`,
 * `docs/engine/10_IMPLEMENTATION_PHASES.md` Phases 3 and 7). One function
 * that turns any `ThreeLocationManifest` into a walkable first-person
 * scene, replacing the skeleton each `*Scene.ts` repeats: bootstrap,
 * colliders, controller and spawn, scenery, NPCs, props, collectibles,
 * ambient movers, raycast focus and interact, edge-triggered events, frame
 * loop, disposal.
 *
 * It never branches on a location slug or region id. Everything
 * region-specific comes from the manifest, and anything bespoke comes from
 * an extension the manifest names (`extensionRegistry.ts`). Scenery and
 * colliders with `requirements` are included or left out once, when the
 * scene is built, against the child's world state; a change during the
 * visit is the job of whatever caused it (an extension), as it was in the
 * per-region scenes.
 *
 * Its browser- and network-facing pieces (renderer, asset loading, input,
 * resize, frame scheduling) are injected through `LocationEngineDeps`, so
 * the whole runtime is testable in jsdom with fakes;
 * `DEFAULT_LOCATION_ENGINE_DEPS` wires the real ones.
 *
 * Disposal frees only what this runtime created (primitive geometries and
 * materials). Instanced meshes are held by the runtime's asset scope
 * (`acquireInstancedMesh`), which frees each geometry clone and releases the
 * loader handle, even for a mesh that finishes loading after dispose. Loaded
 * glTF geometry and materials belong to `assetLoader.ts`'s cache, which is
 * shared across mounts, so disposing them here would break the next visit.
 */

/** The parts of `WebGLRenderer` the runtime uses. */
export interface RendererLike {
  readonly domElement: HTMLElement;
  setSize(width: number, height: number): void;
  render(scene: Scene, camera: Camera): void;
  dispose(): void;
  /** Optional so test doubles need not implement it; `WebGLRenderer` does. */
  setPixelRatio?(ratio: number): void;
  /** Optional; `WebGLRenderer` has it. Frees the GL context so repeated mounts cannot exhaust them. */
  forceContextLoss?(): void;
  /** Optional; `WebGLRenderer.info`, read only by the SC-R11 diagnostics. */
  readonly info?: {
    readonly render: { readonly calls: number; readonly triangles: number };
    readonly memory: { readonly geometries: number; readonly textures: number };
  };
}

export interface LocationEngineAssets {
  /** Resolves a shared, cached model; the runtime clones `scene` before placing it. */
  loadModel(assetId: string): Promise<LoadedModel>;
  /**
   * One instanced draw call of `assetId` at every placement, held by `scope`
   * (`AssetLoader.acquireInstancedMesh`): disposing the scope frees the mesh
   * and its geometry clone and releases the loader's handle. A load that
   * settles after the scope is disposed is freed at once and rejects.
   */
  instanced(
    assetId: string,
    placements: readonly InstancePlacement[],
    scope: ResourceScope,
  ): Promise<Object3D>;
  /** A fresh, LOD-aware copy of `assetId`. */
  withLod(assetId: string): Promise<Object3D>;
  /**
   * Staff-configured collision profiles for these asset ids (Asset Manager), from the same
   * resolver the models come from. Absent, or an id missing from the answer: built-in defaults.
   */
  collisionProfiles?(assetIds: readonly string[]): Promise<CollisionProfiles>;
  /**
   * Optional: gives the asset loader the live renderer (KTX2 textures pick
   * their GPU format from it, ADR-070). Returns the detach, called on dispose.
   */
  attachRenderer?(renderer: unknown): () => void;
  /**
   * LAI-ENV-04 (ADR-074): Asset Library materials and surface textures for the scene's own
   * geometry (`materialAssetId`). Absent: every such surface keeps its authored colour. The
   * engine makes one library per scene and disposes it with the scene.
   */
  envMaterials?(quality: RenderQuality): EnvMaterialLibrary;
  /**
   * ASSET-ADOPT-01: warms the asset cache with the scene's assets on entry, each held by
   * `scope` (`scenePreload.ts`). The engine disposes `scope` when the child leaves, which
   * cancels a preload still running and releases its handles. It must not reject for a
   * missing asset or an unknown scene; the engine only logs a rejection. Absent: no preload.
   */
  preloadScene?(sceneId: string, scope: ResourceScope): Promise<unknown>;
}

/**
 * LAI-ENV-04: env materials through one resolver: each scene gets its own texture loader and
 * library, and disposing the library frees both. Materials come from the resolver when it
 * serves them (the Django one); otherwise only plain surface textures are used.
 */
export function envMaterialsFrom(
  resolver: AssetResolver & Partial<EnvMaterialResolver>,
): (quality: RenderQuality) => EnvMaterialLibrary {
  return (quality) =>
    createEnvMaterialLibrary({
      media: createMediaAssetLoader(resolver),
      ...(typeof resolver.resolveEnvMaterial === 'function'
        ? { materials: resolver as EnvMaterialResolver }
        : {}),
      quality,
      ownsMedia: true,
    });
}

export interface LocationEngineDeps<R extends RendererLike> {
  createRenderer(): R;
  assets: LocationEngineAssets;
  attachControls(
    renderer: R,
    controller: FirstPersonController,
    options: {
      onInteract: () => void;
      /** LAI-JMP-01a: V and the gamepad camera button. */
      onToggleCamera?: () => void;
      /** LAI-JMP-01a: the location's look sensitivity. */
      lookSensitivity?: () => number;
      /** Running & sprinting: hold or toggle Shift. */
      sprintMode?: () => SprintMode;
      /** LAI-2104S guided mode only: `freeLook: false`, `onTap` and `shapeInput` (see `PointerControlsOptions`). */
      freeLook?: PointerControlsOptions['freeLook'];
      onTap?: PointerControlsOptions['onTap'];
      shapeInput?: PointerControlsOptions['shapeInput'];
    },
  ): PointerControls;
  /** Keeps the renderer and camera sized to `parent`. Returns the disconnect. */
  fitToParent(parent: HTMLElement, camera: PerspectiveCamera, renderer: R): () => void;
  requestFrame(callback: () => void): number;
  cancelFrame(handle: number): void;
  /** Milliseconds, monotonic. */
  now(): number;
  extensions: WorldExtensionRegistry;
}

export const DEFAULT_LOCATION_ENGINE_DEPS: LocationEngineDeps<WebGLRenderer> = {
  createRenderer: () => new WebGLRenderer({ antialias: true }),
  assets: {
    loadModel: (assetId) => loadAsset(assetId),
    instanced: (assetId, placements, scope) => acquireInstancedMesh(assetId, placements, scope),
    withLod: (assetId) => instantiateWithLod(assetId),
    attachRenderer: (renderer) => enableKtx2Textures(renderer as WebGLRenderer),
    // A missing asset is listed and later drawn as its placeholder, never a throw.
    preloadScene: (sceneId, scope) => preloadScene(sceneId, scope, { onMissing: 'placeholder' }),
  },
  attachControls: (renderer, controller, options) =>
    attachPointerControls(renderer, controller, options),
  fitToParent: (parent, camera, renderer) => fitRendererToParent(parent, camera, renderer),
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (handle) => cancelAnimationFrame(handle),
  now: () => performance.now(),
  extensions: SOURCE_WORLD_EXTENSIONS,
};

export interface LocationEngine extends ThreeEngineHandle {
  /** Raycasts from the screen centre and acts on whatever interactive entity is there. */
  interact(): void;
  /**
   * Moves the child to a spot they could stand on: inside the bounds and
   * clear of every collider as it is now. `false`, and no move, otherwise.
   * Generic: the accessible equivalent of walking, for any region.
   */
  placeChild(placement: ChildPlacement): boolean;
  /** Where the child is and which way they face. */
  childPlacement(): Required<ChildPlacement>;
  /** What a mounted extension returned as `api`, for its React half. `undefined` if none. */
  extensionApi(extensionId: string): unknown;
  /**
   * LAI-JMP-01: one jump press from a control the engine does not own (the
   * HUD's on-screen Jump button). Edge-triggered like Space; ignored where
   * jumping is off.
   */
  pressJump(): void;
  /**
   * TR2 ER-05: the HUD's Jump button was let go. With the location's `jumpCut` on, releasing
   * while rising shortens the jump; otherwise a no-op. Optional to call: never calling it
   * keeps today's fixed-height jump.
   */
  releaseJump(): void;
  /** The jump tuning this location plays with (`manifest.movement.jump` over the defaults). */
  readonly jump: Readonly<JumpConfiguration>;
  /** Forgets held keys, drags and buttons, e.g. when a panel opens over the scene. */
  resetInput(): void;
  /**
   * LAI-JMP-02 / LAI-JMP-04: raises (or clears) a platform `SIGNAL`, e.g. when the child completes
   * an educational challenge that opens a lift. Ignored where nothing listens for it.
   */
  signalPlatforms(name: string, on?: boolean): void;
  /** The platforms' live state (position, present, moving), for HUD hints and tests. */
  platforms(): readonly PlatformState[];
  /** LAI-JMP-01a: the perspective the child is seeing now. */
  cameraMode(): CameraMode;
  /**
   * Switches perspective. `false`, and no change, where the location does not
   * allow switching. Fires `onCameraModeChange` on a real change.
   */
  setCameraMode(mode: CameraMode): boolean;
  /** Switches to the other perspective, where allowed. Returns the mode now in force. */
  toggleCameraMode(): CameraMode;
  /** The camera tuning this location plays with (`manifest.player.camera` over the defaults). */
  readonly camera: Readonly<PlayerCameraConfiguration>;
  /** The child's avatar, while third-person can show it; `null` where the location turns it off. */
  readonly avatar: PlayerAvatar | null;
  /** Running & sprinting: the walking, running and sprinting tuning this location plays with. */
  readonly locomotion: Readonly<LocomotionConfiguration>;
  /** Running & sprinting: switches how Shift sprints (a child's setting). */
  setSprintMode(mode: SprintMode): void;
  /**
   * LAI-2104S: true when this child plays the guided tap-to-move mode (the band's profile has
   * `guidedSteering`, which is Sprouts). Then a tap on the canvas walks a path, there is no free
   * look, and the camera is the assisted third-person one. False for every other band.
   */
  readonly guided: boolean;
  /**
   * LAI-2104S: walks to a ground point as a tap would (the accessible equivalent of tapping).
   * `false`, and nothing started, where the mode is off or the child is walled in.
   */
  walkTo(x: number, z: number): boolean;
  /**
   * GitHub #221: a soft marker over the child's next activity, and its screen bearing for the
   * HUD's edge arrow. The host chooses the entity (the engine never decides progression); an
   * unknown id hides the marker. Decorative: never raycast, no collider.
   */
  readonly guide: LocationGuide;
  /**
   * LAI-ADV-LIFECYCLE-01c: where the child started, and whether the requested checkpoint was
   * replaced by the entry because it was unknown, covered or behind a locked route.
   */
  readonly spawn: SpawnDecision;
  /** Settles once every asynchronously loaded piece has been placed or has failed. Never rejects. */
  readonly ready: Promise<void>;
}

export interface LocationGuide {
  /** Marks this entity (or a scenery item by id); `null` hides the marker. False if unknown. */
  setTarget(entityId: string | null): boolean;
  /** Pulses the marker for a few seconds (a newly opened route); brightens only under reduced motion. */
  pulse(seconds?: number): void;
  /** Where the marked entity is on screen, or `null` with none. */
  bearing(): GuideBearing | null;
}

export interface LocationEngineOptions {
  /** The child's last saved checkpoint (`ChildWorldState.lastCheckpointId`), if any. */
  startCheckpointId?: string;
  /**
   * LAI-ADV-LIFECYCLE-01c: `startCheckpointId` is a portal arrival. It is checked only for a clear
   * footing, not for a walking route from the entry (`safeSpawn.ts`).
   */
  startIsPortalArrival?: boolean;
  /** What `requirements` on scenery and colliders are checked against. Defaults to no world state. */
  worldState?: WorldInteractionContext;
  /**
   * How much the scene may cost to draw (`visual/renderQuality.ts`).
   * Appearance only: colliders, interactions and bindings are identical at
   * every tier. Defaults to MEDIUM.
   */
  quality?: RenderQuality;
  /** `prefers-reduced-motion`: decorative motion (motes) holds still. Defaults to false. */
  reducedMotion?: boolean;
  /** The device pixel ratio, capped by the tier. Defaults to `window.devicePixelRatio`. */
  devicePixelRatio?: number;
  /**
   * LAI-JMP-01a: the child's saved perspective. Used where the location allows
   * switching; otherwise, or when absent, the location's default.
   */
  cameraMode?: CameraMode;
  /**
   * LAI-2104S: the child's age band. The profile's `guidedSteering` (Sprouts) selects the guided
   * tap-to-move mode; absent, or any other band: today's controls, unchanged.
   */
  ageBand?: AgeBandValue;
  /**
   * TR2 ER-06 (O-3): the parent's platforming setting for this child, `RELAXED`, `STANDARD` or
   * `CHALLENGE`. Absent or unknown means STANDARD. Only a manifest with `platformingBySetting`
   * reacts to it (`manifestForSetting.ts`).
   */
  platformingSetting?: PlatformingSettingValue;
  /** LAI-JMP-01a: the child's `ChildProfile.avatarKey`, for their avatar's look. */
  avatarKey?: string | null;
  /**
   * LAI-JMP-01c: the published model for the child's avatar identity (the play API's answer),
   * possibly still on its way. The placeholder shows until it has loaded; the scene never waits.
   */
  publishedAvatar?: PlayerAvatarModel | null | Promise<PlayerAvatarModel | null>;
  /**
   * CAE-02: the Character and Avatar Engine options (`CAE_CHARACTER_OPTIONS`), passed by the host
   * view only when `VITE_LAI_CAE_ENABLED` is on. Absent: the avatar is built as before.
   */
  character?: NpcCharacterOptions;
  /**
   * LAI-JMP-01c: how avatar models are loaded (the Django asset resolver and loader, for a
   * published model). Defaults to the location's own loader.
   */
  loadAvatarModel?: (ref: string) => Promise<LoadedModel>;
  /** LAI-JMP-01a: the perspective changed (V, a button, the gamepad), so the view can save it. */
  onCameraModeChange?: (mode: CameraMode) => void;
  /** Running & sprinting: hold Shift to sprint (default) or press it to toggle. */
  sprintMode?: SprintMode;
  /**
   * Development only: draw the collision footprint, nearby colliders and sync markers
   * (`collisionDebug.ts`). Defaults to `?collisionDebug=1` or the `lai.collisionDebug`
   * localStorage flag in a Vite development build; always off in a production build.
   */
  collisionDebug?: boolean;
  /**
   * Development only: the whole debug mode (`?debug` on the play URL or the `lai.debug`
   * localStorage flag in a Vite development build; always off in a production build). Turns on
   * the collision view with coordinates and zones, a console log of every gameplay event
   * (`[lai-debug]`, `console.debug`) and the SC-R11 diagnostics (`window.__laiDiag`).
   */
  debug?: boolean;
}

/** The outdoor rig `sceneKit.createSceneBootstrap` defaults to; manifest lighting overrides per field. */
const DEFAULT_LIGHTING: Required<
  Pick<LightingSpec, 'ambientIntensity' | 'sunIntensity' | 'sunPosition'>
> &
  LightingSpec = {
  ambientIntensity: 0.65,
  sunIntensity: 0.8,
  sunPosition: { x: 8, y: 14, z: 6 },
};

/** Placeholder stand-in size for an NPC whose model has not loaded (as every region used). */
const NPC_PLACEHOLDER_SIZE: PlaceholderSize = { width: 0.4, height: 0.6, depth: 0.2 };
/**
 * TR-7a's stand-in size and colour, now owned by `assets/missingAsset.ts`
 * (ASSET-FALLBACK-01) and re-exported here under the same names. The failure
 * itself is logged by `track`.
 */
export { MISSING_MODEL_COLOR, MISSING_MODEL_SIZE };
/** A floor whose tiles failed to load becomes one plain plane, so the child never walks on sky. */
export const MISSING_GROUND_COLOR = 0x8fbf6a;
/** The camera's field of view, degrees, before any sprint widening. */
const BASE_FIELD_OF_VIEW = 70;
/** Metres between footsteps at each gait (longer strides when faster). */
const STRIDE_METRES: Readonly<Record<'walk' | 'run' | 'sprint', number>> = {
  walk: 0.75,
  run: 1.0,
  sprint: 1.2,
};
/** Frames longer than this (a background tab) are clamped so the player cannot tunnel through walls. */
const MAX_FRAME_SECONDS = 0.1;
/** With `interactionAssist`: how far ahead, on the ground, an interactable takes focus without aiming. */
export const ASSIST_RANGE_METERS = 3;
/** With `interactionAssist`: how far off straight ahead (radians, either side) it may be. About 40 degrees. */
export const ASSIST_HALF_ANGLE = 0.7;
/** The focus marker's name, so tests and debugging can find it. */
export const FOCUS_MARKER_NAME = 'interaction-assist:focus-marker';
const FOCUS_MARKER_COLOR = 0xf4d35e;

type EntityKind = 'NPC' | 'PROP' | 'COLLECTIBLE';

interface FocusTarget {
  entityId: string;
  kind: EntityKind;
  root: Object3D;
  /** False while an extension is carrying it; see `setFocusable`. */
  focusable: boolean;
  /** Props only: plays the authored interact clip the first time. */
  onFirstInteract?: () => void;
}

/** An NPC's animation state, so an extension can play a gesture and have it return to idle. */
interface NpcAnimator {
  mixer: AnimationMixer;
  clips: readonly AnimationClip[];
  idle?: AnimationClip;
}

function toBox3(bounds: BoxBounds): Box3 {
  return new Box3(
    new Vector3(bounds.minX, bounds.minY, bounds.minZ),
    new Vector3(bounds.maxX, bounds.maxY, bounds.maxZ),
  );
}

/**
 * How far to drop a ground-pivoted model so its middle sits where the
 * manifest put it. Zero for the default `BOTTOM` anchor, and measured from
 * the loaded model for `CENTRE` - half its own height, after any scale.
 */
function centreDrop(model: Object3D, anchor: ModelAnchor | undefined): number {
  if (anchor !== 'CENTRE') return 0;
  return new Box3().setFromObject(model).getSize(new Vector3()).y / 2;
}

function scaleOf(scale: ScaleSpec | undefined): InstancePlacement['scale'] {
  return scale ? { x: scale.x, y: scale.y, z: scale.z } : undefined;
}

export function createLocationEngine<R extends RendererLike>(
  parent: HTMLElement,
  bus: WorldEngineEventBus,
  authoredManifest: ThreeLocationManifest,
  options: LocationEngineOptions,
  deps: LocationEngineDeps<R>,
): LocationEngine {
  // TR2 ER-06: the child's platforming setting patches the (band-resolved) manifest once, up
  // front. Identity for a manifest with no `platformingBySetting`, whatever the setting.
  const manifest = manifestForSetting(authoredManifest, options.platformingSetting);
  let disposed = false;
  const worldState = options.worldState ?? NO_WORLD_STATE;
  const ownedGeometries: BufferGeometry[] = [];
  const ownedMaterials: Material[] = [];
  /**
   * The scene's loader handles, released on dispose (one scope per scene): the instanced meshes
   * (LAI-16) and the entry preload (ASSET-ADOPT-01). Never throws out of `dispose`.
   */
  const assetScope = createResourceScope('location-assets', {
    onDisposeErrors: (errors) => console.warn('[location] could not free some assets', errors),
  });
  const mixers: AnimationMixer[] = [];
  /** CAE-02: manifest NPCs built by the character builder; ticked and disposed with the scene. */
  const characters: ReturnType<typeof buildCharacter>['instance'][] = [];
  // `?debug`: development builds only (`collisionDebug.ts`); production never turns it on.
  const debugMode =
    options.debug ??
    (import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      debugModeEnabled(true, window.location.search, safeLocalStorage()));
  // SC-R11: local-only profiling, never in a normal child session (see `diagnostics/`).
  const diagnostics: EngineDiagnostics | null =
    debugMode ||
    diagnosticsRequested(
      import.meta.env.DEV,
      typeof window === 'undefined' ? '' : window.location.search,
    )
      ? createEngineDiagnostics(
          manifest.regionId,
          typeof window === 'undefined' ? undefined : window,
          import.meta.env.MODE !== 'test',
        )
      : null;
  diagnostics?.mark('mount', deps.now());
  function trackMixer(mixer: AnimationMixer): void {
    mixers.push(mixer);
    diagnostics?.count('mixersCreated');
    diagnostics?.setActiveMixers(mixers.length);
  }
  const frameCallbacks = new Set<(deltaSeconds: number) => void>();
  const extensionMounts = new Map<string, WorldExtensionMount>();

  // ASSET-ADOPT-01: preload the scene's assets into the scene's asset scope, disposed when the
  // child leaves. The scene id is opaque: the `IslandLocation` slug, or the region id for a
  // region that is not a location (the keys `getLocationAssets` matches).
  // NAV-ENGINE-PRELOAD-01: once this scene holds its own handles, a portal's handoff scope
  // (`sceneHandoff.ts`) is freed, so assets both scenes use never dropped to zero in between.
  const handoffSceneId = manifest.locationSlug ?? manifest.regionId;
  if (deps.assets.preloadScene) {
    const sceneId = handoffSceneId;
    void deps.assets
      .preloadScene(sceneId, assetScope)
      .catch((error: unknown) => {
        if (!disposed) console.warn(`[location ${manifest.regionId}] preload failed`, error);
      })
      .finally(() => settleSceneHandoff(handoffSceneId));
  } else {
    settleSceneHandoff(handoffSceneId);
  }

  /** D24: a sign's words, drawn in code; disposed with the scene. Null without a 2D canvas. */
  const signFaces: SignFace[] = [];
  function addSignFace(parent: Group, sign: SignSpec): Group | null {
    const face = createSignFace(signText(sign));
    if (!face) return null;
    signFaces.push(face);
    parent.add(face.root);
    return face.root;
  }

  function ownMesh(geometry: BufferGeometry, material: Material): Mesh {
    return adoptMesh(new Mesh(geometry, material));
  }

  /** Takes ownership of a mesh built elsewhere: its geometry and material are disposed with the scene. */
  function adoptMesh<T extends Mesh<BufferGeometry, Material>>(mesh: T): T {
    ownedGeometries.push(mesh.geometry);
    ownedMaterials.push(mesh.material);
    diagnostics?.count('geometriesCreated');
    diagnostics?.count('materialsCreated');
    return mesh;
  }

  /*
    LAI-ENV-04: Asset Library materials on the runtime's own geometry. Made on first use, so a
    scene that names none never builds a library. The authored colour stays until the
    material arrives, and stays for good when it is not published (the library answers null).
  */
  let envLibrary: EnvMaterialLibrary | null | undefined;
  /** One library per scene for materials, sprites, decals, skies and particles (one cache). */
  function envLib(): EnvMaterialLibrary | null {
    if (envLibrary === undefined) envLibrary = deps.assets.envMaterials?.(quality) ?? null;
    return envLibrary;
  }
  const envBatches: EnvSpriteBatch[] = [];
  function applyEnvMaterial(
    assetId: string,
    uvMetres: number,
    apply: (material: MeshStandardMaterial) => void,
    what: string,
  ): void {
    const library = envLib();
    if (!library) return;
    track(
      library.get(assetId, uvMetres).then((material) => {
        if (material && !disposed) apply(material);
      }),
      what,
    );
  }

  // Scene, camera, lights, renderer.
  const scene = new Scene();
  // The environment this child's world state resolves to: a harbour whose
  // lighthouse turns again has a different sky from one that is still dark.
  const environment = resolveEnvironment(manifest, worldState);
  scene.background = new Color(environment.backgroundColor);
  let envSky: SkyBackground | null = null;
  const camera = new PerspectiveCamera(
    BASE_FIELD_OF_VIEW,
    parent.clientWidth > 0 && parent.clientHeight > 0
      ? parent.clientWidth / parent.clientHeight
      : 1,
    0.1,
    150,
  );
  camera.rotation.order = 'YXZ';
  const lighting = { ...DEFAULT_LIGHTING, ...environment.lighting };
  scene.add(new AmbientLight(lighting.ambientColor ?? 0xffffff, lighting.ambientIntensity));
  const sun = new DirectionalLight(lighting.sunColor ?? 0xffffff, lighting.sunIntensity);
  sun.position.set(lighting.sunPosition.x, lighting.sunPosition.y, lighting.sunPosition.z);
  scene.add(sun);

  /*
    Placed lights, for the rooms the sun does not reach. Gated ones are
    included or left out with everything else that reads world state, so a
    doorway that only glows once it is open is a light with a requirement
    rather than a line of code in a scene.
  */
  const quality = options.quality ?? DEFAULT_RENDER_QUALITY;
  const placedLights = new Map<string, PointLight>();
  const gatedLights = (manifest.lights ?? []).filter((light) =>
    areRequirementsMet(light.requirements, worldState),
  );
  // A lower tier keeps the lights that matter most (`priority`), never a different gameplay.
  for (const light of selectLightsForQuality(gatedLights, quality)) {
    const point = new PointLight(
      light.color,
      light.intensity,
      light.distance ?? 0,
      light.decay ?? 2,
    );
    point.position.set(light.position.x, light.position.y, light.position.z);
    point.name = light.id;
    scene.add(point);
    placedLights.set(light.id, point);
  }

  const renderer = deps.createRenderer();
  renderer.setPixelRatio?.(
    pixelRatioFor(
      options.devicePixelRatio ??
        (typeof window === 'undefined' ? undefined : window.devicePixelRatio),
      quality,
    ),
  );
  renderer.setSize(parent.clientWidth, parent.clientHeight);
  // Before any model loads, so KTX2 textures decode for this GPU (ADR-070). A failure here
  // (for example a browser without workers) must not stop the place: it runs without KTX2.
  let detachAssetRenderer: (() => void) | undefined;
  try {
    detachAssetRenderer = deps.assets.attachRenderer?.(renderer);
  } catch (error) {
    console.warn('KTX2 texture support is unavailable; continuing without it', error);
  }
  parent.appendChild(renderer.domElement);

  // Movement: colliders (gated ones only while their requirements hold),
  // controller, spawn at an authored checkpoint.
  //
  // GE-PHYS-01: one collider truth. Every box the child can bump into (authored, derived,
  // boundary, extension and platform boxes) is adopted by reference into one engine
  // `PhysicsProvider`; the controller walks the provider's live `boxes`/`jumpableBoxes`, and the
  // engine bridge queries the same provider (`physics` on the extension context), so engine
  // components see the whole world. Boxes keep their order, so collision is unchanged.
  const physics = createAabbPhysicsProvider();
  /** Provider ids are unique; authored ids may be missing (walls) or repeated, so each gets a key. */
  let physicsKeyCount = 0;
  const physicsKey = (id: string | undefined): string => {
    const base = id ?? 'host';
    if (id !== undefined && !physics.hasCollider(id)) return id;
    let key: string;
    do {
      key = `${base}~${(physicsKeyCount += 1)}`;
    } while (physics.hasCollider(key));
    return key;
  };
  interface Solid {
    id?: string;
    box: Box3;
    jumpable: boolean;
    boundary: boolean;
    /** The solid's id in `physics`. */
    key: string;
  }
  const attachSolid = (solid: Omit<Solid, 'key'>): Solid => {
    // The same box added twice (an extension re-adding it under a new id) shares one entry.
    const existing = physics.idOfBox(solid.box);
    if (existing !== null) return { ...solid, key: existing };
    const key = physicsKey(solid.id);
    physics.adoptBox(
      {
        id: key,
        kind: solid.jumpable ? 'JUMPABLE' : 'SOLID',
        ...(solid.boundary ? { cameraIgnores: true } : {}),
      },
      solid.box,
    );
    return { ...solid, key };
  };
  const detachSolid = (solid: Solid): void => {
    const shared = solids.filter((other) => other.key === solid.key).length > 1;
    if (!shared) physics.removeCollider(solid.key);
  };
  const solids: Solid[] = solidColliders(manifest, worldState).map((solid) =>
    attachSolid({
      ...(solid.id === undefined ? {} : { id: solid.id }),
      box: toBox3(solid.box),
      jumpable: solid.jumpable === true,
      boundary: solid.boundary === true,
    }),
  );
  const colliders = physics.boxes;
  // The world's edge stops the child, not the camera (owner QA 2026-11-15: no zoom up at the edge).
  const boundaryBoxes: ReadonlySet<Box3> = new Set(
    solids.filter((solid) => solid.boundary).map((solid) => solid.box),
  );
  // LAI-JMP-01: only authored low obstacles are jumpable; walls, gates, the
  // world's edge and anything an extension adds stay solid at every height.
  const jumpableColliders = physics.jumpableBoxes;
  /** What extensions may ask (never change) about the collision world. */
  const physicsView: HostPhysicsView = Object.freeze({
    hasCollider: (id: string) => physics.hasCollider(id),
    getCollider: (id: string) => physics.getCollider(id),
    colliders: () => physics.colliders(),
    raycast: (...args: Parameters<HostPhysicsView['raycast']>) => physics.raycast(...args),
    overlaps: (...args: Parameters<HostPhysicsView['overlaps']>) => physics.overlaps(...args),
  });
  const playableMargin = manifest.bounds.wallThickness + 1;
  // LAI-JMP-02 / LAI-JMP-04: platforms are jumpable boxes in the same live collider list,
  // moved in place each frame; the controller stays authoritative for the child.
  const platformSystem = manifest.platforming
    ? new PlatformSystem(manifest.platforming, {
        colliders,
        jumpable: jumpableColliders,
        register: (box, platformId) => {
          physics.adoptBox({ id: physicsKey(`platform:${platformId}`), kind: 'JUMPABLE' }, box);
        },
        unregister: (box) => {
          const key = physics.idOfBox(box);
          if (key !== null) physics.removeCollider(key);
        },
        worldState,
        zones: new Map(manifest.zones.map((zone) => [zone.rect.id, zone.rect] as const)),
        reducedMotion: options.reducedMotion === true,
      })
    : null;
  // GE-066: an Area keeps its course checkpoints in one place, the live platform system or the
  // engine bridge's gameplay.checkpoints (scene.engineBridge). A fall below the ground (the live
  // controller's own recovery) returns to the latest of whichever holds them, so a fall and a
  // bridge hazard go to the same checkpoint. With neither, the controller's last safe ground.
  const bridgeLatestCheckpoint = () =>
    (
      extensionMounts.get('engineBridge')?.api as
        | { latestCheckpoint?: () => { id: string; x: number; z: number; yaw: number } | null }
        | undefined
    )?.latestCheckpoint?.() ?? null;
  const bridgeSafeGround = () =>
    (
      extensionMounts.get('engineBridge')?.api as
        { isSafeGround?: (x: number, y: number, z: number) => boolean } | undefined
    )?.isSafeGround;
  const controller = new FirstPersonController({
    // GE-068: last-safe-ground is never an engine moving, falling or bounce platform either.
    // Read per call (the bridge mounts after this controller), so with no bridge and no live
    // platforms the controller keeps its own default.
    ...(platformSystem ||
    manifest.extensions?.some((binding) => binding.extensionId === 'engineBridge')
      ? {
          isSafeGround: (x: number, y: number, z: number) =>
            (platformSystem?.isSafeGround(x, y, z) ?? true) &&
            (bridgeSafeGround()?.(x, y, z) ?? true),
        }
      : {}),
    recoveryPoint: () => {
      const live = platformSystem?.recoveryPoint() ?? null;
      if (live) {
        return live;
      }
      const bridge = bridgeLatestCheckpoint();
      return bridge ? { x: bridge.x, z: bridge.z, yaw: bridge.yaw } : null;
    },
    colliders,
    jumpableColliders,
    jump: manifest.movement?.jump,
    // Running & sprinting: per-location speeds (walking pace defaults to the old 4 m/s).
    locomotion: manifest.movement?.locomotion,
    // The child's footprint (Defect 2): a 0.35 m radius by default, one for both perspectives.
    collision: manifest.movement?.collision,
    // A safety net behind the boundary walls: anyone who ends up past them goes back.
    isInPlayableArea: (x, z) =>
      Math.abs(x) <= manifest.bounds.halfExtentX + playableMargin &&
      Math.abs(z) <= manifest.bounds.halfExtentZ + playableMargin,
  });
  /*
    LAI-JMP-01a: how the player is seen. One camera controller for both
    perspectives, over the same live colliders the controller walks into, and
    one avatar that only copies the controller's position. Neither moves the
    player.
  */
  // LAI-2104S: the guided band keeps an assisted third-person camera and never switches perspective.
  const guided = isGuidedBand(options.ageBand);
  const cameraConfig = resolvePlayerCamera(
    guided
      ? { ...manifest.player?.camera, defaultMode: 'third-person', allowModeSwitch: false }
      : manifest.player?.camera,
  );
  const avatarConfig = resolvePlayerAvatar(manifest.player?.avatar);
  // ER-08: off unless the manifest sets `player.camera.assist.recentre`; never for the guided band.
  const cameraAssist = new CameraAssist(guided ? null : cameraConfig.assist);
  const playerCamera = new PlayerCameraController(
    cameraConfig,
    initialCameraMode(cameraConfig, options.cameraMode),
    {
      eyeHeight: EYE_HEIGHT,
      reducedMotion: options.reducedMotion,
      obstruction: colliderObstruction(colliders, boundaryBoxes),
      // GE-CAM-01: never end inside, or clip through, a collider at a corner or thin post.
      clearance: colliderClearance(colliders, boundaryBoxes),
    },
  );
  if (playerCamera.mode === 'third-person') {
    controller.pitch = THIRD_PERSON_ENTRY_PITCH;
  }
  const avatar: PlayerAvatar | null = avatarConfig.enabled
    ? createPlayerAvatar({
        avatarKey: options.avatarKey,
        config: avatarConfig,
        loadModel: options.loadAvatarModel ?? ((ref) => deps.assets.loadModel(ref)),
        published: options.publishedAvatar,
        reducedMotion: () => options.reducedMotion === true,
        ...(options.character ? { character: options.character } : {}),
      })
    : null;
  const avatarFacing = new AvatarFacing(controller.yaw);
  if (avatar) {
    avatar.setPose(controller.position, controller.yaw);
    avatar.setVisible(false);
    scene.add(avatar.root);
  }
  /*
    LAI-JMP-01c: the avatar celebrates a world change and a find. Presentation only: it listens
    to events that already happened and changes nothing.
  */
  const stopCelebrating = avatar
    ? [
        bus.on('WorldStateChanged', () => avatar.celebrate()),
        bus.on('CollectiblePickedUp', () => avatar.celebrate()),
      ]
    : [];

  let sprintMode: SprintMode = options.sprintMode ?? 'hold';
  /** The last ground gait reported, so `PlayerGaitChanged` fires once per change. */
  let reportedGait: Gait = 'idle';
  /** Distance walked since the last footstep, metres. */
  let strideTravelled = 0;
  const footstepFrom = { x: controller.position.x, z: controller.position.z };

  /** The last frame's camera, for aiming an interaction between frames. */
  let lastCameraFrame: PlayerCameraFrame | null = null;

  function setCameraMode(mode: CameraMode): boolean {
    if (disposed) return false;
    if (mode === playerCamera.mode) return true;
    if (!cameraConfig.allowModeSwitch) return false;
    playerCamera.setMode(mode);
    lastCameraFrame = null;
    if (mode === 'third-person') {
      // A gentle look down over the shoulder, unless already looking further down.
      controller.pitch = Math.min(thirdPersonPitch(controller.pitch), THIRD_PERSON_ENTRY_PITCH);
    }
    options.onCameraModeChange?.(mode);
    return true;
  }

  function toggleCameraMode(): CameraMode {
    setCameraMode(playerCamera.mode === 'first-person' ? 'third-person' : 'first-person');
    return playerCamera.mode;
  }
  /** Where the child could stand, which is where `SCATTER` scenery must not go. */
  const walkable = walkableProbe(manifest, worldState);
  const spawn = resolveSpawnCheckpoint(manifest.regionId, options.startCheckpointId);
  controller.position.set(spawn.x, 0, spawn.z);
  controller.yaw = spawn.yaw;

  /** `derived:<scenery id>` prefixes whose derived boxes an extension removed for good. */
  const suppressedDerived = new Set<string>();
  const isSuppressed = (id: string | undefined) =>
    id !== undefined &&
    [...suppressedDerived].some(
      (prefix) => id === prefix || id.startsWith(`${prefix}#`) || id.startsWith(`${prefix}:`),
    );

  function removeCollider(id: string): boolean {
    if (id.startsWith('derived:')) {
      // Every box of that scenery item (a cluster's placements, a long piece's segments).
      suppressedDerived.add(id);
      let removed = false;
      for (let index = solids.length - 1; index >= 0; index -= 1) {
        const solid = solids[index]!;
        if (!isSuppressed(solid.id)) continue;
        detachSolid(solid);
        solids.splice(index, 1);
        removed = true;
      }
      return removed;
    }
    // GE-D2: an authored or extension collider leaves every list, so a removed low obstacle is
    // not still jumpable, and a second removal reports false.
    const index = solids.findIndex((candidate) => candidate.id === id);
    if (index < 0) return false;
    const solid = solids[index]!;
    detachSolid(solid);
    solids.splice(index, 1);
    return true;
  }

  /**
   * GE-D3 and the GE-065 bridge host contract: every collider an extension adds has an id it can
   * be removed by (the requested one, or `extension:<extension>:<n>`). `derived:` ids are refused,
   * because a collision-profile rebuild deletes every derived box. Re-adding an id replaces its
   * box. The box is kept by reference, so an extension may move it in place. A gate is never
   * jumpable, and blocks the camera like any wall.
   */
  let extensionColliderCount = 0;
  function addExtensionCollider(
    extensionId: string,
    box: Box3,
    colliderOptions?: { jumpable?: boolean; id?: string; gate?: boolean },
  ): string {
    const requested = colliderOptions?.id;
    const id =
      requested && !requested.startsWith('derived:')
        ? requested
        : `extension:${extensionId}:${(extensionColliderCount += 1)}`;
    if (id === requested) removeCollider(id);
    const jumpable = colliderOptions?.jumpable === true && colliderOptions.gate !== true;
    solids.push(attachSolid({ id, box, jumpable, boundary: false }));
    return id;
  }

  /** The id of the box the child stands on: an authored or extension collider, or a platform. */
  function supportIdOf(box: Box3 | null): string | null {
    if (!box) return null;
    const solid = solids.find((candidate) => candidate.box === box);
    if (solid?.id) return solid.id;
    return platformSystem?.platformOf(box)?.spec.id ?? null;
  }

  /** GE-065 bridge host contract: the controller's state after collision (yaw 0 faces +Z). */
  function playerState() {
    const velocity = controller.horizontalVelocity;
    return {
      position: { x: controller.position.x, y: controller.position.y, z: controller.position.z },
      yaw: controller.yaw,
      velocity: { x: velocity.x, y: controller.verticalVelocity, z: velocity.z },
      grounded: controller.grounded,
      supportId: supportIdOf(controller.supportingBox()),
    };
  }

  /**
   * GE-D4: an extension's teleport (a hazard's safe checkpoint, a resumed section) is checked.
   * A clear spot is used exactly, as before; a blocked one falls back to the nearest clear spot
   * close by; only if nothing near is clear does the old unchecked placement remain, so a hazard
   * recovery always moves the child out of the hazard. Emits nothing on the bus: the caller (the
   * engine bridge, a Firepeak checkpoint) owns any recovery message.
   */
  function teleportExtensionPlayer(x: number, z: number, yaw: number): void {
    if (!controller.teleportTo(x, z, yaw)) {
      const spot = nearestStandableSpot(x, z, (px, pz) => controller.canStandAt(px, pz));
      if (spot) controller.teleportTo(spot.x, spot.z, yaw);
      else controller.teleport(x, z, yaw);
    }
    playerCamera.reset();
    avatarFacing.snap(yaw);
  }

  function placeChild(placement: ChildPlacement): boolean {
    if (disposed) return false;
    if (!Number.isFinite(placement.x) || !Number.isFinite(placement.z)) return false;
    if (
      Math.abs(placement.x) > manifest.bounds.halfExtentX ||
      Math.abs(placement.z) > manifest.bounds.halfExtentZ
    ) {
      return false;
    }
    return controller.teleportTo(placement.x, placement.z, placement.yaw);
  }

  function childPlacement(): Required<ChildPlacement> {
    return { x: controller.position.x, z: controller.position.z, yaw: controller.yaw };
  }

  /** LAI-2104S: the guided mode needs the forgiving aim, so a walk that ends near a thing offers it. */
  const interactionAssist = manifest.interactionAssist === true || guided;
  const focusTargets: FocusTarget[] = [];
  /** GitHub #221: made on the first `guide.setTarget`, so a host that never guides adds nothing. */
  let guideMarker: GuideMarker | null = null;
  const npcAnimators = new Map<string, NpcAnimator>();
  const sceneryRoots = new Map<string, Object3D>();
  /** Extensions that take over what interacting with one of their entities does. */
  const interactHandlers = new Set<(entityId: string) => boolean>();
  const unfocusedInteractHandlers = new Set<() => boolean>();
  /** Roots of NPCs, props and collectibles, so an extension can fill one in. */
  const entityRoots = new Map<string, Object3D>();
  const pending: Promise<void>[] = [];

  function track(work: Promise<void>, what: string): void {
    pending.push(
      work.catch((error: unknown) => {
        // A missing optional asset leaves its placeholder (or nothing) in
        // place rather than breaking the region (acceptance AS3).
        console.warn(`[location ${manifest.regionId}] could not place ${what}`, error);
      }),
    );
  }

  /**
   * Asset Manager collision profiles: once they arrive, the derived boxes are rebuilt from them
   * (authored colliders, gates and extension boxes are untouched). A new box is never put where
   * the child is standing, so a profile arriving mid-visit cannot trap them.
   */
  function applyCollisionProfiles(profiles: CollisionProfiles): void {
    if (disposed || profiles.size === 0) return;
    const isDerived = (solid: { id?: string }) => solid.id?.startsWith('derived:') === true;
    for (let index = solids.length - 1; index >= 0; index -= 1) {
      const solid = solids[index]!;
      if (!isDerived(solid)) continue;
      detachSolid(solid);
      solids.splice(index, 1);
    }
    const here = controller.position;
    for (const solid of solidColliders(manifest, worldState, profiles).filter(isDerived)) {
      if (isSuppressed(solid.id)) continue; // replaced by an extension-drawn model
      const box = toBox3(solid.box);
      if (
        here.x >= box.min.x &&
        here.x <= box.max.x &&
        here.z >= box.min.z &&
        here.z <= box.max.z
      ) {
        continue;
      }
      const jumpable = solid.jumpable === true;
      solids.push(
        attachSolid({
          ...(solid.id === undefined ? {} : { id: solid.id }),
          box,
          jumpable,
          boundary: false,
        }),
      );
    }
  }
  const platformPresentation =
    platformSystem && manifest.platforming
      ? createPlatformPresentation(platformSystem, manifest.platforming, {
          reducedMotion: options.reducedMotion === true,
          loadModel: (assetId) => deps.assets.loadModel(assetId),
          clone: cloneAssetScene,
          track,
        })
      : null;
  if (platformPresentation) scene.add(platformPresentation.root);

  if (deps.assets.collisionProfiles) {
    const ids = locationAssetIds(manifest, {
      extensionAssetIds: () => [],
      lowDetailIdOf: () => undefined,
    });
    track(deps.assets.collisionProfiles(ids).then(applyCollisionProfiles), 'collision profiles');
  }

  /**
   * TR-7a: a primitive box standing in for a model that could not be
   * resolved or loaded. Standing on `into`'s origin, or centred on it for a
   * `CENTRE`-anchored model, and named after the asset so it is easy to find
   * when debugging. Focus, label and interaction are unaffected because they
   * belong to the entity's root, which a raycast reaches through this box.
   */
  function addMissingModel(
    into: Object3D,
    assetId: string,
    size: PlaceholderSize,
    anchor: ModelAnchor | undefined,
    color: number = MISSING_MODEL_COLOR,
  ): void {
    if (disposed) return;
    // The shared stand-in (`assets/missingAsset.ts`, ASSET-FALLBACK-01), owned by this scene.
    into.add(adoptMesh(createMissingModelPlaceholder(assetId, { size, anchor, color })));
  }

  /** Runs `onFailure` when `work` fails, then fails anyway, so `track` still logs the cause. */
  function orPlaceholder(work: Promise<void>, onFailure: () => void): Promise<void> {
    return work.catch((error: unknown) => {
      onFailure();
      throw error;
    });
  }

  function addWhenLive(object: Object3D, into: Object3D = scene): boolean {
    if (disposed) return false;
    into.add(object);
    return true;
  }

  function loopIdle(model: Object3D, animations: readonly AnimationClip[], clip?: string) {
    const idle = clip ? animations.find((candidate) => candidate.name === clip) : undefined;
    const mixer = new AnimationMixer(model);
    if (idle) mixer.clipAction(idle).play();
    trackMixer(mixer);
    return { mixer, idle };
  }

  // NPCs: a placeholder box under a root group until the model arrives, so
  // a model swap never changes what the raycast targets.
  for (const npc of manifest.npcs) {
    const root = new Group();
    root.name = npc.label;
    root.position.set(npc.position.x, 0, npc.position.z);
    root.rotation.y = npc.yaw ?? 0;
    // Kept if the model never arrives (TR-7a): the NPC can still be found and talked to.
    const placeholderSize = npc.placeholderSize ?? NPC_PLACEHOLDER_SIZE;
    const placeholder = ownMesh(
      new BoxGeometry(placeholderSize.width, placeholderSize.height, placeholderSize.depth),
      new MeshStandardMaterial({ color: npc.placeholderColor }),
    );
    placeholder.name = `placeholder:${npc.assetId}`;
    placeholder.position.y = placeholderSize.height / 2;
    root.add(placeholder);
    scene.add(root);
    entityRoots.set(npc.entityId, root);
    focusTargets.push({ entityId: npc.entityId, kind: 'NPC', root, focusable: true });

    track(
      deps.assets.loadModel(npc.assetId).then(({ scene: source, animations }) => {
        const model = cloneAssetScene(source);
        if (!addWhenLive(model, root)) return;
        // Removed, not hidden: a raycast does not skip invisible meshes.
        root.remove(placeholder);
        if (options.character) {
          // CAE-02: a manifest NPC is a character like any other, built by the one builder.
          const skeletons = ownedSkeletons(model, source);
          const ownMap: Partial<Record<AnimationState, string>> = {};
          for (const state of ANIMATION_STATES) {
            const clip = animations.find((candidate) => candidate.name.toLowerCase() === state);
            if (clip) ownMap[state] = clip.name;
          }
          if (npc.idleClip) ownMap.idle = npc.idleClip;
          const built = buildCharacter(
            {
              scene: model,
              animations,
              release: () => {
                for (const skeleton of skeletons) skeleton.dispose();
              },
            },
            ownMap,
            options.character,
            { reducedMotion: () => options.reducedMotion === true },
          );
          characters.push(built.instance);
          const { animator } = built.instance;
          // A gesture the realm plays by clip name ends back on the base state, as before.
          animator.mixer.addEventListener('finished', () => animator.resume());
          npcAnimators.set(npc.entityId, {
            mixer: animator.mixer,
            clips: built.instance.clips,
            idle: animator.resolveClip('idle') ?? undefined,
          });
          return;
        }
        // FLAG RETIREMENT (CAE-02): this legacy path for a manifest NPC is removed when
        // `VITE_LAI_CAE_ENABLED` is retired; the `options.character` branch above becomes the only one.
        const { mixer, idle } = loopIdle(model, animations, npc.idleClip);
        // A gesture plays a few times, then the NPC goes back to idling.
        mixer.addEventListener('finished', () => {
          mixer.stopAllAction();
          if (idle) mixer.clipAction(idle).play();
        });
        npcAnimators.set(npc.entityId, { mixer, clips: animations, idle });
      }),
      `npc ${npc.entityId}`,
    );
  }

  function playNpcGesture(entityId: string, clipName: string, repetitions: number): void {
    const animator = npcAnimators.get(entityId);
    const clip = animator?.clips.find((candidate) => candidate.name === clipName);
    if (!animator || !clip) return;
    animator.mixer.stopAllAction();
    const action = animator.mixer.clipAction(clip);
    action.reset();
    action.setLoop(LoopRepeat, repetitions);
    action.play();
  }

  /*
    Props: interactive objects bound to an interaction. Gated ones are
    included or left out once, when the scene is built, like scenery and
    colliders - so a dark cave and a lit one are two props sharing an
    interaction rather than a branch in here.
  */
  const presentProps = manifest.props.filter((prop) =>
    areRequirementsMet(prop.requirements, worldState),
  );
  for (const prop of presentProps) {
    const root = new Group();
    root.name = prop.label;
    root.position.set(prop.position.x, prop.elevation ?? 0, prop.position.z);
    root.rotation.y = prop.rotationY ?? 0;
    scene.add(root);
    entityRoots.set(prop.entityId, root);
    if (prop.sign) addSignFace(root, prop.sign);
    let interactAction: AnimationAction | null = null;
    let interacted = false;
    focusTargets.push({
      entityId: prop.entityId,
      kind: 'PROP',
      root,
      focusable: true,
      onFirstInteract: () => {
        if (interacted || !interactAction) return;
        interacted = true;
        interactAction.setLoop(LoopOnce, 1);
        interactAction.clampWhenFinished = true;
        interactAction.play();
      },
    });

    // No `assetId` means an extension fills this root in (placeholder
    // machinery); focus, label and interaction are unchanged either way.
    if (prop.assetId === undefined) continue;
    const assetId = prop.assetId;
    track(
      orPlaceholder(
        deps.assets.loadModel(assetId).then(({ scene: source, animations }) => {
          const model = cloneAssetScene(source);
          // A wall-mounted prop's `elevation` is where its middle sits, so the
          // ground-pivoted model drops by half its own measured height.
          model.position.y -= centreDrop(model, prop.anchor);
          if (!addWhenLive(model, root)) return;
          const clip = prop.interactClip
            ? animations.find((candidate) => candidate.name === prop.interactClip)
            : undefined;
          if (clip) {
            const mixer = new AnimationMixer(model);
            trackMixer(mixer);
            interactAction = mixer.clipAction(clip);
          }
        }),
        () =>
          addMissingModel(root, assetId, prop.placeholderSize ?? MISSING_MODEL_SIZE, prop.anchor),
      ),
      `prop ${prop.entityId}`,
    );
  }

  /*
    Only the collectibles this child's world state allows. One that records a
    world change carries a `WORLD_CHANGE_ABSENT` requirement on its own key
    (validation requires it), so once it has been picked up it is simply
    never built again, which is what keeps it picked up (Phase 8).
  */
  const presentCollectibles = manifest.collectibles.filter((collectible) =>
    areRequirementsMet(collectible.requirements, worldState),
  );
  for (const collectible of presentCollectibles) {
    const root = new Group();
    root.name = collectible.label;
    root.position.set(collectible.position.x, collectible.elevation ?? 0, collectible.position.z);
    scene.add(root);
    entityRoots.set(collectible.entityId, root);
    focusTargets.push({
      entityId: collectible.entityId,
      kind: 'COLLECTIBLE',
      root,
      focusable: true,
    });

    if (collectible.assetId === undefined) continue;
    const assetId = collectible.assetId;
    track(
      orPlaceholder(
        deps.assets.loadModel(assetId).then(({ scene: source, animations }) => {
          const model = cloneAssetScene(source);
          if (!addWhenLive(model, root)) return;
          loopIdle(model, animations, collectible.idleClip);
        }),
        () =>
          addMissingModel(
            root,
            assetId,
            collectible.placeholderSize ?? MISSING_MODEL_SIZE,
            undefined,
          ),
      ),
      `collectible ${collectible.entityId}`,
    );
  }

  async function placeInstanced(
    into: Object3D,
    assetId: string,
    placements: readonly InstancePlacement[],
  ): Promise<void> {
    if (placements.length === 0) return;
    let instanced: Object3D;
    try {
      instanced = await deps.assets.instanced(assetId, placements, assetScope);
    } catch (error) {
      if (disposed) return; // settled after dispose: the scope has already freed it
      throw error;
    }
    if (!addWhenLive(instanced, into)) return;
    // The loader clones geometry per instanced mesh (the material stays shared with the cache);
    // the asset scope frees that clone on dispose.
    if (instanced instanceof Mesh) {
      diagnostics?.count('geometriesCreated');
      assetScope.track(() => diagnostics?.count('geometriesDisposed'));
    }
  }

  // Buildings: one instanced draw call per kit piece across every building.
  const placementsByAsset = new Map<string, InstancePlacement[]>();
  const addPlacements = (assetId: string, placements: readonly InstancePlacement[]) => {
    placementsByAsset.set(assetId, [...(placementsByAsset.get(assetId) ?? []), ...placements]);
  };
  for (const building of manifest.buildings) {
    addPlacements(building.wallAssetId, buildingWallPlacements(building));
    if (building.roofAssetId)
      addPlacements(building.roofAssetId, [buildingRoofPlacement(building)]);
    const door = buildingDoorPlacement(building);
    if (building.doorAssetId && door) addPlacements(building.doorAssetId, [door]);
  }
  for (const [assetId, placements] of placementsByAsset) {
    track(placeInstanced(scene, assetId, placements), `building piece ${assetId}`);
  }

  /**
   * Every scenery item gets its own root group, created now, so an
   * extension can find it by id (`sceneryRoot`) before its content loads.
   * A flat plane's and a box's root sit at their anchor, so moving or
   * scaling the root moves the surface (the tide trial's water).
   */
  function buildScenery(item: ScenerySpec): void {
    const root = new Group();
    root.name = item.id;
    scene.add(root);
    sceneryRoots.set(item.id, root);
    if (item.kind === 'MODEL' && item.sign) {
      const face = addSignFace(root, item.sign);
      if (face) {
        face.position.x = item.position.x;
        face.position.z = item.position.z;
        face.position.y += item.position.y;
        face.rotation.y = item.rotation?.y ?? 0;
      }
    }
    switch (item.kind) {
      case 'TILED_GROUND': {
        const tiles = tiledGroundPlacements(item.area, item.tileSize, item.coverage).map(
          (tile) => ({ position: { x: tile.x, y: item.y ?? 0, z: tile.z } }),
        );
        track(
          orPlaceholder(placeInstanced(root, item.assetId, tiles), () => {
            if (disposed) return;
            const width = item.area.maxX - item.area.minX;
            const depth = item.area.maxZ - item.area.minZ;
            const floor = ownMesh(
              new PlaneGeometry(width, depth),
              new MeshStandardMaterial({ color: MISSING_GROUND_COLOR, side: DoubleSide }),
            );
            floor.name = `missing-model:${item.assetId}`;
            floor.rotation.x = -Math.PI / 2;
            floor.position.set(item.area.minX + width / 2, item.y ?? 0, item.area.minZ + depth / 2);
            root.add(floor);
          }),
          `scenery ${item.id}`,
        );
        return;
      }
      case 'SCATTER': {
        const scattered = scatterPlacements(
          item.area,
          item.spacing,
          item.seed,
          walkable,
          item.clearance,
        );
        track(placeInstanced(root, item.assetId, scattered), `scenery ${item.id}`);
        return;
      }
      case 'FLAT_PLANE': {
        const width = item.area.maxX - item.area.minX;
        const depth = item.area.maxZ - item.area.minZ;
        const planeGeometry = new PlaneGeometry(width, depth);
        if (item.materialAssetId) planeUvsToMetres(planeGeometry, width, depth);
        const plane = ownMesh(
          planeGeometry,
          new MeshStandardMaterial({ color: item.color, side: DoubleSide }),
        );
        plane.rotation.x = -Math.PI / 2;
        if (item.materialAssetId) {
          applyEnvMaterial(
            item.materialAssetId,
            1,
            (material) => (plane.material = material),
            `material ${item.materialAssetId} for ${item.id}`,
          );
        }
        root.position.set(item.area.minX + width / 2, item.y, item.area.minZ + depth / 2);
        root.add(plane);
        return;
      }
      case 'BOX': {
        if (item.static && !item.materialAssetId) return; // batched with its neighbours by `buildStaticBoxes`
        const width = item.area.maxX - item.area.minX;
        const depth = item.area.maxZ - item.area.minZ;
        const height = item.maxY - item.minY;
        const boxGeometry = new BoxGeometry(width, height, depth);
        if (item.materialAssetId) boxUvsToMetres(boxGeometry, width, height, depth);
        const box = ownMesh(boxGeometry, new MeshStandardMaterial({ color: item.color }));
        if (item.materialAssetId) {
          applyEnvMaterial(
            item.materialAssetId,
            1,
            (material) => (box.material = material),
            `material ${item.materialAssetId} for ${item.id}`,
          );
        }
        box.position.y = height / 2;
        root.position.set(item.area.minX + width / 2, item.minY, item.area.minZ + depth / 2);
        root.add(box);
        return;
      }
      case 'SPRITES':
      case 'DECALS': {
        // LAI-ENV-05: Asset Library images, decorative only. Nothing until the image loads, and
        // nothing at all when it is unpublished (the contract's "no sprite" fallback).
        const placements: EnvPlacement[] = thinPlacements(
          item.positions,
          RENDER_QUALITY_PRESETS[quality].decorDensity,
        ).map((position) => ({
          x: position.x,
          z: position.z,
          ...(position.y !== undefined ? { y: position.y } : {}),
          ...(position.rotationY !== undefined ? { rotationY: position.rotationY } : {}),
          // Images scale uniformly: a position's x scale (or 1).
          ...(position.scale?.x !== undefined ? { scale: position.scale.x } : {}),
        }));
        const library = envLib();
        if (!library || placements.length === 0) return;
        const isSprite = item.kind === 'SPRITES';
        const imageId = isSprite ? item.spriteAssetId : item.decalAssetId;
        track(
          library
            .image(imageId, isSprite ? ['SPRITE', 'BACKDROP', 'PICTURE'] : ['DECAL'])
            .then((image) => {
              if (!image || disposed) return;
              const common = {
                name: item.id,
                texture: image.texture,
                render: image.render,
                placements,
                ...(item.widthM !== undefined ? { widthM: item.widthM } : {}),
                ...(item.heightM !== undefined ? { heightM: item.heightM } : {}),
                reducedMotion: options.reducedMotion === true,
              };
              const batch = isSprite
                ? createSpriteBatch({
                    ...common,
                    ...(item.placement ? { placement: item.placement } : {}),
                  })
                : createDecalBatch(common);
              if (!batch) return;
              envBatches.push(batch);
              root.add(batch.mesh);
              diagnostics?.count('materialsCreated');
              frameCallbacks.add((deltaSeconds) => batch.update(camera, deltaSeconds));
            }),
          `${isSprite ? 'sprites' : 'decals'} ${item.id}`,
        );
        return;
      }
      case 'CLUSTER': {
        const placements = item.positions.map((position) => ({
          position: { x: position.x, y: position.y ?? 0, z: position.z },
          rotationY: position.rotationY,
          scale: scaleOf(position.scale),
        }));
        track(placeInstanced(root, item.assetId, placements), `scenery ${item.id}`);
        return;
      }
      case 'LOD_PLACEMENTS':
        for (const position of item.positions) {
          track(
            deps.assets.withLod(item.assetId).then((object) => {
              object.position.set(position.x, position.y ?? 0, position.z);
              object.rotation.y = position.rotationY ?? 0;
              addWhenLive(object, root);
            }),
            `scenery ${item.id}`,
          );
        }
        return;
      case 'MODEL':
        track(
          orPlaceholder(
            deps.assets.loadModel(item.assetId).then(({ scene: source, animations }) => {
              const model = cloneAssetScene(source);
              if (item.rotation)
                model.rotation.set(item.rotation.x, item.rotation.y, item.rotation.z);
              if (item.scale)
                model.scale.set(item.scale.x ?? 1, item.scale.y ?? 1, item.scale.z ?? 1);
              model.position.set(
                item.position.x,
                item.position.y - centreDrop(model, item.anchor),
                item.position.z,
              );
              if (!addWhenLive(model, root)) return;
              if (item.idleClip) loopIdle(model, animations, item.idleClip);
            }),
            () => {
              if (disposed) return;
              const spot = new Group();
              spot.position.set(item.position.x, item.position.y, item.position.z);
              spot.rotation.y = item.rotation?.y ?? 0;
              if (item.scale)
                spot.scale.set(item.scale.x ?? 1, item.scale.y ?? 1, item.scale.z ?? 1);
              addMissingModel(
                spot,
                item.assetId,
                item.placeholderSize ?? MISSING_MODEL_SIZE,
                item.anchor,
              );
              root.add(spot);
            },
          ),
          `scenery ${item.id}`,
        );
        return;
      case 'RUN':
        track(
          placeInstanced(root, item.assetId, runPlacements(item.from, item.to, item.segmentLength)),
          `scenery ${item.id}`,
        );
        return;
    }
  }
  const liveScenery = manifest.scenery.filter((item) =>
    areRequirementsMet(item.requirements, worldState),
  );
  liveScenery.forEach(buildScenery);

  /*
    Static decor boxes (WS-C): one merged mesh and one shared material per
    colour per spatial cell, instead of a mesh and a material per box.
  */
  const batchMaterials = new Map<number, MeshStandardMaterial>();
  for (const [key, boxes] of groupStaticBoxes(liveScenery)) {
    const geometry = mergeStaticBoxGeometry(boxes);
    if (!geometry) continue;
    ownedGeometries.push(geometry);
    diagnostics?.count('geometriesCreated');
    const color = boxes[0].color;
    let material = batchMaterials.get(color);
    if (!material) {
      material = new MeshStandardMaterial({ color });
      batchMaterials.set(color, material);
      ownedMaterials.push(material);
      diagnostics?.count('materialsCreated');
    }
    const mesh = new Mesh(geometry, material);
    mesh.name = `static-boxes:${key}`;
    scene.add(mesh);
  }

  /*
    Built architecture (SC-R02-01): floors, walls and ceilings drawn with a
    shared material preset and world-scaled UVs, one merged draw call per
    surface. The library owns every preset material and texture; the
    geometries are owned like any other the runtime builds. Each surface's
    root is registered with the scenery roots, so an extension can find it.
  */
  const materialLibrary = createMaterialLibrary(manifest.materials ?? [], { quality });
  for (const surface of manifest.surfaces ?? []) {
    if (!areRequirementsMet(surface.requirements, worldState)) continue;
    const root = new Group();
    root.name = surface.id;
    scene.add(root);
    sceneryRoots.set(surface.id, root);
    const metersPerRepeat = materialLibrary.spec(surface.materialId)?.metersPerRepeat ?? 1;
    const geometry = buildSurfaceGeometry(surface.faces, metersPerRepeat);
    ownedGeometries.push(geometry);
    diagnostics?.count('geometriesCreated');
    if (!geometry.getAttribute('position')) continue;
    const mesh = new Mesh(geometry, materialLibrary.get(surface.materialId));
    mesh.name = `surface:${surface.id}`;
    root.add(mesh);
    // LAI-ENV-04: the preset's library material replaces the painted one once it loads.
    const libraryMaterialId = materialLibrary.spec(surface.materialId)?.materialAssetId;
    if (libraryMaterialId) {
      applyEnvMaterial(
        libraryMaterialId,
        metersPerRepeat,
        (material) => (mesh.material = material),
        `material ${libraryMaterialId} for ${surface.id}`,
      );
    }
  }

  /*
    LAI-ENV-06: an Asset Library sky replaces the colour once it loads; the colour stays as the
    fallback (unpublished, retired, the wrong role, a cube that cannot be cut).
  */
  if (environment.skyAssetId) {
    const library = envLib();
    if (library) {
      track(
        library.image(environment.skyAssetId, ['SKY']).then((image) => {
          if (!image || disposed) return;
          const sky = createSkyBackground(image.texture, image.render);
          if (!sky) return;
          envSky = sky;
          scene.background = sky.background;
        }),
        `sky ${environment.skyAssetId}`,
      );
    }
  }

  // Atmosphere: motes, capped by the tier and still under reduced motion.
  const moteFields: MoteField[] = [];
  for (const effect of manifest.effects ?? []) {
    if (!areRequirementsMet(effect.requirements, worldState)) continue;
    const field = createMoteField(effect, quality);
    if (!field) continue;
    if (effect.particleAssetId) {
      // LAI-ENV-06: the plain points stay until the particle image loads, and for good if not.
      const library = envLib();
      if (library) {
        track(
          library.image(effect.particleAssetId, ['PARTICLE']).then((image) => {
            if (!image || disposed) return;
            field.useImage(
              image.texture,
              image.render?.particle?.blending ?? 'NORMAL',
              image.render?.particle?.opacity ?? 1,
            );
          }),
          `particles ${effect.id}`,
        );
      }
    }
    field.setTime(0);
    scene.add(field.points);
    moteFields.push(field);
    if (!options.reducedMotion) {
      let seconds = 0;
      frameCallbacks.add((deltaSeconds) => {
        seconds += deltaSeconds;
        field.setTime(seconds);
      });
    }
  }

  // Weather and sky (`atmosphere`): fog, falling particles around the camera, far-off ribbons.
  const atmosphere = manifest.atmosphere;
  let precipitation: Precipitation | null = null;
  const skyRibbons: SkyRibbon[] = [];
  if (atmosphere) {
    applyFog(scene, atmosphere.fog);
    if (atmosphere.precipitation) {
      precipitation = createPrecipitation(
        atmosphere.precipitation,
        quality,
        options.reducedMotion === true,
      );
      if (precipitation) {
        const falling = precipitation;
        scene.add(falling.points);
        frameCallbacks.add((deltaSeconds) => falling.update(deltaSeconds, camera.position));
      }
    }
    for (const spec of atmosphere.skyRibbons ?? []) {
      const ribbon = createSkyRibbon(spec, quality);
      if (!ribbon) continue;
      scene.add(ribbon.mesh);
      skyRibbons.push(ribbon);
      if (!options.reducedMotion) {
        let seconds = 0;
        frameCallbacks.add((deltaSeconds) => {
          seconds += deltaSeconds;
          ribbon.setTime(seconds);
        });
      }
    }
    if (skyRibbons.length > 0 && camera.far < RIBBON_CAMERA_FAR) {
      camera.far = RIBBON_CAMERA_FAR;
      camera.updateProjectionMatrix();
    }
  }

  // Ambient movers: decorative, never raycast-interactive, never emit events.
  for (const ambient of manifest.ambient) {
    const path = new CatmullRomCurve3(
      ambient.path.map((point) => new Vector3(point.x, point.y, point.z)),
      true,
    );
    const mover = new Group();
    scene.add(mover);
    const appearance = ambient.appearance;
    if ('primitive' in appearance) {
      const cone = ownMesh(
        new ConeGeometry(0.25, 0.9, 4),
        new MeshStandardMaterial({ color: appearance.color }),
      );
      // Point the cone's tip along the mover's forward (+Z), which `lookAt` aims.
      cone.rotation.x = Math.PI / 2;
      mover.add(cone);
    } else {
      track(
        deps.assets.loadModel(appearance.assetId).then(({ scene: source }) => {
          addWhenLive(cloneAssetScene(source), mover);
        }),
        `ambient ${ambient.id}`,
      );
    }
    let t = 0;
    frameCallbacks.add((deltaSeconds) => {
      t = (t + deltaSeconds * ambient.loopsPerSecond) % 1;
      mover.position.copy(path.getPointAt(t));
      mover.lookAt(path.getPointAt((t + 0.01) % 1));
    });
  }

  // Raycast focus and interaction, resolved by semantic entity id (acceptance W6).
  const raycaster = new Raycaster();
  raycaster.far = RAYCAST_RANGE_METERS;

  function raycastFocus(): FocusTarget | null {
    const aimable = focusTargets.filter((target) => target.focusable);
    if (aimable.length === 0) return null;
    // Raycasts read world matrices, which otherwise only refresh inside
    // `render`; a model swapped in since the last frame would be missed.
    for (const target of aimable) target.root.updateMatrixWorld(true);
    // From the child, never from a third-person camera metres behind them, so
    // reach is the same in both perspectives (LAI-JMP-01a). In first-person
    // this is exactly the screen-centre ray from the camera, as before.
    aimRay(raycaster.ray.origin, raycaster.ray.direction);
    // Sprites (labels, beacons) face the camera and need it to be hit-tested.
    raycaster.camera = camera;
    const hits = raycaster.intersectObjects(
      aimable.map((target) => target.root),
      true,
    );
    for (const hit of hits) {
      let node: Object3D | null = hit.object;
      while (node) {
        const target = focusTargets.find((candidate) => candidate.root === node);
        if (target) return target;
        node = node.parent;
      }
    }
    return interactionAssist ? nearestAhead(aimable) : null;
  }

  /**
   * Forgiving aim (`interactionAssist`): the interactable closest to straight
   * ahead and near, measured on the ground so looking up or down does not
   * matter. Only consulted when the centre ray hits nothing, so aiming at
   * one thing still wins over standing near another.
   */
  const toTarget = new Vector3();
  function nearestAhead(aimable: readonly FocusTarget[]): FocusTarget | null {
    const forwardX = Math.sin(controller.yaw);
    const forwardZ = Math.cos(controller.yaw);
    let best: FocusTarget | null = null;
    let bestScore = Infinity;
    for (const target of aimable) {
      target.root.getWorldPosition(toTarget);
      const dx = toTarget.x - controller.position.x;
      const dz = toTarget.z - controller.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > ASSIST_RANGE_METERS) continue;
      const angle =
        distance < 1e-3
          ? 0
          : Math.acos(Math.max(-1, Math.min(1, (dx * forwardX + dz * forwardZ) / distance)));
      if (angle > ASSIST_HALF_ANGLE) continue;
      // Nearer and straighter ahead both count; a thing right in front beats one off to the side.
      const score = distance * (1 + angle);
      if (score < bestScore) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  /*
    The focus marker (`interactionAssist`): one small gold cone, point down,
    bobbing just above whatever has focus. One mesh for the whole region,
    moved rather than rebuilt, so it costs a single draw call.
  */
  const focusMarker = interactionAssist
    ? ownMesh(
        new ConeGeometry(0.16, 0.32, 4),
        new MeshStandardMaterial({ color: FOCUS_MARKER_COLOR, emissive: FOCUS_MARKER_COLOR }),
      )
    : null;
  if (focusMarker) {
    focusMarker.name = FOCUS_MARKER_NAME;
    focusMarker.rotation.x = Math.PI;
    focusMarker.visible = false;
    scene.add(focusMarker);
  }
  const markerBounds = new Box3();
  let markerTarget: FocusTarget | null = null;
  let markerTop = 0;
  let markerClock = 0;
  function placeFocusMarker(target: FocusTarget | null, deltaSeconds: number): void {
    if (!focusMarker) return;
    if (target !== markerTarget) {
      markerTarget = target;
      // Measured on each focus change, so a model that loaded since is included.
      markerTop = target ? markerBounds.setFromObject(target.root).max.y : 0;
    }
    focusMarker.visible = target !== null;
    if (!target) return;
    markerClock += deltaSeconds;
    target.root.getWorldPosition(toTarget);
    const top = Number.isFinite(markerTop) ? markerTop : toTarget.y + 1;
    focusMarker.position.set(toTarget.x, top + 0.35 + Math.sin(markerClock * 3) * 0.08, toTarget.z);
    focusMarker.rotation.y += deltaSeconds * 1.5;
  }

  /** The line interactions are aimed along: from the player, through the screen-centre reticle. */
  function aimRay(origin: Vector3, direction: Vector3): void {
    if (lastCameraFrame) {
      origin.copy(lastCameraFrame.aimOrigin);
      lookDirection(lastCameraFrame.yaw, lastCameraFrame.pitch, direction);
      return;
    }
    origin.set(controller.position.x, controller.position.y + EYE_HEIGHT, controller.position.z);
    lookDirection(controller.yaw, controller.pitch, direction);
  }

  function interact(): void {
    if (disposed) return;
    const target = raycastFocus();
    if (!target) {
      // TR2 ER-02: nothing in focus; an extension may still use the press (a crate in reach).
      for (const handler of unfocusedInteractHandlers) {
        if (handler()) {
          avatar?.interact();
          return;
        }
      }
      return;
    }
    // The avatar's small gesture, where its model has one. Presentation only.
    avatar?.interact();
    // An extension may own this entity's interaction entirely (a plate going
    // into a socket is a move inside a puzzle, not a domain event).
    // A platform switch (an interactive prop a platform names) flips its platform.
    if (platformSystem?.isSwitch(target.entityId)) {
      platformSystem.toggleSwitch(target.entityId);
      return;
    }
    for (const handler of interactHandlers) {
      if (handler(target.entityId)) return;
    }
    switch (target.kind) {
      case 'NPC':
        bus.emit('ObjectInteracted', {
          entityId: target.entityId,
          interactionId: `${target.entityId}:talk`,
        });
        return;
      case 'PROP':
        bus.emit('ObjectInteracted', {
          entityId: target.entityId,
          interactionId: `${target.entityId}:interact`,
        });
        target.onFirstInteract?.();
        return;
      case 'COLLECTIBLE':
        bus.emit('ObjectInteracted', {
          entityId: target.entityId,
          interactionId: `${target.entityId}:collect`,
        });
        bus.emit('CollectiblePickedUp', { entityId: target.entityId });
        scene.remove(target.root);
        focusTargets.splice(focusTargets.indexOf(target), 1);
        return;
    }
  }

  /*
    LAI-2104S (step B1): the guided mode. A tap plans a walking path on the engine's walk grid and
    the shared controller follows it through `shapeInput`; joystick, keys and pad override it.
    Everything here is behind `guided`; other bands construct nothing.
  */
  /** An object tap stops this close: inside the 2.5 m approach range and the 3 m assist range. */
  const GUIDED_APPROACH_METRES = 2;
  /** A tap this close (ground metres) to a thing counts as a tap on it: large targets for small hands. */
  const GUIDED_TAP_ASSIST_METRES = 1.2;
  const liveWalkability = () => {
    const platformBoxes = new Set(platformSystem?.platforms.map((platform) => platform.box));
    const walkColliders: WalkCollider[] = [];
    for (const box of colliders) {
      if (platformBoxes.has(box) || box.isEmpty()) continue;
      walkColliders.push({
        min: box.min,
        max: box.max,
        kind: jumpableColliders.has(box) ? 'JUMPABLE' : 'SOLID',
      });
    }
    const walkPlatforms: WalkPlatform[] = [];
    for (const platform of platformSystem?.platforms ?? []) {
      if (platform.box.isEmpty()) continue;
      walkPlatforms.push({
        id: platform.spec.id,
        min: platform.box.min,
        max: platform.box.max,
        fixed: isFixedPlatform(platform.spec),
      });
    }
    return {
      colliders: walkColliders,
      platforms: walkPlatforms,
      hazards: walkHazardsOf(manifest.platforming),
      bounds: {
        minX: -(manifest.bounds.halfExtentX + playableMargin),
        maxX: manifest.bounds.halfExtentX + playableMargin,
        minZ: -(manifest.bounds.halfExtentZ + playableMargin),
        maxZ: manifest.bounds.halfExtentZ + playableMargin,
      },
    };
  };
  /*
    LAI-ADV-LIFECYCLE-01c: continue only from a safe spot. The requested checkpoint (a saved one,
    or an attempt's) is checked against the scene as built for this world state. It must not be
    inside a collider, and the entry must reach it without passing a wall or a closed gate. If it
    fails either test, or is unknown, the child starts at the entry. Every region gets this; no
    region code is involved.
  */
  const spawnDecision = chooseSafeSpawn(manifest.regionId, options.startCheckpointId, {
    canStandAt: (x, z) => controller.canStandAt(x, z),
    walkability: liveWalkability,
    arrivedByPortal: options.startIsPortalArrival === true,
  });
  if (
    spawnDecision.checkpoint.id !== spawn.id ||
    spawnDecision.position.x !== spawn.x ||
    spawnDecision.position.z !== spawn.z
  ) {
    controller.position.set(spawnDecision.position.x, 0, spawnDecision.position.z);
    controller.yaw = spawnDecision.checkpoint.yaw;
  }
  const guidedWalk: GuidedWalk | null = guided
    ? createGuidedWalk({
        walkability: liveWalkability,
        position: () => ({ x: controller.position.x, z: controller.position.z }),
        reducedMotion: options.reducedMotion === true,
      })
    : null;
  const tapRaycaster = new Raycaster();
  const tapPoint = new Vector2();
  const tapGround = new Vector3();
  const tapPlane = new Plane(new Vector3(0, 1, 0), 0);
  const tapFocusPosition = new Vector3();
  function focusTargetFor(root: Object3D): FocusTarget | undefined {
    let node: Object3D | null = root;
    while (node) {
      const found = focusTargets.find(
        (candidate) => candidate.root === node && candidate.focusable,
      );
      if (found) return found;
      node = node.parent;
    }
    return undefined;
  }
  function walkToObject(target: FocusTarget): boolean {
    target.root.getWorldPosition(tapFocusPosition);
    const path = guidedWalk?.walkTo(
      { x: tapFocusPosition.x, z: tapFocusPosition.z },
      { stopWithin: GUIDED_APPROACH_METRES, faceTarget: true },
    );
    return (path ?? null) !== null;
  }
  /** A tap on the canvas: an object walks to approach range, the ground walks onto the spot. */
  function onGuidedTap(point: { clientX: number; clientY: number }): void {
    if (disposed || !guidedWalk) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;
    tapPoint.set(
      ((point.clientX - rect.left) / rect.width) * 2 - 1,
      -(((point.clientY - rect.top) / rect.height) * 2 - 1),
    );
    camera.updateMatrixWorld();
    tapRaycaster.setFromCamera(tapPoint, camera);
    const aimable = focusTargets.filter((target) => target.focusable);
    for (const target of aimable) target.root.updateMatrixWorld(true);
    const hits = tapRaycaster.intersectObjects(
      aimable.map((target) => target.root),
      true,
    );
    for (const hit of hits) {
      const target = focusTargetFor(hit.object);
      if (target && walkToObject(target)) return;
    }
    tapPlane.constant = -controller.position.y;
    if (!tapRaycaster.ray.intersectPlane(tapPlane, tapGround)) return;
    // Near enough to a thing counts as a tap on it.
    let nearest: FocusTarget | null = null;
    let nearestDistance = GUIDED_TAP_ASSIST_METRES;
    for (const target of aimable) {
      target.root.getWorldPosition(tapFocusPosition);
      const distance = Math.hypot(
        tapFocusPosition.x - tapGround.x,
        tapFocusPosition.z - tapGround.z,
      );
      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }
    if (nearest && walkToObject(nearest)) return;
    guidedWalk.walkTo({ x: tapGround.x, z: tapGround.z });
  }

  /** TR2 ER-01: extensions told about head bumps (`WorldExtensionContext.onHeadBumped`). */
  const headBumpListeners = new Set<(colliderId: string) => void>();

  const controls = deps.attachControls(renderer, controller, {
    onInteract: interact,
    onToggleCamera: () => void toggleCameraMode(),
    lookSensitivity: () => cameraConfig.rotationSensitivity,
    sprintMode: () => sprintMode,
    ...(guidedWalk
      ? {
          freeLook: false,
          onTap: onGuidedTap,
          shapeInput: (manual: MoveInput, deltaSeconds: number) =>
            guidedWalk.shapeInput(manual, deltaSeconds, controller.yaw),
        }
      : {}),
  });
  const stopFitting = deps.fitToParent(parent, camera, renderer);

  // Extensions the manifest declares, found by id, never by location. A
  // broken one is skipped with a warning rather than taking the region down.
  for (const binding of manifest.extensions) {
    const extension = deps.extensions.get(binding.extensionId);
    if (!extension) {
      console.warn(`[location ${manifest.regionId}] unknown extension ${binding.extensionId}`);
      continue;
    }
    // What this binding declared it loads (engine Phase 10). Enforced here so
    // the validator and the usage index, which read the declaration, can
    // never disagree with what the extension really fetches.
    const declaredAssetIds = new Set(extension.assetIds?.(binding.config) ?? []);
    try {
      const mounted = extension.mount({
        scene,
        camera,
        bus,
        manifest,
        quality,
        config: binding.config,
        addCollider: (box, colliderOptions) =>
          addExtensionCollider(binding.extensionId, box, colliderOptions),
        removeCollider,
        physics: physicsView,
        playerState,
        setEnvironment: (query) => controller.setEnvironment(query),
        carryPlayer: (dx, dy, dz) => controller.carry(dx, dy, dz),
        launchPlayer: (height) => controller.launch(height),
        onHeadBumped: (listener) => {
          headBumpListeners.add(listener);
          return () => headBumpListeners.delete(listener);
        },
        setJumpHeightOverride: (height, weight) => {
          controller.setJumpHeightOverride(height, weight);
        },
        // GE-D4: kept a point test on purpose. Its callers are NPC Manager behaviours, and the
        // child's footprint would change how every NPC wanders.
        isBlocked: (x, z) =>
          colliders.some(
            (box) => x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z,
          ),
        sceneryRoot: (id) => sceneryRoots.get(id),
        entityRoot: (entityId) => entityRoots.get(entityId),
        worldState,
        playNpcGesture,
        npcAnimator: (entityId) => npcAnimators.get(entityId),
        interceptInteract: (handler) => {
          interactHandlers.add(handler);
          return () => interactHandlers.delete(handler);
        },
        interceptUnfocusedInteract: (handler) => {
          unfocusedInteractHandlers.add(handler);
          return () => {
            unfocusedInteractHandlers.delete(handler);
          };
        },
        setFocusable: (entityId, focusable) => {
          const target = focusTargets.find((candidate) => candidate.entityId === entityId);
          if (target) target.focusable = focusable;
        },
        loadModel: (assetId) =>
          declaredAssetIds.has(assetId)
            ? deps.assets.loadModel(assetId)
            : Promise.reject(
                new Error(
                  `extension ${binding.extensionId} loaded "${assetId}" without declaring it in assetIds`,
                ),
              ),
        onFrame: (callback) => {
          frameCallbacks.add(callback);
          return () => frameCallbacks.delete(callback);
        },
        playerPosition: () => ({ x: controller.position.x, z: controller.position.z }),
        teleportPlayer: teleportExtensionPlayer,
        now: () => deps.now(),
        placeChild,
        childPlacement,
        reducedMotion: options.reducedMotion === true,
      });
      extensionMounts.set(binding.extensionId, mounted ?? {});
    } catch (error) {
      console.warn(
        `[location ${manifest.regionId}] extension ${binding.extensionId} failed to mount`,
        error,
      );
    }
  }

  const tracker = new WorldTriggerTracker(
    triggerVolumes(
      manifest,
      ALL_CHECKPOINTS.filter((checkpoint) => checkpoint.regionId === manifest.regionId),
    ),
    manifest.npcs.map((npc) => ({ entityId: npc.entityId, x: npc.position.x, z: npc.position.z })),
    APPROACH_RANGE_METERS,
  );

  function emitPlatformEvent(event: PlatformEvent): void {
    switch (event.type) {
      case 'ACTIVATED':
        bus.emit('PlatformActivated', {
          platformId: event.platformId,
          ...(event.cue ? { cue: event.cue } : {}),
        });
        return;
      case 'MOVING':
        bus.emit('PlatformMoving', {
          platformId: event.platformId,
          ...(event.cue ? { cue: event.cue } : {}),
        });
        return;
      case 'STOPPED':
        bus.emit('PlatformStopped', {
          platformId: event.platformId,
          ...(event.cue ? { cue: event.cue } : {}),
        });
        return;
      case 'VANISHED':
        bus.emit('PlatformVanished', { platformId: event.platformId });
        return;
      case 'APPEARED':
        bus.emit('PlatformAppeared', { platformId: event.platformId });
        return;
      case 'BOUNCED':
        bus.emit('PlayerBounced', {
          platformId: event.platformId,
          ...(event.cue ? { cue: event.cue } : {}),
        });
        return;
      case 'PLATE_PRESSED':
        bus.emit('PressurePlatePressed', { plateId: event.plateId });
        return;
      case 'PLATE_RELEASED':
        bus.emit('PressurePlateReleased', { plateId: event.plateId });
        return;
      case 'SWITCH':
        bus.emit('PlatformSwitchToggled', { entityId: event.entityId, on: event.on });
        return;
      case 'CHECKPOINT':
        bus.emit('CourseCheckpointReached', {
          checkpointId: event.checkpointId,
          label: event.label,
        });
        return;
      case 'GOAL':
        bus.emit('PlatformGoalReached', { goalId: event.goalId });
        return;
      case 'RECOVERED_TO':
        // Reported with PlayerRecovered (the controller's own event this frame).
        return;
    }
  }

  // Development only (`collisionDebug.ts`): `import.meta.env.DEV` is `false` in production builds.
  const debugOn =
    debugMode ||
    options.collisionDebug ||
    (options.collisionDebug === undefined &&
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      collisionDebugEnabled(true, window.location.search, safeLocalStorage()));
  const collisionDebug: CollisionDebugOverlay | null = debugOn
    ? createCollisionDebugOverlay(parent)
    : null;
  if (collisionDebug) scene.add(collisionDebug.root);
  const debugZones = collisionDebug ? manifest.zones.map((zone) => zone.rect) : undefined;
  // `?debug`: every gameplay event on the console, by name. Ids and positions only, no child data.
  const stopEventLog = debugMode
    ? // eslint-disable-next-line no-console -- the `?debug` event log is development output by design
      bus.tap((name, detail) => console.debug('[lai-debug]', name, detail))
    : null;

  let assetsSettled = false;
  let lastFrameAt = deps.now();
  let frameHandle = 0;

  function frame(): void {
    if (disposed) return;
    const now = deps.now();
    const delta = Math.min((now - lastFrameAt) / 1000, MAX_FRAME_SECONDS);
    lastFrameAt = now;

    // Platforms move (and carry their rider) before the child does, so a step off a moving
    // platform starts from where it really is.
    if (platformSystem) {
      platformSystem.update(delta, controller);
      for (const event of platformSystem.consumeEvents()) emitPlatformEvent(event);
    }

    const lookYawBefore = controller.yaw;
    const lookPitchBefore = controller.pitch;
    controls.update(delta);
    if (cameraAssist.enabled && !guidedWalk && playerCamera.mode === 'third-person') {
      // ER-08: opt-in recentre. Any look input this frame (stick, drag, mouse, keys) cancels it.
      controller.yaw = cameraAssist.update(delta, {
        yaw: controller.yaw,
        lookInput:
          Math.abs(controller.yaw - lookYawBefore) > 1e-6 ||
          Math.abs(controller.pitch - lookPitchBefore) > 1e-6,
        velocity: controller.horizontalVelocity,
        reducedMotion: options.reducedMotion === true,
      });
    }
    if (guidedWalk) {
      // No free look: the view turns behind the child, and its tilt stays at the entry angle.
      controller.yaw = guidedWalk.assistYaw(controller.yaw, delta);
      controller.pitch = THIRD_PERSON_ENTRY_PITCH;
    }
    platformPresentation?.update(delta);

    // LAI-JMP-01: jumps, landings and safe returns, as typed events for sound
    // and anything else listening. The engine decides nothing about them.
    for (const event of controller.consumeEvents()) {
      switch (event.type) {
        case 'JUMPED':
          bus.emit('PlayerJumped', { airJump: event.airJump });
          break;
        case 'LANDED':
          playerCamera.landed(event.impactSpeed);
          bus.emit('PlayerLanded', { impactSpeed: event.impactSpeed });
          break;
        case 'RECOVERED':
          playerCamera.reset();
          cameraAssist.reset();
          bus.emit('PlayerRecovered', {
            reason: event.reason,
            ...(platformSystem || bridgeLatestCheckpoint()
              ? {
                  checkpointId:
                    platformSystem?.latestCheckpointId() ?? bridgeLatestCheckpoint()?.id ?? null,
                }
              : {}),
          });
          break;
        case 'LAUNCHED':
          // A bounce pad; the platform system reports it as PlayerBounced.
          break;
        case 'HEAD_BUMPED': {
          // TR2 ER-01: extensions (the engine bridge's BUMP targets) learn which box was hit.
          const colliderId = supportIdOf(event.box);
          if (colliderId !== null) for (const listener of headBumpListeners) listener(colliderId);
          break;
        }
      }
    }

    // Third-person keeps the look within its own range, so the orbit never dives under the ground.
    if (playerCamera.mode === 'third-person') controller.pitch = thirdPersonPitch(controller.pitch);
    const gait = controller.gait;
    const view = playerCamera.update(delta, {
      feet: controller.position,
      grounded: controller.grounded,
      yaw: controller.yaw,
      pitch: controller.pitch,
      sprinting: controller.grounded ? gait === 'sprint' : reportedGait === 'sprint',
    });
    lastCameraFrame = view;
    camera.position.copy(view.position);
    const fov = BASE_FIELD_OF_VIEW + view.fovOffset;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Running & sprinting: gait changes and footsteps on the ground, for sound.
    const stepX = controller.position.x - footstepFrom.x;
    const stepZ = controller.position.z - footstepFrom.z;
    footstepFrom.x = controller.position.x;
    footstepFrom.z = controller.position.z;
    if (controller.grounded) {
      if (gait !== reportedGait) {
        reportedGait = gait;
        bus.emit('PlayerGaitChanged', { gait });
      }
      if (gait === 'idle') {
        strideTravelled = 0;
      } else {
        // A teleport is not a step: only count ordinary movement.
        const moved = Math.hypot(stepX, stepZ);
        if (moved < 2) strideTravelled += moved;
        if (strideTravelled >= STRIDE_METRES[gait]) {
          strideTravelled = 0;
          bus.emit('PlayerFootstep', { gait });
        }
      }
    }
    // +PI: the controller's forward at yaw 0 is +Z, a camera's default forward is -Z.
    camera.rotation.y = view.yaw + Math.PI;
    camera.rotation.x = view.pitch;
    camera.updateMatrixWorld();

    // The avatar follows the controller; it never leads it.
    if (avatar) {
      const facingYaw = avatarFacing.update(delta, controller.horizontalVelocity);
      avatar.setPose(controller.position, facingYaw);
      avatar.setVisible(view.avatarVisible);
      avatar.animate(
        delta,
        controller.movementState,
        // What the child's walking really covered (0 against a wall), not the speed asked for.
        controller.locomotionSpeed,
        controller.walkSpeed,
        controller.runSpeed,
      );
    }

    collisionDebug?.update(delta, {
      feet: controller.position,
      avatar: avatar ? avatar.root.position : null,
      aim: view.aimOrigin,
      radius: controller.collision.radius,
      skin: controller.collision.skin,
      bodyHeight: DEFAULT_BODY_HEIGHT,
      colliders,
      jumpable: jumpableColliders,
      movementState: controller.movementState,
      locomotionSpeed: controller.locomotionSpeed,
      cameraMode: view.mode,
      cameraDistance: view.distance,
      yaw: controller.yaw,
      velocity: {
        horizontal: Math.hypot(controller.horizontalVelocity.x, controller.horizontalVelocity.z),
        vertical: controller.verticalVelocity,
      },
      grounded: controller.grounded,
      zones: debugZones,
    });

    for (const mixer of mixers) mixer.update(delta);
    for (const character of characters) character.update(delta);
    for (const callback of frameCallbacks) callback(delta);

    const focused = raycastFocus();
    placeFocusMarker(focused, delta);
    const step = tracker.step(controller.position, focused?.entityId ?? null);
    for (const entityId of step.approachedEntityIds) bus.emit('NpcApproached', { entityId });
    if (step.focusChanged) bus.emit('InteractableFocused', step.focusChanged);
    for (const zoneId of step.enteredZoneIds) bus.emit('PlayerEnteredZone', { zoneId });
    for (const zoneId of step.leftZoneIds ?? []) bus.emit('PlayerLeftZone', { zoneId });

    renderer.render(scene, camera);
    if (diagnostics) {
      diagnostics.frame(delta * 1000, renderer.info);
      if (assetsSettled) diagnostics.mark('firstWalkableFrame', now);
    }
    frameHandle = deps.requestFrame(frame);
  }
  frameHandle = deps.requestFrame(frame);

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    uninstallProbe?.();
    deps.cancelFrame(frameHandle);
    controls.dispose();
    for (const stop of stopCelebrating) stop();
    avatar?.dispose();
    collisionDebug?.dispose();
    stopEventLog?.();
    stopFitting();
    for (const mounted of extensionMounts.values()) mounted.dispose?.();
    frameCallbacks.clear();
    for (const mixer of mixers) {
      mixer.stopAllAction();
      mixer.uncacheRoot(mixer.getRoot());
      diagnostics?.count('mixersStopped');
    }
    mixers.length = 0;
    for (const character of characters) character.dispose();
    characters.length = 0;
    diagnostics?.setActiveMixers(0);
    platformSystem?.dispose();
    platformPresentation?.dispose();
    // Frees the instanced meshes, cancels a preload still running and releases every handle. The
    // cache keeps the assets (the shared loader's `evictUnused` is `'never'`), so the next visit
    // is warm.
    assetScope.dispose();
    for (const geometry of ownedGeometries) {
      geometry.dispose();
      diagnostics?.count('geometriesDisposed');
    }
    for (const face of signFaces) face.dispose();
    for (const material of ownedMaterials) {
      material.dispose();
      diagnostics?.count('materialsDisposed');
    }
    materialLibrary.dispose();
    for (const batch of envBatches) batch.dispose();
    envBatches.length = 0;
    envSky?.dispose();
    envSky = null;
    envLibrary?.dispose();
    guideMarker?.dispose();
    guideMarker = null;
    for (const field of moteFields) field.dispose();
    precipitation?.dispose();
    for (const ribbon of skyRibbons) ribbon.dispose();
    scene.fog = null;
    scene.clear();
    try {
      detachAssetRenderer?.(); // before the renderer goes
    } catch (error) {
      console.warn('KTX2 texture support did not detach cleanly', error);
    }
    renderer.dispose();
    // Browsers cap live WebGL contexts; free this one now rather than at garbage collection.
    renderer.forceContextLoss?.();
    diagnostics?.finish();
    if (renderer.domElement.parentElement === parent) {
      parent.removeChild(renderer.domElement);
    }
  }

  // Browser acceptance suites only (`vite --mode e2e`); compiled out of every other build.
  const uninstallProbe =
    import.meta.env.MODE === 'e2e'
      ? installE2EProbe({
          controller,
          targets: focusTargets,
          walkable,
          focused: () => raycastFocus()?.entityId ?? null,
          scene,
          platforms: () => platformSystem?.platforms ?? [],
        })
      : null;

  const ready = Promise.all(pending).then(() => {
    assetsSettled = true;
    diagnostics?.mark('assetsSettled', deps.now());
    // After the host's listeners are attached (they subscribe once the engine exists).
    if (!disposed && spawnDecision.fallback && spawnDecision.requestedCheckpointId) {
      bus.emit('SpawnFellBack', {
        requestedCheckpointId: spawnDecision.requestedCheckpointId,
        checkpointId: spawnDecision.checkpoint.id,
        reason: spawnDecision.fallback,
      });
    }
  });

  return {
    spawn: spawnDecision,
    dispose,
    interact,
    placeChild,
    childPlacement,
    extensionApi: (extensionId) => extensionMounts.get(extensionId)?.api,
    pressJump: () => {
      if (!disposed) controller.pressJump();
    },
    releaseJump: () => {
      if (!disposed) controller.releaseJump();
    },
    jump: controller.jump,
    resetInput: () => {
      controls.resetInput();
      guidedWalk?.cancel();
    },
    cameraMode: () => playerCamera.mode,
    setCameraMode,
    toggleCameraMode,
    camera: cameraConfig,
    avatar,
    locomotion: controller.speeds,
    setSprintMode: (mode) => {
      sprintMode = mode;
    },
    signalPlatforms: (name, on = true) => {
      if (!disposed) platformSystem?.signal(name, on);
    },
    platforms: () => platformSystem?.platforms ?? [],
    guided,
    walkTo: (x, z) => {
      if (disposed || !guidedWalk) return false;
      return guidedWalk.walkTo({ x, z }) !== null;
    },
    guide: {
      setTarget(entityId) {
        if (disposed) return false;
        if (entityId === null) {
          guideMarker?.setTarget(null);
          return true;
        }
        const root =
          focusTargets.find((target) => target.entityId === entityId)?.root ??
          sceneryRoots.get(entityId) ??
          null;
        if (!root) {
          guideMarker?.setTarget(null);
          return false;
        }
        if (!guideMarker) {
          const marker = createGuideMarker({ reducedMotion: options.reducedMotion === true });
          guideMarker = marker;
          scene.add(marker.group);
          frameCallbacks.add((deltaSeconds) => marker.update(deltaSeconds));
        }
        guideMarker.setTarget(root);
        return true;
      },
      pulse(seconds) {
        if (!disposed) guideMarker?.pulse(seconds);
      },
      bearing: () => (disposed ? null : (guideMarker?.bearing(camera) ?? null)),
    },
    ready,
  };
}

/** The page's localStorage, or `null` where reading it throws (private mode, blocked storage). */
function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
