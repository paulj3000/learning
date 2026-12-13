/**
 * The walkable grid for guided tap-to-move (LAI-2104S step B1, owner option B).
 *
 * Pure: it is built from an Area's axis-aligned colliders, platforms and hazard areas and
 * answers "may the child's centre stand here". Host terrain height is step B2 (it needs a host
 * `groundHeightAt`, GE-L14), so the terrain is ground 0; raised floors built from boxes are
 * modelled (GE-NAV-VAL-01, below).
 *
 * How things rasterise (documented in `docs/engineering/game-engine/guided-movement.md`):
 * - A cell is a square of `cellSize` metres; it is free when its centre is free.
 * - A collider blocks when the controller's own rules say it blocks the body (GE-L16 clearance
 *   and step height, the same `classifySolidBox` the controller uses): a Solid box is a column
 *   (blocks), an overhead lintel (does not), or below ground (does not); a jumpable box blocks
 *   only when it is taller than a step and starts below the body's top. A path never uses a jump.
 * - A blocking box blocks every point closer than `agentRadius + wallClearance` to its
 *   footprint (rounded corners, as the controller's `footprintDistance`).
 * - A hazard area (feet at or below `belowY`, default 0.05, reach ground) blocks every point
 *   closer than `hazardMargin` to it, unless a static, walkable platform covers the point.
 * - A static platform whose top is within one step of the ground is a walkable surface and
 *   opens the hazard under it; a moving, spinning, vanishing, bouncing or switched platform is
 *   never a path (its rest box only blocks, by the collider rule).
 *
 * Raised floors (GE-NAV-VAL-01): a jumpable collider or a static platform is a floor block (a
 * stair step, a terrace, a crate, a bridge) where it starts below the head of a child standing on
 * the floor under it: nothing walks under it there, so its top is the only way across. Floors
 * stack from the lowest up. One floor per point (no multi-storey layering). A point's height is the
 * top of the highest floor block containing it, else 0. Every blocking rule above is applied at
 * that height (a box blocks a body whose feet are at `h` when it is taller than `h` plus a step
 * and starts below its head), and a hazard never catches feet on a floor. A walking link from one
 * cell to the next may rise at most one step (the controller's step-up) and may drop any amount;
 * so authored stairs, 0.2 m rises within the 0.25 m step, are a walking route up to a terrace,
 * and a taller block is still never climbed. A Solid box is never a floor. The controller's
 * `maxWalkableSlope` limits host terrain only, which this grid does not model yet (B2); boxes
 * are steps, not slopes.
 */

import { EngineError } from '../core/errors';
import type { ColliderKind } from '../contracts/physics';
import type { Vec3Like } from '../contracts/player';
import {
  classifySolidBox,
  DEFAULT_CLEARANCE_MARGIN,
  requiredClearance,
} from '../movement/clearance';
import { DEFAULT_BODY_HEIGHT, DEFAULT_STEP_HEIGHT } from '../movement/firstPersonController';
import { DEFAULT_PLAYER_COLLISION } from '../movement/playerCollision';

/** A point on the ground plane, metres. */
export interface GroundXZ {
  x: number;
  z: number;
}

export interface WalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** A collider as the grid needs it. A `ColliderSpec` fits (TRIGGER boxes are ignored). */
export interface WalkCollider {
  id?: string;
  min: Readonly<Vec3Like>;
  max: Readonly<Vec3Like>;
  kind?: ColliderKind;
  /** True for a low obstacle the controller may hop onto (kind `JUMPABLE`). */
  jumpable?: boolean;
}

export interface WalkPlatform {
  id?: string;
  min: Readonly<Vec3Like>;
  max: Readonly<Vec3Like>;
  /**
   * Static and always present: only then may its top be walked on. Moving, spinning, vanishing,
   * bouncing and switched platforms are `false` (or absent) and are never a path.
   */
  fixed?: boolean;
}

export interface WalkHazard {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Feet at or below this height count as in the hazard. Default 0.05 (the platforming default). */
  belowY?: number;
}

/** A place the child may want to reach: an interaction target, a zone, a checkpoint. */
export type WalkTarget =
  { id: string; x: number; z: number; approachRange?: number } | { id: string; rect: WalkBounds };

export interface WalkabilityInput {
  colliders: readonly WalkCollider[];
  platforms?: readonly WalkPlatform[];
  hazards?: readonly WalkHazard[];
  /** The walkable extent. Absent: the union of every collider, platform and hazard. */
  bounds?: WalkBounds;
  /** Named targets for `isReachable` by id. */
  targets?: readonly WalkTarget[];
}

