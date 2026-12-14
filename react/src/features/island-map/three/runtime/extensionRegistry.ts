import type { AnimationClip, AnimationMixer, Box3, Camera, Object3D, Scene } from 'three';
import type { EnvironmentQuery, PhysicsProvider } from '@lai/game-engine/contracts';
import type { WorldEngineEventBus } from '../worldEngineEvents';
import type { WorldInteractionContext } from '../../worldObjects';
import type { JsonValue, ThreeLocationManifest } from './locationManifest';
import type { RenderQuality } from './visual/renderQuality';

/**
 * The escape hatch for bespoke mechanics (`docs/engine/01_TARGET_ARCHITECTURE.md`
 * "Escape Hatch", ADR-032). A manifest declares `{ extensionId, config }`;
 * the generic runtime looks the id up and mounts it. The runtime never
 * branches on a location slug and never imports an extension: they are
 * registered in `../extensions/index.ts`, then found by id.
 *
 * An extension can have two halves under one id: this scene half, mounted
 * by `createLocationEngine`, and a React half (`viewExtensionRegistry.ts`)
 * mounted by `ThreeLocationWorldView`. The scene half hands the React half
 * whatever it needs through `api` (Pirate Builder Bay's tide trial: water
 * and deck controls for its panel).
 */

/** A shared, cached model; clone `scene` before placing it. */
export interface LoadedModel {
  scene: Object3D;
  animations: readonly AnimationClip[];
}

/** What a mounted extension may touch. Deliberately small; widen it only when a real extension needs more. */
/** A spot on the ground and, optionally, a heading (`firstPersonController`: 0 faces +Z, PI/2 faces +X). */
export interface ChildPlacement {
  x: number;
  z: number;
  /** Radians. Omitted keeps the current heading. */
  yaw?: number;
}

/** The query half of an engine `PhysicsProvider` (GE-PHYS-01). */
export type HostPhysicsView = Pick<
  PhysicsProvider,
  'hasCollider' | 'getCollider' | 'colliders' | 'raycast' | 'overlaps'
>;

