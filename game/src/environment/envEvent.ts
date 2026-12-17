/**
 * Environmental Event Lifecycle (LWE-10).
 *
 * An environmental event is a timed, deterministic presentation change:
 *   - a harbor celebration;
 *   - a firefly gathering at dusk;
 *   - a passing rain shower;
 *   - a repaired bridge becoming visible.
 *
 * Rules:
 *   - Presentation events are purely decorative; they never award rewards or complete quests.
 *   - Events that affect progression are validated and recorded by QPE; LWE only consumes
 *     the resulting world-state flag and updates its visual.
 *   - Scheduling uses a seeded deterministic generator so test suites see the same sequence.
 *   - Required educational content is never blocked by an active event.
 */

import { Issues, isRecord } from '../components/validate';
import { createRng } from './particles';

// ---------------------------------------------------------------------------
// Event definitions
// ---------------------------------------------------------------------------

export type EnvEventKind = 'SCHEDULED' | 'TRIGGERED' | 'WORLD_STATE' | 'AUTHORED';

export interface EnvEventDef {
  /** Stable slug, unique within a realm. */
  id: string;
  kind: EnvEventKind;
  /** Human-readable title for Admin / debugging. */
  title: string;
  /**
   * For SCHEDULED events: minimum seconds between activations.
   * Default 300. Used with the seeded RNG to pick a random interval.
   */
  minIntervalSeconds: number;
  /** For SCHEDULED: maximum seconds between activations. */
  maxIntervalSeconds: number;
  /** Duration in seconds while the event is ACTIVE. 0 = instant/persistent. */
  durationSeconds: number;
  /** For WORLD_STATE: the progression world-change key that activates this event. */
  worldChangeKey?: string;
  /**
   * Time-of-day bands during which a SCHEDULED event may fire.
   * Empty array = any time.
   */
  allowedTimeOfDay: string[];
  /** Whether the event can fire more than once per session. */
  repeatable: boolean;
  /**
   * Event ids that must have COMPLETED at least once before this may activate.
   * Prevents cascaded events before prerequisites are done.
   */
  prerequisites: string[];
  /** Light weather kind to apply during the event (optional). */
  weatherKindOverride?: string;
  /** Audio cue to play during the event (optional). */
  audioCueId?: string;
  /** Arbitrary data passed to the host for custom presentation. */
  payload?: Record<string, unknown>;
}

export function validateEnvEventDef(input: unknown) {
  const issues = new Issues();
  const root = isRecord(input) ? input : {};
  const id = issues.id(root.id, 'id') ?? '';
  const kind = issues.oneOf<EnvEventKind>(
    root.kind,
    'kind',
    ['SCHEDULED', 'TRIGGERED', 'WORLD_STATE', 'AUTHORED'],
    'SCHEDULED',
  );
  return issues.result<EnvEventDef>({
    id,
    kind,
    title: typeof root.title === 'string' ? root.title : id,
    minIntervalSeconds: issues.num(root.minIntervalSeconds, 'minIntervalSeconds', 0, 86400, 300),
    maxIntervalSeconds: issues.num(root.maxIntervalSeconds, 'maxIntervalSeconds', 0, 86400, 600),
    durationSeconds: issues.num(root.durationSeconds, 'durationSeconds', 0, 3600, 60),
    worldChangeKey: typeof root.worldChangeKey === 'string' ? root.worldChangeKey : undefined,
    allowedTimeOfDay: Array.isArray(root.allowedTimeOfDay)
      ? root.allowedTimeOfDay.filter((v) => typeof v === 'string')
      : [],
    repeatable: typeof root.repeatable === 'boolean' ? root.repeatable : true,
    prerequisites: Array.isArray(root.prerequisites)
      ? root.prerequisites.filter((v) => typeof v === 'string')
      : [],
    weatherKindOverride:
      typeof root.weatherKindOverride === 'string' ? root.weatherKindOverride : undefined,
    audioCueId: typeof root.audioCueId === 'string' ? root.audioCueId : undefined,
    payload: isRecord(root.payload) ? (root.payload as Record<string, unknown>) : undefined,
  });
}

// ---------------------------------------------------------------------------
// Event runtime state
// ---------------------------------------------------------------------------

export type EnvEventStatus = 'IDLE' | 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface EnvEventInstance {
  def: EnvEventDef;
  status: EnvEventStatus;
  /** When ACTIVE: seconds remaining. */
  remainingSeconds: number;
  /** Seconds until next scheduled activation (SCHEDULED events). */
  cooldownSeconds: number;
  /** How many times this event has fired this session. */
  fireCount: number;
}