export interface WalkGridOptions {
  /** Cell side, metres. Default {@link NAV_CELL_SIZE}. Raised automatically past `maxCells`. */
  cellSize?: number;
  /** Largest grid built before the cell size is raised. Default {@link NAV_MAX_CELLS}. */
  maxCells?: number;
  /** Body radius, metres. Default: the controller's `DEFAULT_PLAYER_COLLISION.radius`. */
  agentRadius?: number;
  /** The controller's skin, metres. Default `DEFAULT_PLAYER_COLLISION.skin`. */
  skin?: number;
  /** Extra room kept from every wall so a path never grazes one, metres. Default 0.02. */
  wallClearance?: number;
  /** How far a path stays from a hazard area, metres. Default {@link NAV_HAZARD_MARGIN}. */
  hazardMargin?: number;
  bodyHeight?: number;
  stepHeight?: number;
  /** GE-L16 headroom beyond the body height for a walk-under passage. */
  clearanceMargin?: number;
}

/** Cell side, metres. 0.2 m keeps a 1 m doorway passable (the authored minimum) with room to spare. */
export const NAV_CELL_SIZE = 0.2;
/** Cells in a grid before the cell size is raised (about 126 x 126 m at the default cell size). */
export const NAV_MAX_CELLS = 400_000;
/** The coarsest cell size; an Area too large for it at `maxCells` cannot be gridded. */
export const NAV_MAX_CELL_SIZE = 0.5;
export const NAV_WALL_CLEARANCE = 0.02;
export const NAV_HAZARD_MARGIN = 0.3;
/** Platforms whose top is within a step are walkable (the controller steps up them). */
const EPSILON = 1e-6;
const BUCKET = 2;

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Distance from a ground point to a rectangle's footprint, 0 inside (the controller's measure). */
function rectDistance(rect: Rect, x: number, z: number): number {
  const dx = Math.max(rect.minX - x, 0, x - rect.maxX);
  const dz = Math.max(rect.minZ - z, 0, z - rect.maxZ);
  return Math.hypot(dx, dz);
}

export interface WalkGrid {
  readonly cellSize: number;
  readonly originX: number;
  readonly originZ: number;
  readonly cols: number;
  readonly rows: number;
  /** Distance a path keeps from a blocking wall (agent radius + skin + clearance), metres. */
  readonly wallInflation: number;
  readonly hazardMargin: number;
  /**
   * The narrowest gap a path is guaranteed to use, metres: two inflations plus one cell for the
   * rasterisation. Anything under `2 * wallInflation` is always blocked.
   */
  readonly guaranteedGap: number;
  /** 1 where blocked. Row-major: `row * cols + col`. */
  readonly blocked: Uint8Array;
  inBounds(col: number, row: number): boolean;
  isFreeCell(col: number, row: number): boolean;
  cellOf(x: number, z: number): { col: number; row: number };
  centerOf(col: number, row: number): GroundXZ;
  /** Exact test of one ground point against every wall and hazard (not the grid). */
  isFreeAt(x: number, z: number): boolean;
  /**
   * Whether the straight walk from a to b stays free and never rises more than a step between
   * samples, sampled finer than any obstacle is thick.
   */
  segmentClear(a: GroundXZ, b: GroundXZ): boolean;
  /** GE-NAV-VAL-01: feet height at a point: the highest floor block containing it, else 0. */
  heightAt(x: number, z: number): number;
  /** Feet height of each cell centre (row-major, as `blocked`). */
  readonly heights: Float32Array;
  /**
   * Whether a walking link goes from one free cell to a free neighbour: it may rise at most one
   * step and drop any amount (GE-NAV-VAL-01). Both cells must be free.
   */
  canStep(fromCol: number, fromRow: number, toCol: number, toRow: number): boolean;
  /**
   * GE-NAV-VAL-01: the footprint (bounding rectangle) of the blocking boxes that contain a point,
   * or `null` when nothing blocks there. A large solid object's target point sits inside it; its
   * reach is measured to this footprint's nearest edge, not to the centre.
   */
  footprintAt(x: number, z: number): WalkBounds | null;
  /**
   * GE-NAV-VAL-01: how far a point sits inside the blocking boxes that contain it: the shortest
   * distance from it to the nearest edge of any of them, or `null` when nothing blocks there.
   * Reach to a point inside a solid object is measured as the distance to the point less this
   * inset, so a target deep in a cottage is reached at the cottage wall, while a door in a long
   * wall is reached only near the door (not anywhere along the wall). The smallest inset of the
   * boxes is a lower bound on the way out, so the measure never over-reports reach.
   */
  insetAt(x: number, z: number): number | null;
}

