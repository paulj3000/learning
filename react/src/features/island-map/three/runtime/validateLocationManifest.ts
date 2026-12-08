import type { WorldAction, WorldInteraction, WorldRequirement } from '../../worldObjects';
import {
  LOCATION_MANIFEST_SCHEMA_VERSION,
  SURFACE_PATTERNS,
  type ColliderSpec,
  type CollectibleSpec,
  type ExtensionBinding,
  type GroundPoint,
  type LightingSpec,
  type PlaceholderSize,
  type RectZone,
  type ThreeLocationManifest,
} from './locationManifest';
import {
  findAdventureBindingIssues,
  type AdventureBindingIssueKind,
  type BindableStep,
} from './adventureStepBindings';
import { isSignTextKey } from './signCopy';
import { validateMovementSpec } from '@lai/game-engine/movement';
import { validatePlatforming } from '../platforms/platformSpec';
import { validatePlatformingBySetting } from './manifestForSetting';
import { validatePlayerPresentation } from '@lai/game-engine/camera';

/**
 * Pure validation for `ThreeLocationManifest`
 * (`docs/engine/10_IMPLEMENTATION_PHASES.md` Phase 1). The same shape as
 * `worlds/validate.ts`: registries are passed in, never imported here, so a
 * test can hand in a tiny fixture and a future Admin publish step can hand
 * in whatever the published catalog says. `locationManifestRegistries.ts`
 * builds the source-controlled set.
 *
 * Returns every issue rather than throwing on the first, so an author sees
 * the whole list at once. An empty array means the manifest is publishable.
 */

/** The registries a manifest's references are checked against. */
export interface LocationManifestRegistries {
  /** `clips` lets an NPC/collectible `idleClip` be checked against what the asset really authors. */
  assets: readonly { id: string; clips: readonly string[] }[];
  npcIds: readonly string[];
  checkpoints: readonly { id: string; regionId: string }[];
  worldSlugs: readonly string[];
  locations: readonly { slug: string; worldSlug: string }[];
  /**
   * `steps` lets an `adventureBindings` entry be checked against the options
   * the step really declares. A registry entry without steps carries none,
   * so any binding into it is reported rather than silently skipped.
   */
  adventures: readonly { slug: string; locationSlug: string; steps?: readonly BindableStep[] }[];
  discoveryIds: readonly string[];
  /** `ItemDefinition.id`s, for `ITEM_OWNED` requirements. */
  itemIds: readonly string[];
  storySlugs: readonly string[];
  /** Ids registered in the world-extension registry. */
  extensionIds: readonly string[];
  /**
   * The asset ids an extension binding declares it loads
   * (`WorldExtension.assetIds`, engine Phase 10), checked like the
   * manifest's own. Absent means no extension declares any.
   */
  extensionAssetIds?(binding: ExtensionBinding): readonly string[];
}

export type LocationManifestIssueKind =
  | 'NOT_JSON_SERIALIZABLE'
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'INVALID_VALUE'
  | 'INVALID_RECT'
  | 'DUPLICATE_ID'
  | 'OUT_OF_BOUNDS'
  | 'UNKNOWN_WORLD'
  | 'UNKNOWN_LOCATION'
  | 'LOCATION_IN_WRONG_WORLD'
  | 'CHECKPOINT_MISMATCH'
  | 'UNKNOWN_ASSET'
  | 'UNKNOWN_CLIP'
  | 'UNKNOWN_NPC'
  | 'UNKNOWN_INTERACTION'
  | 'UNKNOWN_ZONE'
  | 'UNKNOWN_DISCOVERY'
  | 'UNKNOWN_ITEM'
  | 'UNKNOWN_ADVENTURE'
  | 'ADVENTURE_IN_WRONG_LOCATION'
  | 'UNKNOWN_STORY'
  | 'UNKNOWN_EXTENSION'
  | 'MISSING_COPY'
  /** A world change nothing can stop coming back: see `checkCollectibleWorldChange`. */
  | 'UNGATED_WORLD_CHANGE'
  /** Every `adventureBindings` problem, reported by `adventureStepBindings.ts`. */
  | AdventureBindingIssueKind;

/** One thing wrong with a manifest. Developer/author-facing; never shown to a child. */
export interface LocationManifestIssue {
  kind: LocationManifestIssueKind;
  /** A dotted path into the manifest, e.g. `npcs[0].assetId`. */
  path: string;
  detail: string;
}

/**
 * Walks `value` and reports anything `JSON.stringify` would drop or
 * mangle: functions, symbols, bigints, non-finite numbers, and any object
 * that is not a plain object or array (a `three` `Vector3`, a `Map`, a
 * React element's class instance...). `undefined` on an object property is
 * allowed, since that is how TypeScript optional fields are absent.
 */
export function findNonJsonValues(value: unknown, path = '$'): { path: string; reason: string }[] {
  if (value === null) return [];
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return [];
    case 'number':
      return Number.isFinite(value) ? [] : [{ path, reason: 'non-finite number' }];
    case 'undefined':
    case 'function':
    case 'symbol':
    case 'bigint':
      return [{ path, reason: typeof value }];
    case 'object':
      break;
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => findNonJsonValues(item, `${path}[${index}]`));
  }
  const prototype = Object.getPrototypeOf(value) as unknown;
  if (prototype !== Object.prototype && prototype !== null) {
    return [{ path, reason: 'non-plain object' }];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    child === undefined ? [] : findNonJsonValues(child, `${path}.${key}`),
  );
}

