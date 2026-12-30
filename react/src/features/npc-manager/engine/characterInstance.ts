import {
  Skeleton,
  type AnimationClip,
  type Material,
  type Object3D,
  type SkinnedMesh,
  type Texture,
} from 'three';
import { createNpcAnimator, type NpcAnimator } from '../animation/npcAnimator';
import type { AnimationState } from '../contracts/vocabulary';
import type { LoadedNpcModel } from './createNpcRuntime';

/**
 * One character on screen (CAE-02, cae.v0 sections 4 to 6): a loaded model clone, its animator,
 * its own copies of any material it changes, and what it wears. Pure Three.js, no React.
 *
 * It extends the NPC animator, loader and cache; it does not replace them. The model comes from
 * `NpcModelLoader` (`cloneAssetScene`: own skeleton, geometry, materials and textures shared with
 * the cached source), so this object adds exactly three things the clone does not give:
 *
 * - **Material isolation.** Changing a colour, a map or a flag on a named material first clones
 *   that material once for this instance (every mesh that used it points at the copy). Another
 *   instance, the cached source and the next visit never see the change. The copies are the only
 *   materials this instance disposes. A texture the caller sets belongs to the caller.
 * - **Attachments.** A worn item goes under the node of a canonical socket (`head back hand_left
 *   hand_right feet`), one item per socket, with the socket's offset from the rig spec.
 * - **One disposal.** `dispose()` is idempotent: it stops the mixer, detaches and disposes the
 *   items, disposes the material copies, then releases the model (cloned skeletons, cache lease).
 *
 * Appearance is cosmetic: nothing here reads or changes movement, scoring or difficulty.
 */

export const SOCKET_IDS = ['head', 'back', 'hand_left', 'hand_right', 'feet'] as const;
export type SocketId = (typeof SOCKET_IDS)[number];

/** A socket: the node it sits under and an optional local offset (the rig spec's socket map). */
export interface SocketSpec {
  node: string;
  position?: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  scale?: readonly [number, number, number];
}

export interface WornItem {
  /** Semantic id (`hat.captain`), for the caller's bookkeeping. */
  id: string;
  object: Object3D;
  /** Called once when the item comes off or the character is disposed. */
  dispose?: () => void;
}

/** Appearance slots (cae.v0 section 6). Skinned parts use the first group; the rest are worn. */
export const SKINNED_PART_SLOTS = ['hair', 'face', 'top', 'pants', 'shoes'] as const;
export type SkinnedPartSlot = (typeof SKINNED_PART_SLOTS)[number];

/** Provisional budgets (cae.v0 N5, advisory until measured): parts a character may carry. */
export const MAX_PARTS_PER_CHARACTER = 12;

/**
 * A modular skinned part: its meshes are bound to this character's own bones by joint name, so it
 * deforms with the shared skeleton. `object` is the part's own clone (the instance parents it and
 * rebinds it); `dispose` releases what the caller loaded it from.
 */
export interface SkinnedPart {
  id: string;
  object: Object3D;
  dispose?: () => void;
}

export type PartResult =
  { ok: true } | { ok: false; reason: 'disposed' | 'budget' | 'no_skin' | 'joint_missing' };

export interface CharacterInstanceOptions {
  model: LoadedNpcModel;
  animationMap: Partial<Record<AnimationState, string>>;
  reducedMotion: () => boolean;
  onFinished?: (state: AnimationState) => void;
  /** Socket map from the rig spec. A socket with no entry, or whose node is missing, is refused. */
  sockets?: Partial<Record<SocketId, SocketSpec>>;
  /** Parts plus worn items allowed. Default `MAX_PARTS_PER_CHARACTER` (cae.v0 N5). */
  maxParts?: number;
}

export type MaterialEdit = (material: Material) => void;

