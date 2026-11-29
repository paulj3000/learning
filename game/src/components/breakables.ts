/**
 * Breakable objects (TR2 ER-02): a solid box that stays until it is broken, then is gone.
 *
 * A breakable is a JUMPABLE collider (a child can stand on it and jump onto it, like a crate)
 * that breaks once per visit by:
 * - `STOMP`: a **landing** on top of it. The child was airborne on the previous step and is
 *   grounded with the breakable as `supportId` on this one. Walking into a side, a head bump
 *   from below, standing still on it, and **stepping up** onto a low one (grounded before and
 *   after, no airborne step between) never break it. A jump onto it always does.
 * - `ACTION`: the host's action on it, `BreakablesApi.requestBreak(id)`, the same service route
 *   chests and doors use (the host's interact button calls the service of the focused entity).
 *   The child must be within `interactRadius` of the box.
 *
 * On a break the box collider and every named `removesColliders` entry are removed (to open a
 * passage), `reveals` collectibles become visible and collectable, and `BreakableBroken` is
 * emitted. A child standing on it simply loses the support and falls or settles through the
 * normal movement rules (no teleport, no recovery). The broken state lives for the visit only;
 * a host that persists it passes `alreadyBroken` ids to start those breakables already gone
 * (no event, no collider, reveals visible). The engine persists nothing, awards nothing and
 * emits no claim: a revealed collectible claims through the ordinary `collectible.collected`.
 *
 * Required routes never depend on a breakable: `removesColliders` may not name a door, a
 * required platform or any collider flagged `gate` (see `validateBreakablesAgainstLayout`).
 */

import { defineComponent } from '../core/entities';
import { defineService } from '../core/services';
import type { Vec3Like } from '../contracts/player';
import { PLAYER_ENTITY_ID, PlayerTransformComponent } from '../contracts/player';
import { PhysicsProviderService } from '../contracts/physics';
import type { ValidationIssue } from '../core/errors';
import { COLLECTIBLES_CAPABILITY_ID, CollectiblesService } from './collectibles';
import { emitPresentation, entityKey, playerPosition } from './common';
import type { GameplayCapabilityDefinition } from './layout';
import { configRoot, Issues } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /** ER-02: a breakable broke (once per visit). Presentation only; never a claim. */
    BreakableBroken: { breakableId: string; by: 'STOMP' | 'ACTION' };
  }
}

export type BreakMethod = 'STOMP' | 'ACTION';
const BREAK_METHODS: readonly BreakMethod[] = ['STOMP', 'ACTION'];

export interface BreakableSpec {
  id: string;
  /** Bottom centre of the box. */
  position: Vec3Like;
  /** Width (x), height (y) and depth (z). */
  size: Vec3Like;
  breakBy: BreakMethod[];
  /** Other named colliders removed when this breaks (a passage it was hiding). */
  removesColliders: string[];
  /** Collectible ids hidden and uncollectable until this breaks. */
  reveals: string[];
  /** How close the child must be for `ACTION`, metres from the box's edge on x/z. */
  interactRadius: number;
  /** Optional sound cue id for the host's Sound Manager (carried by `breakableCue`). */
  cue?: string;
}

export interface BreakableState {
  spec: BreakableSpec;
  broken: boolean;
}
export const BreakableComponent = defineComponent<BreakableState>('gameplay.breakable');

export type BreakRequestResult =
  'BROKEN' | 'ALREADY_BROKEN' | 'NOT_BREAKABLE_BY_ACTION' | 'TOO_FAR' | 'UNKNOWN';

export interface BreakablesApi {
  /** The host's action on a focused breakable. Breaks it when allowed and in reach. */
  requestBreak(breakableId: string): BreakRequestResult;
  isBroken(breakableId: string): boolean;
  brokenIds(): string[];
  /** Presentation data for the host to draw or hide the crate and play its cue. */
  specOf(breakableId: string): Readonly<BreakableSpec> | undefined;
}
export const BreakablesService = defineService<BreakablesApi>('gameplay.breakables');

export interface BreakablesConfig {
  breakables: BreakableSpec[];
  /** Ids already broken earlier this visit (the host restores them); silent, no collider. */
  alreadyBroken: string[];
}

export const BREAKABLE_LIMITS = {
  maxCount: 128,
  maxLinks: 8,
  minSize: 0.2,
  maxSize: 4,
  minRadius: 0.5,
  maxRadius: 6,
} as const;