export function validateLocationManifest(
  manifest: ThreeLocationManifest,
  registries: LocationManifestRegistries,
): LocationManifestIssue[] {
  const issues: LocationManifestIssue[] = [];
  const report = (kind: LocationManifestIssueKind, path: string, detail: string) => {
    issues.push({ kind, path, detail });
  };

  for (const problem of findNonJsonValues(manifest)) {
    report('NOT_JSON_SERIALIZABLE', problem.path, `${problem.reason} is not plain JSON`);
  }

  if (manifest.schemaVersion !== LOCATION_MANIFEST_SCHEMA_VERSION) {
    report(
      'UNSUPPORTED_SCHEMA_VERSION',
      'schemaVersion',
      `expected ${LOCATION_MANIFEST_SCHEMA_VERSION}, got ${String(manifest.schemaVersion)}`,
    );
  }
  if (!Number.isInteger(manifest.version) || manifest.version < 1) {
    report('INVALID_VALUE', 'version', 'version must be a positive integer');
  }

  // Identity: world, location, checkpoints.
  if (!registries.worldSlugs.includes(manifest.worldSlug)) {
    report('UNKNOWN_WORLD', 'worldSlug', `no world "${manifest.worldSlug}"`);
  }
  if (manifest.locationSlug !== undefined) {
    const location = registries.locations.find((entry) => entry.slug === manifest.locationSlug);
    if (!location) {
      report('UNKNOWN_LOCATION', 'locationSlug', `no location "${manifest.locationSlug}"`);
    } else if (location.worldSlug !== manifest.worldSlug) {
      report(
        'LOCATION_IN_WRONG_WORLD',
        'locationSlug',
        `"${location.slug}" belongs to "${location.worldSlug}", not "${manifest.worldSlug}"`,
      );
    }
  }
  const authoredCheckpointIds = registries.checkpoints
    .filter((checkpoint) => checkpoint.regionId === manifest.regionId)
    .map((checkpoint) => checkpoint.id);
  if (authoredCheckpointIds.length === 0) {
    report(
      'CHECKPOINT_MISMATCH',
      'checkpoints.ids',
      `no checkpoints are authored for region "${manifest.regionId}"`,
    );
  } else if (authoredCheckpointIds.join('|') !== manifest.checkpoints.ids.join('|')) {
    report(
      'CHECKPOINT_MISMATCH',
      'checkpoints.ids',
      `must list region "${manifest.regionId}"'s authored checkpoints in order: ${authoredCheckpointIds.join(', ')}`,
    );
  }
  requirePositive(manifest.checkpoints.triggerHalfSize, 'checkpoints.triggerHalfSize', report);

  // Geometry.
  requirePositive(manifest.bounds.halfExtentX, 'bounds.halfExtentX', report);
  requirePositive(manifest.bounds.halfExtentZ, 'bounds.halfExtentZ', report);
  requirePositive(manifest.bounds.wallThickness, 'bounds.wallThickness', report);
  if (manifest.wallHeight !== undefined) requirePositive(manifest.wallHeight, 'wallHeight', report);
  const inBounds = (point: GroundPoint) =>
    Math.abs(point.x) <= manifest.bounds.halfExtentX &&
    Math.abs(point.z) <= manifest.bounds.halfExtentZ;
  const checkInBounds = (point: GroundPoint, path: string) => {
    if (!inBounds(point)) {
      report('OUT_OF_BOUNDS', path, `(${point.x}, ${point.z}) is outside the walkable bounds`);
    }
  };

  // Scene ids share one namespace: they are what the scene emits as entity/zone ids.
  const sceneIds = new Map<string, string>();
  const claimSceneId = (id: string, path: string) => {
    const existing = sceneIds.get(id);
    if (existing) {
      report('DUPLICATE_ID', path, `"${id}" is already used at ${existing}`);
    } else {
      sceneIds.set(id, path);
    }
  };
  /**
   * LAI-ENV-04: an Asset Library id (a Django slug, at most 100 characters). It is not
   * bundled, so only its form is checked here; an unpublished one falls back when drawn.
   */
  const checkLibraryAssetId = (assetId: string | undefined, path: string) => {
    if (assetId === undefined) return;
    if (typeof assetId !== 'string' || !/^[-a-zA-Z0-9_]{1,100}$/.test(assetId)) {
      report('INVALID_VALUE', path, 'must be an asset library id (letters, digits, - and _)');
    }
  };

  const checkRect = (rect: RectZone, path: string) => {
    claimSceneId(rect.id, `${path}.id`);
    if (!(rect.minX < rect.maxX && rect.minZ < rect.maxZ)) {
      report('INVALID_RECT', path, `"${rect.id}" must have min < max on both axes`);
    }
  };
  /** A rect used only as geometry (a surface face, an effect volume): may reuse a collider's id. */
  const checkArea = (rect: RectZone, path: string) => {
    if (!(rect.minX < rect.maxX && rect.minZ < rect.maxZ)) {
      report('INVALID_RECT', path, `"${rect.id}" must have min < max on both axes`);
    }
  };
  const checkColor = (color: number, path: string) => {
    if (!(Number.isInteger(color) && color >= 0 && color <= 0xffffff)) {
      report('INVALID_VALUE', path, 'must be a 24-bit RGB colour');
    }
  };
  const checkUnit = (value: number | undefined, path: string) => {
    if (value !== undefined && !(Number.isFinite(value) && value >= 0 && value <= 1)) {
      report('INVALID_VALUE', path, 'must be between 0 and 1');
    }
  };

  const assetById = new Map(registries.assets.map((asset) => [asset.id, asset]));
  const checkAsset = (assetId: string, path: string, clip?: string) => {
    const asset = assetById.get(assetId);
    if (!asset) {
      report('UNKNOWN_ASSET', path, `no asset "${assetId}"`);
      return;
    }
    if (clip !== undefined && !asset.clips.includes(clip)) {
      report('UNKNOWN_CLIP', path, `asset "${assetId}" has no "${clip}" clip`);
    }
  };

  /**
   * An entity's asset, which may be absent: that means an extension draws it
   * (`PropSpec.assetId`). A region with no extensions and a missing asset
   * would simply have an invisible, interactable hole in it.
   */
  const checkEntityAsset = (assetId: string | undefined, path: string, clip?: string) => {
    if (assetId !== undefined) {
      checkAsset(assetId, path, clip);
      return;
    }
    if (manifest.extensions.length === 0) {
      report('UNKNOWN_ASSET', path, 'no assetId, and no extension that could draw this one');
    }
  };

  const checkElevation = (elevation: number | undefined, path: string) => {
    if (elevation !== undefined && !Number.isFinite(elevation)) {
      report('INVALID_VALUE', path, 'must be a number of meters');
    }
  };

  const interactionIds = new Set(manifest.interactions.map((interaction) => interaction.id));
  const checkInteractionRef = (interactionId: string | undefined, path: string) => {
    if (interactionId !== undefined && !interactionIds.has(interactionId)) {
      report('UNKNOWN_INTERACTION', path, `no interaction "${interactionId}" in this manifest`);
    }
  };

  /**
   * A prop with no interaction is one an extension owns entirely (a plate
   * going into a socket). With no extension to own it, it is a thing the
   * child can aim at that answers nothing.
   */
  const checkPropInteraction = (interactionId: string | undefined, path: string) => {
    if (interactionId !== undefined) {
      checkInteractionRef(interactionId, path);
      return;
    }
    if (manifest.extensions.length === 0) {
      report(
        'UNKNOWN_INTERACTION',
        path,
        'no interactionId, and no extension that could own this one',
      );
    }
  };

  const checkRequirements = (
    requirements: readonly WorldRequirement[] | undefined,
    path: string,
  ) => {
    requirements?.forEach((requirement, index) => {
      checkRequirement(requirement, `${path}[${index}]`, registries, report);
    });
  };

  manifest.colliders.forEach((collider, index) => {
    checkRect(collider.rect, `colliders[${index}].rect`);
    checkRequirements(collider.requirements, `colliders[${index}].requirements`);
    checkJumpableCollider(collider, `colliders[${index}]`, report);
  });

  // LAI-JMP-01: movement tuning, when a region authors any.
  for (const issue of validateMovementSpec(manifest.movement)) {
    report('INVALID_VALUE', issue.path, issue.message);
  }

  // LAI-JMP-02 / LAI-JMP-04: platforms, plates, course checkpoints, hazards and goals.
  const platformingContext = {
    propIds: new Set(manifest.props.map((prop) => prop.entityId)),
    zoneIds: new Set(manifest.zones.map((zone) => zone.rect.id)),
    bounds: manifest.bounds,
    solids: manifest.colliders
      .filter((collider) => !collider.jumpable)
      .map((collider) => collider.rect),
  };
  for (const issue of validatePlatforming(manifest.platforming, platformingContext)) {
    report('INVALID_VALUE', issue.path, issue.message);
  }
  // SC-JMP: each age band's own variant is held to the same rules as the default.
  for (const [band, variant] of Object.entries(manifest.platformingByBand ?? {})) {
    for (const issue of validatePlatforming(variant, platformingContext)) {
      report(
        'INVALID_VALUE',
        issue.path.replace(/^platforming/, `platformingByBand.${band}`),
        issue.message,
      );
    }
  }

  // TR2 ER-06: each platforming setting's patch, and the platforming it resolves to.
  for (const issue of validatePlatformingBySetting(manifest, platformingContext)) {
    report('INVALID_VALUE', issue.path, issue.message);
  }

  // LAI-JMP-01a: camera and avatar settings, and that an avatar costume is a real asset.
  for (const issue of validatePlayerPresentation(manifest.player)) {
    report('INVALID_VALUE', issue.path, issue.message);
  }
  const avatarAsset = manifest.player?.avatar?.assetKey;
  if (typeof avatarAsset === 'string' && avatarAsset.trim() !== '') {
    checkAsset(avatarAsset, 'player.avatar.assetKey');
  }

  manifest.buildings.forEach((building, index) => {
    const path = `buildings[${index}]`;
    claimSceneId(building.id, `${path}.id`);
    checkRect(building.interiorZone, `${path}.interiorZone`);
    checkInBounds(building, path);
    requirePositive(building.halfWidth, `${path}.halfWidth`, report);
    requirePositive(building.halfDepth, `${path}.halfDepth`, report);
    requirePositive(building.height, `${path}.height`, report);
    if (new Set(building.wallSides).size !== building.wallSides.length) {
      report('INVALID_VALUE', `${path}.wallSides`, 'a wall side is listed twice');
    }
    checkAsset(building.wallAssetId, `${path}.wallAssetId`);
    if (building.roofAssetId !== undefined) checkAsset(building.roofAssetId, `${path}.roofAssetId`);
    if (building.doorAssetId !== undefined) checkAsset(building.doorAssetId, `${path}.doorAssetId`);
  });

  manifest.scenery.forEach((item, index) => {
    const path = `scenery[${index}]`;
    claimSceneId(item.id, `${path}.id`);
    checkRequirements(item.requirements, `${path}.requirements`);
    checkSign(item.sign, `${path}.sign`, report);
    if (item.sign !== undefined && item.kind !== 'MODEL') {
      report('INVALID_VALUE', `${path}.sign`, 'only a MODEL scenery item can carry a sign');
    }
    switch (item.kind) {
      case 'TILED_GROUND':
        checkAsset(item.assetId, `${path}.assetId`);
        requirePositive(item.tileSize, `${path}.tileSize`, report);
        checkRect(item.area, `${path}.area`);
        if (
          item.coverage !== undefined &&
          item.coverage !== 'INSIDE' &&
          item.coverage !== 'COVER'
        ) {
          report('INVALID_VALUE', `${path}.coverage`, 'must be INSIDE or COVER');
        }
        break;
      case 'SCATTER':
        checkAsset(item.assetId, `${path}.assetId`);
        checkRect(item.area, `${path}.area`);
        requirePositive(item.spacing, `${path}.spacing`, report);
        if (!Number.isInteger(item.seed)) {
          report('INVALID_VALUE', `${path}.seed`, 'must be an integer, so the scatter is stable');
        }
        if (!(Number.isFinite(item.clearance) && item.clearance >= 0)) {
          report('INVALID_VALUE', `${path}.clearance`, 'must be zero or more meters');
        }
        break;
      case 'SPRITES':
      case 'DECALS': {
        checkLibraryAssetId(
          item.kind === 'SPRITES' ? item.spriteAssetId : item.decalAssetId,
          `${path}.${item.kind === 'SPRITES' ? 'spriteAssetId' : 'decalAssetId'}`,
        );
        if (item.positions.length === 0) {
          report('INVALID_VALUE', `${path}.positions`, 'needs at least one position');
        }
        for (const size of ['widthM', 'heightM'] as const) {
          const value = item[size];
          if (value !== undefined && !(Number.isFinite(value) && value > 0)) {
            report('INVALID_VALUE', `${path}.${size}`, 'must be a positive number of metres');
          }
        }
        break;
      }
      case 'FLAT_PLANE':
        checkRect(item.area, `${path}.area`);
        checkLibraryAssetId(item.materialAssetId, `${path}.materialAssetId`);
        break;
      case 'BOX':
        checkRect(item.area, `${path}.area`);
        checkLibraryAssetId(item.materialAssetId, `${path}.materialAssetId`);
        if (!(item.minY < item.maxY)) {
          report('INVALID_VALUE', `${path}.maxY`, 'a box needs minY < maxY');
        }
        break;
      case 'MODEL':
        checkAsset(item.assetId, `${path}.assetId`, item.idleClip);
        checkPlaceholderSize(item.placeholderSize, `${path}.placeholderSize`, report);
        break;
      case 'CLUSTER':
      case 'LOD_PLACEMENTS':
        checkAsset(item.assetId, `${path}.assetId`);
        if (item.positions.length === 0) {
          report('INVALID_VALUE', `${path}.positions`, 'needs at least one position');
        }
        break;
      case 'RUN':
        checkAsset(item.assetId, `${path}.assetId`);
        requirePositive(item.segmentLength, `${path}.segmentLength`, report);
        break;
    }
  });

  manifest.npcs.forEach((npc, index) => {
    const path = `npcs[${index}]`;
    claimSceneId(npc.entityId, `${path}.entityId`);
    if (!registries.npcIds.includes(npc.npcId)) {
      report('UNKNOWN_NPC', `${path}.npcId`, `no NPC "${npc.npcId}"`);
    }
    checkAsset(npc.assetId, `${path}.assetId`, npc.idleClip);
    checkPlaceholderSize(npc.placeholderSize, `${path}.placeholderSize`, report);
    checkInBounds(npc.position, `${path}.position`);
    checkInteractionRef(npc.interactionId, `${path}.interactionId`);
    requireText(npc.label, `${path}.label`, report);
  });

  manifest.props.forEach((prop, index) => {
    const path = `props[${index}]`;
    claimSceneId(prop.entityId, `${path}.entityId`);
    checkEntityAsset(prop.assetId, `${path}.assetId`, prop.interactClip);
    checkPlaceholderSize(prop.placeholderSize, `${path}.placeholderSize`, report);
    checkInBounds(prop.position, `${path}.position`);
    checkPropInteraction(prop.interactionId, `${path}.interactionId`);
    requireText(prop.label, `${path}.label`, report);
    checkRequirements(prop.requirements, `${path}.requirements`);
    checkSign(prop.sign, `${path}.sign`, report);
    checkElevation(prop.elevation, `${path}.elevation`);
  });

  manifest.collectibles.forEach((collectible, index) => {
    const path = `collectibles[${index}]`;
    claimSceneId(collectible.entityId, `${path}.entityId`);
    checkEntityAsset(collectible.assetId, `${path}.assetId`, collectible.idleClip);
    checkPlaceholderSize(collectible.placeholderSize, `${path}.placeholderSize`, report);
    checkInBounds(collectible.position, `${path}.position`);
    checkElevation(collectible.elevation, `${path}.elevation`);
    requireText(collectible.label, `${path}.label`, report);
    checkRequirements(collectible.requirements, `${path}.requirements`);
    if (collectible.pickUpMessage !== undefined) {
      requireText(collectible.pickUpMessage, `${path}.pickUpMessage`, report);
    }
    checkCollectibleWorldChange(collectible, path, manifest, registries, report);
  });

  manifest.zones.forEach((zone, index) => {
    checkRect(zone.rect, `zones[${index}].rect`);
  });

  manifest.lights?.forEach((light, index) => {
    const path = `lights[${index}]`;
    claimSceneId(light.id, `${path}.id`);
    if (!(Number.isFinite(light.intensity) && light.intensity >= 0)) {
      report('INVALID_VALUE', `${path}.intensity`, 'must be zero or more');
    }
    if (light.distance !== undefined && !(Number.isFinite(light.distance) && light.distance >= 0)) {
      report('INVALID_VALUE', `${path}.distance`, 'must be zero or more');
    }
    if (light.priority !== undefined && !Number.isFinite(light.priority)) {
      report('INVALID_VALUE', `${path}.priority`, 'must be a finite number');
    }
    checkRequirements(light.requirements, `${path}.requirements`);
  });

  /*
    The visual system (SC-R02-01): material presets, the surfaces that draw
    with them, and atmosphere effects. All decorative, so every check here is
    about the scene being drawable, never about gameplay.
  */
  const materialIds = new Set<string>();
  manifest.materials?.forEach((material, index) => {
    const path = `materials[${index}]`;
    if (materialIds.has(material.id)) {
      report('DUPLICATE_ID', `${path}.id`, `material "${material.id}" is listed twice`);
    }
    materialIds.add(material.id);
    if (!(SURFACE_PATTERNS as readonly string[]).includes(material.pattern)) {
      report('INVALID_VALUE', `${path}.pattern`, `unknown pattern "${material.pattern}"`);
    }
    checkColor(material.baseColor, `${path}.baseColor`);
    if (material.accentColor !== undefined) checkColor(material.accentColor, `${path}.accentColor`);
    if (material.emissive !== undefined) checkColor(material.emissive, `${path}.emissive`);
    checkUnit(material.roughness, `${path}.roughness`);
    checkUnit(material.metalness, `${path}.metalness`);
    if (
      material.emissiveIntensity !== undefined &&
      !(Number.isFinite(material.emissiveIntensity) && material.emissiveIntensity >= 0)
    ) {
      report('INVALID_VALUE', `${path}.emissiveIntensity`, 'must be zero or more');
    }
    requirePositive(material.metersPerRepeat, `${path}.metersPerRepeat`, report);
    checkLibraryAssetId(material.materialAssetId, `${path}.materialAssetId`);
  });

  manifest.surfaces?.forEach((surface, index) => {
    const path = `surfaces[${index}]`;
    claimSceneId(surface.id, `${path}.id`);
    if (!materialIds.has(surface.materialId)) {
      report('INVALID_VALUE', `${path}.materialId`, `no material "${surface.materialId}"`);
    }
    if (surface.faces.length === 0) {
      report('INVALID_VALUE', `${path}.faces`, 'a surface needs at least one face');
    }
    surface.faces.forEach((face, faceIndex) => {
      const facePath = `${path}.faces[${faceIndex}]`;
      checkArea(face.area, `${facePath}.area`);
      if (face.kind === 'WALL') {
        if (!(Number.isFinite(face.minY) && Number.isFinite(face.maxY) && face.maxY > face.minY)) {
          report('INVALID_VALUE', facePath, 'maxY must be above minY');
        }
      } else if (!Number.isFinite(face.y)) {
        report('INVALID_VALUE', `${facePath}.y`, 'must be a finite number');
      }
    });
    checkRequirements(surface.requirements, `${path}.requirements`);
  });

  manifest.effects?.forEach((effect, index) => {
    const path = `effects[${index}]`;
    claimSceneId(effect.id, `${path}.id`);
    checkArea(effect.area, `${path}.area`);
    checkColor(effect.color, `${path}.color`);
    if (!(Number.isInteger(effect.count) && effect.count >= 0)) {
      report('INVALID_VALUE', `${path}.count`, 'must be a whole number, zero or more');
    }
    if (!(
      Number.isFinite(effect.minY) &&
      Number.isFinite(effect.maxY) &&
      effect.maxY > effect.minY
    )) {
      report('INVALID_VALUE', path, 'maxY must be above minY');
    }
    if (effect.size !== undefined) requirePositive(effect.size, `${path}.size`, report);
    if (effect.driftSpeed !== undefined)
      requirePositive(effect.driftSpeed, `${path}.driftSpeed`, report);
    checkLibraryAssetId(effect.particleAssetId, `${path}.particleAssetId`);
    if (effect.riseSpeed !== undefined && !(Math.abs(effect.riseSpeed) <= 10)) {
      report('INVALID_VALUE', `${path}.riseSpeed`, 'must be between -10 and 10 metres a second');
    }
    checkRequirements(effect.requirements, `${path}.requirements`);
  });

  const lightingPaths: [string, LightingSpec | undefined][] = [
    ['environment.lighting', manifest.environment.lighting],
    ...(manifest.environment.variants ?? []).map(
      (variant, index): [string, LightingSpec | undefined] => [
        `environment.variants[${index}].lighting`,
        variant.lighting,
      ],
    ),
  ];
  for (const [path, lighting] of lightingPaths) {
    if (!lighting) continue;
    if (lighting.ambientColor !== undefined)
      checkColor(lighting.ambientColor, `${path}.ambientColor`);
    if (lighting.sunColor !== undefined) checkColor(lighting.sunColor, `${path}.sunColor`);
  }

  const atmosphere = manifest.atmosphere;
  if (atmosphere?.fog) {
    const { color, near, far } = atmosphere.fog;
    checkColor(color, 'atmosphere.fog.color');
    if (!(Number.isFinite(near) && Number.isFinite(far) && near > 0 && near < far && far <= 1000)) {
      report('INVALID_VALUE', 'atmosphere.fog', 'must satisfy 0 < near < far <= 1000');
    }
  }
  if (atmosphere?.precipitation) {
    const { kind, density } = atmosphere.precipitation;
    if (kind !== 'SNOW') report('INVALID_VALUE', 'atmosphere.precipitation.kind', 'must be SNOW');
    if (!(Number.isFinite(density) && density >= 0 && density <= 1)) {
      report('INVALID_VALUE', 'atmosphere.precipitation.density', 'must be between 0 and 1');
    }
  }
  if ((atmosphere?.skyRibbons?.length ?? 0) > 4) {
    report('INVALID_VALUE', 'atmosphere.skyRibbons', 'at most four ribbons');
  }
  atmosphere?.skyRibbons?.forEach((ribbon, index) => {
    const path = `atmosphere.skyRibbons[${index}]`;
    claimSceneId(ribbon.id, `${path}.id`);
    checkColor(ribbon.colors[0], `${path}.colors[0]`);
    checkColor(ribbon.colors[1], `${path}.colors[1]`);
    requirePositive(ribbon.width, `${path}.width`, report);
    requirePositive(ribbon.height, `${path}.height`, report);
  });

  manifest.ambient.forEach((ambient, index) => {
    const path = `ambient[${index}]`;
    claimSceneId(ambient.id, `${path}.id`);
    if (ambient.path.length < 3) {
      report('INVALID_VALUE', `${path}.path`, 'a closed loop needs at least three points');
    }
    requirePositive(ambient.loopsPerSecond, `${path}.loopsPerSecond`, report);
    if ('assetId' in ambient.appearance) {
      checkAsset(ambient.appearance.assetId, `${path}.appearance.assetId`);
    }
  });

  // Interactions: unique, walk-in ones have a zone, and every action resolves.
  const zoneIds = new Set([
    ...manifest.zones.map((zone) => zone.rect.id),
    ...manifest.buildings.map((building) => building.interiorZone.id),
  ]);
  const seenInteractionIds = new Set<string>();
  checkRequirements(manifest.entryRequirements, 'entryRequirements');
  manifest.interactions.forEach((interaction, index) => {
    const path = `interactions[${index}]`;
    if (seenInteractionIds.has(interaction.id)) {
      report('DUPLICATE_ID', `${path}.id`, `interaction "${interaction.id}" is listed twice`);
    }
    seenInteractionIds.add(interaction.id);
    requireText(interaction.title, `${path}.title`, report);
    if (isWalkInTrigger(interaction)) {
      const zoneId = interaction.zoneId ?? interaction.id;
      if (!zoneIds.has(zoneId)) {
        report('UNKNOWN_ZONE', `${path}.zoneId`, `no zone "${zoneId}" in this manifest`);
      }
    }
    checkAction(interaction.action, `${path}.action`, registries, report);
    checkRequirements(interaction.requirements, `${path}.requirements`);
  });

  /*
    Adventure step bindings (Phase 8). The generic check lives beside the
    binding type, so the regions whose tables have not moved into a manifest
    yet are checked by the same code (`adventureStepBindings.ts`).
  */
  /*
    What this region places, which a binding may name: its characters, its
    props, its collectibles - and its zones, because a choice can be a place
    you stand rather than a thing you look at (a tower window is the
    castle's, and the reason a band that cannot aim can still answer).
  */
  const placedEntityIds = [
    ...manifest.npcs.map((npc) => npc.entityId),
    ...manifest.props.map((prop) => prop.entityId),
    ...manifest.collectibles.map((collectible) => collectible.entityId),
    ...manifest.zones.map((zone) => zone.rect.id),
  ];
  issues.push(
    ...findAdventureBindingIssues(manifest.adventureBindings, {
      adventures: registries.adventures,
      placedEntityIds,
    }),
  );
  /*
    Deliberately *not* checked: that a bound adventure is authored for this
    manifest's own location. A story arc's chapters are authored against the
    arc rather than the room that hosts them - the castle's secret-door
    chapters belong to `castle-secret-passage` - so a region binding them is
    correct rather than suspect.
  */

  manifest.extensions.forEach((extension, index) => {
    if (!registries.extensionIds.includes(extension.extensionId)) {
      report(
        'UNKNOWN_EXTENSION',
        `extensions[${index}].extensionId`,
        `no registered extension "${extension.extensionId}"`,
      );
    }
    for (const assetId of registries.extensionAssetIds?.(extension) ?? []) {
      checkAsset(assetId, `extensions[${index}].config`);
    }
  });

  manifest.environment.variants?.forEach((variant, index) => {
    const path = `environment.variants[${index}]`;
    checkRequirements(variant.requirements, `${path}.requirements`);
    if (
      variant.backgroundColor === undefined &&
      variant.lighting === undefined &&
      variant.skyAssetId === undefined
    ) {
      report('INVALID_VALUE', path, 'a variant must change the colour, the lighting or the sky');
    }
    checkLibraryAssetId(variant.skyAssetId, `${path}.skyAssetId`);
  });
  checkLibraryAssetId(manifest.environment.skyAssetId, 'environment.skyAssetId');

  manifest.copy.statusLines?.forEach((line, index) => {
    const path = `copy.statusLines[${index}]`;
    requireText(line.text, `${path}.text`, report);
    checkRequirements(line.requirements, `${path}.requirements`);
  });
  manifest.copy.thingsToDoNotes?.forEach((note, index) => {
    const path = `copy.thingsToDoNotes[${index}]`;
    requireText(note.text, `${path}.text`, report);
    checkRequirements(note.requirements, `${path}.requirements`);
  });

  requireText(manifest.title, 'title', report);
  requireText(manifest.copy.loading, 'copy.loading', report);
  requireText(manifest.copy.instructions, 'copy.instructions', report);
  requireText(manifest.copy.altNav.label, 'copy.altNav.label', report);

  return issues;
}

