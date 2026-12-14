/**
 * ER-11 discrete-state mechanisms: a prop that turns 90° or slides between authored stops, one
 * step at a time, when a switch or plate changes a world signal (temple blocks, bookcases, shelf
 * doors, clock hands, crystal mirrors).
 *
 * Rules:
 * - **Deterministic steps.** Requests (a signal change, `advance`, `setStep`) are queued and
 *   taken one at a time on the fixed `dt`; a step lasts `stepSeconds` (longer under reduced
 *   motion). The same inputs give the same steps on every device and in tests.
 * - **Axis-aligned colliders per state.** Turns are quarter turns only, so every state's
 *   colliders are axis-aligned boxes (no rotated boxes). The old state's colliders stay until
 *   the step ends; then each part's collider moves to its new state.
 * - **Never traps the child.** When a step starts with the child in the space the prop sweeps
 *   through, the engine asks the host to move the child to a safe point (`consumeSafeMove`,
 *   `MechanismSafeMoveRequested`). A part's new collider is placed only once the child no
 *   longer overlaps it, the same rule as `doors.ts` (`BODY_CLEARANCE`), so a collider never
 *   appears on top of the child.
 * - Driven by the signal board (`triggers.ts` switches and plates) and rotating in the same
 *   +Y sense as the turntables in `platforms.ts` (`yawOf`), so a host turns the mesh the same way.
 *
 * Presentation only: `MechanismRotated` and `MechanismMoved` (declared below, beside the other capability events). The
 * engine never grades a mechanism's state; a puzzle reads its signal or `stepOf`.
 */

import { defineComponent } from '../core/entities';
import { defineService } from '../core/services';
import type { ValidationIssue } from '../core/errors';
import type { Vec3Like } from '../contracts/player';
import { PhysicsProviderService, type ColliderKind } from '../contracts/physics';
import {
  emitPresentation,
  entityKey,
  isReducedMotion,
  playerPosition,
  REDUCED_MOTION_SPEED_SCALE,
  signalBoard,
} from './common';
import { BODY_CLEARANCE } from './doors';
import type { GameplayCapabilityDefinition } from './layout';
import { configRoot, Issues } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /**
     * ER-11: a mechanism step started with the child in its swept space; the host moves the
     * child to `position` (also returned once by `MechanismsApi.consumeSafeMove`). Never a
     * recovery, never a claim.
     */
    MechanismSafeMoveRequested: { mechanismId: string; position: Readonly<Vec3Like> };
    /**
     * ER-11: a discrete mechanism (`gameplay.mechanisms`) started a quarter turn to `step`.
     * `yawDegrees` is its continuous turn about +Y once there (turntable sense) and `seconds` how
     * long the turn takes; its colliders follow when the turn ends. Presentation only.
     */
    MechanismRotated: { id: string; step: number; yawDegrees: number; seconds: number };
    /** ER-11: a discrete mechanism started a slide to stop `step` (`offset` from its pivot). */
    MechanismMoved: {
      id: string;
      step: number;
      offset: { x: number; y: number; z: number };
      seconds: number;
    };
  }
}

export type MechanismKind = 'ROTATE' | 'SLIDE';
/** At the last step: `WRAP` back to step 0 (four quarter turns), or `BOUNCE` back down. */
export type MechanismEndRule = 'WRAP' | 'BOUNCE';
export type MechanismPhase = 'IDLE' | 'MOVING' | 'SETTLING';

export interface MechanismPartSpec {
  /** Bottom centre of the part relative to the pivot, at step 0. */
  offset: Vec3Like;
  /** Width (x), height (y) and depth (z) at step 0. */
  size: Vec3Like;
}

export interface MechanismSpec {
  id: string;
  kind: MechanismKind;
  /** The turn centre (ROTATE) or the origin the stops are measured from (SLIDE). */
  pivot: Vec3Like;
  parts: MechanismPartSpec[];
  /** SLIDE only: the offset of each stop from the pivot (2 to 8). */
  stops: Vec3Like[];
  /** ROTATE: 2 to 4 quarter-turn states. SLIDE: the number of stops. */
  stepCount: number;
  /** ROTATE: +1 turns the positive +Y way (as a turntable with a positive spin), -1 the other. */
  turnDirection: 1 | -1;
  atEnd: MechanismEndRule;
  /** Each change (or rising edge) of this signal asks for one step. */
  advanceSignalId?: string;
  advanceOn: 'CHANGE' | 'RISE';
  /** Two-state mechanisms: step 1 while this signal is on, step 0 while off. */
  followSignalId?: string;
  initialStep: number;
  stepSeconds: number;
  colliderKind: Exclude<ColliderKind, 'TRIGGER'>;
  /** Where the child is moved when caught in the swept space. Default: just outside it. */
  safePoint?: Vec3Like;
}

