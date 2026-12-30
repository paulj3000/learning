import type { PlatformingSpec } from '../island-map/three/platforms/platformSpec';
import { pickupLook } from './pickupLook';
import type { RegionCheckpoint } from '../discovery/checkpoints';
import type { JsonObject, JsonValue } from '../../api/parse';
import {
  LOCATION_MANIFEST_SCHEMA_VERSION,
  type BoundsSpec,
  type ColliderSpec,
  type EnvironmentSpec,
  type LightingSpec,
  type LightSpec,
  type LocationCopy,
  type NpcPlacementSpec,
  type PlaceholderSize,
  type PropSpec,
  type ScenerySpec,
  type ThreeLocationManifest,
} from '../island-map/three/runtime/locationManifest';
import { readAtmosphere } from '../island-map/three/runtime/visual/atmosphere';
import type { WorldInteraction } from '../island-map/worldObjects';
import {
  parseEffects,
  REGION_PLAY_EXTENSION_ID,
  STAND_IN_SHAPES,
  type RegionPlayChestConfig,
  type RegionPlayConfig,
  type RegionPlayDrawnConfig,
  type RegionPlayInteractionConfig,
  type StandInShape,
} from './regionPlayConfig';
import { ENGINE_BRIDGE_EXTENSION_ID } from '../game-engine/bridge/engineBridge';
import { readRegionLayout, RegionLayoutError, type RegionLayout } from './regionLayout';
import type { RegionSceneModel, SceneEntity } from './sceneModel';

// The extension id and config types live in `regionPlayConfig.ts`, which the Three.js scene
// imports; this module reads API types, which the engine must not reach (LAI-0203).
export {
  REGION_PLAY_EXTENSION_ID,
  type RegionPlayChestConfig,
  type RegionPlayConfig,
  type RegionPlayInteractionConfig,
};

/**
 * Turns a server-published region (`RegionSceneModel`, TR-6) into the
 * `ThreeLocationManifest` the existing engine runs (TR-7, decision TR-D15).
 * Pure: the repository validates the result with `validateLocationManifest`
 * before anything renders, exactly as it does a source manifest.
 *
 * How each kind of entity maps, using only the existing asset contract
 * (ADR-030: ids from the bundled catalogue, never URLs):
 *
 * - **NPC with a model**: an `NpcPlacementSpec`, so the runtime's own
 *   approach, focus, and animation apply.
 * - **NPC without a model**: a prop with no `assetId`, which the
 *   `region-play` extension fills with a placeholder figure (the contract's
 *   "absent means an extension draws this one"). Still talks.
 * - **Chest**: always a prop with no `assetId`; the extension draws it from
 *   the child's server state, the catalogue model when there is one and a
 *   built chest when there is not or it fails to load. Its look comes from
 *   Django, never from the interaction.
 * - **Object** (scenery, props, collectibles from admin): non-interactive
 *   scenery in TR-7. With a model, a `MODEL`; without, a `BOX` of the
 *   admin's placeholder size.
 *
 * - **Adventure launch object** (ADR-041: a sign, door or other placement with
 *   launch points): an interactive prop with its model, or a placeholder box
 *   reached from the "Things to do here" list when it has none.
 *
 * Every NPC, chest and launch object gets one interaction the extension
 * claims, so interacting reaches the play API through the extension and
 * never the generic Amplify panels.
 */

export const DEFAULT_GROUND_ASSET_ID = 'ground-tile';
const DEFAULT_BOUNDS: BoundsSpec = { halfExtentX: 18, halfExtentZ: 18, wallThickness: 1 };
const DEFAULT_BACKGROUND = 0x9fd8f0;
const NPC_PLACEHOLDER_COLOR = 0x2f8f4e;
const BOX_PLACEHOLDER_COLOR = 0x9a8a78;
const CHECKPOINT_TRIGGER_HALF_SIZE = 1.5;

export const DEFAULT_REGION_COPY = {
  loading: 'Getting this part of the island ready.',
  instructions: 'Look around and walk up to things to see what you can do.',
  altNavLabel: 'Go back to the harbor',
} as const;

/**
 * Action prompt verbs (TR-12). Every server-published region runs with
 * `interactionAssist`, so a chest says "Open" and Pip says "Talk" whether or
 * not the child is aiming exactly at them. Child-facing and localizable.
 */