type Report = (kind: LocationManifestIssueKind, path: string, detail: string) => void;

/**
 * A collectible's `worldChange`, if it has one: a real location to record
 * against, non-empty keys, and - the check this exists for - a
 * `WORLD_CHANGE_ABSENT` requirement on the same key.
 *
 * Without that requirement the write is pointless: the thing is picked up,
 * the change is recorded, and the next visit builds the scene with it still
 * standing there to be picked up again. That is the live Clockwork Harbor
 * bug the duplication audit recorded (golden gears reappear every visit),
 * and it is an authoring mistake a validator can refuse rather than a bug
 * each region gets to make once.
 */
function checkCollectibleWorldChange(
  collectible: CollectibleSpec,
  path: string,
  manifest: ThreeLocationManifest,
  registries: LocationManifestRegistries,
  report: Report,
): void {
  const change = collectible.worldChange;
  if (!change) return;
  if (change.changeType.trim().length === 0) {
    report('INVALID_VALUE', `${path}.worldChange.changeType`, 'must not be empty');
  }
  if (change.changeKey.trim().length === 0) {
    report('INVALID_VALUE', `${path}.worldChange.changeKey`, 'must not be empty');
  }
  const locationSlug = change.locationSlug ?? manifest.locationSlug;
  if (locationSlug === undefined) {
    report(
      'INVALID_VALUE',
      `${path}.worldChange.locationSlug`,
      'this region has no locationSlug, so the change must name one',
    );
  } else if (!registries.locations.some((location) => location.slug === locationSlug)) {
    report('UNKNOWN_LOCATION', `${path}.worldChange.locationSlug`, `no location "${locationSlug}"`);
  }
  const gated = collectible.requirements?.some(
    (requirement) =>
      requirement.type === 'WORLD_CHANGE_ABSENT' && requirement.changeKey === change.changeKey,
  );
  if (!gated) {
    report(
      'UNGATED_WORLD_CHANGE',
      `${path}.requirements`,
      `needs a WORLD_CHANGE_ABSENT requirement on "${change.changeKey}", or it comes back after being picked up`,
    );
  }
}

