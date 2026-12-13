import type { Box3, Object3D, Scene } from 'three';
import type { EnvironmentQuery, PhysicsProvider, Vec3Like } from '@lai/game-engine/contracts';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import type { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';

/**
 * GE-065: what the engine bridge needs from the live island-map location runtime
 * (`createLocationEngine`'s `WorldExtensionContext`).
 *
 * Today's `WorldExtensionContext` satisfies this structurally (the bridge mounts on it without a
 * cast). The three members marked "GE-070" are added to the host by the Treasure Rush session; on
 * a host without them the bridge runs degraded and says so in its diagnostics (never silently):
 *
 * - `addCollider` returning an id (and accepting `id` and `gate`). Without it, colliders are still
 *   added, but removing them may not work (the old host removes manifest colliders only).
 * - `playerState()`. Without it, the bridge reads `playerPosition()` (ground plane): feet at
 *   y = 0, always grounded, velocity from position deltas, no support id.
 * - `setEnvironment()`. Without it, surface traction, forces, water and ladders from
 *   `environment.volumes` cannot reach the child's movement.
 */
export interface LocationBridgeHost {
  readonly bus: WorldEngineEventBus;
  readonly config: { readonly [key: string]: JsonValue };
  readonly reducedMotion: boolean;
  /**
   * GE-L14: the device render quality the Area is drawn at (`WorldExtensionContext.quality`).
   * Caps engine weather and particles like the Area atmosphere: LOW draws none. Absent: the
   * seed's own particle tier (MEDIUM by default).
   */
  readonly quality?: 'LOW' | 'MEDIUM' | 'HIGH';
  /**
   * GE-070 contract: returns the collider id (the requested `id`, or one the host generates).
   * Ids starting with `derived:` are refused by the host; the bridge only uses `engine:` ids.
   * Re-adding an id replaces its box. Boxes are kept by reference, so moving one in place is
   * live. `gate: true` is never jumpable and blocks the camera like a wall. Today's host returns
   * nothing.
   */
  addCollider(
    box: Box3,
    options?: { jumpable?: boolean; id?: string; gate?: boolean },
  ): string | void;
  removeCollider(id: string): boolean;
  /**
   * GE-PHYS-01: read-only queries over the host's whole collision world (its one engine
   * `PhysicsProvider`: authored, derived, boundary, platform and extension boxes). With it, the
   * bridge's `raycast`, `overlaps`, `colliders`, `hasCollider` and `getCollider` answer for the
   * whole Area, not only for engine-added colliders. Without it (an older host), they answer for
   * engine colliders only, as before.
   */
  readonly physics?: Pick<
    PhysicsProvider,
    'hasCollider' | 'getCollider' | 'colliders' | 'raycast' | 'overlaps'
  >;
  /** Ground-plane position; the fallback when `playerState` is missing. */
  playerPosition(): { x: number; z: number };
  /** Puts the child back at a safe spot. GE-070: collision-checked on the host. Emits nothing. */
  teleportPlayer(x: number, z: number, yaw: number): void;
  onFrame(callback: (deltaSeconds: number) => void): () => void;
  /** Where the child is and which way they face (yaw for the fallback transform). */
  childPlacement?(): { x: number; z: number; yaw: number };
  /**
   * GE-070 contract: the controller's state after collision. `position` is the collided feet
   * position; `velocity` is (horizontal x, vertical, horizontal z) actually achieved; `yaw` uses
   * the controller convention (0 looks down +Z); `supportId` is the authored collider id, or the
   * platform id for platform boxes, or null.
   */
  playerState?(): BridgePlayerState;
  /** GE-070 contract: hands surfaces, forces, water and ladders to the live controller. */
  setEnvironment?(query: EnvironmentQuery | null): void;
  /**
   * GE-066: the Three.js scene. With it the bridge draws engine platforms, the default hazard
   * telegraph and weather, lighting and particles. Without it the bridge warns HOST_SCENE_MISSING
   * and draws nothing.
   */
  readonly scene?: Scene;
  /**
   * GE-068: resolves an asset model by id (the island-map `WorldExtensionContext.loadModel`).
   * With it, an engine platform with `assetId` draws that model fitted to its box. Without it,
   * or while loading or on failure, the platform is a coloured box.
   */
  loadModel?(assetId: string): Promise<{ scene: Object3D }>;
  /**
   * GE-L14: the ground height under (x, z), metres, or null where unknown (the engine's
   * `StandardEngineOptions.groundHeightAt` signature). With it, hazard telegraphs follow sloped
   * and uneven ground and the falling object lands on the ground. Without it, or where it returns
   * null or a non-finite value, the telegraph is drawn flat at y 0 as before. Presentation only:
   * hazard hits stay the engine's footprint test. Optional and not reported in `api.support`
   * (realm tests compare that object exactly).
   */
  groundHeightAt?(x: number, z: number): number | null;
  /** GE-066: carries the child with an engine platform (controller `carry`). Without it, HOST_CARRY_UNSUPPORTED. */
  carryPlayer?(dx: number, dy: number, dz: number): void;
  /** GE-066: bounce launch (controller `launch`). Without it, HOST_CARRY_UNSUPPORTED. */
  launchPlayer?(height: number): void;
  /**
   * TR2 ER-01: the child's head hit a collider while rising (`WorldExtensionContext.onHeadBumped`).
   * The bridge hands the id to `gameplay.targets`, so a `BUMP` target commits on the bridge.
   * Without it, HOST_HEAD_BUMP_UNSUPPORTED (when `gameplay.targets` is installed).
   */
  onHeadBumped?(listener: (colliderId: string) => void): () => void;
  /**
   * TR2 ER-04: sets (height, weight 0 to 1) or clears (null) the live controller's runtime jump
   * height override (`FirstPersonController.setJumpHeightOverride`), for `gameplay.abilities`.
   * Without it, HOST_JUMP_OVERRIDE_UNSUPPORTED (when `gameplay.abilities` is installed).
   */
  setJumpHeightOverride?(height: number | null, weight?: number): void;
  /**
   * TR2 ER-02: the host's drawn root for an entity id (`WorldExtensionContext.entityRoot`). A
   * breakable whose id the Area also placed as an entity is drawn by that entity (the bridge hides
   * it once broken) instead of the bridge's default crate box.
   */
  entityRoot?(entityId: string): Object3D | undefined;
  /**
   * TR2 ER-02: takes over the interact button for a focused entity
   * (`WorldExtensionContext.interceptInteract`). The bridge breaks a breakable whose id is the
   * focused entity (`BreakablesApi.requestBreak`, the ACTION route).
   */
  interceptInteract?(handler: (entityId: string) => boolean): () => void;
  /**
   * TR2 ER-02: the interact button with nothing in focus
   * (`WorldExtensionContext.interceptUnfocusedInteract`). The bridge breaks the nearest breakable
   * in reach, so a crate the bridge draws (no placement to focus) still has the ACTION route.
   */
  interceptUnfocusedInteract?(handler: () => boolean): () => void;
}

export interface BridgePlayerState {
  position: Vec3Like;
  yaw: number;
  velocity: Vec3Like;
  grounded: boolean;
  supportId: string | null;
}

/** Which optional host features are present. Reported by the bridge's `api.support`. */
export interface BridgeHostSupport {
  playerState: boolean;
  setEnvironment: boolean;
  scene: boolean;
  carryLaunch: boolean;
  /** TR2 ER-01: the host reports head bumps (`onHeadBumped`). */
  headBump: boolean;
  /** TR2 ER-04: the host applies a jump height override (`setJumpHeightOverride`). */
  jumpOverride: boolean;
}

export function hostSupport(host: LocationBridgeHost): BridgeHostSupport {
  return {
    playerState: typeof host.playerState === 'function',
    setEnvironment: typeof host.setEnvironment === 'function',
    scene: host.scene !== undefined,
    carryLaunch: typeof host.carryPlayer === 'function' && typeof host.launchPlayer === 'function',
    headBump: typeof host.onHeadBumped === 'function',
    jumpOverride: typeof host.setJumpHeightOverride === 'function',
  };
}

/** GE-L14: the engine particle tier for a device render quality (LOW draws no weather or particles). */
export function deviceParticleTier(
  quality: 'LOW' | 'MEDIUM' | 'HIGH' | undefined,
): 'OFF' | 'MEDIUM' | 'HIGH' | undefined {
  if (quality === undefined) return undefined;
  return quality === 'LOW' ? 'OFF' : quality;
}