export interface MechanismsConfig {
  mechanisms: MechanismSpec[];
}

export interface Box {
  min: Vec3Like;
  max: Vec3Like;
}

type Request = { kind: 'ADVANCE' } | { kind: 'TARGET'; step: number };

export interface MechanismState {
  spec: MechanismSpec;
  phase: MechanismPhase;
  /** The current (or, while moving, the target) step. */
  step: number;
  fromStep: number;
  /** 0 to 1 through the current step. */
  progress: number;
  /** BOUNCE: the way the next `advance` goes. */
  heading: 1 | -1;
  /** ROTATE: signed quarter turns about +Y so far (continuous, for presentation). */
  quarterTurns: number;
  fromQuarterTurns: number;
  /** Which parts currently have a collider (a part waits while the child overlaps it). */
  placed: boolean[];
  queue: Request[];
  /** Seconds until a still-blocked SETTLING asks for another safe move. */
  retry: number;
}
export const MechanismComponent = defineComponent<MechanismState>('gameplay.mechanism');

export interface MechanismSnapshot {
  id: string;
  kind: MechanismKind;
  step: number;
  phase: MechanismPhase;
  progress: number;
  yaw: number;
  offset: Vec3Like;
}

export interface MechanismsApi {
  /** Queues one step (the same as one signal change). False for an unknown id. */
  advance(mechanismId: string): boolean;
  /** Queues steps toward `step`, one at a time. False for an unknown id or step. */
  setStep(mechanismId: string, step: number): boolean;
  /** The current step (the target step while moving). */
  stepOf(mechanismId: string): number | undefined;
  phaseOf(mechanismId: string): MechanismPhase | undefined;
  /** ROTATE: the turn about +Y in radians, eased through a step (turntable sense). 0 for SLIDE. */
  yawOf(mechanismId: string): number | undefined;
  /** SLIDE: the offset from the pivot, through a step. Zero for ROTATE. */
  offsetOf(mechanismId: string): Vec3Like | undefined;
  /** The axis-aligned box of each part at a step (what its collider is in that state). */
  boxesAt(mechanismId: string, step: number): Box[] | undefined;
  /** A pending safe move for the host (clears it), else null. */
  consumeSafeMove(): { mechanismId: string; position: Vec3Like } | null;
  snapshot(): MechanismSnapshot[];
}
export const MechanismsService = defineService<MechanismsApi>('gameplay.mechanisms');

export const MECHANISM_LIMITS = {
  maxMechanisms: 64,
  maxParts: 8,
  maxStops: 8,
  maxQueued: 8,
} as const;

/** Body height for the swept-space test (the same figure the doors use). */
const BODY_HEIGHT = 1.7;
/** Extra margin past `BODY_CLEARANCE` for the default safe point. */
const SAFE_MARGIN = 0.1;
/** A still-blocked mechanism asks for another safe move this often. */
const RETRY_SECONDS = 1;

// --- pure geometry -----------------------------------------------------------------------

/** Rotates (x, z) by `quarters` quarter turns about +Y, exactly (turntable sense). */
export function rotateQuarter(x: number, z: number, quarters: number): { x: number; z: number } {
  switch (((quarters % 4) + 4) % 4) {
    case 1:
      return { x: z, z: -x };
    case 2:
      return { x: -x, z: -z };
    case 3:
      return { x: -z, z: x };
    default:
      return { x, z };
  }
}

function quartersAt(spec: MechanismSpec, step: number): number {
  return spec.kind === 'ROTATE' ? step * spec.turnDirection : 0;
}

function stopAt(spec: MechanismSpec, step: number): Vec3Like {
  return spec.kind === 'SLIDE' ? spec.stops[step]! : { x: 0, y: 0, z: 0 };
}