export function validateBreakablesConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const idList = (value: unknown, path: string): string[] => {
    if (value === undefined) {
      return [];
    }
    if (!Array.isArray(value)) {
      issues.add(path, 'must be a list of ids');
      return [];
    }
    if (value.length > BREAKABLE_LIMITS.maxLinks) {
      issues.add(path, `has more than ${BREAKABLE_LIMITS.maxLinks} entries`);
    }
    const ids = value
      .slice(0, BREAKABLE_LIMITS.maxLinks)
      .map((v, i) => issues.id(v, `${path}[${i}]`));
    if (new Set(ids).size !== ids.length) {
      issues.add(path, 'lists an id twice');
    }
    return ids;
  };
  const breakables = issues.records(
    root.breakables,
    'breakables',
    (item, path): BreakableSpec => {
      const size = issues.vec3(item.size, `${path}.size`, 100);
      for (const axis of ['x', 'y', 'z'] as const) {
        if (!(size[axis] >= BREAKABLE_LIMITS.minSize && size[axis] <= BREAKABLE_LIMITS.maxSize)) {
          issues.add(
            `${path}.size.${axis}`,
            `must be from ${BREAKABLE_LIMITS.minSize} to ${BREAKABLE_LIMITS.maxSize} metres`,
          );
        }
      }
      let breakBy: BreakMethod[] = ['STOMP', 'ACTION'];
      if (item.breakBy !== undefined) {
        if (!Array.isArray(item.breakBy) || item.breakBy.length === 0) {
          issues.add(`${path}.breakBy`, 'must list STOMP, ACTION or both');
        } else {
          breakBy = [
            ...new Set(
              item.breakBy.map((m, i) =>
                issues.oneOf(m, `${path}.breakBy[${i}]`, BREAK_METHODS, 'STOMP'),
              ),
            ),
          ];
        }
      }
      const id = issues.id(item.id, `${path}.id`);
      const removesColliders = idList(item.removesColliders, `${path}.removesColliders`);
      if (removesColliders.includes(id)) {
        issues.add(
          `${path}.removesColliders`,
          'a breakable removes itself; do not list its own id',
        );
      }
      const cue = issues.optionalId(item.cue, `${path}.cue`);
      return {
        id,
        position: issues.vec3(item.position, `${path}.position`),
        size,
        breakBy,
        removesColliders,
        reveals: idList(item.reveals, `${path}.reveals`),
        interactRadius: issues.num(
          item.interactRadius,
          `${path}.interactRadius`,
          BREAKABLE_LIMITS.minRadius,
          BREAKABLE_LIMITS.maxRadius,
          2,
        ),
        ...(cue !== undefined ? { cue } : {}),
      };
    },
    (b) => b.id,
    BREAKABLE_LIMITS.maxCount,
  );
  const alreadyBroken = Array.isArray(root.alreadyBroken)
    ? root.alreadyBroken.map((v, i) => issues.id(v, `alreadyBroken[${i}]`))
    : [];
  const known = new Set(breakables.map((b) => b.id));
  alreadyBroken.forEach((id, i) => {
    if (id && !known.has(id)) {
      issues.add(`alreadyBroken[${i}]`, `no breakable "${id}"`);
    }
  });
  return issues.result<BreakablesConfig>({ breakables, alreadyBroken });
}

/**
 * Cross-checks one area's validated configs: a breakable never removes a door or gate collider
 * or a required platform (required routes do not depend on a breakable), its own collider id is
 * not another component's, and `reveals` names existing collectibles.
 */
