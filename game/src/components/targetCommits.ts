/**
 * Target commits (Treasure Rush 2 ER-01, `gameplay.targets`): the engine tells the host when the
 * child deliberately chose a named target by landing on it, bouncing from it or bumping their
 * head on it. It is opt-in: without the capability no event below exists and nothing changes.
 *
 * The engine never grades. It reports a world fact (the child committed to platform X) as a
 * presentation event; what that means (a sequence step, a pad choice) is the host's and Django's.
 *
 * Own movement versus being carried (deterministic, evaluated once per simulation step from the
 * canonical `PlayerTransform` and the events the movement system already emits):
 * - An ARRIVAL is the first step the child is grounded with `supportId` equal to the target
 *   (`id` or `engine:id`, as `isStandingOn` resolves it) after a step when they were not.
 * - The arrival is OWN when this step a `PlayerLanded` fired (a landing from the air, including
 *   a landing on a moving platform), or the child's own horizontal velocity was above
 *   `OWN_MOVE_SPEED` (walking or stepping onto it; the transform velocity never includes platform
 *   carry). Otherwise it is CARRIED (a raft, turntable or lift moved the target under a child
 *   who gave no input) and never commits.
 * - It is never own on the step a `PlayerRecovered` fired or the child moved more than
 *   `TELEPORT_DISTANCE` in one step (a respawn or placement). Recovery also cancels any dwell in
 *   progress and the child must leave the target and arrive again before it can commit.
 * - A committing arrival stays grounded on the target for `commitDwellSeconds`; leaving (or
 *   losing the ground) resets it. Exactly one `PlayerLandedOn` per arrival.
 * - `PlayerBouncedFrom` follows the same own rule on the step the pad launched the child.
 * - `PlayerBumpedHead` comes from the controller's `HEAD_BUMPED` (a rising head hitting the
 *   underside) and only for targets listing `BUMP`; being carried up into a box raises none.
 */

import type { CapabilityDefinition } from '../core/capabilities';
import { defineService } from '../core/services';
import {
  PLAYER_ENTITY_ID,
  PlayerTransformComponent,
  type PlayerTransform,
} from '../contracts/player';
import { emitPresentation, type GameplayRuntime } from './common';
import { configRoot, Issues, isRecord } from './validate';

export type TargetCommitVia = 'LAND' | 'BOUNCE' | 'BUMP';

export interface TargetSpec {
  /** The host's id for this choice (a stone, a pad, a bell). Echoed in every event. */
  entityId: string;
  /** The engine platform or collider id the child touches. `engine:` prefix is accepted. */
  platformId: string;
  via: TargetCommitVia[];
}

export interface TargetCommitsConfig {
  /** Seconds grounded on a target before a landing commits. Default 0.5, 0.2 to 2.0. */
  commitDwellSeconds: number;
  targets: TargetSpec[];
}

export const TARGET_COMMIT_LIMITS = Object.freeze({
  minDwellSeconds: 0.2,
  maxDwellSeconds: 2.0,
  defaultDwellSeconds: 0.5,
});

/** Horizontal speed of the child's own movement that counts as walking onto a target, m/s. */
export const OWN_MOVE_SPEED = 0.05;
/** A step this long (metres) is a placement (respawn, portal), never walking. */
export const TELEPORT_DISTANCE = 2;

const VIA: readonly TargetCommitVia[] = ['LAND', 'BOUNCE', 'BUMP'];

export const TARGET_COMMITS_CAPABILITY_ID = 'gameplay.targets';

export interface TargetCommitsApi {
  /** The movement system's report that the head hit the collider `colliderId` while rising. */
  headBumped(colliderId: string): void;
  commitDwellSeconds(): number;
  /** Changes the dwell at runtime (a setting). Returns false (and changes nothing) if invalid. */
  setCommitDwellSeconds(seconds: number): boolean;
}

export const TargetCommitsService = defineService<TargetCommitsApi>('gameplay.targets.api');

