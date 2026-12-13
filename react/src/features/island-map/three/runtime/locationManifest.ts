import type { SignSpec } from './signCopy';
import type { WorldInteraction, WorldRequirement } from '../../worldObjects';
import type { AgeBandValue } from '../../../child-profile/constants';
import type { AdventureStepBinding } from './adventureStepBindings';
import type { MovementSpec } from '@lai/game-engine/movement';
import type { PlayerPresentationSpec } from '@lai/game-engine/camera';

import type { PlatformingSpec, PlatformSpec, PlatformTuning } from '../platforms/platformSpec';
export type { MovementSpec } from '@lai/game-engine/movement';
export type { PlayerPresentationSpec } from '@lai/game-engine/camera';

/**
 * The serializable contract a generic Three.js location runtime reads
 * (`docs/engine/01_TARGET_ARCHITECTURE.md`, `docs/engine/10_IMPLEMENTATION_PHASES.md`
 * Phase 1, ADR-032 in `docs/DECISIONS.md`). One manifest describes *what
 * exists in a region and where*; the runtime that will turn it into `three`
 * objects owns *how* (renderer lifecycle, controller, raycasts, disposal).
 *
 * Every type here is plain JSON: numbers, strings, booleans, arrays and
 * plain objects. No functions, no `three` objects, no React components, so a
 * manifest can later be stored as an Admin-authored draft and published
 * snapshot (`docs/engine/02_CONTENT_MODEL_STRATEGY.md` Stage B) without its
 * meaning changing. `validateLocationManifest.ts` asserts this at runtime.
 *
 * The shapes are lifted from what the existing `*Region.ts` modules already
 * author (`RectZone`, `BuildingDefinition`, entity spots, kit clusters and
 * runs) rather than invented, so migrating a region is moving its numbers,
 * not redesigning them. See `docs/platform/THREE_LOCATION_DUPLICATION_AUDIT.md`.
 *
 * Bindings to domain behaviour reuse `WorldInteraction` (`../../worldObjects.ts`)
 * unchanged: a manifest entity names an interaction id, and the interaction's
 * existing `WorldAction` (TALK_TO, DISCOVER, START_ADVENTURE, START_STORY,
 * NAVIGATE, SHOW_MESSAGE) hands off to the engine that owns the meaning.
 * `adventureBindings` (Phase 8) is the one step finer: a thing in the room
 * standing for an option of an adventure step the Adventure Engine still
 * owns. See `adventureStepBindings.ts`.
 */

export const LOCATION_MANIFEST_SCHEMA_VERSION = 1;