export interface CharacterInstance {
  readonly root: Object3D;
  readonly animator: NpcAnimator;
  readonly clips: readonly AnimationClip[];
  /** Names of the materials on this model, for validation against the rig's material roles. */
  materialNames(): string[];
  /**
   * Edits the named material on a private copy (made on first edit). False when no material has
   * that name. Never touches the shared original.
   */
  editMaterial(name: string, edit: MaterialEdit): boolean;
  /** Sets `color` on the named material copy. False when it has no colour. */
  setColor(name: string, hex: number): boolean;
  /** Sets the base map of the named material copy; `null` clears it. The caller owns the texture. */
  setMap(name: string, texture: Texture | null): boolean;
  /** How many material copies this instance owns (for leak tests and budgets). */
  ownedMaterialCount(): number;
  /** Puts an item on a socket, replacing what it held. False when the socket is not on this rig. */
  wear(socket: SocketId, item: WornItem): boolean;
  /** Takes the item off a socket (and disposes it). Returns its id, or undefined. */
  remove(socket: SocketId): string | undefined;
  worn(): Partial<Record<SocketId, string>>;
  /**
   * Puts a skinned part in a slot (one per slot; replacing disposes the old one). The part is
   * refused, and nothing changes, when it has no skinned mesh, a bone it needs is not on this
   * rig, or the character is at its part budget.
   */
  setPart(slot: SkinnedPartSlot, part: SkinnedPart): PartResult;
  clearPart(slot: SkinnedPartSlot): string | undefined;
  parts(): Partial<Record<SkinnedPartSlot, string>>;
  update(deltaSeconds: number): void;
  dispose(): void;
}

type Colored = Material & { color?: { setHex(hex: number): unknown } };
type Mapped = Material & { map?: Texture | null; needsUpdate?: boolean };

