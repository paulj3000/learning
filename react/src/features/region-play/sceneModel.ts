import type {
  ChestState,
  NpcPlacement,
  ObjectPlacement,
  PlacedEntity,
  Placeholder,
  PuzzleState,
  QuestEntry,
  RegionBootstrap,
  SpawnPoint,
} from '../../api/play/types';
import type { JsonObject } from '../../api/parse';

/**
 * The boundary TR-7 builds the Three.js region from (TR-6). Plain data, no
 * Three.js and no React: everything the scene needs, keyed by entity id, in
 * one shape whether it came from the API today or a fixture in a test.
 *
 * TR-7 turns this into a `ThreeLocationManifest` (props, NPCs, colliders...)
 * through its own adapter and validates the result with
 * `validateLocationManifest`; that mapping belongs to TR-7 because it depends
 * on runtime files LAI-2106 is still changing. Interactions flow back the
 * other way by entity id only: the scene reports "the child used
 * `cove-chest`", and `useRegionPlay` asks the server what that means.
 */

export type SceneEntityRole = 'npc' | 'object' | 'chest';

export interface SceneEntity {
  entityId: string;
  role: SceneEntityRole;
  label: string;
  position: { x: number; z: number; elevation: number };
  rotationY: number;
  scale: number;
  /** A bundled-manifest asset id, or null to draw the placeholder (TR-7a). */
  assetId: string | null;
  placeholder: Placeholder;
  interactionId: string | null;
  /** Chests only: whether this child has opened it. */
  isOpen?: boolean;
  /** Chests only: whether this child can be given a challenge for it now. */
  interactive?: boolean;
  /** Chests only: the clip to hold once open. */
  openClip?: string;
  /** NPCs only. */
  npcId?: string;
  /** Objects only: PROP, COLLECTIBLE, or SCENERY. */
  objectKind?: ObjectPlacement['kind'];
  /** Whether this NPC or object starts an Adventure for this child (ADR-041). */
  launchesAdventure?: boolean;
  /** Chests only (TR-14): how it appears, and why it is locked for this child now. */
  presentation?: ChestState['presentation'];
  lockReason?: ChestState['lockReason'];
  /** Objects only (TR-14): a pickup, and whether this child has picked it up. */
  pickup?: boolean;
  collected?: boolean;
  /** Objects only (TR2-06): a course doubloon, counted as found, never a reward. */
  doubloon?: boolean;
  /** Objects only (TR-14): which puzzle this object answers, and which choice it stands for. */
  puzzleAnswer?: { puzzleEntityId: string; index: number };
}

export interface RegionSceneModel {
  regionId: string;
  locationSlug: string;
  title: string;
  version: number;
  /** Bounds, environment, and copy, still unvalidated; TR-7 checks them. */
  scene: JsonObject;
  spawn: SpawnPoint | null;
  /**
   * WSE G2 (ADR-087): every authored checkpoint, when the server's engine is on. Absent: only
   * `spawn` is a checkpoint, as before.
   */
  checkpoints?: readonly SpawnPoint[];
  entities: SceneEntity[];
  /** `changeKey`s of this child's world changes in this region's location. */
  worldChangeKeys: ReadonlySet<string>;
  /** Quests to show beside NPCs (offers and progress), by giver NPC id. */
  questsByGiver: ReadonlyMap<string, readonly QuestEntry[]>;
  /** This 3D Area's puzzles for the child's band (ADR-047 F). */
  puzzles: readonly PuzzleState[];
  /**
   * Asset ids a model can be delivered for now; the rest are drawn as stand-ins (FP-3). `null`
   * when the server sent no catalog (before ADR-047): every model is then tried as before.
   */
  deliverableAssetIds: ReadonlySet<string> | null;
}

function base(entity: PlacedEntity, role: SceneEntityRole): Omit<SceneEntity, 'interactionId'> {
  return {
    entityId: entity.entityId,
    role,
    label: entity.label,
    position: { x: entity.x, z: entity.z, elevation: entity.elevation },
    rotationY: entity.rotationY,
    scale: entity.scale,
    assetId: entity.assetId === '' ? null : entity.assetId,
    placeholder: entity.placeholder,
  };
}

function npc(entity: NpcPlacement): SceneEntity {
  return {
    ...base(entity, 'npc'),
    interactionId: entity.interactionId || null,
    npcId: entity.npcId,
  };
}

function object(entity: ObjectPlacement): SceneEntity {
  return {
    ...base(entity, 'object'),
    interactionId: entity.interactionId || null,
    objectKind: entity.kind,
    ...(entity.pickup ? { pickup: true, collected: entity.collected } : {}),
    ...(entity.doubloon ? { doubloon: true } : {}),
  };
}

function chest(entity: ChestState): SceneEntity {
  return {
    ...base(entity, 'chest'),
    interactionId: null, // a chest's meaning is the play API, not a WorldInteraction
    isOpen: entity.isOpen,
    interactive: entity.challengeAvailable && !entity.isOpen,
    openClip: entity.openClip || undefined,
    presentation: entity.presentation,
    lockReason: entity.lockReason,
  };
}

export function toRegionSceneModel(bootstrap: RegionBootstrap): RegionSceneModel {
  const location = bootstrap.region.locationSlug;
  const launching = new Set(bootstrap.launchPoints.map((point) => point.entityId));
  // TR-14: the objects a puzzle is answered with, by entity id.
  const answers = new Map<string, { puzzleEntityId: string; index: number }>();
  for (const puzzle of bootstrap.chests) {
    if (puzzle.presentation !== 'PUZZLE') continue;
    puzzle.answerEntityIds.forEach((entityId, index) =>
      answers.set(entityId, { puzzleEntityId: puzzle.entityId, index }),
    );
  }
  const questsByGiver = new Map<string, QuestEntry[]>();
  for (const quest of bootstrap.quests) {
    if (!quest.giverNpcId) continue;
    questsByGiver.set(quest.giverNpcId, [...(questsByGiver.get(quest.giverNpcId) ?? []), quest]);
  }
  return {
    regionId: bootstrap.region.regionId,
    locationSlug: location,
    title: bootstrap.region.title,
    version: bootstrap.region.version,
    scene: bootstrap.region.scene,
    spawn: bootstrap.spawn,
    ...(bootstrap.checkpoints ? { checkpoints: bootstrap.checkpoints } : {}),
    entities: [
      ...bootstrap.npcs.map(npc),
      ...bootstrap.objects.map(object),
      ...bootstrap.chests.map(chest),
    ].map((entity) => {
      const answer = entity.role === 'object' ? answers.get(entity.entityId) : undefined;
      const withAnswer = answer ? { ...entity, puzzleAnswer: answer } : entity;
      return launching.has(entity.entityId) && entity.role !== 'chest'
        ? { ...withAnswer, launchesAdventure: true }
        : withAnswer;
    }),
    worldChangeKeys: new Set(
      bootstrap.worldChanges.filter((c) => c.locationSlug === location).map((c) => c.changeKey),
    ),
    questsByGiver,
    puzzles: bootstrap.puzzles,
    deliverableAssetIds:
      bootstrap.catalog.assets.length === 0
        ? null
        : new Set(
            bootstrap.catalog.assets
              .filter((asset) => asset.deliverable)
              .map((asset) => asset.assetId),
          ),
  };
}

/** The entity the scene reported, if the region has one by that id. */
export function findEntity(model: RegionSceneModel, entityId: string): SceneEntity | undefined {
  return model.entities.find((entity) => entity.entityId === entityId);
}