export const REGION_ACTIONS = {
  talk: 'Talk',
  open: 'Open',
  look: 'Look',
  // TR-14
  read: 'Read',
  pickUp: 'Pick up',
  touch: 'Touch',
} as const;

export interface BuiltRegion {
  manifest: ThreeLocationManifest;
  /** The region's checkpoints for the World State catalogue (`publishRegionCheckpoints`). */
  checkpoints: RegionCheckpoint[];
}

export class RegionBuildError extends Error {
  readonly path: string;
  constructor(path: string, detail: string) {
    super(`${path}: ${detail}`);
    this.name = 'RegionBuildError';
    this.path = path;
  }
}

export interface BuildOptions {
  worldSlug: string;
  /** The clips an asset authors, so an NPC only loops `Idle` where it exists. */
  assetClips?: (assetId: string) => readonly string[];
}

/** Server checkpoint ids are per region; the catalogue's are global, so they are namespaced. */
export function checkpointId(regionId: string, serverCheckpointId: string): string {
  return `${regionId}:${serverCheckpointId}`;
}

export function buildRegionManifest(model: RegionSceneModel, options: BuildOptions): BuiltRegion {
  if (!model.spawn) throw new RegionBuildError('spawn', 'the region has no spawn point');
  const regionId = model.regionId;
  const spawn: RegionCheckpoint = {
    id: checkpointId(regionId, model.spawn.checkpointId),
    regionId,
    label: model.spawn.label,
    x: model.spawn.x,
    z: model.spawn.z,
    yaw: model.spawn.yaw,
  };
  // WSE G2 (ADR-087): the Area's other authored checkpoints, after the default spawn, which stays
  // first so it is still the region's entry (`entryCheckpoint`).
  const others: RegionCheckpoint[] = (model.checkpoints ?? [])
    .filter((point) => point.checkpointId !== model.spawn?.checkpointId)
    .map((point) => ({
      id: checkpointId(regionId, point.checkpointId),
      regionId,
      label: point.label,
      x: point.x,
      z: point.z,
      yaw: point.yaw,
    }));
  const checkpoints = [spawn, ...others];

  const bounds = readBounds(model.scene.bounds);
  let layout: RegionLayout;
  try {
    layout = readRegionLayout(model.scene.layout);
  } catch (error) {
    if (error instanceof RegionLayoutError) throw new RegionBuildError(error.path, error.detail);
    throw error;
  }
  const npcs: NpcPlacementSpec[] = [];
  const props: PropSpec[] = [];
  // The admin's layout (TR-13) lies on the grass the region always gets.
  const scenery: ScenerySpec[] = [
    ground(regionId, bounds, model.scene.groundAssetId),
    ...layout.scenery,
  ];
  const interactions: WorldInteraction[] = [];
  const rawEffects = isObject(model.scene.effects) ? model.scene.effects : undefined;
  const effects = parseEffects(rawEffects);
  const deliverable = (assetId: string) =>
    model.deliverableAssetIds === null || model.deliverableAssetIds.has(assetId);
  const config: RegionPlayConfig = {
    chests: [],
    figures: [],
    interactions: [],
    drawn: [],
    puzzles: model.puzzles.map((puzzle) => ({
      puzzleId: puzzle.puzzleId,
      kind: puzzle.kind,
      entityIds: [...puzzle.entityIds],
      solved: puzzle.solved,
    })),
    effects: {
      ...effects,
      backdrop:
        effects.backdrop && effects.backdrop.assetId && !deliverable(effects.backdrop.assetId)
          ? { ...effects.backdrop, assetId: null }
          : effects.backdrop,
    },
    changeKeys: [...model.worldChangeKeys],
    // TR-PALM-05: a placeholder asks for its model only when the server's catalog lists one
    // that can be delivered now; otherwise (no catalog, nothing published) it stays the
    // primitive, with no request, no warning, and no asset id the validator cannot know.
    procedural: layout.procedural.map((entry) => {
      if (
        entry.assetId === undefined ||
        (model.deliverableAssetIds !== null && model.deliverableAssetIds.has(entry.assetId))
      ) {
        return entry;
      }
      const { assetId: _undeliverable, ...primitive } = entry;
      return primitive;
    }),
    // TR-ENV-06: a prop is drawn only when the catalog says its model can be delivered; until
    // then the bundled barrels and logs it replaces stay, and its colliders are never added.
    props: layout.props.filter(
      (prop) => model.deliverableAssetIds !== null && model.deliverableAssetIds.has(prop.assetId),
    ),
    propReplaces: layout.propReplaces,
    // ENV-2: the same rule for vegetation; nothing stands in for it, so undeliverable means absent.
    vegetation: layout.vegetation.filter(
      (plant) => model.deliverableAssetIds !== null && model.deliverableAssetIds.has(plant.assetId),
    ),
    pickups: [],
    // ER-07: identical pickups (a course's doubloons) as instanced batches, when the scene asks.
    ...(model.scene.instancedPickups === true ? { instancedPickups: true } : {}),
    runes: [],
    // TR-17: what the quest's completion opens, and whether this child has already earned it.
    ...(layout.unlock
      ? {
          unlock: {
            ...layout.unlock,
            unlocked: model.worldChangeKeys.has(layout.unlock.changeKey),
          },
        }
      : {}),
    ...(layout.ambience ? { ambience: layout.ambience } : {}),
  };
  const standIns = readStandIns(rawEffects);
  const puzzleEntities = new Set(model.puzzles.flatMap((puzzle) => puzzle.entityIds));
  const returnEntities = new Set(effects.returns.map((entry) => entry.entityId));

  /** An entity the extension draws: a stand-in now, the model once it can be delivered. */
  const drawnEntity = (entity: SceneEntity, interactionId?: string, action?: string): void => {
    const standIn = standIns.get(entity.entityId);
    props.push(drawnProp(entity, interactionId, action));
    config.drawn.push({
      entityId: entity.entityId,
      shape: standIn?.shape ?? 'BOX',
      color: standIn?.color ?? BOX_PLACEHOLDER_COLOR,
      assetId: entity.assetId && deliverable(entity.assetId) ? entity.assetId : null,
      scale: entity.scale,
      size: { ...entity.placeholder },
      ...(standIn?.shownWhenChangeKey ? { shownWhenChangeKey: standIn.shownWhenChangeKey } : {}),
      ...(standIn?.hiddenWhenChangeKey ? { hiddenWhenChangeKey: standIn.hiddenWhenChangeKey } : {}),
    });
  };

  for (const entity of model.entities) {
    if (entity.role === 'npc') {
      const interactionId = `${regionId}:talk:${entity.entityId}`;
      const npcId = entity.npcId ?? entity.entityId;
      if (entity.assetId && deliverable(entity.assetId)) {
        const clips = options.assetClips?.(entity.assetId) ?? [];
        npcs.push({
          entityId: entity.entityId,
          npcId,
          assetId: entity.assetId,
          position: { x: entity.position.x, z: entity.position.z },
          yaw: entity.rotationY,
          label: entity.label,
          action: REGION_ACTIONS.talk,
          ...(clips.includes('Idle') ? { idleClip: 'Idle' } : {}),
          placeholderColor: NPC_PLACEHOLDER_COLOR,
          ...placeholderSize(entity, entity.scale),
          interactionId,
        });
      } else {
        props.push(drawnProp(entity, interactionId, REGION_ACTIONS.talk));
        config.figures.push({ entityId: entity.entityId, height: entity.placeholder.height });
      }
      interactions.push({
        id: interactionId,
        type: 'NPC',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'TALK_TO', npcId },
      });
      config.interactions.push({ interactionId, kind: 'npc', entityId: entity.entityId, npcId });
    } else if (entity.role === 'chest') {
      const interactionId = `${regionId}:chest:${entity.entityId}`;
      // A puzzle's pedestal is read, not opened (TR-14); a spyglass is looked through (TR-20).
      const action =
        entity.presentation === 'PUZZLE'
          ? REGION_ACTIONS.read
          : entity.presentation === 'REPLAY'
            ? REGION_ACTIONS.look
            : REGION_ACTIONS.open;
      props.push(drawnProp(entity, interactionId, action));
      interactions.push({
        id: interactionId,
        type: 'OBJECT',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'SHOW_MESSAGE', message: entity.label },
      });
      config.chests.push({
        entityId: entity.entityId,
        assetId: entity.assetId,
        openClip: entity.openClip ?? null,
        isOpen: entity.isOpen === true,
        scale: entity.scale,
        placeholder: { ...entity.placeholder },
        ...(entity.presentation && entity.presentation !== 'CHEST'
          ? { presentation: entity.presentation }
          : {}),
        ...(entity.lockReason ? { lockReason: entity.lockReason } : {}),
      });
      config.interactions.push({
        interactionId,
        kind: 'chest',
        entityId: entity.entityId,
        npcId: null,
      });
    } else if (puzzleEntities.has(entity.entityId) || returnEntities.has(entity.entityId)) {
      // ADR-047 F: a puzzle object (or the safe way back). The extension draws it and the
      // play API decides what using it means; nothing here grades or moves anything.
      const kind = puzzleEntities.has(entity.entityId) ? 'puzzle' : 'return';
      const interactionId = `${regionId}:${kind}:${entity.entityId}`;
      drawnEntity(
        entity,
        interactionId,
        kind === 'puzzle' ? REGION_ACTIONS.touch : REGION_ACTIONS.look,
      );
      interactions.push({
        id: interactionId,
        type: 'OBJECT',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'SHOW_MESSAGE', message: entity.label },
      });
      config.interactions.push({ interactionId, kind, entityId: entity.entityId, npcId: null });
    } else if (entity.pickup) {
      // TR-14: a collectible picked up through the play API. Once picked up it is not drawn
      // again; until then the extension draws it: its model when the catalog can deliver one,
      // else a primitive that looks like what it is (a feather, a shell, a key: `pickupLook`).
      if (entity.collected) continue;
      const interactionId = `${regionId}:pickup:${entity.entityId}`;
      props.push(drawnProp(entity, interactionId, REGION_ACTIONS.pickUp));
      interactions.push({
        id: interactionId,
        type: 'OBJECT',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'SHOW_MESSAGE', message: entity.label },
      });
      config.pickups?.push({
        entityId: entity.entityId,
        ...(entity.assetId && deliverable(entity.assetId) ? { assetId: entity.assetId } : {}),
        look: pickupLook(entity),
      });
      config.interactions.push({
        interactionId,
        kind: 'pickup',
        entityId: entity.entityId,
        npcId: null,
      });
    } else if (entity.puzzleAnswer) {
      // TR-14: a rune stone the child touches to answer a puzzle; the extension draws it.
      const interactionId = `${regionId}:rune:${entity.entityId}`;
      props.push(drawnProp(entity, interactionId, REGION_ACTIONS.touch));
      interactions.push({
        id: interactionId,
        type: 'OBJECT',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'SHOW_MESSAGE', message: entity.label },
      });
      config.runes?.push({ entityId: entity.entityId, ...entity.puzzleAnswer });
      config.interactions.push({
        interactionId,
        kind: 'rune',
        entityId: entity.entityId,
        npcId: null,
      });
    } else if (entity.launchesAdventure) {
      // ADR-041: an object that starts one of this Place's Adventures. With a model it is an
      // interactive prop; without one it stays a placeholder box and is reached from the
      // "Things to do here" list, so it never needs a model that is not available.
      const interactionId = `${regionId}:launch:${entity.entityId}`;
      if (entity.assetId) {
        props.push({
          ...drawnProp(entity, interactionId, REGION_ACTIONS.look),
          assetId: entity.assetId,
          ...placeholderSize(entity, entity.scale),
        });
      } else {
        scenery.push(objectScenery(entity));
      }
      interactions.push({
        id: interactionId,
        type: 'OBJECT',
        trigger: 'TAP',
        title: entity.label,
        targetId: entity.entityId,
        action: { kind: 'SHOW_MESSAGE', message: entity.label },
      });
      config.interactions.push({
        interactionId,
        kind: 'launch',
        entityId: entity.entityId,
        npcId: null,
      });
    } else if (
      standIns.has(entity.entityId) ||
      (entity.assetId !== null && !deliverable(entity.assetId))
    ) {
      // A model that is not published yet: a shaped stand-in, never the loud missing-model box.
      drawnEntity(entity);
    } else {
      scenery.push(objectScenery(entity));
    }
  }

  const atmosphere = readAtmosphere(model.scene.atmosphere);
  const lights = [...layout.lights, ...readLights(rawEffects?.lights)];
  const manifest: ThreeLocationManifest = {
    schemaVersion: LOCATION_MANIFEST_SCHEMA_VERSION,
    regionId,
    locationSlug: model.locationSlug,
    worldSlug: options.worldSlug,
    title: model.title,
    version: model.version,
    bounds,
    environment: readEnvironment(model.scene.environment),
    checkpoints: {
      ids: checkpoints.map((point) => point.id),
      triggerHalfSize: CHECKPOINT_TRIGGER_HALF_SIZE,
    },
    colliders: [...layout.colliders, ...readColliders(model.scene.colliders)],
    buildings: [],
    scenery,
    npcs,
    props,
    collectibles: [],
    // LAI-JMP-03: a course's section zones travel with its platforming block.
    zones: [
      ...layout.zones,
      ...(isObject(model.scene.platforming) && Array.isArray(model.scene.platforming.zones)
        ? (model.scene.platforming.zones as unknown as ThreeLocationManifest['zones'])
        : []),
    ],
    ...(lights.length > 0 ? { lights } : {}),
    ...(atmosphere ? { atmosphere } : {}),
    // LAI-ENV-06: atmosphere effects (motes, optionally with an Asset Library particle image).
    ...(layout.effects.length > 0 ? { effects: layout.effects } : {}),
    ambient: layout.ambient,
    interactions,
    adventureBindings: [],
    interactionAssist: true,
    // GitHub #221: guidance toward the next activity, when the Area's content opts in.
    ...(isObject(model.scene.guidance) && model.scene.guidance.nextActivity === true
      ? { guidance: { nextActivity: true } }
      : {}),
    // LAI-JMP-01: jumping is on with the defaults; Django may tune or disable it per region
    // through `scene.movement` (validated with the rest of the manifest).
    ...(isObject(model.scene.movement)
      ? { movement: model.scene.movement as unknown as ThreeLocationManifest['movement'] }
      : {}),
    // LAI-JMP-02 / LAI-JMP-04: platforms are seed-authored layout (`scene.platforming`, ADR-033);
    // staff tuning from the 3D Area's content revision (`scene.platformTuning`) is merged over
    // them. Validated with the rest of the manifest.
    ...(isObject(model.scene.platforming)
      ? {
          platforming: {
            ...(model.scene.platforming as unknown as PlatformingSpec),
            ...(isObject(model.scene.platformTuning)
              ? { tuning: model.scene.platformTuning as unknown as PlatformingSpec['tuning'] }
              : {}),
          },
        }
      : {}),
    // TR2 ER-06: per-setting variants (Relaxed, Standard, Challenge) the child's platforming
    // setting selects (`manifestForSetting`); validated with the manifest. Present even as `{}`,
    // it gives `gameplay.targets` the setting's commit dwell.
    ...(isObject(model.scene.platformingBySetting)
      ? {
          platformingBySetting: model.scene
            .platformingBySetting as unknown as ThreeLocationManifest['platformingBySetting'],
        }
      : {}),
    // LAI-JMP-01a: camera and avatar, the same way (`scene.player`, validated with the manifest).
    ...(isObject(model.scene.player)
      ? { player: model.scene.player as unknown as ThreeLocationManifest['player'] }
      : {}),
    extensions: [
      { extensionId: REGION_PLAY_EXTENSION_ID, config: config as unknown as JsonObject },
      // GE-070 / GE-065: Game Engine Core capabilities for this Area, as seed-authored scene data
      // (`scene.engineBridge`, checked on publish and validated in full by the bridge).
      ...(isObject(model.scene.engineBridge)
        ? [
            {
              extensionId: ENGINE_BRIDGE_EXTENSION_ID,
              // GE-068: the same staff tuning the live platforms take reaches engine platforms.
              config:
                isObject(model.scene.platformTuning) &&
                model.scene.engineBridge.platformTuning === undefined
                  ? { ...model.scene.engineBridge, platformTuning: model.scene.platformTuning }
                  : model.scene.engineBridge,
            },
          ]
        : []),
    ],
    copy: readCopy(model.scene.copy),
  };
  return { manifest, checkpoints };
}