function finite(value: number): boolean {
  return Number.isFinite(value);
}

function assertBox(label: string, min: Readonly<Vec3Like>, max: Readonly<Vec3Like>): void {
  if (
    !finite(min.x) ||
    !finite(min.y) ||
    !finite(min.z) ||
    !finite(max.x) ||
    !finite(max.y) ||
    !finite(max.z) ||
    min.x > max.x ||
    min.y > max.y ||
    min.z > max.z
  ) {
    throw new EngineError('VALIDATION_FAILED', `${label} needs finite bounds with min <= max`);
  }
}

interface Body {
  height: number;
  step: number;
  clearance: number;
}

/** A box the grid keeps: its footprint and how it can block. */
interface WalkBox extends Rect {
  minY: number;
  maxY: number;
  /** A Solid collider, classified against the terrain (ground 0) like the controller does. */
  solid: boolean;
}

/** Whether the controller's rules let this box block a body whose feet are at `feet`. */
function blocksAt(box: WalkBox, feet: number, body: Body): boolean {
  if (box.solid) {
    const cls = classifySolidBox(
      {
        min: { x: box.minX, y: box.minY, z: box.minZ },
        max: { x: box.maxX, y: box.maxY, z: box.maxZ },
      },
      0,
      body.clearance,
    );
    if (cls === 'BELOW_GROUND') return false;
    if (cls === 'OVERHEAD') {
      return box.minY < feet + body.height - EPSILON && box.maxY > feet + EPSILON;
    }
    return true;
  }
  // Jumpable boxes and platforms: blocks only where it is in height and taller than a step.
  return box.maxY > feet + body.step + EPSILON && box.minY < feet + body.height - EPSILON;
}

function inside(rect: Rect, x: number, z: number): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

