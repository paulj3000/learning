/**
 * Client for the shared AI Adventure Engine (LAI-AI-02, docs/ai/AI_ADVENTURE_ENGINE.md).
 *
 * A host (a Three.js region, a story scene) sends one `lai.adventure-signal` when a moment
 * happens and may present the `lai.adventure-decision` it gets back: authored lines, an NPC id
 * and a closed cue. "Client renders, backend decides": Django chooses the component, and nothing
 * here or in the decision can change scoring, unlocks, progress or physics.
 *
 * Never throws. Any failure (no Django API, network, a non-200, a response that fails the v1
 * contract, a decision for another signal) resolves to `null`, which means "keep your own
 * authored default". Every host must already work without a decision.
 *
 * Unlike the Adaptive Director beside it (`api.ts`), which ranks adventures with no AI, this
 * module only carries presentation choices; it shares the folder because both are "director"
 * surfaces that the server decides.
 */
import {
  validateAdventureDecision,
  type AdventureDecision,
  type AnyAdventureSignal,
} from '@lai/game-engine/contracts';
import { getAccessToken } from '../../api/auth';
import { createApiClient, type ApiClient } from '../../api/client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../../api/config';

/** Parses a response body; `null` unless it is a v1 decision answering `signalId`. */
export function parseAdventureDecision(data: unknown, signalId: string): AdventureDecision | null {
  const result = validateAdventureDecision(data);
  if (!result.ok || result.value.signalId !== signalId) return null;
  return result.value;
}

/** One call to the Django route with a given client. Never throws. */
export async function sendAdventureSignal(
  client: ApiClient,
  childProfileId: string,
  signal: AnyAdventureSignal,
): Promise<AdventureDecision | null> {
  if (!childProfileId) return null;
  try {
    const response = await client.request(
      'POST',
      `children/${encodeURIComponent(childProfileId)}/adventure/director/`,
      { body: signal as unknown as Record<string, unknown> },
    );
    if (response.status !== 200) return null;
    return parseAdventureDecision(response.data, signal.signalId);
  } catch {
    return null;
  }
}

/**
 * The decision for one signal, or `null` (keep the authored default). A build without the
 * Django API has no engine.
 */
export async function requestAdventureDecision(
  childProfileId: string,
  signal: AnyAdventureSignal,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
): Promise<AdventureDecision | null> {
  try {
    if (!config.baseUrl) return null;
    const client = createApiClient({ baseUrl: config.baseUrl, getAccessToken });
    return await sendAdventureSignal(client, childProfileId, signal);
  } catch {
    return null;
  }
}

/** The lines to present, or `null`: a convenience for hosts that only need the words. */
export function presentableComponent(
  decision: AdventureDecision | null,
): AdventureDecision['component'] {
  return decision?.component ?? null;
}
