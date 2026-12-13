/**
 * Bounded director decision, version 3 (LAI-AI-06 slice D4; owner decision OD-30, 2026-12-13).
 *
 * v3 sits **beside** v1 and v2 (`adventureDirector.ts`, `adventureDirectorV2.ts`), which are
 * unchanged. Nothing produces or consumes v3 yet. Django serves it only behind
 * `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED`, default off. Shared vectors:
 * `tests/contracts/adventure-director-v3.json`.
 *
 * A v3 decision is a v2 decision plus one optional, presentation-only field:
 *
 * - `routeVariant`: `{questId, objectiveId}`, a reference to an **optional** objective of the
 *   child's current quest stage that the server found eligible (every destination it names is
 *   open for this child), or null. A host may offer it as a choice. It is never required.
 *
 * **A route variant never moves the child**: a host must not navigate, teleport or open a
 * destination because of it, and the child stays free to ignore it. It carries no words, no
 * destination to travel to, no reward, no unlock and no progress; the quest engine alone decides
 * when an objective is complete, and the strict-key rule stops anything else riding along.
 * `DISABLED` carries nothing.
 *
 * The shared fields are checked by running the v2 validator on the v2 subset, so the versions
 * cannot drift on what they share.
 */

import type { ValidationIssue, ValidationResult } from '../core/errors';
import { validateAdventureDecisionV2, type AdventureDecisionV2 } from './adventureDirectorV2';

export const ADVENTURE_DECISION_V3_VERSION = 3 as const;

export const ROUTE_VARIANT_KEYS = Object.freeze(['questId', 'objectiveId'] as const);

export interface DirectorRouteVariant {
  /** A catalog quest id. */
  questId: string;
  /** An optional objective of that quest's current stage, from the server's eligible set. */
  objectiveId: string;
}

export interface AdventureDecisionV3 extends Omit<AdventureDecisionV2, 'version'> {
  version: typeof ADVENTURE_DECISION_V3_VERSION;
  /** Null when no variant is offered; always null when `source` is `DISABLED`. */
  routeVariant: DirectorRouteVariant | null;
}

const V2_KEYS = [
  'schema',
  'version',
  'signalId',
  'source',
  'component',
  'pacing',
  'hintOffer',
] as const;
const V3_KEYS = [...V2_KEYS, 'routeVariant'];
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
        message: 'is not part of the v3 contract',
      });
    }
  }
  for (const key of allowed) {
    if (!(key in value)) {
      issues.push({ path: path ? `${path}.${key}` : key, message: 'is required' });
    }
  }
}

/** Validates untrusted input as a v3 bounded director decision. Never throws. */
export function validateAdventureDecisionV3(input: unknown): ValidationResult<AdventureDecisionV3> {
  if (!isRecord(input)) return { ok: false, issues: [{ path: '', message: 'must be an object' }] };
  const issues: ValidationIssue[] = [];
  strictKeys(input, V3_KEYS, '', issues);

  if (input.version !== ADVENTURE_DECISION_V3_VERSION) {
    issues.push({ path: 'version', message: `must be ${ADVENTURE_DECISION_V3_VERSION}` });
  }
  // The shared fields, by the v2 rules (and through them the v1 rules).
  const v2View: Record<string, unknown> = { version: 2 };
  for (const key of V2_KEYS) if (key !== 'version' && key in input) v2View[key] = input[key];
  // A missing top-level key is already reported by the v3 key check above.
  const topLevel: readonly string[] = V2_KEYS;
  for (const issue of validateAdventureDecisionV2(v2View).issues) {
    const duplicate =
      issue.message === 'is required' && topLevel.includes(issue.path) && !(issue.path in input);
    if (!duplicate) issues.push(issue);
  }

  if ('routeVariant' in input && input.routeVariant !== null) {
    const variant = input.routeVariant;
    if (input.source === 'DISABLED') {
      issues.push({ path: 'routeVariant', message: 'must be null when source is DISABLED' });
    } else if (!isRecord(variant)) {
      issues.push({ path: 'routeVariant', message: 'must be an object or null' });
    } else {
      strictKeys(variant, ROUTE_VARIANT_KEYS, 'routeVariant', issues);
      for (const key of ROUTE_VARIANT_KEYS) {
        const value = variant[key];
        if (key in variant && (typeof value !== 'string' || !SEMANTIC_ID.test(value))) {
          issues.push({ path: `routeVariant.${key}`, message: 'must be a semantic id' });
        }
      }
    }
  }
  return issues.length === 0
    ? { ok: true, value: input as unknown as AdventureDecisionV3, issues: [] }
    : { ok: false, issues };
}
