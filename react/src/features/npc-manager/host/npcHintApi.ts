import { getAccessToken } from '../../../api/auth';
import { createApiClient, type ApiClient } from '../../../api/client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../../../api/config';
import { ApiError } from '../../../api/errors';
import {
  isNpcAsk,
  parseAskAnswer,
  parseAskOptions,
  type NpcAsk,
  type NpcAskAnswer,
  type NpcAskOption,
} from '../../npc/npcAsks';
import { parseHint } from '../contracts/parse';
import type { HintResponse } from '../contracts/types';
import type { DialogueScope } from '../dialogue/npcDialogueApi';

/**
 * The one client for the hybrid hint route (contract v1 section 5.3; LAI-NPC-030, LAI-AI-05):
 *
 *   GET  .../npcs/<npc>/interactions/<conversation>/hint/  -> { contractVersion, asks: [{ask, label}] }
 *   POST .../npcs/<npc>/interactions/<conversation>/hint/  body {}       -> { contractVersion, hint }
 *   POST .../npcs/<npc>/interactions/<conversation>/hint/  body { ask }  -> { contractVersion, hint, ask }
 *
 * The child never types to a character: the server lists a closed set of asks with authored
 * labels and the child taps one. The server builds the whole context (persona, approved hint
 * lines, the child's own active quest, published place titles) and always answers, with an
 * authored fallback line when AI is off, refused or rate limited. An answer is words only: it
 * never moves, awards or unlocks anything.
 *
 * `hint` is the v1 call (empty body, which the server treats as `HINT`); it keeps working against
 * any server. `options` and `ask` are the asks contract, whose types and parsing live in
 * `features/npc/npcAsks.ts`.
 */
export type { NpcAsk, NpcAskAnswer, NpcAskOption };

export interface NpcHintApi {
  /** v1: `POST {}`, a HINT. */
  hint(npcId: string, conversationId: string, signal?: AbortSignal): Promise<HintResponse>;
  /** The asks the child may tap at the current node (empty when the node allows no hint). */
  options(npcId: string, conversationId: string, signal?: AbortSignal): Promise<NpcAskOption[]>;
  /** `POST { ask }`: one ask from the closed set, never free text. */
  ask(
    npcId: string,
    conversationId: string,
    ask: NpcAsk,
    signal?: AbortSignal,
  ): Promise<NpcAskAnswer>;
}

export function createNpcHintApi(
  client: ApiClient,
  childId: string,
  scope: DialogueScope,
): NpcHintApi {
  const base =
    `children/${segment(childId)}/` +
    (scope.kind === 'area'
      ? `regions/${segment(scope.regionId)}/npcs/`
      : `places/${segment(scope.placeSlug)}/npcs/`);
  const path = (npcId: string, conversationId: string) =>
    `${base}${segment(npcId)}/interactions/${segment(conversationId)}/hint/`;
  return {
    async hint(npcId, conversationId, signal) {
      const response = await client.request('POST', path(npcId, conversationId), {
        body: {},
        signal,
      });
      return parseHint(response.data);
    },
    async options(npcId, conversationId, signal) {
      const response = await client.request('GET', path(npcId, conversationId), { signal });
      return parseAskOptions(response.data);
    },
    async ask(npcId, conversationId, ask, signal) {
      if (!isNpcAsk(ask)) throw new ApiError('invalid_request', { code: 'unknown_ask' });
      const response = await client.request('POST', path(npcId, conversationId), {
        body: { ask },
        signal,
      });
      return parseAskAnswer(response.data, ask);
    },
  };
}

function segment(id: string): string {
  if (!id) throw new ApiError('invalid_request', { code: 'empty_id' });
  return encodeURIComponent(id);
}

/** The app's hint API, or one that rejects with `disabled` when there is no Django API. */
export function npcHintApiFor(
  childId: string,
  scope: DialogueScope,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
): NpcHintApi {
  return createNpcHintApi(
    createApiClient({ baseUrl: config.baseUrl, getAccessToken, provisionAccount: true }),
    childId,
    scope,
  );
}