export interface WorldExtensionContext {
  scene: Scene;
  camera: Camera;
  bus: WorldEngineEventBus;
  manifest: ThreeLocationManifest;
  /**
   * The render-quality tier the region is drawn at (`visual/renderQuality.ts`), so an extension
   * can scale purely decorative work (ENV-2 vegetation density). Absent means the default.
   */
  quality?: RenderQuality;
  /** This binding's own `config` from the manifest. Only the extension interprets it. */
  config: { readonly [key: string]: JsonValue };
  /**
   * Adds a collider the player cannot walk through. `jumpable`: a low obstacle the child may hop
   * onto or over (it blocks only at its own height, ADR-055); default solid at every height.
   */
  /**
   * GE-070: returns the collider's id, the requested `id` or one the runtime generates
   * (`extension:<extension>:<n>`), so `removeCollider` can take it out again. `derived:` ids are
   * refused and replaced. Re-adding an id replaces its box. The box is kept by reference, so
   * moving it in place is live. `gate`: never jumpable, and blocks the camera like a wall.
   * Fakes in tests may return nothing.
   */
  addCollider(
    box: Box3,
    options?: { jumpable?: boolean; id?: string; gate?: boolean },
  ): string | void;
  /**
   * Removes a collider by id from every collider list: a manifest collider by its `rect.id` (a
   * bridge once it is mended), or one an extension added. True if one was removed.
   * `derived:<scenery id>` removes every derived box of that scenery item (its stand-in was
   * replaced by a model the extension draws with its own colliders), now and for good.
   */
  removeCollider(id: string): boolean;
  /**
   * GE-PHYS-01: read-only queries over every collider the child can bump into (authored,
   * derived, boundary, platform and extension boxes, at their live bounds), from the runtime's
   * one engine `PhysicsProvider`. Changes still go through `addCollider` and `removeCollider`.
   * Ids are the runtime's: an authored id, `extension:...`/requested ids, `platform:<id>`, or a
   * generated `<id>~<n>` for boxes without a unique id. Optional, so older fakes still fit.
   */
  readonly physics?: HostPhysicsView;
  /**
   * Whether a point on the ground (x, z) is inside a live collider, for things that move by
   * themselves and must keep out of walls (NPC Manager behaviours, LAI-NPC-010). A point test by
   * design (GE-D4): the child's footprint would change how NPCs wander.
   */
  isBlocked(x: number, z: number): boolean;
  /**
   * GE-070 (engine bridge host contract): the movement controller's state after collision.
   * `velocity` is (horizontal x, vertical, horizontal z) actually achieved; `yaw` 0 faces +Z;
   * `supportId` is the id of the authored or extension collider, or the platform, underfoot.
   */
  playerState?(): {
    position: { x: number; y: number; z: number };
    yaw: number;
    velocity: { x: number; y: number; z: number };
    grounded: boolean;
    supportId: string | null;
  };
  /** GE-070: hands surfaces, forces, water and ladders to the live movement controller. */
  setEnvironment?(query: EnvironmentQuery | null): void;
  /**
   * GE-066: moves the child with a platform an extension owns (the controller's `carry`): sideways
   * movement is collision tested, so a platform never pushes the child through a wall; `dy`
   * follows the platform exactly. Deltas are metres for this frame.
   */
  carryPlayer?(dx: number, dy: number, dz: number): void;
  /** GE-066: throws the child up to about `height` metres (the controller's `launch`, a bounce pad). */
  launchPlayer?(height: number): void;
  /**
   * TR2 ER-01: subscribes to the child's head hitting a collider while rising (the controller's
   * `HEAD_BUMPED`), with that collider's id: the authored id, an extension's (`engine:`) id, or a
   * live platform's id. A box with no id is not reported. Returns the unsubscribe.
   */
  onHeadBumped?(listener: (colliderId: string) => void): () => void;
  /**
   * TR2 ER-04: sets or clears (null) the controller's runtime jump height override, a zone
   * ability's (`FirstPersonController.setJumpHeightOverride`; invalid values change nothing).
   */
  setJumpHeightOverride?(height: number | null, weight?: number): void;
  /** The root object of a scenery item by its manifest id, or `undefined` if its requirements left it out. */
  sceneryRoot(id: string): Object3D | undefined;
  /**
   * The root object of an NPC, prop or collectible by its entity id, or
   * `undefined` if its requirements left it out. An entity the manifest
   * declares with no `assetId` has an empty root waiting for exactly this:
   * the extension puts its geometry inside, and the runtime keeps owning
   * focus, labels, interaction and pickup.
   */
  entityRoot(entityId: string): Object3D | undefined;
  /** The child's world state, for a mechanic that is built differently once something has changed. */
  worldState: WorldInteractionContext;
  /** Plays an NPC clip `repetitions` times, then returns the NPC to its idle clip. */
  playNpcGesture(entityId: string, clip: string, repetitions: number): void;
  /**
   * An NPC's own animation state, for a mechanic that needs more than
   * "play it a few times": a clip that plays once and *holds* at its end,
   * because the gesture is wayfinding the child needs still there when they
   * look up from the HUD.
   */
  npcAnimator(entityId: string): NpcAnimation | undefined;
  /**
   * Takes over what interacting with an entity does. The handler is called
   * with the focused entity id before the runtime emits anything; returning
   * true means the extension handled it and no `ObjectInteracted` follows.
   *
   * This is for moves *inside* a physical puzzle - picking a plate up, or
   * seating it - which are not "tell the domain something happened" and only
   * become an event once the arrangement is complete.
   */
  interceptInteract(handler: (entityId: string) => boolean): () => void;
  /**
   * TR2 ER-02: the interact button pressed with nothing in focus. A handler that returns true
   * used the press (the engine bridge breaks the nearest breakable in reach); the first one wins.
   */
  interceptUnfocusedInteract?(handler: () => boolean): () => void;
  /**
   * Takes one of its entities out of the reticle's reach, or puts it back.
   * A thing in the child's hands rides in front of the camera, so leaving it
   * focusable would make it the nearest hit every frame and the child could
   * never aim at anywhere to put it down.
   */
  setFocusable(entityId: string, focusable: boolean): void;
  /**
   * Loads a model through the runtime's asset pipeline. Only ids the
   * extension declared in `assetIds` for this binding: anything else rejects,
   * so a declaration can never quietly fall behind what is really loaded.
   */
  loadModel(assetId: string): Promise<LoadedModel>;
  /** Where the player stands now (ground plane). Read-only; for hazards and checkpoints. */
  playerPosition(): { x: number; z: number };
  /**
   * Returns the player to an authored safe point at once (Firepeak FP-D10: falling into lava
   * returns the child to the last safe checkpoint). Changes no progress and emits nothing.
   * GE-D4: collision-checked. A blocked spot falls back to the nearest clear spot close by.
   */
  teleportPlayer(x: number, z: number, yaw: number): void;
  /** Runs `callback` once per frame with the frame's delta in seconds. Returns an unsubscribe. */
  onFrame(callback: (deltaSeconds: number) => void): () => void;
  /** The runtime's monotonic clock, in milliseconds. */
  now(): number;
  /**
   * Moves the child to `placement`, if they could stand there: inside the
   * region's bounds and clear of every collider as it is *now*. Returns
   * `false` and moves nothing otherwise. A region decides *where* and *whether*
   * (rooms, locks); the runtime only decides whether the spot is standable.
   */
  placeChild(placement: ChildPlacement): boolean;
  /** Where the child is and which way they face. */
  childPlacement(): Required<ChildPlacement>;
  /**
   * `prefers-reduced-motion`: purely decorative movement must hold still, and
   * anything that carried meaning by moving needs a still equivalent. State
   * changes that are the child's own feedback (a plate seating) are not
   * decoration and stay.
   */
  readonly reducedMotion: boolean;
}