export function validateBreakablesAgainstLayout(layout: {
  breakables?: BreakablesConfig;
  collectibleIds: ReadonlySet<string>;
  doorIds: ReadonlySet<string>;
  requiredPlatformIds: ReadonlySet<string>;
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const protectedIds = new Set<string>(layout.doorIds);
  for (const id of layout.requiredPlatformIds) {
    protectedIds.add(id);
    protectedIds.add(`engine:${id}`);
  }
  for (const b of layout.breakables?.breakables ?? []) {
    if (layout.doorIds.has(b.id) || layout.requiredPlatformIds.has(b.id)) {
      issues.push({
        path: `breakables.${b.id}.id`,
        message: `collides with a door or platform collider id "${b.id}"`,
      });
    }
    for (const id of b.removesColliders) {
      if (protectedIds.has(id)) {
        issues.push({
          path: `breakables.${b.id}.removesColliders`,
          message: `"${id}" is a door, gate or required platform; a required route never depends on a breakable`,
        });
      }
    }
    for (const id of b.reveals) {
      if (!layout.collectibleIds.has(id)) {
        issues.push({
          path: `breakables.${b.id}.reveals`,
          message: `collectible "${id}" does not exist`,
        });
      }
    }
  }
  return issues;
}

function boxOf(spec: BreakableSpec) {
  const { position: p, size: s } = spec;
  return {
    min: { x: p.x - s.x / 2, y: p.y, z: p.z - s.z / 2 },
    max: { x: p.x + s.x / 2, y: p.y + s.y, z: p.z + s.z / 2 },
  };
}

/** Support ids may carry the bridge's `engine:` mirror prefix. */
function colliderIdOf(supportId: string): string {
  return supportId.startsWith('engine:') ? supportId.slice('engine:'.length) : supportId;
}

/** Feet may be this far below the base or above the top and still reach the box (action). */
const VERTICAL_REACH = 0.75;

export const BREAKABLES_CAPABILITY_ID = 'gameplay.breakables';

export const breakablesCapability: GameplayCapabilityDefinition<BreakablesConfig> = {
  id: BREAKABLES_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Breakable solid boxes: broken once by a landing on top or the action button; may remove named colliders and reveal collectibles.',
  requires: [COLLECTIBLES_CAPABILITY_ID],
  defaults: { breakables: [], alreadyBroken: [] },
  validate: validateBreakablesConfig,
  validateLayout(layout) {
    if (!layout.breakables) {
      return [];
    }
    return validateBreakablesAgainstLayout({
      breakables: layout.breakables,
      collectibleIds: new Set((layout.collectibles?.collectibles ?? []).map((c) => c.id)),
      doorIds: new Set((layout.doors?.doors ?? []).map((d) => d.id)),
      requiredPlatformIds: new Set(
        (layout.platforms?.platforms ?? []).filter((p) => p.route === 'REQUIRED').map((p) => p.id),
      ),
    });
  },
  install(runtime, config) {
    const { world } = runtime;
    const physics = runtime.services.require(PhysicsProviderService);
    const collectibles = runtime.services.get(CollectiblesService);
    const alreadyBroken = new Set(config.alreadyBroken);

    for (const spec of config.breakables) {
      const broken = alreadyBroken.has(spec.id);
      world.add(world.create(entityKey('breakable', spec.id)), BreakableComponent, {
        spec,
        broken,
      });
      if (!broken) {
        const box = boxOf(spec);
        physics.addCollider({ id: spec.id, kind: 'JUMPABLE', min: box.min, max: box.max });
        for (const id of spec.reveals) {
          if (!collectibles?.setHidden(id, true)) {
            runtime.diagnostics.warn('BREAKABLE_REVEALS_UNKNOWN_COLLECTIBLE', {
              breakableId: spec.id,
              collectibleId: id,
            });
          }
        }
      }
    }

    const all = () => world.query(BreakableComponent).map((e) => world.get(e, BreakableComponent)!);
    const find = (id: string) => {
      const entity = world.bySemanticId(entityKey('breakable', id));
      return entity === undefined ? undefined : world.get(entity, BreakableComponent);
    };

    const breakIt = (state: BreakableState, by: BreakMethod) => {
      const { spec } = state;
      state.broken = true;
      physics.removeCollider(spec.id);
      for (const id of spec.removesColliders) {
        if (physics.getCollider(id)?.gate) {
          // Defence in depth: validation refuses this layout; never open a gate at runtime.
          runtime.diagnostics.warn('BREAKABLE_REFUSED_GATE', {
            breakableId: spec.id,
            colliderId: id,
          });
          continue;
        }
        physics.removeCollider(id);
      }
      for (const id of spec.reveals) {
        collectibles?.setHidden(id, false);
      }
      emitPresentation(runtime, 'BreakableBroken', { breakableId: spec.id, by });
    };

    const withinReach = (spec: BreakableSpec): boolean => {
      const player = playerPosition(runtime);
      if (!player) {
        return false;
      }
      const box = boxOf(spec);
      const dx = Math.max(box.min.x - player.x, 0, player.x - box.max.x);
      const dz = Math.max(box.min.z - player.z, 0, player.z - box.max.z);
      return (
        Math.hypot(dx, dz) <= spec.interactRadius &&
        player.y >= box.min.y - VERTICAL_REACH &&
        player.y <= box.max.y + VERTICAL_REACH
      );
    };

    const api: BreakablesApi = {
      requestBreak(id) {
        const state = find(id);
        if (!state) {
          return 'UNKNOWN';
        }
        if (state.broken) {
          return 'ALREADY_BROKEN';
        }
        if (!state.spec.breakBy.includes('ACTION')) {
          return 'NOT_BREAKABLE_BY_ACTION';
        }
        if (!withinReach(state.spec)) {
          return 'TOO_FAR';
        }
        breakIt(state, 'ACTION');
        return 'BROKEN';
      },
      isBroken: (id) => find(id)?.broken ?? false,
      brokenIds: () =>
        all()
          .filter((s) => s.broken)
          .map((s) => s.spec.id),
      specOf: (id) => find(id)?.spec,
    };
    const removeService = runtime.services.provide(BreakablesService, api);

    // `undefined` until the first step: the first observation can never be a landing.
    let wasGrounded: boolean | undefined;
    runtime.systems.add({
      id: 'gameplay.breakables',
      phase: 'simulation',
      order: 10, // after movement (-100) has written this step's transform
      update() {
        const entity = world.bySemanticId(PLAYER_ENTITY_ID);
        const transform =
          entity === undefined ? undefined : world.get(entity, PlayerTransformComponent);
        if (!transform) {
          return;
        }
        const landed = wasGrounded === false && transform.grounded;
        wasGrounded = transform.grounded;
        if (!landed || transform.supportId === null) {
          return;
        }
        const support = colliderIdOf(transform.supportId);
        const state = find(support);
        if (state && !state.broken && state.spec.breakBy.includes('STOMP')) {
          breakIt(state, 'STOMP');
        }
      },
    });
    return () => {
      runtime.systems.remove('gameplay.breakables');
      removeService();
      for (const state of all()) {
        if (!state.broken) {
          physics.removeCollider(state.spec.id);
        }
      }
    };
  },
};