function drawnProp(entity: SceneEntity, interactionId?: string, action?: string): PropSpec {
  return {
    entityId: entity.entityId,
    position: { x: entity.position.x, z: entity.position.z },
    ...(entity.position.elevation ? { elevation: entity.position.elevation } : {}),
    rotationY: entity.rotationY,
    label: entity.label,
    ...(action ? { action } : {}),
    ...(interactionId ? { interactionId } : {}),
  };
}

/**
 * The admin's placeholder size times `scale`, as the stand-in drawn if the
 * model fails to load (TR-7a). Left out when a side is not positive, so the
 * runtime's default size is used rather than the region failing validation.
 */
function placeholderSize(
  entity: SceneEntity,
  scale: number,
): { placeholderSize: PlaceholderSize } | Record<string, never> {
  const { width, height, depth } = entity.placeholder;
  if (![width, height, depth].every((side) => Number.isFinite(side) && side > 0)) return {};
  return {
    placeholderSize: { width: width * scale, height: height * scale, depth: depth * scale },
  };
}

function objectScenery(entity: SceneEntity): ScenerySpec {
  const { x, z, elevation } = entity.position;
  if (entity.assetId) {
    return {
      kind: 'MODEL',
      id: entity.entityId,
      assetId: entity.assetId,
      position: { x, y: elevation, z },
      rotation: { x: 0, y: entity.rotationY, z: 0 },
      scale: { x: entity.scale, y: entity.scale, z: entity.scale },
      // The model's own `scale` is applied to its stand-in too, so the size stays unscaled here.
      ...placeholderSize(entity, 1),
    };
  }
  const halfWidth = (entity.placeholder.width * entity.scale) / 2;
  const halfDepth = (entity.placeholder.depth * entity.scale) / 2;
  return {
    kind: 'BOX',
    id: entity.entityId,
    color: BOX_PLACEHOLDER_COLOR,
    area: {
      id: `${entity.entityId}:area`,
      minX: x - halfWidth,
      maxX: x + halfWidth,
      minZ: z - halfDepth,
      maxZ: z + halfDepth,
    },
    minY: elevation,
    maxY: elevation + entity.placeholder.height * entity.scale,
  };
}