function isWalkInTrigger(interaction: WorldInteraction): boolean {
  return interaction.trigger === 'APPROACH' || interaction.trigger === 'ENTER';
}

function checkAction(
  action: WorldAction,
  path: string,
  registries: LocationManifestRegistries,
  report: Report,
): void {
  switch (action.kind) {
    case 'TALK_TO':
      if (!registries.npcIds.includes(action.npcId)) {
        report('UNKNOWN_NPC', `${path}.npcId`, `no NPC "${action.npcId}"`);
      }
      return;
    case 'DISCOVER':
      if (!registries.discoveryIds.includes(action.discoveryId)) {
        report('UNKNOWN_DISCOVERY', `${path}.discoveryId`, `no discovery "${action.discoveryId}"`);
      }
      return;
    case 'START_STORY':
      if (!registries.storySlugs.includes(action.storySlug)) {
        report('UNKNOWN_STORY', `${path}.storySlug`, `no story "${action.storySlug}"`);
      }
      return;
    case 'START_ADVENTURE': {
      const adventure = registries.adventures.find(
        (candidate) => candidate.slug === action.templateSlug,
      );
      if (!adventure) {
        report(
          'UNKNOWN_ADVENTURE',
          `${path}.templateSlug`,
          `no adventure "${action.templateSlug}"`,
        );
      } else if (adventure.locationSlug !== action.locationSlug) {
        report(
          'ADVENTURE_IN_WRONG_LOCATION',
          `${path}.locationSlug`,
          `"${adventure.slug}" is authored for "${adventure.locationSlug}", not "${action.locationSlug}"`,
        );
      }
      return;
    }
    case 'SHOW_MESSAGE':
      requireText(action.message, `${path}.message`, report);
      return;
    case 'NAVIGATE':
      // Route paths are not a registry yet, so there is nothing to resolve against.
      return;
  }
}

