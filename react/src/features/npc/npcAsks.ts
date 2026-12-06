/**
 * Context-aware NPC asks (LAI-AI-05; docs/ai/CONTEXT_AWARE_NPCS.md, contract v1 section 5.3).
 *
 * The child never types to a character. At a node that allows hints the server lists a closed set
 * of asks, each with an authored label, and the child taps one:
 *
 *   GET  .../npcs/<npc>/interactions/<conversation>/hint/  -> { contractVersion, asks: [{ask, label}] }
 *   POST .../npcs/<npc>/interactions/<conversation>/hint/  body { ask } -> { contractVersion, hint, ask }
 *
 * The server grounds every answer in authored content only (persona, approved hint lines, the
 * child's own active quest, published place titles) and always answers, with a static authored
 * line when AI is off or fails. An answer is words only: it never moves, awards or unlocks
 * anything, so nothing here touches NPC behaviour (Pip stays at his camp).
 *
 * Pure parsing plus a client factory over an injected `ApiClient`, so any host (React, the 3D
 * runtime, a native shell) can use it. The hint route's existing caller
 * (`npc-manager/host/npcHintApi.ts`) keeps working unchanged: `{}` is still a HINT.
 */
import type { ApiClient } from '../../api/client';
import { ApiError } from '../../api/errors';
import { read, Reader } from '../../api/parse';

export const NPC_ASKS = ['HINT', 'NEXT_STEP', 'ABOUT_HERE'] as const;
export type NpcAsk = (typeof NPC_ASKS)[number];

export interface NpcAskOption {
  ask: NpcAsk;
  /** Server-authored, child-facing button text. */
  label: string;
}

export interface NpcAskAnswer {
  ask: NpcAsk;
  text: string;
  source: 'AI' | 'FALLBACK';
}

/** Where the conversation is: a 3D Area (game cookie or bearer) or a Place (bearer only). */
export type NpcAskScope = { kind: 'area'; regionId: string } | { kind: 'place'; placeSlug: string };

function isAsk(value: unknown): value is NpcAsk {
  return typeof value === 'string' && (NPC_ASKS as readonly string[]).includes(value);
}

/**
 * The asks to offer. An ask this client does not know (a newer server) is skipped rather than
 * failing the list, and a repeated ask is shown once, so the child only ever sees buttons this
 * client can send.
 */
export function parseAskOptions(value: unknown): NpcAskOption[] {
  return read(value, (r) => {
    const seen = new Set<NpcAsk>();
    const options: NpcAskOption[] = [];
    r.field('asks').array((item: Reader) => {
      const ask = item.field('ask').string();
      const label = item.field('label').string().trim();
      if (isAsk(ask) && label && !seen.has(ask)) {
        seen.add(ask);
        options.push({ ask, label });
      }
      return null;
    });
    return options;
  });
}

export function parseAskAnswer(value: unknown, sent: NpcAsk): NpcAskAnswer {
  return read(value, (r) => {
    const hint = r.field('hint');
    // A server that predates `ask` in the response answered the ask it was sent.
    const echoed = r.field('ask').value;
    return {
      ask: echoed === undefined ? sent : r.field('ask').oneOf(NPC_ASKS),
      text: hint.field('text').string(),
      source: hint.field('source').oneOf(['AI', 'FALLBACK'] as const),
    };
  });
}

export interface NpcAskApi {
  options(npcId: string, conversationId: string, signal?: AbortSignal): Promise<NpcAskOption[]>;
  ask(
    npcId: string,
    conversationId: string,
    ask: NpcAsk,
    signal?: AbortSignal,
  ): Promise<NpcAskAnswer>;
}

function segment(id: string): string {
  if (!id) throw new ApiError('invalid_request', { code: 'empty_id' });
  return encodeURIComponent(id);
}

export function createNpcAskApi(
  client: ApiClient,
  childId: string,
  scope: NpcAskScope,
): NpcAskApi {
  const base =
    `children/${segment(childId)}/` +
    (scope.kind === 'area'
      ? `regions/${segment(scope.regionId)}/npcs/`
      : `places/${segment(scope.placeSlug)}/npcs/`);
  const path = (npcId: string, conversationId: string) =>
    `${base}${segment(npcId)}/interactions/${segment(conversationId)}/hint/`;
  return {
    async options(npcId, conversationId, signal) {
      const response = await client.request('GET', path(npcId, conversationId), { signal });
      return parseAskOptions(response.data);
    },
    async ask(npcId, conversationId, ask, signal) {
      if (!isAsk(ask)) throw new ApiError('invalid_request', { code: 'unknown_ask' });
      const response = await client.request('POST', path(npcId, conversationId), {
        body: { ask },
        signal,
      });
      return parseAskAnswer(response.data, ask);
    },
  };
}
