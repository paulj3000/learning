import { resolveArrival, type Arrival, type ReturnAnchor } from '@lai/game-engine/navigation';
import { ALL_CHECKPOINTS, type RegionCheckpoint } from '../../../discovery/checkpoints';
import type { ThreeLocationManifest } from './locationManifest';
import { HUB_REGION_ID } from './manifests';
import { navigateTarget } from './portals';

/**
 * NAV-ENGINE-04b: arriving in a 3D scene through a portal.
 *
 * A portal from one 3D scene to another carries `?from=<regionId>` (`withArrivalFrom`). The
 * arriving scene finds its own exits back to that scene (`returnAnchors`) and the child arrives
 * at the authored checkpoint nearest them (`resolveArrival` in `@lai/game-engine/navigation`):
 * walking back out of the Writing Room puts the child in the Great Library beside its door,
 * not at the castle entrance.
 *
 * The parameter is a region id, never a position, and it is checked: an unknown or malformed
 * value is ignored. It stays in the address until the arrival checkpoint is saved, so a refresh
 * in the middle of the transition arrives at the same checkpoint.
 */

/** Where an interaction is in the scene: its zone's centre, else its prop or NPC. */
function interactionPoint(manifest: ThreeLocationManifest, interactionId: string) {
  const zone = manifest.zones.find((candidate) => candidate.rect.id === interactionId);
  if (zone) {
    return {
      x: (zone.rect.minX + zone.rect.maxX) / 2,
      z: (zone.rect.minZ + zone.rect.maxZ) / 2,
    };
  }
  const prop = manifest.props.find((candidate) => candidate.interactionId === interactionId);
  if (prop) return { x: prop.position.x, z: prop.position.z };
  const npc = manifest.npcs.find((candidate) => candidate.interactionId === interactionId);
  return npc ? { x: npc.position.x, z: npc.position.z } : undefined;
}

/**
 * The points in `manifest` whose NAVIGATE leads back to `fromRegionId`: an Area portal to it, or
 * the standard harbor exit when the child came from the harbor.
 */
export function returnAnchors(
  manifest: ThreeLocationManifest,
  fromRegionId: string,
): ReturnAnchor[] {
  const anchors: ReturnAnchor[] = [];
  for (const interaction of manifest.interactions) {
    if (interaction.action.kind !== 'NAVIGATE') continue;
    const target = navigateTarget(interaction.action.to);
    const leadsBack =
      (target?.kind === 'area' && target.regionId === fromRegionId) ||
      (target?.kind === 'standard-exit' &&
        target.exit === 'harbor' &&
        fromRegionId === HUB_REGION_ID);
    if (!leadsBack) continue;
    const point = interactionPoint(manifest, interaction.id);
    if (point) anchors.push(point);
  }
  return anchors;
}

/** Where the child arrives in `manifest`'s scene (portal arrival, else saved, else first). */
export function arrivalCheckpoint(
  manifest: ThreeLocationManifest,
  fromRegionId: string | undefined,
  lastCheckpointId: string | undefined,
): Arrival<RegionCheckpoint> {
  const anchors = fromRegionId ? returnAnchors(manifest, fromRegionId) : [];
  return resolveArrival(manifest.regionId, ALL_CHECKPOINTS, anchors, lastCheckpointId);
}