function checkRequirement(
  requirement: WorldRequirement,
  path: string,
  registries: LocationManifestRegistries,
  report: Report,
): void {
  switch (requirement.type) {
    case 'DISCOVERY_PRESENT':
    case 'DISCOVERY_ABSENT':
      if (!registries.discoveryIds.includes(requirement.discoveryId)) {
        report(
          'UNKNOWN_DISCOVERY',
          `${path}.discoveryId`,
          `no discovery "${requirement.discoveryId}"`,
        );
      }
      return;
    case 'ITEM_OWNED':
    case 'ITEM_ABSENT':
      if (!registries.itemIds.includes(requirement.itemId)) {
        report('UNKNOWN_ITEM', `${path}.itemId`, `no item "${requirement.itemId}"`);
      }
      return;
    case 'ALWAYS':
    case 'WORLD_CHANGE_PRESENT':
    case 'WORLD_CHANGE_ABSENT':
      // World-change keys are authored per adventure, with no registry to check against yet.
      return;
  }
}

function requirePositive(value: number, path: string, report: Report): void {
  if (!(Number.isFinite(value) && value > 0)) {
    report('INVALID_VALUE', path, `must be a positive number, got ${String(value)}`);
  }
}

/**
 * LAI-JMP-01: a jumpable collider is a low obstacle with a real height. One
 * that gates progress (it has `requirements`) must stay solid, or a jump
 * would skip the quest that opens it.
 */