/**
 * Creation-time override: a host that provides this number before the capabilities install
 * replaces the authored `commitDwellSeconds` (a per-setting dwell: Relaxed, Standard, Challenge).
 */
export const TargetCommitDwellOverrideService = defineService<number>(
  'gameplay.targets.dwellOverride',
);

export function isValidCommitDwell(seconds: unknown): seconds is number {
  return (
    typeof seconds === 'number' &&
    Number.isFinite(seconds) &&
    seconds >= TARGET_COMMIT_LIMITS.minDwellSeconds &&
    seconds <= TARGET_COMMIT_LIMITS.maxDwellSeconds
  );
}

function bareId(id: string): string {
  return id.startsWith('engine:') ? id.slice('engine:'.length) : id;
}

export function validateTargetCommitsConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const commitDwellSeconds = issues.num(
    root.commitDwellSeconds,
    'commitDwellSeconds',
    TARGET_COMMIT_LIMITS.minDwellSeconds,
    TARGET_COMMIT_LIMITS.maxDwellSeconds,
    TARGET_COMMIT_LIMITS.defaultDwellSeconds,
  );
  const targets: TargetSpec[] = [];
  const entities = new Set<string>();
  const platforms = new Map<string, string>();
  if (root.targets !== undefined && !Array.isArray(root.targets)) {
    issues.add('targets', 'must be a list');
  } else if (Array.isArray(root.targets)) {
    if (root.targets.length > 256) issues.add('targets', 'has more than 256 entries');
    root.targets.slice(0, 256).forEach((item: unknown, index) => {
      const path = `targets[${index}]`;
      if (!isRecord(item)) {
        issues.add(path, 'must be an object');
        return;
      }
      const entityId = issues.id(item.entityId, `${path}.entityId`);
      const platformId = issues.id(item.platformId, `${path}.platformId`);
      const via: TargetCommitVia[] = [];
      if (!Array.isArray(item.via) || item.via.length === 0) {
        issues.add(`${path}.via`, `must be a non-empty list of ${VIA.join(', ')}`);
      } else {
        item.via.forEach((method: unknown, at) => {
          const m = issues.oneOf<TargetCommitVia>(method, `${path}.via[${at}]`, VIA);
          if (via.includes(m)) issues.add(`${path}.via[${at}]`, `duplicate "${m}"`);
          else via.push(m);
        });
      }
      if (entityId) {
        if (entities.has(entityId)) issues.add(`${path}.entityId`, `duplicate "${entityId}"`);
        entities.add(entityId);
      }
      if (platformId) {
        const key = bareId(platformId);
        const owner = platforms.get(key);
        if (owner !== undefined) {
          issues.add(
            `${path}.platformId`,
            `"${platformId}" is already the target of "${owner}" (one target per platform)`,
          );
        } else {
          platforms.set(key, entityId);
        }
      }
      targets.push({ entityId, platformId, via });
    });
  }
  return issues.result<TargetCommitsConfig>({ commitDwellSeconds, targets });
}

interface TargetState {
  spec: TargetSpec;
  /** Bare platform id, for comparisons. */
  id: string;
  on: boolean;
  /** This arrival may commit a landing (own, and `LAND` is listed). */
  armed: boolean;
  committed: boolean;
  dwell: number;
}

