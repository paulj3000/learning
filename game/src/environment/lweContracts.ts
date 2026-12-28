/**
 * LWE Public Contracts (ADR-093).
 *
 * This module defines the typed interfaces other engines consume from the Living World Engine.
 * No concrete implementation lives here: the interfaces are the stable boundary.
 *
 * Integration status:
 *   NBDE (ADR-092, PR #556)  – LweNpcContext consumed via LweNpcContextService.
 *   QPE  (ADR-091, PR #555)  – LweQpeAdapter consumed via LweQpeAdapterService.
 *   NGE  (ADR-086–090)       – Adapters stubbed; concrete integration deferred until NGE merges.
 */

import { defineService } from '../core/services';
import type { TimeOfDay } from './worldClock';

// ---------------------------------------------------------------------------
// NPC Scheduling Context (consumed by NBDE)
// ---------------------------------------------------------------------------

/** Environmental context the LWE exposes for NPC schedule computation. */
export interface LweNpcContext {
  /** Current realm time (fractional hours 0–24). */
  realmHours: number;
  /** Named time-of-day band. */
  timeOfDay: TimeOfDay;
  /** Current season slug (e.g. 'winter', 'spring').  Null until known. */
  currentSeason: string | null;
  /** Current weather kind id (e.g. 'CLEAR', 'RAIN', 'SNOW'). */
  weatherKind: string;
  /** Active environmental event ids. */
  activeEventIds: readonly string[];
  /** Environmental conditions (e.g. 'INDOOR', 'STORMY', 'FESTIVE'). */
  conditions: readonly string[];
}

/** NBDE reads this service to get scheduling inputs. */
export const LweNpcContextService = defineService<LweNpcContextPort>('lwe.npcContext');

export interface LweNpcContextPort {
  /** Returns the latest context.  Always synchronous; safe to call every frame. */
  getContext(): LweNpcContext;
  /** Subscribe to context changes (time-of-day, weather, events). */
  subscribe(handler: (ctx: LweNpcContext) => void): () => void;
}

/** Null implementation used when LWE is not installed. */
export function createNullNpcContext(): LweNpcContextPort {
  const handlers = new Set<(ctx: LweNpcContext) => void>();
  const ctx: LweNpcContext = {
    realmHours: 10,
    timeOfDay: 'MIDDAY',
    currentSeason: null,
    weatherKind: 'CLEAR',
    activeEventIds: [],
    conditions: [],
  };
  return {
    getContext: () => ctx,
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
}

// ---------------------------------------------------------------------------
// QPE adapter (consumed by QPE to push quest-driven world changes)
// ---------------------------------------------------------------------------

export interface LweWorldChangeNotification {
  /** The progression world-change key that just became active for this child. */
  changeKey: string;
  /** Location slug the change belongs to. */
  locationSlug: string;
  /** Child id (for isolation checks). */
  childId: string;
}

export interface LweQpeAdapter {
  /**
   * Called by QPE after recording a world change.  LWE activates any matching
   * WORLD_STATE events and refreshes environment transformations.
   * Never awards rewards or updates quest state.
   */
  onWorldChangeRecorded(notification: LweWorldChangeNotification): void;
}

export const LweQpeAdapterService = defineService<LweQpeAdapter>('lwe.qpeAdapter');

/** No-op adapter when QPE is not yet integrated. */
export function createNullQpeAdapter(): LweQpeAdapter {
  return {
    onWorldChangeRecorded(_notification) {
      /* deferred until QPE PR #555 merges */
    },
  };
}

// ---------------------------------------------------------------------------
// Next-Generation Engine adapters (NGE, stubs)
// ---------------------------------------------------------------------------

/** ALE (ADR-086): LWE may adjust presentation based on skill-level context. */
export interface LweAleAdapter {
  /** Called by ALE when the child's demonstrated skill level changes. */
  onSkillContextUpdate(skillId: string, levelBand: string): void;
}

/** DAD (ADR-089): Director may select approved environment presets for adventures. */
export interface LweDadAdapter {
  /**
   * Returns approved environment profile overrides for the given adventure template.
   * Returns null when no override is configured.
   */
  getAdventureEnvironmentOverride(adventureTemplateId: string): {
    lightingPreset?: string;
    weatherKind?: string;
    eventIds?: string[];
  } | null;
}

/** WSE (ADR-087): LWE restores environmental context after checkpoint recovery. */
export interface LweWseAdapter {
  /**
   * Called after a checkpoint is restored.  LWE re-applies any environment state
   * that was persisted with the checkpoint.
   */
  onCheckpointRestored(checkpointId: string, savedEnvironmentState: unknown): void;
  /**
   * Called before a checkpoint is saved.  LWE returns environment state to include.
   * Server-authoritative data (progression) must NOT be included here.
   */
  captureEnvironmentState(): Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Foundational engine integration context
// ---------------------------------------------------------------------------

/**
 * Minimal context the LWE capability reads from the Game Engine runtime.
 * Engine code requires the services it needs; this is the documentation of which services
 * the LWE consumes vs provides.
 *
 * Consumed (required by LWE):
 *   - LightingService     (from atmosphereCapabilities)
 *   - WeatherService      (from atmosphereCapabilities)
 *   - ParticlesService    (from atmosphereCapabilities)
 *   - SOUND_MANAGER       (from lai.soundManager)
 *   - NPC_MANAGER         (from lai.npcManager, optional)
 *
 * Provided by LWE:
 *   - WorldClockService   (lwe.worldClock)
 *   - LweNpcContextService (lwe.npcContext)
 *   - LweQpeAdapterService (lwe.qpeAdapter)
 */
export const LWE_CONTRACT_VERSION = '1.0.0';
