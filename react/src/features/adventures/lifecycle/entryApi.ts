import { childPath, djangoClient } from '../../../api/djangoClient';
import type { ApiClient } from '../../../api/client';
import { ApiError } from '../../../api/errors';
import { read, type Reader } from '../../../api/parse';

/**
 * LAI-ADV-LIFECYCLE-01b: the client for Django's adventure entry contract (LAI-ADV-LIFECYCLE-01a,
 * v1, `children/{id}/adventures/{slug}/entry/`). Django is authoritative for sessions and
 * completion; this only reads the entry state and asks for one of the child's choices.
 *
 * Every choice carries a `requestId`: the server answers a repeated id with the first result, so a
 * double tap, a retry after a lost response or a second tab can never start two attempts. A 409
 * means the state moved since it was read; the gate reads it again and shows the dialog again.
 */

export const ENTRY_STATES = [
  'NEW',
  'IN_PROGRESS',
  'COMPLETED',
  'COMPLETED_WITH_ACTIVE_REPLAY',
] as const;
export type EntryState = (typeof ENTRY_STATES)[number];

export const ENTRY_ACTIONS = ['START', 'CONTINUE', 'START_OVER', 'PLAY_AGAIN', 'GO_BACK'] as const;
export type EntryAction = (typeof ENTRY_ACTIONS)[number];

/** Where the open attempt stands (its last valid checkpoint), for Continue. */
export interface EntryCheckpoint {
  stepId: string | null;
  doneStepIds: string[];
  valid: boolean;
}

/** The open attempt's session score (contract v1 `openSession.score`). */
export interface EntryAttemptScore {
  stepsDone: number;
  correctAnswers: number;
  hintsUsed: number;
}

export interface OpenAttempt {
  id: string;
  /** Which attempt this is for the child: 1 for the first, rising with Start Over and Play Again. */
  attempt: number;
  status: string;
  currentStepId: string | null;
  checkpoint: EntryCheckpoint | null;
  /** The authored 3D scene checkpoint the attempt last reached, for Continue in a scene. */
  checkpointId: string | null;
  /** The learning objectives this attempt has completed. */
  objectives: string[];
  score: EntryAttemptScore | null;
}

export interface AdventureEntry {
  version: number;
  adventureSlug: string;
  /** The adventure's child-facing title, when the server sends one. */
  title: string | null;
  state: EntryState;
  actions: EntryAction[];
  openSession: OpenAttempt | null;
  completionCount: number;
  attemptCount: number;
  /**
   * Same band and unlock rules as start. When false, Start, Start Over and Play Again are not
   * offered (G19 = NO); Continue of a saved attempt is never refused.
   */
  mayStartNew: boolean;
}

/** The child's choice, as the dialog offers it. Go Back never reaches the server. */
export type EntryChoice = 'start' | 'continue' | 'start-over' | 'play-again';

export interface EntryDecisionResult {
  entry: AdventureEntry;
  /** The attempt the child now plays. */
  sessionId: string;
  created: boolean;
  replayed: boolean;
}

export interface AdventureEntryApi {
  get(adventureSlug: string, signal?: AbortSignal): Promise<AdventureEntry>;
  decide(
    adventureSlug: string,
    choice: EntryChoice,
    request: { requestId: string; sessionId?: string },
    signal?: AbortSignal,
  ): Promise<EntryDecisionResult>;
}

/** A field the server left out or sent as null. */
function absent(r: Reader): boolean {
  return r.value === undefined || r.value === null;
}

function optionalInteger(r: Reader, fallback: number): number {
  return absent(r) ? fallback : r.integer();
}

function checkpoint(r: Reader): EntryCheckpoint {
  return {
    stepId: absent(r.field('stepId')) ? null : r.field('stepId').string(),
    doneStepIds:
      r.field('doneStepIds').value === undefined
        ? []
        : r.field('doneStepIds').array((s) => s.string()),
    valid: r.field('valid').value === undefined ? true : r.field('valid').boolean(),
  };
}

function attemptScore(r: Reader): EntryAttemptScore {
  return {
    stepsDone: optionalInteger(r.field('stepsDone'), 0),
    correctAnswers: optionalInteger(r.field('correctAnswers'), 0),
    hintsUsed: optionalInteger(r.field('hintsUsed'), 0),
  };
}

