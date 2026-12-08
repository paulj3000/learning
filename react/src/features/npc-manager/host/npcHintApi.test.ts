import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../../api/client';
import { ApiError } from '../../../api/errors';
import { createNpcHintApi, type NpcAsk } from './npcHintApi';

const CHILD = 'child-1';
const CONVERSATION = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setup(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(response);
  const client = createApiClient({ baseUrl: '', getAccessToken: async () => 'tok', fetch });
  return { client, fetch };
}

describe('npc hint API', () => {
  it('posts an empty body to the hint route of the area conversation and parses the hint', async () => {
    const { client, fetch } = setup(
      json(200, {
        contractVersion: 1,
        hint: { text: 'Count slowly.', source: 'FALLBACK', speech: null },
      }),
    );
    const api = createNpcHintApi(client, CHILD, { kind: 'area', regionId: 'treasure-rush-cove' });
    const response = await api.hint('pirate-pip', CONVERSATION);
    expect(response.hint).toEqual({ text: 'Count slowly.', source: 'FALLBACK', speech: null });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toContain(
      `children/${CHILD}/regions/treasure-rush-cove/npcs/pirate-pip/interactions/${CONVERSATION}/hint/`,
    );
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({});
  });

  it('uses the Place route for a Place scope and rejects a refused hint', async () => {
    const { client, fetch } = setup(
      json(409, { error: { code: 'dialogue_unavailable', message: 'x' } }),
    );
    const api = createNpcHintApi(client, CHILD, { kind: 'place', placeSlug: 'storykeeper-castle' });
    await expect(api.hint('keeper-quill', CONVERSATION)).rejects.toBeInstanceOf(ApiError);
    expect(String(fetch.mock.calls[0][0])).toContain(
      'places/storykeeper-castle/npcs/keeper-quill/',
    );
  });
});

describe('npc hint API: asks (LAI-AI-05)', () => {
  const AREA = { kind: 'area', regionId: 'treasure-rush-cove' } as const;

  it('lists asks with a GET on the same hint route and sends no body', async () => {
    const { client, fetch } = setup(
      json(200, { contractVersion: 1, asks: [{ ask: 'HINT', label: 'Can I have a hint?' }] }),
    );
    const api = createNpcHintApi(client, CHILD, AREA);
    expect(await api.options('pirate-pip', CONVERSATION)).toEqual([
      { ask: 'HINT', label: 'Can I have a hint?' },
    ]);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toContain(
      `children/${CHILD}/regions/treasure-rush-cove/npcs/pirate-pip/interactions/${CONVERSATION}/hint/`,
    );
    expect(init?.method).toBe('GET');
    expect(init?.body ?? undefined).toBeUndefined();
  });

  it('posts only the closed ask, never free text', async () => {
    const { client, fetch } = setup(
      json(200, {
        contractVersion: 1,
        hint: { text: 'Welcome to Treasure Cove!', source: 'AI', speech: null },
        ask: 'ABOUT_HERE',
      }),
    );
    const api = createNpcHintApi(client, CHILD, { kind: 'place', placeSlug: 'pirate-builder-bay' });
    const answer = await api.ask('pirate-pip', CONVERSATION, 'ABOUT_HERE');
    expect(answer).toEqual({ ask: 'ABOUT_HERE', text: 'Welcome to Treasure Cove!', source: 'AI' });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toContain(
      `places/pirate-builder-bay/npcs/pirate-pip/interactions/${CONVERSATION}/hint/`,
    );
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ ask: 'ABOUT_HERE' });
  });

  it('refuses an unknown ask before any request', async () => {
    const { client, fetch } = setup(json(200, {}));
    const api = createNpcHintApi(client, CHILD, AREA);
    await expect(
      api.ask('pirate-pip', CONVERSATION, 'TELL_ME_ANYTHING' as NpcAsk),
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a refused ask (409) so the host keeps the node line', async () => {
    const { client } = setup(json(409, { error: { code: 'dialogue_unavailable', message: 'x' } }));
    const api = createNpcHintApi(client, CHILD, AREA);
    await expect(api.ask('pirate-pip', CONVERSATION, 'NEXT_STEP')).rejects.toBeInstanceOf(ApiError);
  });
});
