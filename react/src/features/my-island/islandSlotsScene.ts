import { DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three';
import type {
  WorldExtension,
  WorldExtensionContext,
} from '../island-map/three/runtime/extensionRegistry';
import { ISLAND_SLOT_HALF_SIZE, ISLAND_SLOT_SITES } from './islandLayout';
import { MY_ISLAND_SLOTS_EXTENSION_ID } from './islandSlotsExtensionId';
import { islandSlotView } from './islandSlotView';
import { islandSnapshotSource, type IslandSnapshotSource } from './islandSnapshotSource';

export { MY_ISLAND_SLOTS_EXTENSION_ID };

/**
 * MLI-06: draws each landmark site from the child's island snapshot, on top of the manifest's own
 * flat plates. Nothing here is animated, so there is nothing for reduced motion to slow and no
 * frame callback is registered. It carries no game state and decides nothing. It is registered
 * only when `VITE_LAI_MY_ISLAND_ENABLED` is on (not `false`; see config.ts).
 *
 * Disposal: the plates' own geometry and materials are disposed, listeners are removed, and a
 * model that finishes loading after the visit has ended is never added. A loaded model's own
 * geometry and textures belong to the shared asset cache and are not disposed here.
 */
export function createIslandSlotsExtension(
  source: IslandSnapshotSource,
  options: { resolvePlaceholder?: boolean } = {},
): WorldExtension {
  return {
    id: MY_ISLAND_SLOTS_EXTENSION_ID,
    mount(context: WorldExtensionContext) {
      let disposed = false;
      const root = new Group();
      root.name = 'my-island-slots';
      context.scene.add(root);

      const plateGeometry = new PlaneGeometry(
        (ISLAND_SLOT_HALF_SIZE - 0.2) * 2,
        (ISLAND_SLOT_HALF_SIZE - 0.2) * 2,
      );
      plateGeometry.rotateX(-Math.PI / 2);
      const sites = ISLAND_SLOT_SITES.map((site) => {
        const group = new Group();
        group.name = `site:${site.slotId}`;
        group.position.set(site.x, 0, site.z);
        const material = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide });
        const plate = new Mesh(plateGeometry, material);
        plate.position.y = 0.05;
        plate.visible = false;
        group.add(plate);
        root.add(group);
        return { site, group, plate, material, model: null as Object3D | null, wanted: '' };
      });

      const apply = () => {
        const snapshot = source.get();
        for (const entry of sites) {
          const view = islandSlotView(
            snapshot?.slots.find((slot) => slot.slotId === entry.site.slotId),
            entry.site.slotId,
            { quality: context.quality, resolvePlaceholder: options.resolvePlaceholder },
          );
          entry.plate.visible = view.overlayColor !== null;
          if (view.overlayColor !== null) entry.material.color.setHex(view.overlayColor);
          const wanted = view.modelAssetId ?? '';
          if (wanted === entry.wanted) continue;
          entry.wanted = wanted;
          if (entry.model) {
            entry.group.remove(entry.model);
            entry.model = null;
          }
          if (!wanted) continue;
          void context
            .loadModel(wanted)
            .then((loaded) => {
              if (disposed || entry.wanted !== wanted) return;
              entry.model = loaded.scene;
              entry.group.add(loaded.scene);
            })
            .catch(() => {
              // A model that will not load leaves the settled plate: calm, never an error.
            });
        }
      };

      apply();
      const unsubscribe = source.subscribe(apply);
      return {
        dispose() {
          disposed = true;
          unsubscribe();
          for (const entry of sites) {
            if (entry.model) entry.group.remove(entry.model);
            entry.material.dispose();
          }
          plateGeometry.dispose();
          context.scene.remove(root);
        },
      };
    },
  };
}

/**
 * The placeholder lighthouse resolves only outside a production build (`import.meta.env.PROD` is
 * true in `vite build`), so local development and QA see it and production never does.
 */
export function placeholderAllowed(env: { PROD?: boolean } | undefined): boolean {
  return env?.PROD !== true;
}

export const myIslandSlotsExtension = createIslandSlotsExtension(islandSnapshotSource, {
  resolvePlaceholder: placeholderAllowed((import.meta as { env?: { PROD?: boolean } }).env),
});