/** A point on the ground plane, in world x/z meters. */
export interface GroundPoint {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * A rectangular footprint or trigger volume on the ground plane. The same
 * shape every `*Region.ts` already declares locally, so their constants are
 * assignable to it without conversion.
 */
export interface RectZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WallSide = 'north' | 'south' | 'east' | 'west';

/**
 * The walkable rectangle. The runtime derives the four boundary colliders
 * from it (every current region hand-writes the same four `BOUNDARY_WALLS`).
 */
export interface BoundsSpec {
  halfExtentX: number;
  halfExtentZ: number;
  wallThickness: number;
}

/** Mirrors `sceneKit.ts`'s `SceneLighting`; omitted fields keep the outdoor default rig. */
export interface LightingSpec {
  /** 24-bit RGB tint of the ambient light. Absent is white. */
  ambientColor?: number;
  /** 24-bit RGB tint of the sun. Absent is white. */
  sunColor?: number;
  ambientIntensity?: number;
  sunIntensity?: number;
  sunPosition?: Vec3;
}

/**
 * One state-dependent override of the environment, merged field by field
 * over the base. The first variant whose requirements hold wins, so order is
 * most specific first.
 *
 * This is how a region *looks* different once a child has changed it: a
 * harbour whose sky lifts and whose light comes up when its lighthouse
 * turns again. The alternative was a scene that reads world state itself,
 * which is what every per-region scene used to do.
 */
export interface EnvironmentVariant {
  requirements?: readonly WorldRequirement[];
  backgroundColor?: number;
  /** LAI-ENV-06: this variant's sky (a lit lighthouse's night sky); wins over the base one. */
  skyAssetId?: string;
  lighting?: LightingSpec;
}

export interface EnvironmentSpec {
  /** Sky/clear colour as a 24-bit RGB integer (e.g. `0x8fc7e6`). */
  backgroundColor: number;
  /**
   * LAI-ENV-06 (ADR-074 E-7): an Asset Library SKY image (equirectangular, 6:1 cube strip or
   * 3:2 cube grid) as the background. Opt-in; `backgroundColor` stays the fallback and is
   * drawn until the sky loads.
   */
  skyAssetId?: string;
  lighting?: LightingSpec;
  /** Overrides for a changed world; first match wins. */
  variants?: readonly EnvironmentVariant[];
}

/**
 * Which authored checkpoints this location spawns at and saves.
 *
 * Checkpoint ids, labels and positions stay owned by the World State layer
 * (`src/features/discovery/checkpoints.ts`, ADR-008), so the manifest
 * references them by id rather than restating coordinates. `ids` must list
 * exactly that region's authored checkpoints, in authored order, because
 * `resolveSpawnCheckpoint` falls back to the first one.
 */
export interface CheckpointSpec {
  ids: readonly string[];
  /** Half the side of the square trigger volume around each checkpoint, in meters. */
  triggerHalfSize: number;
}

/**
 * A solid, invisible collider. Pieces with a solid footprint (`derivedColliders.ts`) get a box
 * automatically; author one for anything else that should block, or to shape a piece by hand.
 */
export interface ColliderSpec {
  /** `rect.id` is how an extension removes this collider (e.g. a bridge once it is mended). */
  rect: RectZone;
  minY?: number;
  maxY?: number;
  /** Present only while these hold, evaluated when the scene is built. Absent means always. */
  requirements?: readonly WorldRequirement[];
  /**
   * LAI-JMP-01: a low obstacle (rock, log, crate, step) the child may jump
   * onto or over. Its real `minY`/`maxY` then decide where it blocks; both
   * must be authored. Absent means solid at every height, which is what keeps
   * walls, gates and boundaries unjumpable. A collider with `requirements` is
   * a progression gate and may never be jumpable (the validator says so).
   */
  jumpable?: boolean;
}

/**
 * An open-sided kit building: one wall run per listed side, the missing side
 * is the doorway (real geometry, not a locked door). The shape Welcome
 * Harbor's `BUILDINGS`, Clockwork Harbor's `LIGHTHOUSE` and Dragon's
 * Sanctuary's `Building` already share.
 */
export interface BuildingSpec {
  id: string;
  /** Child-facing name, e.g. "the lookout tower". */
  label: string;
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  wallSides: readonly WallSide[];
  /** Fires `PlayerEnteredZone` with `interiorZone.id` once the child is inside. */
  interiorZone: RectZone;
  /** Child-facing toast shown on entering, readable aloud. */
  enterMessage?: string;
  wallAssetId: string;
  roofAssetId?: string;
  doorAssetId?: string;
}

/** What a model's `y` means: where it stands, or where its middle sits. */
export type ModelAnchor = 'BOTTOM' | 'CENTRE';

/**
 * The box the runtime draws, standing on the entity's spot, when its model
 * cannot be resolved or fails to load (TR-7a). Metres, before any scale.
 * Absent means the runtime's default size for that kind of entity.
 */
export interface PlaceholderSize {
  width: number;
  height: number;
  depth: number;
}

/** How a tiled grid meets the edges of its area; see `TILED_GROUND`. */
export type TileCoverage = 'INSIDE' | 'COVER';

/** Per-axis scale; an omitted axis is 1. */
export interface ScaleSpec {
  x?: number;
  y?: number;
  z?: number;
}

/** One instance of a kit piece within a cluster. */
export interface ClusterPosition {
  x: number;
  z: number;
  y?: number;
  rotationY?: number;
  scale?: ScaleSpec;
}

/**
 * Fields every scenery kind shares. `id` is also how an extension finds the
 * item's root object (`WorldExtensionContext.sceneryRoot`), for a mechanic
 * that moves water or hides a broken bridge.
 */
interface SceneryBase {
  id: string;
  /** Present only while these hold, evaluated when the scene is built. Absent means always. */
  requirements?: readonly WorldRequirement[];
  /** D24: readable words on a `MODEL` signpost, by key into `signCopy.ts`. */
  sign?: SignSpec;
}

/** Decorative scene content with no domain meaning. Never raycast-interactive. */
export type ScenerySpec = SceneryBase &
  (
    | /** A square grid of a ground-tile kit piece covering `area`. */
      {
        kind: 'TILED_GROUND';
        assetId: string;
        area: RectZone;
        tileSize: number;
        /** Height of the grid, for a ceiling as well as a floor. Defaults to 0. */
        y?: number;
        /**
         * How the grid meets the edges of `area`:
         *
         * - `INSIDE` (the default): tiles sit wholly inside it, and a partial
         *   last row or column is dropped. Right for a floor inside walls.
         * - `COVER`: the grid is centred and rounded up, so it covers the
         *   whole area and spills slightly past it. Right for open ground and
         *   for trails, where a bare strip at the far edge would show.
         */
        coverage?: TileCoverage;
      } /** A flat colour plane (water, sand) lying on `area` at height `y`. */
    | {
        kind: 'FLAT_PLANE';
        color: number;
        area: RectZone;
        y: number;
        /**
         * LAI-ENV-04 (ADR-074): an Asset Library material or SURFACE texture drawn over it, at
         * the asset's own metres per repeat. Opt-in; until it loads, and wherever it is not
         * published, the colour above is drawn. Decorative only: collision is unchanged.
         */
        materialAssetId?: string;
      } /** A solid colour box over `area` from `minY` to `maxY` (a water channel, a quay wall). */
    | {
        kind: 'BOX';
        color: number;
        area: RectZone;
        minY: number;
        maxY: number;
        /**
         * LAI-ENV-04 (ADR-074): an Asset Library material or SURFACE texture drawn over it, at
         * the asset's own metres per repeat. Opt-in, and never batched with static neighbours; until it loads, and wherever it is not
         * published, the colour above is drawn. Decorative only: collision is unchanged.
         */
        materialAssetId?: string;
        /**
         * Opt in only for decor nothing looks up by id, moves, recolours or
         * hides after the scene is built. The engine then merges it with its
         * neighbours of the same colour into one shared-material mesh (its
         * root group stays, empty). Leave it off for anything an extension
         * reaches through `sceneryRoot`.
         */
        static?: boolean;
      } /** One instanced draw call of a kit piece at many positions. */
    | {
        kind: 'CLUSTER';
        assetId: string;
        positions: readonly ClusterPosition[];
      } /** Individually placed, LOD-aware copies of one piece (e.g. trees with a low-detail variant). */
    | {
        kind: 'LOD_PLACEMENTS';
        assetId: string;
        positions: readonly ClusterPosition[];
      } /** One model placed once, with a full rotation (a shipwreck, a fallen plank). */
    | {
        kind: 'MODEL';
        assetId: string;
        position: Vec3;
        rotation?: Vec3;
        scale?: ScaleSpec;
        /**
         * A clip to loop forever once the model loads, for decoration that
         * breathes (a companion perched on a stone). Scenery is never
         * interactive, so this is the only animation it can have.
         */
        idleClip?: string;
        /**
         * What `position.y` means. `BOTTOM` (the default) stands the model
         * on it, as every asset in the pack is ground-pivoted. `CENTRE`
         * measures the loaded model and drops it by half its own height,
         * which is what a *mounted* height means for a portrait or a
         * tapestry - and measuring beats a table of authored heights that
         * rots the first time an asset is regenerated at a new size.
         */
        anchor?: ModelAnchor;
        /** Drawn in the model's place if it fails to load (TR-7a). */
        placeholderSize?: PlaceholderSize;
      } /**
     * Many copies of one kit piece scattered deterministically through the
     * part of the region the child *cannot* walk on: a tree line, a scree
     * field, a reed bed. Authoring the positions by hand is what a derived
     * boundary is meant to avoid, so the runtime samples `area` on a
     * `spacing` grid, jitters each candidate inside its cell from `seed`,
     * and keeps only those where neither the candidate nor a point
     * `clearance` metres away on either axis is somewhere the child could
     * stand. One instanced draw call, and the same forest on every load.
     */
    | {
        kind: 'SCATTER';
        assetId: string;
        area: RectZone;
        spacing: number;
        /** Any integer. The same seed always yields the same scatter. */
        seed: number;
        /** How far from walkable ground a piece must sit, in meters. */
        clearance: number;
      } /** A straight run of a vertical kit piece (fence, wall, path) tiled between two points. */
    | {
        kind: 'RUN';
        assetId: string;
        from: GroundPoint;
        to: GroundPoint;
        segmentLength: number;
      } /**
     * LAI-ENV-05 (ADR-074): Asset Library sprites (shells, starfish, flowers, distant cards),
     * one draw call for every position. Decorative: no collider, never focused or raycast.
     * Size and placement come from the image's profile unless given here. Nothing is drawn
     * while the image is unpublished. Thinned at the LOW tier like other decor.
     */
    | {
        kind: 'SPRITES';
        spriteAssetId: string;
        positions: readonly ClusterPosition[];
        widthM?: number;
        heightM?: number;
        placement?: 'GROUND' | 'UPRIGHT' | 'BILLBOARD' | 'BILLBOARD_Y';
      } /**
     * LAI-ENV-05: Asset Library ground decals (footprints, a treasure X, runes, arrows): flat
     * quads lying on the ground at each position, with polygon offset. Decorative only.
     */
    | {
        kind: 'DECALS';
        decalAssetId: string;
        positions: readonly ClusterPosition[];
        widthM?: number;
        heightM?: number;
      }
  );

export type ScenerySpecKind = ScenerySpec['kind'];

/** Where the existing NPC System's character stands. Dialogue stays in `src/features/npc/`. */
export interface NpcPlacementSpec {
  /** Semantic entity id the scene emits in `NpcApproached`/`ObjectInteracted`. */
  entityId: string;
  /** An existing `NpcDefinition.id`. */
  npcId: string;
  assetId: string;
  position: GroundPoint;
  yaw?: number;
  /** Child-facing crosshair label, e.g. "Pip". */
  label: string;
  /** Clip to loop once the model loads. Must be one the asset authors. */
  idleClip?: string;
  /** Colour of the stand-in box shown until the model resolves, and kept if it never does. */
  placeholderColor: number;
  /** Size of that stand-in box. Defaults to a small 0.4 x 0.6 x 0.2 m block. */
  placeholderSize?: PlaceholderSize;
  /** The `WorldInteraction` a tap/interact on this NPC triggers. */
  interactionId?: string;
  /** Child-facing verb on the action prompt ("Talk"), with `interactionAssist`. */
  action?: string;
}

/**
 * An object the child can look at and interact with (a toolbox, a treasure
 * chest). Interacting emits `ObjectInteracted` with `entityId`; what that
 * means comes from its `WorldInteraction`.
 */
export interface PropSpec {
  entityId: string;
  /**
   * Height above the floor, for something mounted on a wall (a portrait, a
   * window, a carving) rather than standing on the ground. Defaults to 0.
   */
  elevation?: number;
  /**
   * Absent means an extension draws this one: the runtime still creates its
   * root group, raycasts it and interacts with it, and the extension puts
   * geometry inside through `WorldExtensionContext.entityRoot`. That is how
   * placeholder machinery stays out of the manifest without giving up the
   * generic focus, label and interaction handling.
   */
  assetId?: string;
  position: GroundPoint;
  rotationY?: number;
  /** Child-facing crosshair label. */
  label: string;
  /** Child-facing verb on the action prompt ("Open", "Read"), with `interactionAssist`. */
  action?: string;
  /**
   * What interacting with it means. Absent means an extension owns that
   * (`WorldExtensionContext.interceptInteract`): a plate the child picks up
   * and a lectern they seat it in are moves inside a puzzle, not domain
   * events, and only the finished arrangement is worth one.
   */
  interactionId?: string;
  /** As on a `MODEL`: `CENTRE` drops a wall-mounted prop by half its height. */
  anchor?: ModelAnchor;
  /** A clip played once, held on its last frame, the first time the child interacts (a chest lid opening). */
  interactClip?: string;
  /** Drawn in the model's place if `assetId` fails to load, so it can still be found and used (TR-7a). */
  placeholderSize?: PlaceholderSize;
  /**
   * Present only while these hold, evaluated when the scene is built. Absent
   * means always. Two props sharing one `interactionId` with opposite
   * requirements is how a thing changes with the world (a dark cave and a
   * lit one), the same shape scenery already uses.
   */
  requirements?: readonly WorldRequirement[];
  /** D24: readable words on the prop, by key into `signCopy.ts`. */
  sign?: SignSpec;
}

/**
 * The durable fact some world action records, as data rather than as a call
 * site (Phase 8). The write path is unchanged: the view hands this to
 * `recordWorldChangeOnce`, which is idempotent, with provenance
 * `exploration:<entityId>` - the convention `recordDiscovery` set with
 * `discovery:<id>`, since nothing here came from an adventure session and
 * inventing a session id would make the column lie.
 */
export interface WorldChangeBinding {
  /** `WorldChange.changeType`, e.g. `COLLECTIBLE_FOUND`. */
  changeType: string;
  /** `WorldChange.changeKey`: the key the island's own content already uses. */
  changeKey: string;
  /** Defaults to the manifest's `locationSlug`. Set it only for a region that is not a location. */
  locationSlug?: string;
}

/** A pick-up-able object: interacting emits `CollectiblePickedUp` and removes it from the scene. */
export interface CollectibleSpec {
  entityId: string;
  /** Absent means an extension draws it, as on `PropSpec`. */
  assetId?: string;
  position: GroundPoint;
  /** Height above the ground, for something resting on a roof line or a railing. Defaults to 0. */
  elevation?: number;
  label: string;
  /** Child-facing verb on the action prompt ("Pick up"), with `interactionAssist`. */
  action?: string;
  idleClip?: string;
  /** As on `PropSpec`: drawn if `assetId` fails to load (TR-7a). */
  placeholderSize?: PlaceholderSize;
  /**
   * Present only while these hold, evaluated when the scene is built.
   * Absent means always - which, for a collectible that records a world
   * change, would mean it comes back on the next visit, so validation
   * requires the matching `WORLD_CHANGE_ABSENT` requirement.
   */
  requirements?: readonly WorldRequirement[];
  /** Child-facing toast shown on picking it up, readable aloud. */
  pickUpMessage?: string;
  /** What picking it up durably changes about the island, if anything. */
  worldChange?: WorldChangeBinding;
}

/** A trigger rectangle that emits `PlayerEnteredZone` with `rect.id`. */
export interface ZoneSpec {
  rect: RectZone;
  /** Child-facing toast shown on entering, readable aloud. */
  enterMessage?: string;
}

/**
 * One placed light. Indoors, a region needs more than a sun: a doorway that
 * glows, a hearth corner that is the warmest place in the castle, a library
 * that is its darkest. The outdoor rig (`environment.lighting`) cannot say
 * any of that, and a scene that placed its own lights would be the renderer
 * owning content again.
 */
export interface LightSpec {
  id: string;
  kind: 'POINT';
  position: Vec3;
  /** 24-bit RGB. */
  color: number;
  intensity: number;
  /** Where the light falls to nothing. 0 means never (three's default). */
  distance?: number;
  decay?: number;
  /**
   * Which lights a lower render-quality tier keeps when it can afford fewer
   * than the manifest places (`visual/renderQuality.ts`). Higher survives;
   * ties keep authored order. Absent is 0. Never changes gameplay.
   */
  priority?: number;
  /** Present only while these hold, evaluated when the scene is built. */
  requirements?: readonly WorldRequirement[];
}

/**
 * The procedural patterns a material preset can paint
 * (`visual/surfacePatterns.ts`). Generated in code from a seed: no image
 * file, no licence, nothing to decode (ADR-028's recommended decision).
 */
export const SURFACE_PATTERNS = [
  'PLAIN',
  'FLAGSTONE',
  'ASHLAR',
  'PLANKS',
  'PLASTER',
  'CARPET',
  'PANELS',
  'TILES',
] as const;
export type SurfacePattern = (typeof SURFACE_PATTERNS)[number];

/**
 * A named material every surface using it shares: one material and one
 * texture per preset per scene, however many rooms use it
 * (`docs/regions/storykeeper_castle_art_direction.md` section 4).
 */
export interface MaterialPresetSpec {
  id: string;
  pattern: SurfacePattern;
  /** 24-bit sRGB. The pattern's main colour, and the whole colour when the tier drops textures. */
  baseColor: number;
  /** 24-bit sRGB. Mortar, grain, weave: the pattern's second colour. Defaults to a darker base. */
  accentColor?: number;
  roughness?: number;
  metalness?: number;
  /** 24-bit sRGB glow, for magical surfaces only. */
  emissive?: number;
  emissiveIntensity?: number;
  /** World metres one repeat of the pattern covers, so a texel is one size in every room. */
  metersPerRepeat: number;
  /** Any integer. The same seed always paints the same pattern. Defaults to 1. */
  seed?: number;
  /**
   * LAI-ENV-04 (ADR-074): an Asset Library material or SURFACE texture that replaces the
   * painted pattern on every surface using this preset, once it loads. The painted preset is
   * the fallback (unpublished, retired, a failed download, before it loads). Its own metres
   * per repeat apply; `metersPerRepeat` above still sets the surfaces' UV scale.
   */
  materialAssetId?: string;
}

/** One face of a built surface, in world metres. */
export type SurfaceFace =
  | {
      /** A horizontal rectangle at `y`: facing up for a floor, down for a ceiling. */
      kind: 'FLOOR' | 'CEILING';
      area: RectZone;
      y: number;
    }
  | {
      /** The vertical sides of a box over `area` from `minY` to `maxY`. All four unless `sides` says. */
      kind: 'WALL';
      area: RectZone;
      minY: number;
      maxY: number;
      sides?: readonly WallSide[];
    };

/**
 * Architecture the runtime builds itself rather than loading: floors, walls
 * and ceilings drawn with a material preset and world-scaled UVs, merged
 * into one draw call per surface. Decorative only, never raycast-interactive,
 * and never a collider: collision stays the authored rects
 * (`docs/THREE_WORLD_ASSET_CONVENTIONS.md`, "Collider proxy").
 */
export interface SurfaceSpec {
  id: string;
  materialId: string;
  faces: readonly SurfaceFace[];
  /** Present only while these hold, evaluated when the scene is built. */
  requirements?: readonly WorldRequirement[];
}

/**
 * Atmosphere: drifting motes of dust or magic in a volume. Decorative,
 * never interactive. The particle count is capped by the render-quality
 * tier (none at LOW), and the motes hold still under reduced motion.
 */
export interface EffectSpec {
  kind: 'MOTES';
  id: string;
  area: RectZone;
  minY: number;
  maxY: number;
  /** 24-bit sRGB. */
  color: number;
  /** Before the tier's cap. */
  count: number;
  /** Point size in metres. Defaults to 0.05. */
  size?: number;
  /** Metres per second of drift. Defaults to 0.08. */
  driftSpeed?: number;
  /** Any integer, for the starting positions. Defaults to 1. */
  seed?: number;
  /**
   * LAI-ENV-06 (ADR-074): an Asset Library PARTICLE image (spark, ember, smoke puff, snowflake)
   * drawn on every mote, untinted, with the image's blending and opacity. Until it loads, and
   * wherever it is unpublished, the motes stay plain points in `color`.
   */
  particleAssetId?: string;
  /**
   * LAI-ENV-06: metres per second the cloud rises (smoke, embers) or, negative, falls (petals,
   * ash); each mote wraps from top to bottom of `minY..maxY`. Defaults to 0 (drift only). Still
   * under reduced motion, like the drift.
   */
  riseSpeed?: number;
  requirements?: readonly WorldRequirement[];
}

/** Linear fog: clear nearer than `near`, solid `color` beyond `far`. 0 < near < far <= 1000. */
export interface FogSpec {
  color: number;
  near: number;
  far: number;
}

/** Falling particles around the camera. `kind` is SNOW today; density 0..1 scales the tier budget. */
export interface PrecipitationSpec {
  kind: 'SNOW';
  density: number;
}

/** A far-off, gently waving translucent band (an aurora). At most four; none at LOW. */
export interface SkyRibbonSpec {
  id: string;
  /** Two 24-bit colours, blended from the bottom edge to the top. */
  colors: readonly [number, number];
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
}

/** Decorative weather and sky (`visual/atmosphere.ts`). Absent means none: nothing changes. */
export interface AtmosphereSpec {
  fog?: FogSpec;
  precipitation?: PrecipitationSpec;
  skyRibbons?: readonly SkyRibbonSpec[];
}

/** Purely decorative movement. Never interactive, never emits a domain event. */
export interface AmbientSpec {
  kind: 'SPLINE_LOOP';
  id: string;
  /** Control points of a closed Catmull-Rom loop. At least three. */
  path: readonly Vec3[];
  loopsPerSecond: number;
  appearance: { primitive: 'CONE'; color: number } | { assetId: string };
}

/** Any JSON value. Used for extension configuration, which only its extension interprets. */
export type JsonValue =
  string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/**
 * A registered bespoke mechanic (castle seating puzzle, tide trial, ...).
 * The generic runtime looks `extensionId` up in a registry; it never
 * branches on a location slug. Ordinary locations declare none.
 */
export type PlatformingSettingValue = 'RELAXED' | 'STANDARD' | 'CHALLENGE';

/**
 * What one platforming setting may change (TR2 ER-06). Every field optional and validated against
 * the existing limits; none touches learning content or grading.
 */
export interface PlatformingSettingVariant {
  /** Coyote time and jump buffer, ms (`JUMP_LIMITS`, 0 to 400), over `movement.jump`. */
  jump?: { coyoteTimeMs?: number; jumpBufferMs?: number };
  /** `gameplay.targets` commit dwell, seconds, 0.2 to 2.0. Absent: the setting default (0.8, 0.5, 0.4) unless authored. */
  commitDwellSeconds?: number;
  /** Multiplies every moving platform's speed, 0.5 to 1.5, then clamps to the platform limits. */
  platformSpeedScale?: number;
  /** `enabled: false` removes that hazard (live or engine) for this setting. */
  hazards?: Readonly<Record<string, { enabled: boolean }>>;
  /** Platform ids removed for this setting (live platforms and engine bridge platforms). */
  removePlatforms?: readonly string[];
  /** Optional platforms that exist only for this setting (live platform system). */
  addPlatforms?: readonly PlatformSpec[];
  /** Staff-style tuning merged last, over the scaled values (`PlatformTuning`). */
  platformTuning?: Readonly<Record<string, PlatformTuning>>;
}

export interface ExtensionBinding {
  extensionId: string;
  config: { readonly [key: string]: JsonValue };
}

/** One line of state-dependent copy above the stage; the first match is shown. */
export interface StatusLine {
  requirements?: readonly WorldRequirement[];
  text: string;
}

/** Child-facing screen copy around the canvas. All readable aloud and localizable. */
export interface LocationCopy {
  loading: string;
  instructions: string;
  /**
   * What this place is like right now, in one sentence: "The lighthouse is
   * dark. The Harbor Master is waiting on the dock." The first line whose
   * requirements hold is shown, so a region can tell a child what they
   * changed without a scene reading world state.
   */
  statusLines?: readonly StatusLine[];
  /**
   * Closing notes inside "Things to do here" - how many gears are hidden, or
   * where to look for a rune. Unlike `statusLines`, **every** note whose
   * requirements hold is shown, so a region authors them to be mutually
   * exclusive wherever two would contradict each other.
   */
  thingsToDoNotes?: readonly StatusLine[];
  /** Shown when the child's progress could not be read, instead of failing silently. */
  progressUnavailable?: string;
  /**
   * Toasts about the child's own place in the region. `{checkpoint}` is
   * replaced with the authored checkpoint label, so the copy stays the
   * region's and the labels stay the World State layer's.
   */
  checkpointToasts?: {
    /** On crossing one, e.g. "You found {checkpoint}." */
    found?: string;
    /** On arriving back at a saved one, e.g. "You are back at {checkpoint}." */
    returning?: string;
  };
  /**
   * The non-graphical way out (roadmap section 42: walking in 3D is never
   * the only way to use a screen). `to` follows `WorldAction` NAVIGATE's
   * convention: a path relative to `/island/:childId/`, `''` for the hub.
   */
  altNav: { label: string; to: string };
  /** Shown instead of the scene while `entryRequirements` do not hold. Readable aloud, never a refusal. */
  locked?: string;
}

export interface ThreeLocationManifest {
  schemaVersion: typeof LOCATION_MANIFEST_SCHEMA_VERSION;
  /**
   * Stable key: the same id `RegionCheckpoint.regionId` uses. Not always an
   * `IslandLocation` slug, since Welcome Harbor is the hub rather than a
   * location.
   */
  regionId: string;
  /** The `IslandLocation.slug` this region renders, when it is one. */
  locationSlug?: string;
  worldSlug: string;
  /** Child-facing name. */
  title: string;
  /** Bumped by a content designer when this manifest's content changes. */
  version: number;