export function buildWalkGrid(input: WalkabilityInput, options: WalkGridOptions = {}): WalkGrid {
  const agentRadius = options.agentRadius ?? DEFAULT_PLAYER_COLLISION.radius;
  const skin = options.skin ?? DEFAULT_PLAYER_COLLISION.skin;
  const wallInflation = agentRadius + skin + (options.wallClearance ?? NAV_WALL_CLEARANCE);
  const hazardMargin = options.hazardMargin ?? NAV_HAZARD_MARGIN;
  const bodyHeight = options.bodyHeight ?? DEFAULT_BODY_HEIGHT;
  const body = {
    height: bodyHeight,
    step: options.stepHeight ?? DEFAULT_STEP_HEIGHT,
    clearance: requiredClearance(bodyHeight, options.clearanceMargin ?? DEFAULT_CLEARANCE_MARGIN),
  };

  const boxes: WalkBox[] = [];
  const floors: WalkBox[] = [];
  const hazards: (Rect & { belowY: number })[] = [];
  const extent: Rect = {
    minX: Infinity,
    maxX: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  const grow = (r: Rect) => {
    extent.minX = Math.min(extent.minX, r.minX);
    extent.maxX = Math.max(extent.maxX, r.maxX);
    extent.minZ = Math.min(extent.minZ, r.minZ);
    extent.maxZ = Math.max(extent.maxZ, r.maxZ);
  };
  const walkBox = (min: Readonly<Vec3Like>, max: Readonly<Vec3Like>, solid: boolean): WalkBox => ({
    minX: min.x,
    maxX: max.x,
    minZ: min.z,
    maxZ: max.z,
    minY: min.y,
    maxY: max.y,
    solid,
  });
  /** A candidate floor block: jumpable or a static platform, with a top at or above ground. */
  const isFloor = (box: WalkBox) => box.maxY >= -EPSILON;

  for (const collider of input.colliders) {
    assertBox(`Collider "${collider.id ?? '?'}"`, collider.min, collider.max);
    const box = walkBox(collider.min, collider.max, false);
    grow(box);
    if (collider.kind === 'TRIGGER') continue;
    const jumpable = collider.jumpable ?? collider.kind === 'JUMPABLE';
    box.solid = !jumpable;
    boxes.push(box);
    if (jumpable && isFloor(box)) floors.push(box);
  }
  for (const platform of input.platforms ?? []) {
    assertBox(`Platform "${platform.id ?? '?'}"`, platform.min, platform.max);
    // Platforms are jumpable boxes to the controller; only a static one is ever a floor.
    const box = walkBox(platform.min, platform.max, false);
    grow(box);
    boxes.push(box);
    if (platform.fixed === true && isFloor(box)) floors.push(box);
  }
  for (const hazard of input.hazards ?? []) {
    if (
      !finite(hazard.minX) ||
      !finite(hazard.maxX) ||
      !finite(hazard.minZ) ||
      !finite(hazard.maxZ) ||
      hazard.minX > hazard.maxX ||
      hazard.minZ > hazard.maxZ
    ) {
      throw new EngineError(
        'VALIDATION_FAILED',
        `Hazard "${hazard.id ?? '?'}" needs finite bounds with min <= max`,
      );
    }
    grow(hazard);
    const belowY = hazard.belowY ?? 0.05;
    // Feet on the terrain are at 0: a hazard whose belowY is under ground cannot catch a walker.
    if (belowY >= 0) {
      hazards.push({
        minX: hazard.minX,
        maxX: hazard.maxX,
        minZ: hazard.minZ,
        maxZ: hazard.maxZ,
        belowY,
      });
    }
  }

  const bounds: Rect | undefined = input.bounds ?? (finite(extent.minX) ? extent : undefined);
  if (!bounds || !(bounds.maxX > bounds.minX) || !(bounds.maxZ > bounds.minZ)) {
    throw new EngineError(
      'VALIDATION_FAILED',
      'A walk grid needs bounds, or at least one collider that gives it an extent',
    );
  }
  for (const value of [bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ]) {
    if (!finite(value))
      throw new EngineError('VALIDATION_FAILED', 'Walk grid bounds must be finite');
  }

  const maxCells = options.maxCells ?? NAV_MAX_CELLS;
  let cellSize = options.cellSize ?? NAV_CELL_SIZE;
  if (!(cellSize > 0)) throw new EngineError('VALIDATION_FAILED', 'cellSize must be positive');
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  if ((width / cellSize) * (depth / cellSize) > maxCells) {
    cellSize = Math.max(cellSize, Math.sqrt((width * depth) / maxCells));
    if (cellSize > NAV_MAX_CELL_SIZE) {
      throw new EngineError(
        'VALIDATION_FAILED',
        `Area is too large for a walk grid (${width.toFixed(0)} x ${depth.toFixed(0)} m)`,
        { cellSize },
      );
    }
  }
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(depth / cellSize));
  const originX = bounds.minX;
  const originZ = bounds.minZ;

  // Spatial hash for the exact point test: each rect lands in every bucket it can affect.
  const buckets = new Map<number, { boxes: number[]; hazards: number[]; floors: number[] }>();
  const bucketKey = (bx: number, bz: number) => bx * 100_003 + bz;
  const bucketOf = (v: number, origin: number) => Math.floor((v - origin) / BUCKET);
  const slot = (bx: number, bz: number) => {
    const key = bucketKey(bx, bz);
    let entry = buckets.get(key);
    if (!entry) {
      entry = { boxes: [], hazards: [], floors: [] };
      buckets.set(key, entry);
    }
    return entry;
  };
  const insert = (rects: Rect[], kind: 'boxes' | 'hazards' | 'floors', reach: number) => {
    rects.forEach((rect, index) => {
      const x0 = bucketOf(rect.minX - reach, originX);
      const x1 = bucketOf(rect.maxX + reach, originX);
      const z0 = bucketOf(rect.minZ - reach, originZ);
      const z1 = bucketOf(rect.maxZ + reach, originZ);
      for (let bx = x0; bx <= x1; bx += 1) {
        for (let bz = z0; bz <= z1; bz += 1) slot(bx, bz)[kind].push(index);
      }
    });
  };
  insert(boxes, 'boxes', wallInflation);
  insert(hazards, 'hazards', hazardMargin);
  // Lowest first, so a bucket's floors stack in order (indices into the sorted list).
  floors.sort((a, b) => a.minY - b.minY);
  insert(floors, 'floors', 0);
  const entryAt = (x: number, z: number) =>
    buckets.get(bucketKey(bucketOf(x, originX), bucketOf(z, originZ)));

  /**
   * Feet height and whether a floor block holds the point (which no hazard can catch). Floors
   * (sorted by their bottom) stack: one counts when it starts below the head of a child standing
   * on the floor so far; a higher one is overhead.
   */
  const supportAt = (x: number, z: number): { height: number; onFloor: boolean } => {
    const entry = entryAt(x, z);
    let height = 0;
    let onFloor = false;
    for (const index of entry?.floors ?? []) {
      const floor = floors[index];
      if (!inside(floor, x, z) || floor.minY >= height + body.height - EPSILON) continue;
      onFloor = true;
      height = Math.max(height, floor.maxY);
    }
    return { height, onFloor };
  };
  const heightAt = (x: number, z: number): number => supportAt(x, z).height;

  const isFreeAt = (x: number, z: number): boolean => {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    const entry = entryAt(x, z);
    if (!entry) return true;
    const { height, onFloor } = supportAt(x, z);
    for (const index of entry.boxes) {
      const box = boxes[index];
      if (rectDistance(box, x, z) < wallInflation - EPSILON && blocksAt(box, height, body)) {
        return false;
      }
    }
    if (onFloor) return true;
    for (const index of entry.hazards) {
      const hazard = hazards[index];
      if (height <= hazard.belowY && rectDistance(hazard, x, z) < hazardMargin - EPSILON) {
        return false;
      }
    }
    return true;
  };

  const footprintAt = (x: number, z: number): WalkBounds | null => {
    const entry = entryAt(x, z);
    if (!entry) return null;
    const height = heightAt(x, z);
    let found: WalkBounds | null = null;
    for (const index of entry.boxes) {
      const box = boxes[index];
      if (!inside(box, x, z) || !blocksAt(box, height, body)) continue;
      found = found
        ? {
            minX: Math.min(found.minX, box.minX),
            maxX: Math.max(found.maxX, box.maxX),
            minZ: Math.min(found.minZ, box.minZ),
            maxZ: Math.max(found.maxZ, box.maxZ),
          }
        : { minX: box.minX, maxX: box.maxX, minZ: box.minZ, maxZ: box.maxZ };
    }
    return found;
  };

  const insetAt = (x: number, z: number): number | null => {
    const entry = entryAt(x, z);
    if (!entry) return null;
    const height = heightAt(x, z);
    let inset: number | null = null;
    for (const index of entry.boxes) {
      const box = boxes[index];
      if (!inside(box, x, z) || !blocksAt(box, height, body)) continue;
      const depth = Math.min(x - box.minX, box.maxX - x, z - box.minZ, box.maxZ - z);
      inset = inset === null ? depth : Math.min(inset, depth);
    }
    return inset;
  };

  const blocked = new Uint8Array(cols * rows);
  const heights = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = originX + (col + 0.5) * cellSize;
      const z = originZ + (row + 0.5) * cellSize;
      if (!isFreeAt(x, z)) blocked[row * cols + col] = 1;
      heights[row * cols + col] = heightAt(x, z);
    }
  }
  const isFreeCell = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < cols && row < rows && blocked[row * cols + col] === 0;

  const SAMPLE = 0.1;
  const grid: WalkGrid = {
    cellSize,
    originX,
    originZ,
    cols,
    rows,
    wallInflation,
    hazardMargin,
    guaranteedGap: 2 * wallInflation + cellSize,
    blocked,
    heights,
    inBounds: (col, row) => col >= 0 && row >= 0 && col < cols && row < rows,
    isFreeCell,
    canStep: (fromCol, fromRow, toCol, toRow) =>
      isFreeCell(fromCol, fromRow) &&
      isFreeCell(toCol, toRow) &&
      heights[toRow * cols + toCol] - heights[fromRow * cols + fromCol] <= body.step + EPSILON,
    heightAt,
    footprintAt,
    insetAt,
    cellOf: (x, z) => ({
      col: Math.min(cols - 1, Math.max(0, Math.floor((x - originX) / cellSize))),
      row: Math.min(rows - 1, Math.max(0, Math.floor((z - originZ) / cellSize))),
    }),
    centerOf: (col, row) => ({
      x: originX + (col + 0.5) * cellSize,
      z: originZ + (row + 0.5) * cellSize,
    }),
    isFreeAt,
    segmentClear(a, b) {
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(length / SAMPLE));
      let previous = heightAt(a.x, a.z);
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        if (!isFreeAt(x, z)) return false;
        const height = heightAt(x, z);
        if (height - previous > body.step + EPSILON) return false;
        previous = height;
      }
      return true;
    },
  };
  return grid;
}
