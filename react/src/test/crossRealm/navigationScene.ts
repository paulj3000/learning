/**
 * LAI-14: turns any shipped `ThreeLocationManifest` (source or server-built) into a scene for the
 * engine's navigation graph validator (`@lai/game-engine/navigation`, NAV-ENGINE-01). The checks
 * are the validator's; this file only adapts data, so nothing here re-implements walkability.
 *
 * Over the NAV-ENGINE-01 source-manifest adapter it adds what server realms carry outside the
 * manifest's static geometry, so a reachability verdict does not ignore it:
 * - engine-bridge platforms (`gameplay.platforms`), a path only when static and always present;
 * - engine-bridge hazards (`gameplay.hazards`: Pirate's Leap pools, Creek water, Heart lava) as
 *   walk hazards, dropped in the progressed state when a signal switches them off;
 * - region-play lava (`scene.effects.lava`, Firepeak Volcano), minus its safe parts once their
 *   change key exists; `visualOnly` lava is never a hazard;
 * - region-play openings (`scene.effects.openings`): the collider is gone once its key exists;
 * - the region-play quest unlock (`unlock.openColliders`): gone in the progressed state;
 * - in the progressed state a still platform a signal switches on is a path, one it switches
 *   off is gone (moving, spinning, bouncing and vanishing ones never are);
 * - engine-bridge checkpoints and region-play effect checkpoints, checked for walkable ground.
 */
import type {
  NavigationGraphPoint,
  NavigationGraphScene,
  WalkabilityInput,
  WalkHazard,
  WalkPlatform,
} from '@lai/game-engine/navigation';
import type { AgeBandValue } from '../../features/child-profile/constants';
import { ALL_CHECKPOINTS, resolveSpawnCheckpoint } from '../../features/discovery/checkpoints';
import { ENGINE_BRIDGE_EXTENSION_ID } from '../../features/game-engine/bridge/engineBridge';
import type { WorldInteractionContext } from '../../features/island-map/worldObjects';
import type { ThreeLocationManifest } from '../../features/island-map/three/runtime/locationManifest';
import { manifestForBand } from '../../features/island-map/three/runtime/manifestForBand';
import { manifestWalkability } from '../../features/island-map/three/runtime/manifestWalkability';
import { applyTuning } from '../../features/island-map/three/platforms/platformSpec';
import { NO_WORLD_STATE } from '../../features/island-map/three/runtime/sceneLayout';
import {
  NO_EFFECTS,
  REGION_PLAY_EXTENSION_ID,
  tryParseRegionPlayConfig,
  type Rect,
  type RegionPlayConfig,
  type RegionPlayEffects,
} from '../../features/region-play/regionPlayConfig';