/** The axis-aligned box of every part at `step`. */
export function mechanismBoxesAt(spec: MechanismSpec, step: number): Box[] {
  const q = quartersAt(spec, step);
  const stop = stopAt(spec, step);
  return spec.parts.map((part) => {
    const c = rotateQuarter(part.offset.x, part.offset.z, q);
    const odd = Math.abs(q) % 2 === 1;
    const hx = (odd ? part.size.z : part.size.x) / 2;
    const hz = (odd ? part.size.x : part.size.z) / 2;
    const x = spec.pivot.x + stop.x + c.x;
    const z = spec.pivot.z + stop.z + c.z;
    const y = spec.pivot.y + stop.y + part.offset.y;
    return {
      min: { x: x - hx, y, z: z - hz },
      max: { x: x + hx, y: y + part.size.y, z: z + hz },
    };
  });
}

function unionBox(a: Box, b: Box): Box {
  return {
    min: {
      x: Math.min(a.min.x, b.min.x),
      y: Math.min(a.min.y, b.min.y),
      z: Math.min(a.min.z, b.min.z),
    },
    max: {
      x: Math.max(a.max.x, b.max.x),
      y: Math.max(a.max.y, b.max.y),
      z: Math.max(a.max.z, b.max.z),
    },
  };
}

/** x/z bounds of the arc a point at radius `r` and polar angle `start` sweeps to `end`. */
function arcBounds(r: number, start: number, end: number) {
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const xs = [r * Math.cos(start), r * Math.cos(end)];
  const zs = [r * Math.sin(start), r * Math.sin(end)];
  for (let k = Math.ceil(lo / (Math.PI / 2) - 1e-9); k * (Math.PI / 2) <= hi + 1e-9; k += 1) {
    const a = k * (Math.PI / 2);
    xs.push(r * Math.cos(a));
    zs.push(r * Math.sin(a));
  }
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

/**
 * The axis-aligned bounds of the space each part sweeps through from step `from` to step `to`
 * (one step). A slide sweeps the union of both boxes; a quarter turn sweeps the corner arcs.
 */
export function mechanismSweptBoxes(spec: MechanismSpec, from: number, to: number): Box[] {
  const fromBoxes = mechanismBoxesAt(spec, from);
  const toBoxes = mechanismBoxesAt(spec, to);
  if (spec.kind === 'SLIDE') {
    return fromBoxes.map((box, i) => unionBox(box, toBoxes[i]!));
  }
  const sign = Math.sign(turnQuartersBetween(spec, from, to));
  return fromBoxes.map((box, i) => {
    let swept = unionBox(box, toBoxes[i]!);
    for (const x of [box.min.x, box.max.x]) {
      for (const z of [box.min.z, box.max.z]) {
        const dx = x - spec.pivot.x;
        const dz = z - spec.pivot.z;
        // rotateQuarter maps polar angle φ to φ - turn, so a positive turn sweeps the angle down.
        const phi = Math.atan2(dz, dx);
        const arc = arcBounds(Math.hypot(dx, dz), phi, phi - (sign * Math.PI) / 2);
        swept = unionBox(swept, {
          min: { x: spec.pivot.x + arc.minX, y: box.min.y, z: spec.pivot.z + arc.minZ },
          max: { x: spec.pivot.x + arc.maxX, y: box.max.y, z: spec.pivot.z + arc.maxZ },
        });
      }
    }
    return swept;
  });
}

/** Signed quarter turns from one ROTATE step to the next (a wrap 3 -> 0 keeps turning on). */
function turnQuartersBetween(spec: MechanismSpec, from: number, to: number): number {
  const forward = to === (from + 1) % spec.stepCount && !(spec.atEnd === 'BOUNCE' && to < from);
  return (forward ? 1 : -1) * spec.turnDirection;
}

/** Does the child's body (feet at `p`) overlap the box, with the doors' clearance? */
export function bodyOverlapsBox(p: Readonly<Vec3Like>, box: Box): boolean {
  return (
    p.x >= box.min.x - BODY_CLEARANCE &&
    p.x <= box.max.x + BODY_CLEARANCE &&
    p.z >= box.min.z - BODY_CLEARANCE &&
    p.z <= box.max.z + BODY_CLEARANCE &&
    p.y < box.max.y &&
    p.y + BODY_HEIGHT > box.min.y
  );
}

/** Every one-step transition a mechanism can make (for validation). */
function transitions(spec: MechanismSpec): [number, number][] {
  const out: [number, number][] = [];
  for (let s = 0; s + 1 < spec.stepCount; s += 1) {
    out.push([s, s + 1], [s + 1, s]);
  }
  if (spec.atEnd === 'WRAP') {
    out.push([spec.stepCount - 1, 0]);
  }
  return out;
}

/** The default safe point: just outside the swept bounds, on the side nearest the child. */
export function defaultSafePoint(swept: Box[], child: Readonly<Vec3Like>): Vec3Like {
  const all = swept.reduce(unionBox);
  const pad = BODY_CLEARANCE + SAFE_MARGIN;
  const options = [
    { d: child.x - all.min.x, at: { x: all.min.x - pad, z: child.z } },
    { d: all.max.x - child.x, at: { x: all.max.x + pad, z: child.z } },
    { d: child.z - all.min.z, at: { x: child.x, z: all.min.z - pad } },
    { d: all.max.z - child.z, at: { x: child.x, z: all.max.z + pad } },
  ];
  // Ties resolve in this fixed order, so the choice is deterministic.
  const best = options.reduce((a, b) => (b.d < a.d ? b : a));
  return { x: best.at.x, y: child.y, z: best.at.z };
}

// --- validation --------------------------------------------------------------------------

export function validateMechanismsConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const mechanisms = issues.records(
    root.mechanisms,
    'mechanisms',
    (item, path): MechanismSpec => {
      const kind = issues.oneOf<MechanismKind>(item.kind, `${path}.kind`, ['ROTATE', 'SLIDE']);
      const parts = issues.records(
        item.parts,
        `${path}.parts`,
        (part, partPath): MechanismPartSpec => {
          const size = issues.vec3(part.size, `${partPath}.size`, 50);
          if (size.x <= 0 || size.y <= 0 || size.z <= 0) {
            issues.add(`${partPath}.size`, 'every dimension must be positive');
          }
          const offset = part.offset ?? { x: 0, y: 0, z: 0 };
          return { offset: issues.vec3(offset, `${partPath}.offset`, 50), size };
        },
        () => '',
        MECHANISM_LIMITS.maxParts,
      );
      if (parts.length === 0) {
        issues.add(`${path}.parts`, 'needs at least one part');
      }
      let stops: Vec3Like[] = [];
      let stepCount: number;
      if (kind === 'SLIDE') {
        if (
          !Array.isArray(item.stops) ||
          item.stops.length < 2 ||
          item.stops.length > MECHANISM_LIMITS.maxStops
        ) {
          issues.add(`${path}.stops`, `a slide needs 2 to ${MECHANISM_LIMITS.maxStops} stops`);
        } else {
          stops = item.stops.map((stop, i) => issues.vec3(stop, `${path}.stops[${i}]`, 50));
        }
        stepCount = Math.max(stops.length, 2);
      } else {
        if (item.stops !== undefined) {
          issues.add(`${path}.stops`, 'only a slide has stops');
        }
        stepCount = issues.num(item.stepCount, `${path}.stepCount`, 2, 4, 4);
        if (!Number.isInteger(stepCount)) {
          issues.add(`${path}.stepCount`, 'must be a whole number');
        }
      }
      const atEnd = issues.oneOf<MechanismEndRule>(
        item.atEnd,
        `${path}.atEnd`,
        ['WRAP', 'BOUNCE'],
        kind === 'ROTATE' && stepCount === 4 ? 'WRAP' : 'BOUNCE',
      );
      if (kind === 'ROTATE' && atEnd === 'WRAP' && stepCount !== 4) {
        issues.add(`${path}.atEnd`, 'a turn wraps only with 4 quarter-turn steps; use BOUNCE');
      }
      const turn = issues.num(item.turnDirection, `${path}.turnDirection`, -1, 1, 1);
      if (turn !== 1 && turn !== -1) {
        issues.add(`${path}.turnDirection`, 'must be 1 or -1');
      }
      const advanceSignalId = issues.optionalId(item.advanceSignalId, `${path}.advanceSignalId`);
      const followSignalId = issues.optionalId(item.followSignalId, `${path}.followSignalId`);
      if (advanceSignalId !== undefined && followSignalId !== undefined) {
        issues.add(`${path}.followSignalId`, 'use advanceSignalId or followSignalId, not both');
      }
      if (followSignalId !== undefined && stepCount !== 2) {
        issues.add(`${path}.followSignalId`, 'following a signal needs exactly 2 steps');
      }
      const initialStep = issues.num(item.initialStep, `${path}.initialStep`, 0, stepCount - 1, 0);
      if (!Number.isInteger(initialStep)) {
        issues.add(`${path}.initialStep`, 'must be a whole number');
      }
      return {
        id: issues.id(item.id, `${path}.id`),
        kind,
        pivot: issues.vec3(item.pivot, `${path}.pivot`),
        parts,
        stops,
        stepCount,
        turnDirection: turn === -1 ? -1 : 1,
        atEnd,
        advanceSignalId,
        advanceOn: issues.oneOf(
          item.advanceOn,
          `${path}.advanceOn`,
          ['CHANGE', 'RISE'] as const,
          'CHANGE',
        ),
        followSignalId,
        initialStep,
        stepSeconds: issues.num(item.stepSeconds, `${path}.stepSeconds`, 0.2, 4, 0.8),
        colliderKind: issues.oneOf(
          item.colliderKind,
          `${path}.colliderKind`,
          ['SOLID', 'JUMPABLE'] as const,
          'SOLID',
        ),
        safePoint:
          item.safePoint === undefined
            ? undefined
            : issues.vec3(item.safePoint, `${path}.safePoint`),
      };
    },
    (m) => m.id,
    MECHANISM_LIMITS.maxMechanisms,
  );
  if (issues.ok) {
    mechanisms.forEach((spec, index) => {
      if (!spec.safePoint) {
        return;
      }
      const point = spec.safePoint;
      for (const [from, to] of transitions(spec)) {
        if (mechanismSweptBoxes(spec, from, to).some((box) => bodyOverlapsBox(point, box))) {
          issues.add(
            `mechanisms[${index}].safePoint`,
            `is inside the space the mechanism sweeps from step ${from} to ${to}`,
          );
          return;
        }
      }
    });
  }
  return issues.result<MechanismsConfig>({ mechanisms });
}

