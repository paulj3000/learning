import type { WorldInteractionContext } from '../../../worldObjects';
import type { ThreeLocationManifest } from '../locationManifest';

/**
 * LAI-ADV-LIFECYCLE-01c test helpers: world states for mounting a location in tests.
 */

/** A world state holding exactly these world-change keys, and nothing else. */
export function worldWith(worldChangeKeys: readonly string[]): WorldInteractionContext {
  return { worldChangeKeys, ownedItemIds: [], discoveryIds: [] };
}

/** A first visit: no world changes, items or discoveries. */
export const NO_PROGRESS: WorldInteractionContext = worldWith([]);

/**
 * Every world-change key `manifest` mentions: the world as far along as it can be, with every
 * route it can open open.
 *
 * Found by walking the manifest, not by naming fields: any string under a key ending in
 * `ChangeKey` (`changeKey`, `completedChangeKey`, `forgeChangeKey`, `storyToldChangeKey`, ...) and
 * any string array under a key ending in `ChangeKeys` (`worldChangeKeys`). A new field gating a
 * route is picked up as long as its name follows that convention.
 */
export function everyWorldChangeKey(manifest: ThreeLocationManifest): WorldInteractionContext {
  const keys = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value === null || typeof value !== 'object') return;
    for (const [field, child] of Object.entries(value)) {
      if (/changekey$/i.test(field) && typeof child === 'string') keys.add(child);
      else if (/changekeys$/i.test(field) && Array.isArray(child)) {
        for (const key of child) if (typeof key === 'string') keys.add(key);
      } else visit(child);
    }
  };
  visit(manifest);
  return worldWith([...keys].sort());
}