/** One NPC's mixer and the clips its asset authors. */
export interface NpcAnimation {
  mixer: AnimationMixer;
  clips: readonly AnimationClip[];
  idle?: AnimationClip;
}

export interface WorldExtensionMount {
  /** Releases everything the extension created. Called once, on engine dispose. */
  dispose?(): void;
  /** Handed to the extension's React half via `LocationEngine.extensionApi`. */
  api?: unknown;
}

export interface WorldExtension {
  id: string;
  /**
   * Every asset id this extension may load for a binding with `config`
   * (engine Phase 10). The manifest validator checks them against the asset
   * catalogue and the usage index counts them, exactly as it does the
   * manifest's own `assetId`s. Omit it for an extension that loads nothing.
   * Must not throw: an unreadable config declares nothing, and `mount` is
   * where that is reported.
   */
  assetIds?(config: { readonly [key: string]: JsonValue }): readonly string[];
  mount(context: WorldExtensionContext): WorldExtensionMount | void;
}

export interface Registry<T extends { id: string }> {
  get(id: string): T | undefined;
  ids(): readonly string[];
}

/** Builds an id-keyed registry, refusing two entries with the same id. */
export function createRegistry<T extends { id: string }>(
  entries: readonly T[],
  what: string,
): Registry<T> {
  const byId = new Map<string, T>();
  for (const entry of entries) {
    if (byId.has(entry.id)) {
      throw new Error(`Two ${what} claim id "${entry.id}"`);
    }
    byId.set(entry.id, entry);
  }
  return {
    get: (id) => byId.get(id),
    ids: () => [...byId.keys()],
  };
}

export type WorldExtensionRegistry = Registry<WorldExtension>;

export function createWorldExtensionRegistry(
  extensions: readonly WorldExtension[],
): WorldExtensionRegistry {
  return createRegistry(extensions, 'world extensions');
}
