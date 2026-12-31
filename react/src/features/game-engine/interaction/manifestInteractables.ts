import type { InteractableSpec, InteractionType } from '@lai/game-engine/interaction';
import type { ThreeLocationManifest } from '../../island-map/three/runtime/locationManifest';
import { focusPrompt } from '../../island-map/three/runtime/manifestBindings';

/**
 * OIE-05 (observation only): the manifest's own interactions, described as OIE interactables.
 *
 * The scene's existing focus path (`focusPrompt`, `ThreeLocationWorldView`, `WorldHud`) stays the
 * only thing a child sees and presses. This module only says what the registry would hold for the
 * same manifest, with the same label and the same action word, so the registry can be fed and its
 * focus events compared with the scene's without a second prompt. It reads the manifest and
 * nothing else: no world state, no progress, no AI.
 *
 * Known difference, by design: the scene focuses the entity aimed at (a raycast through the
 * reticle); the registry focuses the nearest one within `focusRadius`. Labels and verbs match;
 * which one is focused at a given moment may not, and an overlay that replaced the HUD prompt
 * would have to settle that first (deferred).
 */

/** Metres within which an entity is a candidate; the same reach the scene's NPC and prop use. */
export const MANIFEST_FOCUS_RADIUS = 2.5;

function spec(
  manifest: ThreeLocationManifest,
  entityId: string,
  type: InteractionType,
  position: { x: number; z: number },
): InteractableSpec | null {
  const prompt = focusPrompt(manifest, entityId);
  if (!prompt) return null;
  return {
    id: entityId,
    type,
    position: { x: position.x, y: 0, z: position.z },
    focusRadius: MANIFEST_FOCUS_RADIUS,
    verb: prompt.action,
    label: prompt.label,
  };
}

export function manifestInteractableSpecs(manifest: ThreeLocationManifest): InteractableSpec[] {
  const specs: InteractableSpec[] = [];
  for (const npc of manifest.npcs) {
    const s = spec(manifest, npc.entityId, 'NPC_OBJECT', npc.position);
    if (s) specs.push(s);
  }
  for (const prop of manifest.props) {
    const s = spec(manifest, prop.entityId, 'GENERIC', prop.position);
    if (s) specs.push(s);
  }
  for (const collectible of manifest.collectibles) {
    const s = spec(manifest, collectible.entityId, 'COLLECTIBLE', collectible.position);
    if (s) specs.push(s);
  }
  return specs;
}
