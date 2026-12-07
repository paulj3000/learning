/**
 * Context-aware NPC asks (LAI-AI-05; docs/NPC_MANAGER_CONTRACTS.md section 5.3).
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
 * Pure contract types and parsing only. The route has one client, the NPC host's
 * `features/npc-manager/host/npcHintApi.ts` (LAI-AI-05b), which imports these.
 */
import { read, type Reader } from '../../api/parse';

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

export function isNpcAsk(value: unknown): value is NpcAsk {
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
      if (isNpcAsk(ask) && label && !seen.has(ask)) {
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
