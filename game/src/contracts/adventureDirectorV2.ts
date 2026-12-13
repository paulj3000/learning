/**
 * Bounded director decision, version 2 (LAI-AI-26; slice D1 of
 * docs/engineering/ai-director-readiness.md, for LAI-AI-06).
 *
 * v2 sits **beside** v1 (`adventureDirector.ts`), which is unchanged and is still the only
 * decision any route sends. Nothing produces or consumes v2 yet: this is the typed, validated
 * shape a future bounded director will answer with, fixed early so the TypeScript and Django
 * sides can be built against shared vectors (`tests/contracts/adventure-director-v2.json`).
 *
 * A v2 decision is a v1 decision (same schema name, `signalId`, `source`, `component`) plus two
 * bounded, presentation-only fields:
 *
 * - `pacing`: a closed suggestion for how the host paces optional presentation (for example, how
 *   soon an ambient line follows another). It never changes physics, timers, scoring or what is
 *   required. No value means "hurry": there is no time pressure for children (CLAUDE.md
 *   section 11, item 11).
 *   - `STEADY`: the authored pace.
 *   - `GENTLER`: slower presentation, more space between optional lines.
 *   - `SUPPORT_IN_PLACE`: slow the activity down and offer calm support where the child already
 *     is (for example, the hint offer below).
 *
 *   **No pacing value may end, pause, time-limit or suggest leaving play.** A host must never
 *   map any value to a "take a break" prompt, a stop, a countdown, a session end or a
 *   navigation away (ADR-053; CLAUDE.md section 11, item 11). The child stays in the activity
 *   and decides when to go.
 * - `hintOffer`: a reference, by id, to an authored `HINT_OFFER` component the host may offer on
 *   request. Never the words, never an answer.
 *
 * Authority is as v1: no field can carry points, rewards, unlocks, progress, mastery, quest state
 * or physics, and the strict-key rule stops one riding along. `DISABLED` carries nothing.
 *
 * The common fields are checked by running the v1 validator on the v1 subset, so the two versions
 * cannot drift on what they share.
 */

import type { ValidationIssue, ValidationResult } from '../core/errors';
import {
  ADVENTURE_DECISION_SCHEMA,
  validateAdventureDecision,
  type AdventureDecision,
} from './adventureDirector';

export const ADVENTURE_DECISION_V2_VERSION = 2 as const;

/**
 * Closed pacing suggestions. Calmer or the same, never faster, and none ends, pauses or
 * time-limits play or suggests leaving it (ADR-053).
 */
export const DIRECTOR_PACING = Object.freeze(['STEADY', 'GENTLER', 'SUPPORT_IN_PLACE'] as const);
export type DirectorPacing = (typeof DIRECTOR_PACING)[number];

export interface DirectorHintOffer {
  /** An authored `HINT_OFFER` component id from the server's eligible set. */
  componentId: string;
}

export interface AdventureDecisionV2 extends Omit<AdventureDecision, 'version'> {
  version: typeof ADVENTURE_DECISION_V2_VERSION;
  /** Null when the director has no suggestion; always null when `source` is `DISABLED`. */
  pacing: DirectorPacing | null;
  /** Null when no hint is offered; always null when `source` is `DISABLED`. */
  hintOffer: DirectorHintOffer | null;
}

const V1_KEYS = ['schema', 'version', 'signalId', 'source', 'component'] as const;
const V2_KEYS = [...V1_KEYS, 'pacing', 'hintOffer'];
const HINT_OFFER_KEYS = ['componentId'];
const SEMANTIC_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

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
        message: 'is not part of the v2 contract',
      });
    }
  }
  for (const key of allowed) {
    if (!(key in value)) {
      issues.push({ path: path ? `${path}.${key}` : key, message: 'is required' });
    }
  }
}

/** Validates untrusted input as a v2 bounded director decision. Never throws. */
export function validateAdventureDecisionV2(input: unknown): ValidationResult<AdventureDecisionV2> {
  if (!isRecord(input)) return { ok: false, issues: [{ path: '', message: 'must be an object' }] };
  const issues: ValidationIssue[] = [];
  strictKeys(input, V2_KEYS, '', issues);

  if (input.version !== ADVENTURE_DECISION_V2_VERSION) {
    issues.push({ path: 'version', message: `must be ${ADVENTURE_DECISION_V2_VERSION}` });
  }
  // The shared fields, by the v1 rules (its own key check sees only the v1 subset).
  const v1View: Record<string, unknown> = { version: 1 };
  for (const key of V1_KEYS) if (key !== 'version' && key in input) v1View[key] = input[key];
  // A missing top-level key is already reported by the v2 key check above; only that issue is
  // dropped here. A missing nested field (`component.npcId`) is reported, as v1 does.
  const topLevel: readonly string[] = V1_KEYS;
  for (const issue of validateAdventureDecision(v1View).issues) {
    const duplicate =
      issue.message === 'is required' && topLevel.includes(issue.path) && !(issue.path in input);
    if (!duplicate) issues.push(issue);
  }

  const disabled = input.source === 'DISABLED';
  if ('pacing' in input && input.pacing !== null) {
    if (disabled) {
      issues.push({ path: 'pacing', message: 'must be null when source is DISABLED' });
    } else if (!(DIRECTOR_PACING as readonly unknown[]).includes(input.pacing)) {
      issues.push({ path: 'pacing', message: 'must be STEADY, GENTLER, SUPPORT_IN_PLACE or null' });
    }
  }
  if ('hintOffer' in input && input.hintOffer !== null) {
    const offer = input.hintOffer;
    if (disabled) {
      issues.push({ path: 'hintOffer', message: 'must be null when source is DISABLED' });
    } else if (!isRecord(offer)) {
      issues.push({ path: 'hintOffer', message: 'must be an object or null' });
    } else {
      strictKeys(offer, HINT_OFFER_KEYS, 'hintOffer', issues);
      if (
        'componentId' in offer &&
        (typeof offer.componentId !== 'string' || !SEMANTIC_ID.test(offer.componentId))
      ) {
        issues.push({ path: 'hintOffer.componentId', message: 'must be a semantic id' });
      }
    }
  }
  return issues.length === 0
    ? { ok: true, value: input as unknown as AdventureDecisionV2, issues: [] }
    : { ok: false, issues };
}

/** The schema name v2 shares with v1; versions are told apart by `version`. */
export const ADVENTURE_DECISION_V2_SCHEMA = ADVENTURE_DECISION_SCHEMA;