export function createCharacterInstance(options: CharacterInstanceOptions): CharacterInstance {
  const { model } = options;
  const root = model.scene;
  const animator = createNpcAnimator({
    root,
    clips: model.animations,
    animationMap: options.animationMap,
    reducedMotion: options.reducedMotion,
    onFinished: options.onFinished,
  });

  /** original material to this instance's copy. */
  const copies = new Map<Material, Material>();
  const wornItems = new Map<SocketId, WornItem>();
  const maxParts = options.maxParts ?? MAX_PARTS_PER_CHARACTER;
  const partItems = new Map<SkinnedPartSlot, { part: SkinnedPart; skeletons: Skeleton[] }>();
  let disposed = false;

  function skinnedMeshes(object: Object3D): SkinnedMesh[] {
    const found: SkinnedMesh[] = [];
    object.traverse((node) => {
      if ((node as { isSkinnedMesh?: boolean }).isSkinnedMesh) found.push(node as SkinnedMesh);
    });
    return found;
  }

  /** Binds each skinned mesh of a part to this rig's bones by name. Null when a bone is missing. */
  function bindToRig(object: Object3D): Skeleton[] | null {
    const meshes = skinnedMeshes(object);
    if (meshes.length === 0) return null;
    const planned: { mesh: SkinnedMesh; skeleton: Skeleton }[] = [];
    for (const mesh of meshes) {
      const bones = [];
      for (const bone of mesh.skeleton.bones) {
        const own = root.getObjectByName(bone.name);
        if (!own || !(own as { isBone?: boolean }).isBone) return null;
        bones.push(own as (typeof mesh.skeleton.bones)[number]);
      }
      planned.push({ mesh, skeleton: new Skeleton(bones, mesh.skeleton.boneInverses) });
    }
    // Only now, with every bone found, is the part changed.
    for (const { mesh, skeleton } of planned) mesh.bind(skeleton, mesh.bindMatrix);
    return planned.map(({ skeleton }) => skeleton);
  }

  function dropPart(slot: SkinnedPartSlot): string | undefined {
    const held = partItems.get(slot);
    if (!held) return undefined;
    held.part.object.parent?.remove(held.part.object);
    for (const skeleton of held.skeletons) skeleton.dispose();
    partItems.delete(slot);
    held.part.dispose?.();
    return held.part.id;
  }

  function meshMaterials(): { mesh: { material: Material | Material[] }; material: Material }[] {
    const found: { mesh: { material: Material | Material[] }; material: Material }[] = [];
    root.traverse((node) => {
      const mesh = node as unknown as { isMesh?: boolean; material?: Material | Material[] };
      if (!mesh.isMesh || !mesh.material) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list)
        found.push({ mesh: mesh as { material: Material | Material[] }, material });
    });
    return found;
  }

  function privateCopy(original: Material): Material {
    const known = copies.get(original);
    if (known) return known;
    const copy = original.clone();
    copies.set(original, copy);
    root.traverse((node) => {
      const mesh = node as unknown as { isMesh?: boolean; material?: Material | Material[] };
      if (!mesh.isMesh || !mesh.material) return;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => (m === original ? copy : m))
        : mesh.material === original
          ? copy
          : mesh.material;
    });
    return copy;
  }

  function editMaterial(name: string, edit: MaterialEdit): boolean {
    if (disposed) return false;
    const targets = new Set<Material>();
    for (const { material } of meshMaterials()) {
      if (material.name === name) targets.add(material);
    }
    if (targets.size === 0) return false;
    for (const original of targets) {
      // A material already replaced by a copy is found by its copy's name, which is the same.
      const own = [...copies.values()].includes(original) ? original : privateCopy(original);
      edit(own);
      own.needsUpdate = true;
    }
    return true;
  }

  function dropItem(socket: SocketId): string | undefined {
    const item = wornItems.get(socket);
    if (!item) return undefined;
    item.object.parent?.remove(item.object);
    wornItems.delete(socket);
    item.dispose?.();
    return item.id;
  }

  return {
    root,
    animator,
    clips: model.animations,
    materialNames() {
      return [...new Set(meshMaterials().map(({ material }) => material.name))];
    },
    editMaterial,
    setColor(name, hex) {
      let had = false;
      const ok = editMaterial(name, (material) => {
        const coloured = material as Colored;
        if (coloured.color) {
          coloured.color.setHex(hex);
          had = true;
        }
      });
      return ok && had;
    },
    setMap(name, texture) {
      let had = false;
      const ok = editMaterial(name, (material) => {
        if ('map' in material) {
          (material as Mapped).map = texture;
          had = true;
        }
      });
      return ok && had;
    },
    ownedMaterialCount: () => copies.size,
    wear(socket, item) {
      if (disposed) return false;
      const spec = options.sockets?.[socket];
      const node = spec ? root.getObjectByName(spec.node) : undefined;
      if (!spec || !node) return false;
      if (!wornItems.has(socket) && partItems.size + wornItems.size >= maxParts) return false;
      dropItem(socket);
      if (spec.position) item.object.position.set(...spec.position);
      if (spec.rotation) item.object.rotation.set(...spec.rotation);
      if (spec.scale) item.object.scale.set(...spec.scale);
      node.add(item.object);
      wornItems.set(socket, item);
      return true;
    },
    setPart(slot, part) {
      if (disposed) return { ok: false, reason: 'disposed' };
      const replacing = partItems.has(slot);
      if (!replacing && partItems.size + wornItems.size >= maxParts)
        return { ok: false, reason: 'budget' };
      if (skinnedMeshes(part.object).length === 0) return { ok: false, reason: 'no_skin' };
      const skeletons = bindToRig(part.object);
      if (!skeletons) return { ok: false, reason: 'joint_missing' };
      dropPart(slot);
      root.add(part.object);
      partItems.set(slot, { part, skeletons });
      return { ok: true };
    },
    clearPart: (slot) => (disposed ? undefined : dropPart(slot)),
    parts() {
      const out: Partial<Record<SkinnedPartSlot, string>> = {};
      for (const [slot, held] of partItems) out[slot] = held.part.id;
      return out;
    },
    remove: (socket) => (disposed ? undefined : dropItem(socket)),
    worn() {
      const out: Partial<Record<SocketId, string>> = {};
      for (const [socket, item] of wornItems) out[socket] = item.id;
      return out;
    },
    update(deltaSeconds) {
      if (!disposed) animator.update(deltaSeconds);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      animator.dispose();
      for (const socket of [...wornItems.keys()]) dropItem(socket);
      for (const slot of [...partItems.keys()]) dropPart(slot);
      for (const copy of copies.values()) copy.dispose();
      copies.clear();
      model.release?.();
    },
  };
}
