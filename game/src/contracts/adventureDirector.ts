/**
 * Shared AI Adventure Engine contracts, version 1 (LAI-AI-02, ADR-NNN draft in docs/DECISIONS.md).
 *
 * Two shapes cross the wire between a Three.js or React host and Django:
 *
 * - `lai.adventure-signal` (host to server): "this moment just happened in play". A signal is a
 *   **request for presentation**, never a claim to be scored. It carries semantic ids only.
 * - `lai.adventure-decision` (server to host): the authored component Django chose for that
 *   moment, or `null` (the host keeps its own authored default).
 *
 * Authority (ADR-020 item 6, scoring standard, docs/ai/AI_ADVENTURE_ENGINE.md):
 * 1. **Presentation only.** A decision names an authored line set, a speaking NPC and a closed
 *    presentation cue. It has no field for points, rewards, unlocks, progress, mastery, quest
 *    state, physics or movement, and the strict-key rule means one can never ride along.
 *    Scoring, unlocks and physics stay with Django and the engine's own deterministic systems.
 * 2. **Words are authored.** `lines` are staff-authored copy for the child's age band. A model may
 *    choose *which* eligible component to show (by id); it never writes the words.
 * 3. **No child data.** No names, free text, audio, profile ids or ages in either shape.
 * 4. **Deterministic fallback.** Any failure gives the server's deterministic default
 *    (`source: 'FALLBACK'`) or `component: null`; the host must already work without a decision.
 *
 * The TypeScript and Django validators (`lai/apps/ai/adventure/contracts.py`) both test against
 * `tests/contracts/adventure-director-v1.json`. Change them together.
 *
 * Versioning: as `lai.gameplay-event`. A new signal type or optional field is additive within v1;
 * removing, renaming or changing a field is v2 alongside v1.
 */

import type { ValidationIssue, ValidationResult } from '../core/errors';

export const ADVENTURE_SIGNAL_SCHEMA = 'lai.adventure-signal' as const;
export const ADVENTURE_DECISION_SCHEMA = 'lai.adventure-decision' as const;
export const ADVENTURE_DIRECTOR_VERSION = 1 as const;

const SEMANTIC_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNAL_ID = /^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/;

/** The longest line any age band may receive (`MAX_SPOKEN_LENGTH_BY_AGE_BAND.EXPLORER`). */
export const MAX_DECISION_LINE_LENGTH = 320;
export const MAX_DECISION_LINES = 3;

export type AdventureSignalPayloads = {
  /** The child arrived in an authored 3D Area. */
  'area.entered': { areaId: string };
  /** A quest step became the current one. */
  'quest.step.started': { questId: string; stepId: string };
  /** A quest step finished (as the host saw it; Django's own records decide what it is worth). */
  'quest.step.completed': { questId: string; stepId: string };
  /** The child asked for help (the help button), on one authored challenge. */
  'help.requested': { challengeId: string };
  /** The child tried an authored challenge again. Never a count: retrying costs nothing. */
  'challenge.retried': { challengeId: string };
};

export type AdventureSignalType = keyof AdventureSignalPayloads;

export const ADVENTURE_SIGNAL_TYPES = Object.freeze([
  'area.entered',
  'quest.step.started',
  'quest.step.completed',
  'help.requested',
  'challenge.retried',
] as const satisfies readonly AdventureSignalType[]);

export interface AdventureSignalContext {
  realmId: string;
  /** The authored adventure, when play is inside one. */
  adventureId: string | null;
  /** The Django `AdventureSession` UUID, when play runs inside one. */
  sessionRef: string | null;
}

export interface AdventureSignal<
  T extends AdventureSignalType = AdventureSignalType,
> extends AdventureSignalContext {
  schema: typeof ADVENTURE_SIGNAL_SCHEMA;
  version: typeof ADVENTURE_DIRECTOR_VERSION;
  type: T;
  /** Unique per emission; echoed on the decision for correlation only. */
  signalId: string;
  payload: AdventureSignalPayloads[T];
}

export type AnyAdventureSignal = {
  [T in AdventureSignalType]: AdventureSignal<T>;
}[AdventureSignalType];

/** What an authored component does when shown. Closed. */
export const ADVENTURE_COMPONENT_KINDS = Object.freeze([
  'NARRATION',
  'HINT_OFFER',
  'ENCOURAGEMENT',
  'AMBIENT_CUE',
] as const);
export type AdventureComponentKind = (typeof ADVENTURE_COMPONENT_KINDS)[number];