function checkJumpableCollider(collider: ColliderSpec, path: string, report: Report): void {
  if (collider.jumpable === undefined) return;
  if (typeof collider.jumpable !== 'boolean') {
    report('INVALID_VALUE', `${path}.jumpable`, 'must be true or false');
    return;
  }
  if (!collider.jumpable) return;
  if (collider.requirements !== undefined && collider.requirements.length > 0) {
    report(
      'INVALID_VALUE',
      `${path}.jumpable`,
      'a collider with requirements is a progression gate and cannot be jumpable',
    );
  }
  if (collider.minY === undefined || collider.maxY === undefined) {
    report('INVALID_VALUE', `${path}.jumpable`, 'a jumpable collider must author minY and maxY');
    return;
  }
  if (!(Number.isFinite(collider.minY) && Number.isFinite(collider.maxY))) {
    report('INVALID_VALUE', path, 'minY and maxY must be numbers of meters');
  } else if (!(collider.minY < collider.maxY)) {
    report('INVALID_VALUE', path, 'minY must be below maxY');
  }
}

/** D24: a sign names its words by a known key only, never free text. */
function checkSign(sign: { textKey?: unknown } | undefined, path: string, report: Report): void {
  if (sign === undefined) return;
  if (!isSignTextKey(sign.textKey)) {
    report('INVALID_VALUE', `${path}.textKey`, 'a sign needs a textKey from signCopy.ts');
  }
}

function checkPlaceholderSize(
  size: PlaceholderSize | undefined,
  path: string,
  report: Report,
): void {
  if (size === undefined) return;
  requirePositive(size.width, `${path}.width`, report);
  requirePositive(size.height, `${path}.height`, report);
  requirePositive(size.depth, `${path}.depth`, report);
}

function requireText(value: string, path: string, report: Report): void {
  if (value.trim().length === 0) {
    report('MISSING_COPY', path, 'child-facing text must not be empty');
  }
}