/**
 * Cross-checks: a safe point is never on a moving, turning, falling or bouncing platform (the
 * checkpoint rule), nor in another mechanism's swept space.
 */
export function validateMechanismsAgainstLayout(
  config: MechanismsConfig,
  platforms: readonly {
    id: string;
    position: Vec3Like;
    size: Vec3Like;
    moving?: unknown;
    falling?: unknown;
    bounceHeight?: number;
    spinDegreesPerSecond?: number;
  }[],
): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  for (const spec of config.mechanisms) {
    const point = spec.safePoint;
    if (!point) {
      continue;
    }
    for (const platform of platforms) {
      const unstable =
        platform.moving ||
        platform.falling ||
        platform.bounceHeight !== undefined ||
        platform.spinDegreesPerSecond;
      if (
        unstable &&
        Math.abs(point.x - platform.position.x) <= platform.size.x / 2 &&
        Math.abs(point.z - platform.position.z) <= platform.size.z / 2 &&
        Math.abs(point.y - (platform.position.y + platform.size.y)) <= 0.5
      ) {
        out.push({
          path: `mechanisms.${spec.id}.safePoint`,
          message: `stands on unstable platform "${platform.id}"; a safe point must be still ground`,
        });
      }
    }
    for (const other of config.mechanisms) {
      if (other.id === spec.id) {
        continue;
      }
      const hit = transitions(other).some(([from, to]) =>
        mechanismSweptBoxes(other, from, to).some((box) => bodyOverlapsBox(point, box)),
      );
      if (hit) {
        out.push({
          path: `mechanisms.${spec.id}.safePoint`,
          message: `is inside the space mechanism "${other.id}" sweeps`,
        });
      }
    }
  }
  return out;
}