/** Presentation cues a host maps to its own sound, animation or particle. Closed. */
export const ADVENTURE_CUES = Object.freeze([
  'sparkle',
  'gentle-chime',
  'soft-glow',
  'wave',
  'nod',
  'point',
] as const);
export type AdventureCue = (typeof ADVENTURE_CUES)[number];

export const ADVENTURE_DECISION_SOURCES = Object.freeze(['AI', 'FALLBACK', 'DISABLED'] as const);
export type AdventureDecisionSource = (typeof ADVENTURE_DECISION_SOURCES)[number];

export interface AdventureDecisionComponent {
  componentId: string;
  kind: AdventureComponentKind;
  /** The NPC who speaks the lines, or null for the narrator or companion. */
  npcId: string | null;
  cue: AdventureCue | null;
  /** Authored lines for the child's age band, in order. */
  lines: string[];
}

export interface AdventureDecision {
  schema: typeof ADVENTURE_DECISION_SCHEMA;
  version: typeof ADVENTURE_DIRECTOR_VERSION;
  signalId: string;
  /** `AI`: a model chose among eligible components. `FALLBACK`: the deterministic default.
   * `DISABLED`: the engine is off for this realm or child; `component` is then always null. */
  source: AdventureDecisionSource;
  component: AdventureDecisionComponent | null;
}

// --- validation --------------------------------------------------------------------------

const PAYLOAD_FIELDS: {
  [T in AdventureSignalType]: readonly (keyof AdventureSignalPayloads[T])[];
} = {
  'area.entered': ['areaId'],
  'quest.step.started': ['questId', 'stepId'],
  'quest.step.completed': ['questId', 'stepId'],
  'help.requested': ['challengeId'],
  'challenge.retried': ['challengeId'],
};

const SIGNAL_KEYS = [
  'schema',
  'version',
  'signalId',
  'realmId',
  'adventureId',
  'sessionRef',
  'type',
  'payload',
];
const DECISION_KEYS = ['schema', 'version', 'signalId', 'source', 'component'];
const COMPONENT_KEYS = ['componentId', 'kind', 'npcId', 'cue', 'lines'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function strictKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  issues: ValidationIssue[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      issues.push({
        path: path ? `${path}.${key}` : key,
        message: 'is not part of the v1 contract',
      });
    }
  }
  for (const key of allowed) {
    if (!(key in value)) {
      issues.push({ path: path ? `${path}.${key}` : key, message: 'is required' });
    }
  }
}

function checkId(value: unknown, path: string, issues: ValidationIssue[], nullable = false): void {
  if (value === null && nullable) return;
  if (typeof value !== 'string' || !SEMANTIC_ID.test(value)) {
    issues.push({
      path,
      message: nullable ? 'must be a semantic id or null' : 'must be a semantic id',
    });
  }
}

function checkEnvelope(
  input: Record<string, unknown>,
  schema: string,
  issues: ValidationIssue[],
): void {
  if (input.schema !== schema) issues.push({ path: 'schema', message: `must be "${schema}"` });
  if (input.version !== ADVENTURE_DIRECTOR_VERSION) {
    issues.push({ path: 'version', message: `must be ${ADVENTURE_DIRECTOR_VERSION}` });
  }
  if (typeof input.signalId !== 'string' || !SIGNAL_ID.test(input.signalId)) {
    issues.push({ path: 'signalId', message: 'must be 8 to 64 letters, digits or hyphens' });
  }
}

/** Validates untrusted input as a v1 adventure signal. Never throws. */
export function validateAdventureSignal(input: unknown): ValidationResult<AnyAdventureSignal> {
  if (!isRecord(input)) return { ok: false, issues: [{ path: '', message: 'must be an object' }] };
  const issues: ValidationIssue[] = [];
  strictKeys(input, SIGNAL_KEYS, '', issues);
  checkEnvelope(input, ADVENTURE_SIGNAL_SCHEMA, issues);
  checkId(input.realmId, 'realmId', issues);
  checkId(input.adventureId, 'adventureId', issues, true);
  if (
    input.sessionRef !== null &&
    (typeof input.sessionRef !== 'string' || !UUID.test(input.sessionRef))
  ) {
    issues.push({ path: 'sessionRef', message: 'must be a UUID or null' });
  }
  const type = input.type;
  if (typeof type !== 'string' || !(type in PAYLOAD_FIELDS)) {
    issues.push({ path: 'type', message: 'is not a v1 adventure signal type' });
  } else if (!isRecord(input.payload)) {
    issues.push({ path: 'payload', message: 'must be an object' });
  } else {
    const fields = PAYLOAD_FIELDS[type as AdventureSignalType] as readonly string[];
    strictKeys(input.payload, fields, 'payload', issues);
    for (const field of fields) {
      if (field in input.payload) checkId(input.payload[field], `payload.${field}`, issues);
    }
  }
  return issues.length === 0
    ? { ok: true, value: input as unknown as AnyAdventureSignal, issues: [] }
    : { ok: false, issues };
}