export const targetCommitsCapability: CapabilityDefinition<TargetCommitsConfig, GameplayRuntime> = {
  id: TARGET_COMMITS_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Opt-in target commits: PlayerLandedOn after a dwell, PlayerBouncedFrom and PlayerBumpedHead for named targets. Carried arrivals, respawns and mid-air brushes emit nothing.',
  defaults: { commitDwellSeconds: TARGET_COMMIT_LIMITS.defaultDwellSeconds, targets: [] },
  validate: validateTargetCommitsConfig,
  install(runtime, config) {
    let dwellSeconds = config.commitDwellSeconds;
    const override = runtime.services.get(TargetCommitDwellOverrideService);
    if (override !== undefined) {
      if (isValidCommitDwell(override)) dwellSeconds = override;
      else runtime.diagnostics.warn('TARGET_DWELL_OVERRIDE_INVALID', { override });
    }
    const states: TargetState[] = config.targets.map((spec) => ({
      spec,
      id: bareId(spec.platformId),
      on: false,
      armed: false,
      committed: false,
      dwell: 0,
    }));
    const byPlatform = new Map(states.map((s) => [s.id, s]));

    // Facts of the current step, set by events the movement and platform systems emit earlier
    // in the same step and cleared when this system has read them.
    let landed = false;
    let recovered = false;
    const bounced = new Set<string>();
    const offs = [
      runtime.events.on(
        'PlayerLanded' as never,
        (() => {
          landed = true;
        }) as never,
      ),
      runtime.events.on(
        'PlayerRecovered' as never,
        (() => {
          recovered = true;
        }) as never,
      ),
      runtime.events.on(
        'PlayerBounced' as never,
        ((payload: { platformId: string }) => {
          bounced.add(bareId(payload.platformId));
        }) as never,
      ),
    ];

    const api: TargetCommitsApi = {
      headBumped(colliderId) {
        const state = byPlatform.get(bareId(colliderId));
        if (state?.spec.via.includes('BUMP')) {
          emitPresentation(runtime, 'PlayerBumpedHead', {
            entityId: state.spec.entityId,
            platformId: state.spec.platformId,
          });
        }
      },
      commitDwellSeconds: () => dwellSeconds,
      setCommitDwellSeconds(seconds) {
        if (!isValidCommitDwell(seconds)) return false;
        dwellSeconds = seconds;
        return true;
      },
    };
    const removeService = runtime.services.provide(TargetCommitsService, api);

    const readTransform = (): PlayerTransform | undefined => {
      const entity = runtime.world.bySemanticId(PLAYER_ENTITY_ID);
      return entity === undefined ? undefined : runtime.world.get(entity, PlayerTransformComponent);
    };

    const removeSystem = runtime.systems.add({
      id: 'gameplay.targets',
      // After movement (-100), platforms (-10) and the engine's carry resync (10).
      phase: 'simulation',
      order: 20,
      update({ dt }) {
        const transform = readTransform();
        const wasLanded = landed;
        const wasRecovered = recovered;
        const bounces = [...bounced];
        landed = false;
        recovered = false;
        bounced.clear();
        if (!transform) return;

        const a = transform.previousPosition;
        const b = transform.position;
        const placed =
          wasRecovered || Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > TELEPORT_DISTANCE;
        const own =
          !placed &&
          (wasLanded || Math.hypot(transform.velocity.x, transform.velocity.z) > OWN_MOVE_SPEED);
        const ground =
          transform.grounded && transform.supportId ? bareId(transform.supportId) : null;

        for (const state of states) {
          const on = ground === state.id;
          if (!on) {
            state.armed = false;
            state.committed = false;
            state.dwell = 0;
          } else if (!state.on) {
            state.armed = own && state.spec.via.includes('LAND');
            state.committed = false;
            state.dwell = 0;
          }
          state.on = on;
          if (wasRecovered) {
            // A recovery cancels the dwell; the child must leave and arrive again.
            state.armed = false;
            state.dwell = 0;
          }
          if (on && state.armed && !state.committed) {
            state.dwell += dt;
            if (state.dwell >= dwellSeconds - 1e-9) {
              state.committed = true;
              emitPresentation(runtime, 'PlayerLandedOn', {
                entityId: state.spec.entityId,
                platformId: state.spec.platformId,
                commitMethod: 'LAND',
              });
            }
          }
        }

        if (own) {
          for (const id of bounces) {
            const state = byPlatform.get(id);
            if (state?.spec.via.includes('BOUNCE')) {
              emitPresentation(runtime, 'PlayerBouncedFrom', {
                entityId: state.spec.entityId,
                platformId: state.spec.platformId,
              });
            }
          }
        }
      },
    });

    return () => {
      removeSystem();
      removeService();
      for (const off of offs) off();
    };
  },
};