// --- capability --------------------------------------------------------------------------

export const MECHANISMS_CAPABILITY_ID = 'gameplay.mechanisms';

function colliderId(spec: MechanismSpec, part: number): string {
  return `mechanism:${spec.id}#${part}`;
}

function nextStep(state: MechanismState, request: Request): number {
  const { spec, step } = state;
  if (request.kind === 'TARGET') {
    return request.step === step ? step : step + Math.sign(request.step - step);
  }
  if (spec.atEnd === 'WRAP') {
    return (step + 1) % spec.stepCount;
  }
  let heading = state.heading;
  if (step + heading < 0 || step + heading >= spec.stepCount) {
    heading = heading === 1 ? -1 : 1;
  }
  state.heading = heading;
  return step + heading;
}

export const mechanismsCapability: GameplayCapabilityDefinition<MechanismsConfig> = {
  id: MECHANISMS_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'ER-11 discrete-state mechanisms: signal-driven 90° turns and slides with per-state axis-aligned colliders that never trap the child.',
  defaults: { mechanisms: [] },
  validate: validateMechanismsConfig,
  validateLayout(layout) {
    if (!layout.mechanisms) {
      return [];
    }
    return validateMechanismsAgainstLayout(layout.mechanisms, layout.platforms?.platforms ?? []);
  },
  install(runtime, config) {
    const { world } = runtime;
    const physics = runtime.services.require(PhysicsProviderService);
    const signals = signalBoard(runtime);
    let safeMove: { mechanismId: string; position: Vec3Like } | null = null;

    const find = (id: string) => {
      const entity = world.bySemanticId(entityKey('mechanism', id));
      return entity === undefined ? undefined : world.get(entity, MechanismComponent);
    };
    const all = () => world.query(MechanismComponent).map((e) => world.get(e, MechanismComponent)!);

    const enqueue = (state: MechanismState, request: Request) => {
      if (state.queue.length >= MECHANISM_LIMITS.maxQueued) {
        runtime.diagnostics.warn('MECHANISM_QUEUE_FULL', { mechanism: state.spec.id });
        return;
      }
      state.queue.push(request);
    };

    const requestSafeMove = (state: MechanismState, swept: Box[]) => {
      const child = playerPosition(runtime);
      if (!child) {
        return;
      }
      const position = state.spec.safePoint
        ? { ...state.spec.safePoint }
        : defaultSafePoint(swept, child);
      safeMove = { mechanismId: state.spec.id, position };
      emitPresentation(runtime, 'MechanismSafeMoveRequested', {
        mechanismId: state.spec.id,
        position,
      });
    };

    /** Puts each part's collider at the current step, holding any part the child overlaps. */
    const placeParts = (state: MechanismState): boolean => {
      const child = playerPosition(runtime);
      const boxes = mechanismBoxesAt(state.spec, state.step);
      let allPlaced = true;
      boxes.forEach((box, i) => {
        const id = colliderId(state.spec, i);
        if (child && bodyOverlapsBox(child, box)) {
          // The doors rule: never put a collider on top of the child; wait until they are clear.
          if (state.placed[i]) {
            physics.removeCollider(id);
            state.placed[i] = false;
          }
          allPlaced = false;
          return;
        }
        if (state.placed[i]) {
          physics.updateCollider(id, box.min, box.max);
        } else {
          physics.addCollider({ id, kind: state.spec.colliderKind, min: box.min, max: box.max });
          state.placed[i] = true;
        }
      });
      return allPlaced;
    };

    for (const spec of config.mechanisms) {
      // A followed signal decides the starting state (no event: nothing moved).
      const step =
        spec.followSignalId !== undefined
          ? Number(signals.get(spec.followSignalId))
          : spec.initialStep;
      const state: MechanismState = {
        spec,
        phase: 'IDLE',
        step,
        fromStep: step,
        progress: 1,
        heading: 1,
        quarterTurns: quartersAt(spec, step),
        fromQuarterTurns: quartersAt(spec, step),
        placed: spec.parts.map(() => false),
        queue: [],
        retry: 0,
      };
      world.add(world.create(entityKey('mechanism', spec.id)), MechanismComponent, state);
      if (!placeParts(state)) {
        state.phase = 'SETTLING';
      }
    }

    const stopListening = signals.onChange((signalId, value) => {
      for (const state of all()) {
        const { spec } = state;
        if (spec.advanceSignalId === signalId && (spec.advanceOn === 'CHANGE' || value)) {
          enqueue(state, { kind: 'ADVANCE' });
        } else if (spec.followSignalId === signalId) {
          enqueue(state, { kind: 'TARGET', step: value ? 1 : 0 });
        }
      }
    });

    const startStep = (state: MechanismState, to: number) => {
      const { spec } = state;
      const from = state.step;
      state.fromStep = from;
      state.fromQuarterTurns = state.quarterTurns;
      if (spec.kind === 'ROTATE') {
        state.quarterTurns += turnQuartersBetween(spec, from, to);
      }
      state.step = to;
      state.progress = 0;
      state.phase = 'MOVING';
      const seconds =
        spec.stepSeconds / (isReducedMotion(runtime) ? REDUCED_MOTION_SPEED_SCALE : 1);
      if (spec.kind === 'ROTATE') {
        emitPresentation(runtime, 'MechanismRotated', {
          id: spec.id,
          step: to,
          yawDegrees: state.quarterTurns * 90,
          seconds,
        });
      } else {
        const stop = spec.stops[to]!;
        emitPresentation(runtime, 'MechanismMoved', {
          id: spec.id,
          step: to,
          offset: { x: stop.x, y: stop.y, z: stop.z },
          seconds,
        });
      }
      const child = playerPosition(runtime);
      const swept = mechanismSweptBoxes(spec, from, to);
      if (child && swept.some((box) => bodyOverlapsBox(child, box))) {
        requestSafeMove(state, swept);
      }
    };

    const api: MechanismsApi = {
      advance(id) {
        const state = find(id);
        if (!state) return false;
        enqueue(state, { kind: 'ADVANCE' });
        return true;
      },
      setStep(id, step) {
        const state = find(id);
        if (!state || !Number.isInteger(step) || step < 0 || step >= state.spec.stepCount) {
          return false;
        }
        enqueue(state, { kind: 'TARGET', step });
        return true;
      },
      stepOf: (id) => find(id)?.step,
      phaseOf: (id) => find(id)?.phase,
      yawOf(id) {
        const state = find(id);
        if (!state) return undefined;
        const p = state.phase === 'MOVING' ? state.progress : 1;
        const quarters = state.fromQuarterTurns + (state.quarterTurns - state.fromQuarterTurns) * p;
        return (quarters * Math.PI) / 2;
      },
      offsetOf(id) {
        const state = find(id);
        if (!state) return undefined;
        const a = stopAt(state.spec, state.fromStep);
        const b = stopAt(state.spec, state.step);
        const p = state.phase === 'MOVING' ? state.progress : 1;
        return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, z: a.z + (b.z - a.z) * p };
      },
      boxesAt(id, step) {
        const state = find(id);
        if (!state || !Number.isInteger(step) || step < 0 || step >= state.spec.stepCount) {
          return undefined;
        }
        return mechanismBoxesAt(state.spec, step);
      },
      consumeSafeMove() {
        const out = safeMove;
        safeMove = null;
        return out;
      },
      snapshot() {
        return config.mechanisms.map((spec) => {
          const state = find(spec.id)!;
          return {
            id: spec.id,
            kind: spec.kind,
            step: state.step,
            phase: state.phase,
            progress: state.phase === 'MOVING' ? state.progress : 1,
            yaw: api.yawOf(spec.id)!,
            offset: api.offsetOf(spec.id)!,
          };
        });
      },
    };
    const removeService = runtime.services.provide(MechanismsService, api);

    runtime.systems.add({
      id: 'gameplay.mechanisms',
      phase: 'simulation',
      update(context) {
        const scale = isReducedMotion(runtime) ? REDUCED_MOTION_SPEED_SCALE : 1;
        for (const state of all()) {
          if (state.phase === 'MOVING') {
            state.progress = Math.min(
              1,
              state.progress + (context.dt * scale) / state.spec.stepSeconds,
            );
            if (state.progress < 1) {
              continue;
            }
            state.phase = 'SETTLING';
            // A child still in the way gets a safe move at once, then again every second.
            state.retry = 0;
          }
          if (state.phase === 'SETTLING') {
            if (placeParts(state)) {
              state.phase = 'IDLE';
            } else {
              state.retry -= context.dt;
              if (state.retry <= 0) {
                state.retry = RETRY_SECONDS;
                requestSafeMove(state, mechanismBoxesAt(state.spec, state.step));
              }
              continue;
            }
          }
          // IDLE: take the next request (one step per request; a target re-queues itself).
          while (state.queue.length > 0) {
            const request = state.queue[0]!;
            const to = nextStep(state, request);
            if (request.kind === 'ADVANCE' || to === request.step || to === state.step) {
              state.queue.shift();
            }
            if (to !== state.step) {
              startStep(state, to);
              break;
            }
          }
        }
      },
    });

    return () => {
      runtime.systems.remove('gameplay.mechanisms');
      stopListening();
      removeService();
      for (const state of all()) {
        state.placed.forEach((placed, i) => {
          if (placed) {
            physics.removeCollider(colliderId(state.spec, i));
            state.placed[i] = false;
          }
        });
      }
    };
  },
};