export function createEnvEventInstance(def: EnvEventDef, seed: number): EnvEventInstance {
  const rng = createRng(seed);
  const range = Math.max(1, def.maxIntervalSeconds - def.minIntervalSeconds);
  const cooldown = def.minIntervalSeconds + rng() * range;
  return {
    def,
    status: 'IDLE',
    remainingSeconds: def.durationSeconds,
    cooldownSeconds: cooldown,
    fireCount: 0,
  };
}

// ---------------------------------------------------------------------------
// Scheduler
// ---------------------------------------------------------------------------

export interface EnvEventSchedulerOptions {
  /**
   * Seeded RNG seed. Use a stable value (e.g. derived from child id or adventure id)
   * for deterministic tests.
   */
  seed: number;
  currentTimeOfDay: () => string;
  /** Checks if a world-change key is set for this child (progression service). */
  hasWorldChange?: (key: string) => boolean;
  onActivate?: (event: EnvEventInstance) => void;
  onComplete?: (event: EnvEventInstance) => void;
}

export interface EnvEventScheduler {
  instances: readonly EnvEventInstance[];
  /** Advance time by dt seconds. */
  tick(dt: number): void;
  /** Trigger a named event immediately (TRIGGERED and AUTHORED kinds). */
  trigger(id: string): boolean;
  /** Cancel an active event. */
  cancel(id: string): boolean;
  /** Mark a WORLD_STATE event visible (call when world state is loaded). */
  activateWorldState(changeKey: string): void;
  /** Returns current active events. */
  activeEvents(): readonly EnvEventInstance[];
}

export function createEnvEventScheduler(
  defs: readonly EnvEventDef[],
  options: EnvEventSchedulerOptions,
): EnvEventScheduler {
  const rng = createRng(options.seed);
  const instances: EnvEventInstance[] = defs.map((def, i) =>
    createEnvEventInstance(def, Math.floor(rng() * 2 ** 32) ^ i),
  );
  const byId = new Map(instances.map((inst) => [inst.def.id, inst]));

  function completedIds(): Set<string> {
    return new Set(
      instances.filter((i) => i.status === 'COMPLETED' || i.fireCount > 0).map((i) => i.def.id),
    );
  }

  function prereqsMet(def: EnvEventDef): boolean {
    const done = completedIds();
    return def.prerequisites.every((p) => done.has(p));
  }

  function timeOfDayAllowed(def: EnvEventDef): boolean {
    if (def.allowedTimeOfDay.length === 0) return true;
    return def.allowedTimeOfDay.includes(options.currentTimeOfDay());
  }

  function activate(inst: EnvEventInstance): void {
    inst.status = 'ACTIVE';
    inst.remainingSeconds = inst.def.durationSeconds;
    inst.fireCount++;
    options.onActivate?.(inst);
  }

  function complete(inst: EnvEventInstance): void {
    inst.status = inst.def.repeatable ? 'IDLE' : 'COMPLETED';
    if (inst.def.repeatable) {
      const rngLocal = createRng(options.seed ^ inst.fireCount);
      const range = Math.max(1, inst.def.maxIntervalSeconds - inst.def.minIntervalSeconds);
      inst.cooldownSeconds = inst.def.minIntervalSeconds + rngLocal() * range;
    }
    options.onComplete?.(inst);
  }

  return {
    instances,

    tick(dt: number): void {
      for (const inst of instances) {
        switch (inst.status) {
          case 'ACTIVE': {
            if (inst.def.durationSeconds > 0) {
              inst.remainingSeconds -= dt;
              if (inst.remainingSeconds <= 0) complete(inst);
            }
            break;
          }
          case 'IDLE': {
            if (inst.def.kind !== 'SCHEDULED') break;
            if (!prereqsMet(inst.def)) break;
            if (!timeOfDayAllowed(inst.def)) break;
            inst.cooldownSeconds -= dt;
            if (inst.cooldownSeconds <= 0) activate(inst);
            break;
          }
          default:
            break;
        }
      }
    },

    trigger(id: string): boolean {
      const inst = byId.get(id);
      if (!inst) return false;
      if (inst.status === 'ACTIVE') return true;
      if (inst.status === 'COMPLETED' && !inst.def.repeatable) return false;
      if (!prereqsMet(inst.def)) return false;
      activate(inst);
      return true;
    },

    cancel(id: string): boolean {
      const inst = byId.get(id);
      if (!inst || inst.status !== 'ACTIVE') return false;
      inst.status = 'CANCELLED';
      return true;
    },

    activateWorldState(changeKey: string): void {
      for (const inst of instances) {
        if (
          inst.def.kind === 'WORLD_STATE' &&
          inst.def.worldChangeKey === changeKey &&
          inst.status === 'IDLE'
        ) {
          activate(inst);
        }
      }
    },

    activeEvents(): readonly EnvEventInstance[] {
      return instances.filter((i) => i.status === 'ACTIVE');
    },
  };
}