const PRESENT_TYPES = new Set(['WORLD_CHANGE_PRESENT', 'ITEM_OWNED', 'DISCOVERY_PRESENT']);

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function records(value: unknown): Json[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

// ------------------------------------------------------------------ what a realm carries

interface BridgeData {
  checkpoints: NavigationGraphPoint[];
  platforms: (WalkPlatform & { switched?: 'appears' | 'vanishes' })[];
  hazards: (WalkHazard & { offWhenSignal?: string })[];
}

function bridgeOf(manifest: ThreeLocationManifest): BridgeData {
  const extension = manifest.extensions.find(
    (entry) => entry.extensionId === ENGINE_BRIDGE_EXTENSION_ID,
  );
  const config: unknown = extension?.config;
  const capabilities = isRecord(config) ? records(config.capabilities) : [];
  const configOf = (id: string): Json =>
    (capabilities.find((capability) => capability.id === id && isRecord(capability.config))
      ?.config as Json | undefined) ?? {};
  const checkpoints = records(configOf('gameplay.checkpoints').checkpoints).flatMap((entry) => {
    const position = isRecord(entry.position) ? entry.position : {};
    const x = num(position.x);
    const z = num(position.z);
    return typeof entry.id === 'string' && x !== undefined && z !== undefined
      ? [{ id: `bridge:${entry.id}`, x, z }]
      : [];
  });
  const hazards = records(configOf('gameplay.hazards').hazards).flatMap((entry) => {
    const rect = isRecord(entry.rect) ? entry.rect : {};
    const [minX, maxX, minZ, maxZ] = [rect.minX, rect.maxX, rect.minZ, rect.maxZ].map(num);
    if (minX === undefined || maxX === undefined || minZ === undefined || maxZ === undefined) {
      return [];
    }
    const belowY = num(entry.belowY);
    const off = entry.inactiveWhenSignalId;
    return [
      {
        ...(typeof entry.id === 'string' ? { id: `bridge:${entry.id}` } : {}),
        minX,
        maxX,
        minZ,
        maxZ,
        ...(belowY !== undefined ? { belowY } : {}),
        ...(typeof off === 'string' ? { offWhenSignal: off } : {}),
      },
    ];
  });
  // Engine platforms (`gameplay.platforms`): only a static, always-present one is a path, the
  // same rule `walkPlatformsOf` applies to live platforms (`isFixedPlatform`).
  const platforms = records(configOf('gameplay.platforms').platforms).flatMap((entry) => {
    const position = isRecord(entry.position) ? entry.position : {};
    const size = isRecord(entry.size) ? entry.size : {};
    const [x, y, z, w, h, d] = [position.x, position.y, position.z, size.x, size.y, size.z].map(
      num,
    );
    if ([x, y, z, w, h, d].some((value) => value === undefined)) return [];
    const still = ['moving', 'spinDegreesPerSecond', 'falling', 'bounceHeight'].every(
      (key) => entry[key] === undefined,
    );
    const switched =
      entry.inactiveWhenSignalId !== undefined
        ? ('vanishes' as const)
        : entry.appearSignalId !== undefined
          ? ('appears' as const)
          : undefined;
    const fixed = still && switched === undefined;
    return [
      {
        ...(typeof entry.id === 'string' ? { id: `bridge:${entry.id}` } : {}),
        ...(still && switched ? { switched } : {}),
        min: { x: x! - w! / 2, y: y!, z: z! - d! / 2 },
        max: { x: x! + w! / 2, y: y! + h!, z: z! + d! / 2 },
        fixed,
      },
    ];
  });
  return { checkpoints, platforms, hazards };
}

function regionPlayOf(manifest: ThreeLocationManifest): RegionPlayConfig | null {
  const extension = manifest.extensions.find(
    (entry) => entry.extensionId === REGION_PLAY_EXTENSION_ID,
  );
  if (!extension || !isRecord(extension.config)) return null;
  return tryParseRegionPlayConfig(extension.config);
}

function effectsOf(manifest: ThreeLocationManifest): RegionPlayEffects {
  return regionPlayOf(manifest)?.effects ?? NO_EFFECTS;
}

/** `rect` minus `cut`, as up to four disjoint rects. */
function subtract(rect: Rect, cut: Rect): Rect[] {
  const minX = Math.max(rect.minX, cut.minX);
  const maxX = Math.min(rect.maxX, cut.maxX);
  const minZ = Math.max(rect.minZ, cut.minZ);
  const maxZ = Math.min(rect.maxZ, cut.maxZ);
  if (minX >= maxX || minZ >= maxZ) return [rect];
  const parts: Rect[] = [];
  if (rect.minZ < minZ) parts.push({ ...rect, maxZ: minZ });
  if (maxZ < rect.maxZ) parts.push({ ...rect, minZ: maxZ });
  if (rect.minX < minX) parts.push({ minX: rect.minX, maxX: minX, minZ, maxZ });
  if (maxX < rect.maxX) parts.push({ minX: maxX, maxX: rect.maxX, minZ, maxZ });
  return parts;
}

function lavaHazards(effects: RegionPlayEffects, keys: ReadonlySet<string>): WalkHazard[] {
  return effects.lava.flatMap((band) => {
    if (band.visualOnly) return [];
    let parts: Rect[] = [band];
    for (const safe of band.safe) {
      if (keys.has(safe.whenChangeKey)) parts = parts.flatMap((part) => subtract(part, safe));
    }
    return parts.map((part, index) => ({
      id: `lava:${band.id}:${index}`,
      minX: part.minX,
      maxX: part.maxX,
      minZ: part.minZ,
      maxZ: part.maxZ,
    }));
  });
}

// ------------------------------------------------------------------------- world states

/**
 * The world state with every gate open: every key the manifest asks to be present, plus every
 * key the region-play effects wait on. `signals` is every signal an engine hazard is switched
 * off by (the progressed state assumes the child has thrown the switch).
 */
function progressedState(
  manifest: ThreeLocationManifest,
  effects: RegionPlayEffects,
): WorldInteractionContext {
  const worldChangeKeys = new Set<string>();
  const ownedItemIds = new Set<string>();
  const discoveryIds = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!isRecord(value)) return;
    if (typeof value.type === 'string' && PRESENT_TYPES.has(value.type)) {
      if (typeof value.changeKey === 'string') worldChangeKeys.add(value.changeKey);
      if (typeof value.itemId === 'string') ownedItemIds.add(value.itemId);
      if (typeof value.discoveryId === 'string') discoveryIds.add(value.discoveryId);
    }
    Object.values(value).forEach(visit);
  };
  visit(manifest);
  for (const opening of effects.openings) worldChangeKeys.add(opening.whenChangeKey);
  for (const band of effects.lava)
    for (const safe of band.safe) worldChangeKeys.add(safe.whenChangeKey);
  for (const checkpoint of effects.checkpoints) {
    if (checkpoint.whenChangeKey) worldChangeKeys.add(checkpoint.whenChangeKey);
  }
  return {
    worldChangeKeys: [...worldChangeKeys],
    ownedItemIds: [...ownedItemIds],
    discoveryIds: [...discoveryIds],
  };
}