  bounds: BoundsSpec;
  /**
   * Ceiling height in metres for an indoor region, default `WALL_HEIGHT` (3). It is the default
   * `maxY` of boundary walls, colliders and zones that author none. Kit wall and ceiling pieces
   * are authored 3 m tall, so a region raising it also owns scaling or replacing them.
   */
  wallHeight?: number;
  environment: EnvironmentSpec;
  checkpoints: CheckpointSpec;
  colliders: readonly ColliderSpec[];
  buildings: readonly BuildingSpec[];
  scenery: readonly ScenerySpec[];
  npcs: readonly NpcPlacementSpec[];
  props: readonly PropSpec[];
  collectibles: readonly CollectibleSpec[];
  zones: readonly ZoneSpec[];
  /** Placed lights, for a region the sun does not reach. */
  lights?: readonly LightSpec[];
  /** Material presets that `surfaces` name. */
  materials?: readonly MaterialPresetSpec[];
  /** Runtime-built textured architecture (floors, walls, ceilings, trim). */
  surfaces?: readonly SurfaceSpec[];
  /** Decorative atmosphere (motes). */
  effects?: readonly EffectSpec[];
  /** Fog, precipitation and sky ribbons. Absent means none. */
  atmosphere?: AtmosphereSpec;
  ambient: readonly AmbientSpec[];
  /** Reuses the existing interaction vocabulary verbatim; see `worldObjects.ts`. */
  interactions: readonly WorldInteraction[];
  /**
   * A secret place's door (SC-R10-01). While these do not hold, the view
   * shows `copy.locked` (or a calm default) and never builds the engine.
   * They are read from the same world state as everything else, so a failed
   * read leaves them unmet and the place closed (fail closed, like the
   * per-region Phaser views' `isLocationUnlocked`). Absent means open to
   * every child, which is every other region's behaviour today.
   */
  entryRequirements?: readonly WorldRequirement[];
  /**
   * LAI-NAV-04B (owner decision D1 option B): a bundled layout whose entry Django decides. The
   * source repository never serves it; the per-child region repository serves it only after the
   * play API's `GET regions/<regionId>/` answers 200 for that child, naming this manifest
   * (`scene.bundledManifest`). A 404 is the calm "not open yet"; any other failure is "couldn't be
   * loaded". No unlock, age band or cached answer is kept on the client. Absent means bundled and
   * open to every child, as before.
   */
  serverArea?: true;
  /**
   * Interactions kept out of "Things to do here" - the one case being a
   * secret. The castle's swaying tapestry is an id and a zone and nothing
   * else, because a secret that announces itself in a list is signage
   * (storyboard beat 12). It stays reachable by walking into the corner.
   */
  hiddenInteractionIds?: readonly string[];
  /**
   * Age bands that get no crosshair label in this region. A region where
   * nothing needs aiming - every choice is somewhere you stand - would
   * otherwise show a three-year-old a reticle implying a control they do not
   * have (`docs/STORYKEEPER_CASTLE_3D_ROADMAP.md` SC-10).
   */
  noReticleBands?: readonly AgeBandValue[];
  /**
   * Child-friendly interaction (Treasure Rush reboot, TR-12). When the
   * centre ray misses, the nearest interactable ahead and within reach takes
   * focus, so a child need not aim precisely; a marker bobs above whatever
   * has focus; and the view shows a tappable action prompt ("Open: Treasure
   * chest") instead of "press E to talk". Off by default, so regions held to
   * parity tests keep their exact behaviour.
   */
  interactionAssist?: boolean;
  /**
   * GitHub #221: guidance toward the child's next activity. With `nextActivity`, a companion
   * that knows the next step (region play) marks its entity in the world, pulses the marker when
   * a world change opens the way, and the HUD shows an edge arrow while it is off screen. Off by
   * default, so no realm changes until its content opts in.
   */
  guidance?: { nextActivity?: boolean };
  /**
   * Which things in this region stand for which options of which adventure
   * steps (Phase 8, `adventureStepBindings.ts`). Empty for a region whose
   * learning all happens on HUD cards; the Adventure Engine still owns every
   * transition and every judgement of correctness.
   */
  adventureBindings: readonly AdventureStepBinding[];
  extensions: readonly ExtensionBinding[];
  copy: LocationCopy;
  /**
   * LAI-JMP-01: player movement tuning. Absent means the defaults, which
   * include jumping (`jumpConfiguration.ts`); `{ jump: { enabled: false } }`
   * keeps the child on the ground here.
   */
  movement?: MovementSpec;
  /**
   * LAI-JMP-02 / LAI-JMP-04: platforms, pressure plates, course checkpoints, hazards and goals
   * (`platforms/platformSpec.ts`). Absent means none: the location plays exactly as before.
   */
  platforming?: PlatformingSpec;
  /**
   * SC-JMP: a different platforming for one age band, replacing `platforming` whole when the
   * child is in that band (`manifestForBand`). The castle gives Sprouts flat floor markers with
   * no colliders where Pathfinders and Explorers get solid pads. The same zones answer either
   * way, so the band changes how a step looks, never what it asks.
   */
  platformingByBand?: Partial<Record<AgeBandValue, PlatformingSpec>>;
  /**
   * TR2 ER-06 (owner decision O-3): a patch per platforming setting (Relaxed, Standard, Challenge),
   * independent of the age band and of mastery, applied by `manifestForSetting` over the base and
   * band-resolved manifest. Absent: every setting plays the manifest exactly as authored.
   */
  platformingBySetting?: Partial<Record<PlatformingSettingValue, PlatformingSettingVariant>>;
  /**
   * LAI-JMP-01a: how the player is seen here: camera perspective and tuning,
   * and the avatar. Absent means the defaults (third-person, switchable, the
   * child's own avatar); `playerPresentation.ts`.
   */
  player?: PlayerPresentationSpec;
}
