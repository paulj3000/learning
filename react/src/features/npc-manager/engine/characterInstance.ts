import type { AnimationClip, Material, Object3D, Texture } from 'three';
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

export interface CharacterInstanceOptions {
  model: LoadedNpcModel;
  animationMap: Partial<Record<AnimationState, string>>;
  reducedMotion: () => boolean;
  onFinished?: (state: AnimationState) => void;
  /** Socket map from the rig spec. A socket with no entry, or whose node is missing, is refused. */
  sockets?: Partial<Record<SocketId, SocketSpec>>;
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
  let disposed = false;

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
      dropItem(socket);
      if (spec.position) item.object.position.set(...spec.position);
      if (spec.rotation) item.object.rotation.set(...spec.rotation);
      if (spec.scale) item.object.scale.set(...spec.scale);
      node.add(item.object);
      wornItems.set(socket, item);
      return true;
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
      for (const copy of copies.values()) copy.dispose();
      copies.clear();
      model.release?.();
    },
  };
}
