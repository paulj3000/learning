/**
 * NAV-ENGINE-03b: where each objective subject stands, read from content the scenes already
 * author (02d rule 2), never from a hand-kept table and never from the AI Engine.
 *
 * - Source-controlled scenes (`SOURCE_LOCATION_MANIFESTS`): NPC placements (`npc:`), the
 *   scene's interactions (`TALK_TO` gives `npc:`, `DISCOVER` gives `discovery:`,
 *   `START_ADVENTURE` gives `adventure:`, and `world-change:` for each world change that
 *   adventure records), and collectibles that record a world change (`world-change:`). An interaction on an entity or scenery item the scene holds names it; one
 *   on a walk-in zone names the scene only (`entityId` null), since the guide marks entities.
 * - Places (`place:`): the graph node whose id is that Place, else the first node filed under it,
 *   with no entity (the Place itself is the objective).
 * - Django Areas: a region bootstrap's NPCs and launch points, for the Area the child is in.
 *
 * Items (`item:`) and Django-authored world changes have no authored placement yet, so they give
 * no location: guidance stays quiet (rule 4). Pure: no React, no router, no API call.
 */
import {
  createPlacementIndex,
  nodeForRegion,
  type ObjectivePlacement,
  type ObjectivePlacementIndex,
  type ObjectiveSubjectId,
  type WorldGraph,
} from '@lai/game-engine/navigation';
import type { RegionBootstrap } from '../../../api/play/types';
import { getAdventureTemplate } from '../../adventures/content';
import type { ThreeLocationManifest } from '../../island-map/three/runtime/locationManifest';
import { SOURCE_LOCATION_MANIFESTS } from '../../island-map/three/runtime/manifests';
import { worldGraph } from './worldGraph';

/** The world changes an adventure records on its way, in step order, once each. */
function recordedChangeKeys(templateSlug: string): string[] {
  const template = getAdventureTemplate(templateSlug);
  if (!template) return [];
  const keys = template.steps
    .map((step) => step.presentation)
    .filter((presentation) => presentation.kind === 'world-change')
    .map((presentation) => presentation.payload.changeKey);
  return [...new Set(keys)];
}

function row(
  subject: ObjectiveSubjectId,
  destinationId: string,
  entityId: string | null,
): ObjectivePlacement {
  return { subject, destinationId, entityId };
}

/** The entities and scenery a scene actually holds: a placement naming any other entity is left out. */
function heldEntities(manifest: ThreeLocationManifest): Set<string> {
  return new Set([
    ...manifest.npcs.map((npc) => npc.entityId),
    ...manifest.props.map((prop) => prop.entityId),
    ...manifest.collectibles.map((item) => item.entityId),
    // The guide marks a scenery item by id too (`engine.guide.setTarget`, #234).
    ...manifest.scenery.map((item) => item.id),
  ]);
}

export function manifestPlacements(
  graph: WorldGraph,
  manifests: readonly ThreeLocationManifest[],
): ObjectivePlacement[] {
  const rows: ObjectivePlacement[] = [];
  for (const manifest of manifests) {
    const node = nodeForRegion(graph, manifest.regionId);
    if (!node) continue;
    const held = heldEntities(manifest);
    for (const npc of manifest.npcs) rows.push(row(`npc:${npc.npcId}`, node.id, npc.entityId));
    for (const interaction of manifest.interactions) {
      // A walk-in spot (an APPROACH or ENTER zone) is not an entity the guide can mark: the
      // subject is still known to be in this scene, so the row names the scene with no entity.
      // Outside it, guidance offers the way in; inside, the words (the Hint) do the rest.
      const entityId = held.has(interaction.targetId) ? interaction.targetId : null;
      const action = interaction.action;
      if (action.kind === 'TALK_TO') {
        rows.push(row(`npc:${action.npcId}`, node.id, entityId));
      } else if (action.kind === 'DISCOVER') {
        rows.push(row(`discovery:${action.discoveryId}`, node.id, entityId));
      } else if (action.kind === 'START_ADVENTURE') {
        rows.push(row(`adventure:${action.templateSlug}`, node.id, entityId));
        // A quest stage that completes on the world change every variant records (OD-39: a BUILD
        // on BRIDGE_REPAIRED, not a SOLVE naming one bridge adventure) still points at the spot
        // where that change is made.
        for (const changeKey of recordedChangeKeys(action.templateSlug)) {
          rows.push(row(`world-change:${changeKey}`, node.id, entityId));
        }
      }
    }
    for (const item of manifest.collectibles) {
      if (item.worldChange) {
        rows.push(row(`world-change:${item.worldChange.changeKey}`, node.id, item.entityId));
      }
    }
  }
  return rows;
}

export function placePlacements(graph: WorldGraph): ObjectivePlacement[] {
  const chosen = new Map<string, string>();
  for (const node of graph.nodes.values()) {
    if (node.placeSlug === null) continue;
    if (node.id === node.placeSlug || !chosen.has(node.placeSlug)) {
      chosen.set(node.placeSlug, node.id);
    }
  }
  return [...chosen].map(([slug, id]) => row(`place:${slug}`, id, null));
}

/** A Django Area's own placements, from the bootstrap the child's scene already read. */
export function regionBootstrapPlacements(
  graph: WorldGraph,
  bootstrap: RegionBootstrap,
): ObjectivePlacement[] {
  const node = nodeForRegion(graph, bootstrap.region.regionId);
  if (!node) return [];
  const held = new Set(bootstrap.npcs.map((npc) => npc.entityId));
  for (const object of bootstrap.objects) held.add(object.entityId);
  const rows = bootstrap.npcs.map((npc) => row(`npc:${npc.npcId}`, node.id, npc.entityId));
  for (const launch of bootstrap.launchPoints) {
    if (held.has(launch.entityId)) {
      rows.push(row(`adventure:${launch.adventure.adventureId}`, node.id, launch.entityId));
    }
  }
  return rows;
}

let cached: ObjectivePlacementIndex | null = null;

/**
 * Every placement the bundled content authors (built once: it is static). A Django Area adds its
 * own through `withRegionPlacements` while the child plays there.
 */
export function objectivePlacementIndex(): ObjectivePlacementIndex {
  cached ??= createPlacementIndex(worldGraph(), [
    ...manifestPlacements(worldGraph(), SOURCE_LOCATION_MANIFESTS),
    ...placePlacements(worldGraph()),
  ]).index;
  return cached;
}

/** The static index plus the current Area's own placements; the static rows keep their order. */
export function withRegionPlacements(bootstrap: RegionBootstrap | null): ObjectivePlacementIndex {
  if (!bootstrap) return objectivePlacementIndex();
  const graph = worldGraph();
  const statics = [...objectivePlacementIndex().values()].flat();
  return createPlacementIndex(graph, [...statics, ...regionBootstrapPlacements(graph, bootstrap)])
    .index;
}