function ground(
  regionId: string,
  bounds: BoundsSpec,
  groundAssetId: JsonValue | undefined,
): ScenerySpec {
  return {
    kind: 'TILED_GROUND',
    id: `${regionId}:ground`,
    assetId:
      typeof groundAssetId === 'string' && groundAssetId ? groundAssetId : DEFAULT_GROUND_ASSET_ID,
    area: {
      id: `${regionId}:ground:area`,
      minX: -bounds.halfExtentX,
      maxX: bounds.halfExtentX,
      minZ: -bounds.halfExtentZ,
      maxZ: bounds.halfExtentZ,
    },
    tileSize: 4,
    coverage: 'COVER',
  };
}

function isObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveNumber(value: JsonValue | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function readBounds(value: JsonValue | undefined): BoundsSpec {
  if (!isObject(value)) return { ...DEFAULT_BOUNDS };
  return {
    halfExtentX: positiveNumber(value.halfExtentX, DEFAULT_BOUNDS.halfExtentX),
    halfExtentZ: positiveNumber(value.halfExtentZ, DEFAULT_BOUNDS.halfExtentZ),
    wallThickness: positiveNumber(value.wallThickness, DEFAULT_BOUNDS.wallThickness),
  };
}

function readEnvironment(value: JsonValue | undefined): EnvironmentSpec {
  const background =
    isObject(value) &&
    typeof value.backgroundColor === 'number' &&
    Number.isInteger(value.backgroundColor)
      ? value.backgroundColor
      : DEFAULT_BACKGROUND;
  const lighting = readLighting(isObject(value) ? value.lighting : undefined);
  // LAI-ENV-06 (E-7): an Asset Library sky; a malformed id is dropped (the colour stays).
  const sky =
    isObject(value) &&
    typeof value.skyAssetId === 'string' &&
    /^[-a-zA-Z0-9_]{1,100}$/.test(value.skyAssetId)
      ? value.skyAssetId
      : undefined;
  return {
    backgroundColor: background,
    ...(lighting ? { lighting } : {}),
    ...(sky ? { skyAssetId: sky } : {}),
  };
}

/**
 * `environment.lighting`: colours must be 24-bit integers and intensities are clamped to 0..4;
 * anything else is dropped field by field, so absent or unreadable means today's lighting.
 */
function readLighting(value: JsonValue | undefined): LightingSpec | undefined {
  if (!isObject(value)) return undefined;
  const colour = (raw: JsonValue | undefined) =>
    typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 0xffffff
      ? raw
      : undefined;
  const intensity = (raw: JsonValue | undefined) =>
    typeof raw === 'number' && Number.isFinite(raw) ? Math.min(4, Math.max(0, raw)) : undefined;
  const lighting: LightingSpec = {};
  const ambientColor = colour(value.ambientColor);
  const sunColor = colour(value.sunColor);
  const ambientIntensity = intensity(value.ambientIntensity);
  const sunIntensity = intensity(value.sunIntensity);
  if (ambientColor !== undefined) lighting.ambientColor = ambientColor;
  if (sunColor !== undefined) lighting.sunColor = sunColor;
  if (ambientIntensity !== undefined) lighting.ambientIntensity = ambientIntensity;
  if (sunIntensity !== undefined) lighting.sunIntensity = sunIntensity;
  return Object.keys(lighting).length > 0 ? lighting : undefined;
}

function text(value: JsonValue | undefined, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function readCopy(value: JsonValue | undefined): LocationCopy {
  const copy = isObject(value) ? value : {};
  // A legacy `copy.calmStop` (the retired play-time stop) is ignored: nothing stops a child.
  return {
    loading: text(copy.loading, DEFAULT_REGION_COPY.loading),
    instructions: text(copy.instructions, DEFAULT_REGION_COPY.instructions),
    altNav: {
      label: text(copy.altNavLabel, DEFAULT_REGION_COPY.altNavLabel),
      to: altNavTarget(copy.altNavRegionId),
    },
  };
}

const REGION_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Where the "go back" link leads (#194). A scene may name the region the child came from
 * (`copy.altNavRegionId`, Crocodile Creek names Treasure Cove); the link then opens that region's
 * 3D Area. Anything else, and every scene without it (Treasure Cove itself), keeps the harbor.
 */
function altNavTarget(value: JsonValue | undefined): string {
  return typeof value === 'string' && REGION_ID_PATTERN.test(value) ? `explore/${value}` : '';
}

function finiteOrUndefined(value: JsonValue | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Seed-authored colliders (`scene.colliders`); an extension may remove one by id. */
function readColliders(value: JsonValue | undefined): ColliderSpec[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    if (!isObject(raw) || typeof raw.id !== 'string') return [];
    const [minX, maxX, minZ, maxZ] = [raw.minX, raw.maxX, raw.minZ, raw.maxZ];
    if (![minX, maxX, minZ, maxZ].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return [];
    }
    // Optional heights and the jump flag (LAI-JMP-01). A non-finite height is dropped, so a
    // malformed value falls back to today's full-height wall; `jumpable` needs both heights
    // (the validator insists), and Django colliders carry no `requirements`, so they are never gates.
    const minY = finiteOrUndefined(raw.minY);
    const maxY = finiteOrUndefined(raw.maxY);
    return [
      {
        rect: {
          id: raw.id,
          minX: minX as number,
          maxX: maxX as number,
          minZ: minZ as number,
          maxZ: maxZ as number,
        },
        ...(minY !== undefined ? { minY } : {}),
        ...(maxY !== undefined ? { maxY } : {}),
        ...(raw.jumpable === true && minY !== undefined && maxY !== undefined
          ? { jumpable: true }
          : {}),
      },
    ];
  });
}

/** Seed-authored point lights (`scene.effects.lights`): lava glow, crystal glow. */
function readLights(value: JsonValue | undefined): LightSpec[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    if (!isObject(raw) || typeof raw.id !== 'string') return [];
    const { x, y, z, color, intensity, distance } = raw;
    const numbers = [x, y, z, color, intensity];
    if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n))) return [];
    return [
      {
        id: raw.id,
        kind: 'POINT' as const,
        position: { x: x as number, y: y as number, z: z as number },
        color: color as number,
        intensity: intensity as number,
        ...(typeof distance === 'number' && distance >= 0 ? { distance } : {}),
      },
    ];
  });
}

interface StandInEntry {
  shape: StandInShape;
  color: number;
  shownWhenChangeKey?: string;
  hiddenWhenChangeKey?: string;
}

function readStandIns(effects: JsonObject | undefined): Map<string, StandInEntry> {
  const out = new Map<string, StandInEntry>();
  const raw = effects?.standIns;
  if (!Array.isArray(raw)) return out;
  for (const entry of raw) {
    if (!isObject(entry) || typeof entry.entityId !== 'string') continue;
    const shape = STAND_IN_SHAPES.find((candidate) => candidate === entry.shape) ?? 'BOX';
    const color = typeof entry.color === 'number' ? entry.color : BOX_PLACEHOLDER_COLOR;
    out.set(entry.entityId, {
      shape,
      color,
      shownWhenChangeKey:
        typeof entry.shownWhenChangeKey === 'string' ? entry.shownWhenChangeKey : undefined,
      hiddenWhenChangeKey:
        typeof entry.hiddenWhenChangeKey === 'string' ? entry.hiddenWhenChangeKey : undefined,
    });
  }
  return out;
}

export type { RegionPlayDrawnConfig };
