import { getAccessToken } from '../auth';
import { createApiClient, type ApiClient } from '../client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../config';
import { ApiError } from '../errors';
import { read, type JsonObject, type Reader } from '../parse';
import * as parse from './parse';
import type {
  AnswerOutcome,
  AnswerSubmission,
  IssuedChallenge,
  LaunchTarget,
  PickupOutcome,
  PlayerProgress,
  PlaySession,
  PuzzleOutcome,
  QuestEntry,
  RegionBootstrap,
  RegionStartOver,
  SessionAction,
  SolveOptions,
  TalkOutcome,
  Upserted,
} from './types';

/**
 * Typed functions for every play API route (docs/PLAY_API.md), all scoped to
 * one child. The child id is the one the route selected (`/island/:childId`);
 * the server resolves it through the signed-in parent, so a stale or foreign
 * id is a 404, never another family's data.
 *
 * Nothing here decides an outcome. Bodies carry only what the contract
 * accepts (an answer, hints used, duration); correctness, rewards, and world
 * changes come back from the server.
 */

export interface PlayApi {
  getRegion(regionId: string, signal?: AbortSignal): Promise<RegionBootstrap>;
  startSession(regionId: string, signal?: AbortSignal): Promise<Upserted<PlaySession>>;
  getSession(sessionId: string, signal?: AbortSignal): Promise<PlaySession>;
  changeSession(
    sessionId: string,
    action: SessionAction,
    signal?: AbortSignal,
  ): Promise<PlaySession>;
  acceptQuest(questId: string, signal?: AbortSignal): Promise<Upserted<QuestEntry>>;
  requestChestChallenge(
    sessionId: string,
    chestEntityId: string,
    signal?: AbortSignal,
  ): Promise<Upserted<IssuedChallenge>>;
  submitAnswer(
    attemptId: string,
    submission: AnswerSubmission,
    signal?: AbortSignal,
  ): Promise<AnswerOutcome>;
  getProgress(signal?: AbortSignal): Promise<PlayerProgress>;
  /**
   * Submit one attempt at a 3D Area puzzle; the server grades it (LAI-0812). `hintsUsed`
   * (issue #102) is how many hints the child opened first; omit it when not counted. It only
   * marks the learning evidence as supported, never what the child earns. `commitMethod`
   * (TR2-06) names the gameplay commit that chose the answer, for analytics only.
   */
  solvePuzzle(
    sessionId: string,
    puzzleId: string,
    submission: JsonObject,
    signal?: AbortSignal,
    options?: SolveOptions,
  ): Promise<PuzzleOutcome>;
  /** Pick up a collectible (TR-14). `created` is false when it was already picked up. */
  collectPickup(
    sessionId: string,
    entityId: string,
    signal?: AbortSignal,
  ): Promise<Upserted<PickupOutcome>>;
  /** Tell the server the child talked to an NPC here (TR-14). */
  talkToNpc(sessionId: string, entityId: string, signal?: AbortSignal): Promise<TalkOutcome>;
  /**
   * Checks the Adventure an object in the 3D Area offers (ADR-041), with every rule the server
   * applies to a launch, without opening a session (`validateOnly`, LAI-ADV-LIFECYCLE-01a). The
   * Adventure page's entry gate then lets the child continue, start over or play again.
   */
  checkLaunchPoint(regionId: string, launchId: string, signal?: AbortSignal): Promise<LaunchTarget>;
  /**
   * WSE G2 (ADR-087): save the authored checkpoint the child reached in their open region visit.
   * Call only when the visit carries `checkpointId` (the server's engine is on).
   */
  saveRegionCheckpoint(
    sessionId: string,
    checkpointId: string,
    signal?: AbortSignal,
  ): Promise<PlaySession>;
  /**
   * WSE (ADR-087): end this open visit (kept) and open a new one at the entry. Offered only when
   * the visit's `actions` include START_OVER; the server refuses it otherwise (409). The same
   * `requestId` again returns the visit it opened.
   */
  startOverRegionSession(
    sessionId: string,
    requestId: string,
    signal?: AbortSignal,
  ): Promise<RegionStartOver>;
}

const SESSION_ACTIONS: readonly SessionAction[] = ['pause', 'resume', 'complete', 'abandon'];