function openAttempt(r: Reader): OpenAttempt {
  const step = r.field('currentStepId');
  const cp = r.field('checkpoint');
  const scene = r.field('checkpointId');
  const objectives = r.field('objectives');
  const score = r.field('score');
  return {
    id: r.field('id').string(),
    attempt: r.field('attempt').integer(),
    status: r.field('status').string(),
    currentStepId: absent(step) ? null : step.string(),
    checkpoint: absent(cp) ? null : checkpoint(cp),
    checkpointId: absent(scene) ? null : scene.string(),
    objectives: absent(objectives) ? [] : objectives.array((o) => o.string()),
    score: absent(score) ? null : attemptScore(score),
  };
}

/** Parses the GET body (also every POST's `entry`). Unknown actions are dropped, not trusted. */
export function parseEntry(r: Reader): AdventureEntry {
  const open = r.field('openSession');
  const entry: AdventureEntry = {
    version: r.field('version').integer(),
    adventureSlug: r.field('adventureSlug').string(),
    title: typeof r.field('title').value === 'string' ? r.field('title').string() : null,
    state: r.field('state').oneOf(ENTRY_STATES),
    actions: r
      .field('actions')
      .array((a) => a.string())
      .filter((a): a is EntryAction => (ENTRY_ACTIONS as readonly string[]).includes(a)),
    openSession: absent(open) ? null : openAttempt(open),
    completionCount: optionalInteger(r.field('completionCount'), 0),
    attemptCount: optionalInteger(r.field('attemptCount'), 0),
    mayStartNew:
      r.field('mayStartNew').value === undefined ? true : r.field('mayStartNew').boolean(),
  };
  // A new attempt is offered only when the child may start one now (band, unlock, in play).
  // Start Over opens a new attempt too (owner decision G19 = NO): never offered when refused.
  if (!entry.mayStartNew) {
    entry.actions = entry.actions.filter(
      (a) => a !== 'START' && a !== 'START_OVER' && a !== 'PLAY_AGAIN',
    );
  }
  if (entry.version !== 1) {
    throw new ApiError('invalid_response', { code: `unsupported entry version ${entry.version}` });
  }
  // An attempt to continue must exist when the server offers Continue: fail closed otherwise.
  if (entry.actions.includes('CONTINUE') && !entry.openSession) {
    throw new ApiError('invalid_response', { code: 'continue offered without an open attempt' });
  }
  return entry;
}

function parseDecision(r: Reader): EntryDecisionResult {
  const session = r.field('session');
  // `session` is the step view (`{ session: { id } , ... }`); accept a bare session too.
  const inner = session.field('session');
  const sessionId =
    inner.value === undefined ? session.field('id').string() : inner.field('id').string();
  const created = r.field('created');
  const replayed = r.field('replayed');
  return {
    entry: parseEntry(r.field('entry')),
    sessionId,
    created: created.value === undefined ? false : created.boolean(),
    replayed: replayed.value === undefined ? false : replayed.boolean(),
  };
}

function entryBase(childId: string, adventureSlug: string): string {
  if (!adventureSlug) throw new ApiError('invalid_request', { code: 'empty_id' });
  return childPath(childId, `adventures/${encodeURIComponent(adventureSlug)}/entry/`);
}

export function createAdventureEntryApi(
  childId: string,
  client: () => ApiClient = djangoClient,
): AdventureEntryApi {
  return {
    async get(adventureSlug, signal) {
      const response = await client().request('GET', entryBase(childId, adventureSlug), { signal });
      return read(response.data, parseEntry);
    },
    async decide(adventureSlug, choice, request, signal) {
      const body: Record<string, string> = { requestId: request.requestId };
      if (choice === 'start-over') {
        if (!request.sessionId) throw new ApiError('invalid_request', { code: 'no_session' });
        body.sessionId = request.sessionId;
      }
      // Continue names the attempt the child was shown, so a newer one opened elsewhere (Start
      // Over on another device) is refused (409 `stale_session`) and the child is asked again.
      if (choice === 'continue' && request.sessionId) body.sessionId = request.sessionId;
      const response = await client().request(
        'POST',
        `${entryBase(childId, adventureSlug)}${choice}/`,
        { body, signal },
      );
      return read(response.data, parseDecision);
    },
  };
}
