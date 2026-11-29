import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, Mesh, Object3D } from 'three';

/**
 * Many identical pickups drawn instanced (Treasure Rush 2.0 ER-07).
 *
 * Pickups that share a look or a model (a course's doubloons) are one batch: one `InstancedMesh`
 * per mesh in the template, so 20 or 60 doubloons cost the same few draw calls as one. Opt-in
 * (`instancedPickups` in the region-play config); the default path, one holder per pickup, is
 * unchanged.
 *
 * Presentation only. The pickup radius, the claim and the focus all stay with the runtime and the
 * entity roots, which are never touched here. A taken pickup is hidden by writing a zero-scale
 * matrix into its slot (no rebuild, no reallocation) and skipped by `tick`; `setHidden(id, false)`
 * shows it again. Instances hover and turn together, as the per-pickup holders do.
 *
 * Geometry is cloned with the template mesh's own transform baked in and owned here; materials
 * are the template's (shared) and are never disposed here.
 */

export interface PickupPlacement {
  id: string;
  /** World position of the pickup's holder origin. */
  position: { x: number; y: number; z: number };
}

export interface InstancedPickups {
  root: Group;
  /** Replaces what a batch draws (a model that has loaded); slots and hidden state are kept. */
  setTemplate(batchKey: string, template: Object3D): void;
  /** Hides (or shows) one pickup. False for an unknown id. */
  setHidden(id: string, hidden: boolean): boolean;
  isHidden(id: string): boolean;
  /** `still`: hold hover and turn (reduced motion). */
  tick(deltaSeconds: number, still: boolean): void;
  /** Number of `InstancedMesh` objects, which is the draw-call cost of the pickups. */
  drawCallCount(): number;
  dispose(): void;
}

interface Batch {
  ids: string[];
  base: Vector3[];
  meshes: InstancedMesh[];
  geometries: BufferGeometry[];
}

const HOVER_AMPLITUDE = 0.08;
const HOVER_RATE = 2.4;
const TURN_RATE = 1.6;

const ZERO = new Matrix4().makeScale(0, 0, 0);

export function mountInstancedPickups(
  name: string,
  batches: ReadonlyMap<string, { template: Object3D; placements: readonly PickupPlacement[] }>,
): InstancedPickups {
  const root = new Group();
  root.name = name;
  const state = new Map<string, Batch>();
  const slotOf = new Map<string, { batch: Batch; index: number }>();
  const hidden = new Set<string>();
  let clock = 0;
  let turn = 0;
  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const at = new Vector3();
  const one = new Vector3(1, 1, 1);

  const build = (batch: Batch, template: Object3D) => {
    for (const mesh of batch.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    for (const geometry of batch.geometries) geometry.dispose();
    batch.meshes = [];
    batch.geometries = [];
    // Bake each mesh's transform relative to the template root.
    const holder = template.clone(false);
    holder.add(template);
    holder.updateMatrixWorld(true);
    template.traverse((object) => {
      const source = object as Mesh;
      if (!source.isMesh) return;
      const geometry = source.geometry.clone().applyMatrix4(source.matrixWorld);
      batch.geometries.push(geometry);
      const material = (
        Array.isArray(source.material) ? source.material[0] : source.material
      ) as Material;
      const mesh = new InstancedMesh(geometry, material, batch.ids.length);
      mesh.name = `${name}:${source.name || 'part'}`;
      // One draw call whatever the course layout; skip per-batch bounds upkeep as they bob.
      mesh.frustumCulled = false;
      batch.meshes.push(mesh);
      root.add(mesh);
    });
    template.removeFromParent();
  };

  const write = (batch: Batch) => {
    batch.ids.forEach((id, index) => {
      if (hidden.has(id)) {
        for (const mesh of batch.meshes) mesh.setMatrixAt(index, ZERO);
        return;
      }
      const base = batch.base[index]!;
      at.set(base.x, base.y + Math.sin(clock * HOVER_RATE) * HOVER_AMPLITUDE, base.z);
      quaternion.setFromAxisAngle(up, turn);
      matrix.compose(at, quaternion, one);
      for (const mesh of batch.meshes) mesh.setMatrixAt(index, matrix);
    });
    for (const mesh of batch.meshes) mesh.instanceMatrix.needsUpdate = true;
  };

  for (const [key, { template, placements }] of batches) {
    const batch: Batch = {
      ids: placements.map((p) => p.id),
      base: placements.map((p) => new Vector3(p.position.x, p.position.y, p.position.z)),
      meshes: [],
      geometries: [],
    };
    batch.ids.forEach((id, index) => slotOf.set(id, { batch, index }));
    state.set(key, batch);
    build(batch, template);
    write(batch);
  }

  return {
    root,
    setTemplate(batchKey, template) {
      const batch = state.get(batchKey);
      if (!batch) return;
      build(batch, template);
      write(batch);
    },
    setHidden(id, value) {
      const slot = slotOf.get(id);
      if (!slot) return false;
      if (value) hidden.add(id);
      else hidden.delete(id);
      write(slot.batch);
      return true;
    },
    isHidden: (id) => hidden.has(id),
    tick(delta, still) {
      if (still) return;
      clock += delta;
      turn += delta * TURN_RATE;
      for (const batch of state.values()) write(batch);
    },
    drawCallCount() {
      let count = 0;
      for (const batch of state.values()) count += batch.meshes.length;
      return count;
    },
    dispose() {
      for (const batch of state.values()) {
        for (const mesh of batch.meshes) mesh.dispose();
        for (const geometry of batch.geometries) geometry.dispose();
      }
      root.removeFromParent();
      state.clear();
      slotOf.clear();
    },
  };
}