export function createPlayApi(client: ApiClient, childId: string): PlayApi {
  const child = `children/${segment(childId)}/`;

  async function get<T>(path: string, parser: (r: Reader) => T, signal?: AbortSignal): Promise<T> {
    const response = await client.request('GET', `${child}${path}`, { signal });
    return read(response.data, parser);
  }

  async function post<T>(
    path: string,
    parser: (r: Reader) => T,
    body: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<Upserted<T>> {
    const response = await client.request('POST', `${child}${path}`, { body, signal });
    return { value: read(response.data, parser), created: response.status === 201 };
  }

  return {
    async saveRegionCheckpoint(sessionId, checkpointId, signal) {
      const result = await post(
        `sessions/${segment(sessionId)}/checkpoint/`,
        parse.session,
        { checkpointId },
        signal,
      );
      return result.value;
    },
    async startOverRegionSession(sessionId, requestId, signal) {
      const result = await post(
        `sessions/${segment(sessionId)}/start-over/`,
        parse.regionStartOver,
        { requestId },
        signal,
      );
      return result.value;
    },
    getRegion: async (regionId, signal) =>
      get(`regions/${segment(regionId)}/`, parse.regionBootstrap, signal),
    startSession: async (regionId, signal) =>
      post(`regions/${segment(regionId)}/session/`, parse.session, {}, signal),
    getSession: async (sessionId, signal) =>
      get(`sessions/${segment(sessionId)}/`, parse.session, signal),
    async changeSession(sessionId, action, signal) {
      if (!SESSION_ACTIONS.includes(action))
        throw new ApiError('invalid_request', { code: 'unknown_action' });
      const result = await post(
        `sessions/${segment(sessionId)}/${action}/`,
        parse.session,
        {},
        signal,
      );
      return result.value;
    },
    acceptQuest: async (questId, signal) =>
      post(`quests/${segment(questId)}/accept/`, parse.quest, {}, signal),
    requestChestChallenge: async (sessionId, chestEntityId, signal) =>
      post(
        `sessions/${segment(sessionId)}/chests/${segment(chestEntityId)}/challenge/`,
        parse.issuedChallenge,
        {},
        signal,
      ),
    async submitAnswer(attemptId, submission, signal) {
      if (!Number.isInteger(submission.answer)) {
        throw new ApiError('invalid_request', { code: 'answer_not_integer' });
      }
      // Exactly the accepted fields: the server refuses anything else.
      const body: Record<string, unknown> = { answer: submission.answer };
      if (submission.hintLevel !== undefined) body.hintLevel = submission.hintLevel;
      if (submission.durationMs !== undefined) body.durationMs = submission.durationMs;
      const result = await post(
        `attempts/${segment(attemptId)}/answer/`,
        parse.answerOutcome,
        body,
        signal,
      );
      return result.value;
    },
    getProgress: async (signal) => get('progress/', parse.playerProgress, signal),
    async solvePuzzle(sessionId, puzzleId, submission, signal, options) {
      // Exactly the accepted fields: the submission's shape is the puzzle kind's own.
      const body: JsonObject = { submission };
      if (options?.hintsUsed !== undefined) body.hintsUsed = options.hintsUsed;
      if (options?.commitMethod !== undefined) body.commitMethod = options.commitMethod;
      const result = await post(
        `sessions/${segment(sessionId)}/puzzles/${segment(puzzleId)}/solve/`,
        parse.puzzleOutcome,
        body,
        signal,
      );
      return result.value;
    },
    collectPickup: async (sessionId, entityId, signal) =>
      post(
        `sessions/${segment(sessionId)}/pickups/${segment(entityId)}/`,
        parse.pickupOutcome,
        {},
        signal,
      ),
    async talkToNpc(sessionId, entityId, signal) {
      const result = await post(
        `sessions/${segment(sessionId)}/npcs/${segment(entityId)}/talk/`,
        parse.talkOutcome,
        {},
        signal,
      );
      return result.value;
    },
    async checkLaunchPoint(regionId, launchId, signal) {
      const result = await post(
        `regions/${segment(regionId)}/launch-points/${segment(launchId)}/start/`,
        parse.launchTarget,
        { validateOnly: true },
        signal,
      );
      return result.value;
    },
  };
}

/** One path segment, encoded, and never empty (an empty id would change the route). */
function segment(id: string): string {
  if (!id) throw new ApiError('invalid_request', { code: 'empty_id' });
  return encodeURIComponent(id);
}

/** The app's play API for a child, or a `disabled` error when this build has no Django API. */
export function playApiFor(childId: string, config: DjangoApiConfig = DJANGO_API_CONFIG): PlayApi {
  return createPlayApi(
    createApiClient({ baseUrl: config.baseUrl, getAccessToken, provisionAccount: true }),
    childId,
  );
}