function stateInput(
  manifest: ThreeLocationManifest,
  context: WorldInteractionContext,
  progressed: boolean,
): WalkabilityInput {
  const effects = effectsOf(manifest);
  const bridge = bridgeOf(manifest);
  const keys = new Set(context.worldChangeKeys);
  const base = manifestWalkability(manifest, context);
  const opened = new Set(
    effects.openings.filter((o) => keys.has(o.whenChangeKey)).map((o) => o.colliderId),
  );
  // The region's quest unlock (Treasure Cove's gate and channel gap) opens once it is earned.
  const unlock = regionPlayOf(manifest)?.unlock;
  if (unlock && (progressed || unlock.unlocked))
    unlock.openColliders.forEach((id) => opened.add(id));
  const colliders = base.colliders.filter((c) => c.id === undefined || !opened.has(c.id));
  const hazards: WalkHazard[] = [
    ...(base.hazards ?? []),
    ...bridge.hazards
      .filter((hazard) => !(progressed && hazard.offWhenSignal))
      .map(({ offWhenSignal: _off, ...hazard }) => hazard),
    ...lavaHazards(effects, keys),
  ];
  // A step option can be a place the child stands; expose every zone as a target (NAV-ENGINE-01).
  const ids = new Set((base.targets ?? []).map((target) => target.id));
  const zones = manifest.zones
    .filter((zone) => !ids.has(zone.rect.id))
    .map((zone) => ({ id: zone.rect.id, rect: zone.rect }));
  // Progressed: a still platform a signal switches on is a path, one it switches off is gone.
  // Moving, spinning, bouncing and vanishing platforms stay non-paths (flat-ground validator).
  const switchedOn = new Set(
    progressed && manifest.platforming
      ? applyTuning(manifest.platforming)
          .filter((p) => !p.motion && !p.spin && !p.bounce && !p.vanish && p.activation)
          .map((p) => p.id)
      : [],
  );
  const live = (base.platforms ?? []).map((p) =>
    p.id !== undefined && switchedOn.has(p.id) ? { ...p, fixed: true } : p,
  );
  const engine = bridge.platforms.flatMap(({ switched, ...p }) => {
    if (!progressed || switched === undefined) return [p];
    return switched === 'appears' ? [{ ...p, fixed: true }] : [];
  });
  const platforms = [...live, ...engine];
  return { ...base, colliders, platforms, hazards, targets: [...(base.targets ?? []), ...zones] };
}

// ------------------------------------------------------------------------------- scenes

function checkpointsOf(manifest: ThreeLocationManifest, spawnId: string): NavigationGraphPoint[] {
  const region = manifest.checkpoints.ids.flatMap((id) => {
    if (id === spawnId) return [];
    const checkpoint = ALL_CHECKPOINTS.find((candidate) => candidate.id === id);
    return checkpoint ? [{ id, x: checkpoint.x, z: checkpoint.z }] : [];
  });
  const course = (manifest.platforming?.checkpoints ?? []).map((checkpoint) => ({
    id: `course:${checkpoint.id}`,
    x: checkpoint.x,
    z: checkpoint.z,
  }));
  // Effect checkpoints with a key open only after progress; they are checked in the start
  // geometry like the rest (a checkpoint inside a still-solid gate is still a defect).
  const effects = effectsOf(manifest).checkpoints.map((checkpoint) => ({
    id: `effects:${checkpoint.id}`,
    x: checkpoint.x,
    z: checkpoint.z,
  }));
  return [...region, ...course, ...bridgeOf(manifest).checkpoints, ...effects];
}

export interface CrossRealmSceneOptions {
  /** Scene id for reports; defaults to the region id (plus `@<band>`). */
  id?: string;
  /** Apply the band's platforming variant (`manifestForBand`). */
  band?: AgeBandValue;
}

/**
 * The validator scene for one manifest. The region's checkpoints must be in the World State
 * catalogue (`publishRegionCheckpoints` for a server realm) so the spawn resolves.
 */
export function crossRealmScene(
  base: ThreeLocationManifest,
  options: CrossRealmSceneOptions = {},
): NavigationGraphScene {
  const manifest = options.band ? manifestForBand(base, options.band) : base;
  const spawn = resolveSpawnCheckpoint(manifest.regionId, undefined);
  const hidden = new Set(manifest.hiddenInteractionIds ?? []);
  const effects = effectsOf(manifest);
  return {
    id: options.id ?? (options.band ? `${manifest.regionId}@${options.band}` : manifest.regionId),
    states: [
      { label: 'start', input: stateInput(manifest, NO_WORLD_STATE, false) },
      {
        label: 'progressed',
        input: stateInput(manifest, progressedState(manifest, effects), true),
      },
    ],
    spawn: { id: spawn.id, x: spawn.x, z: spawn.z },
    checkpoints: checkpointsOf(manifest, spawn.id),
    requiredInteractionIds: manifest.interactions
      .map((interaction) => interaction.id)
      .filter((id) => !hidden.has(id)),
    requiredSteps: manifest.adventureBindings.map((binding) => ({
      id: `${binding.templateSlug}:${binding.stepId}:${binding.optionId}`,
      targetId: binding.entityId,
    })),
    jumpingEnabled: manifest.movement?.jump?.enabled !== false,
    links: [],
  };
}