function checkComponent(value: unknown, issues: ValidationIssue[]): void {
  const path = 'component';
  if (!isRecord(value)) {
    issues.push({ path, message: 'must be an object or null' });
    return;
  }
  strictKeys(value, COMPONENT_KEYS, path, issues);
  checkId(value.componentId, `${path}.componentId`, issues);
  if (!(ADVENTURE_COMPONENT_KINDS as readonly unknown[]).includes(value.kind)) {
    issues.push({ path: `${path}.kind`, message: 'is not a v1 component kind' });
  }
  checkId(value.npcId, `${path}.npcId`, issues, true);
  if (value.cue !== null && !(ADVENTURE_CUES as readonly unknown[]).includes(value.cue)) {
    issues.push({ path: `${path}.cue`, message: 'must be a v1 cue or null' });
  }
  const lines = value.lines;
  if (
    !Array.isArray(lines) ||
    lines.length < 1 ||
    lines.length > MAX_DECISION_LINES ||
    !lines.every(
      (line) =>
        typeof line === 'string' &&
        line.trim().length > 0 &&
        line.length <= MAX_DECISION_LINE_LENGTH,
    )
  ) {
    issues.push({
      path: `${path}.lines`,
      message: `must be 1 to ${MAX_DECISION_LINES} non-empty lines of at most ${MAX_DECISION_LINE_LENGTH} characters`,
    });
  }
}

/** Validates untrusted input (a server response) as a v1 adventure decision. Never throws. */
export function validateAdventureDecision(input: unknown): ValidationResult<AdventureDecision> {
  if (!isRecord(input)) return { ok: false, issues: [{ path: '', message: 'must be an object' }] };
  const issues: ValidationIssue[] = [];
  strictKeys(input, DECISION_KEYS, '', issues);
  checkEnvelope(input, ADVENTURE_DECISION_SCHEMA, issues);
  if (!(ADVENTURE_DECISION_SOURCES as readonly unknown[]).includes(input.source)) {
    issues.push({ path: 'source', message: 'must be AI, FALLBACK or DISABLED' });
  }
  if (input.component !== null && input.component !== undefined) {
    if (input.source === 'DISABLED') {
      issues.push({ path: 'component', message: 'must be null when source is DISABLED' });
    }
    checkComponent(input.component, issues);
  }
  return issues.length === 0
    ? { ok: true, value: input as unknown as AdventureDecision, issues: [] }
    : { ok: false, issues };
}

// --- construction ------------------------------------------------------------------------

export interface AdventureSignalFactoryOptions {
  /** Unique id per signal. Default: `crypto.randomUUID()`. */
  newSignalId?: () => string;
}

/** Builds and validates a signal; throws a `TypeError` listing the issues if it is invalid. */
export function createAdventureSignal<T extends AdventureSignalType>(
  context: AdventureSignalContext,
  type: T,
  payload: AdventureSignalPayloads[T],
  options: AdventureSignalFactoryOptions = {},
): AdventureSignal<T> {
  const newSignalId = options.newSignalId ?? (() => globalThis.crypto.randomUUID());
  const signal = {
    schema: ADVENTURE_SIGNAL_SCHEMA,
    version: ADVENTURE_DIRECTOR_VERSION,
    signalId: newSignalId(),
    realmId: context.realmId,
    adventureId: context.adventureId,
    sessionRef: context.sessionRef,
    type,
    payload,
  } satisfies AdventureSignal<T>;
  const result = validateAdventureSignal(signal);
  if (!result.ok) {
    throw new TypeError(
      `Invalid adventure signal "${type}": ${result.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`,
    );
  }
  return signal;
}
