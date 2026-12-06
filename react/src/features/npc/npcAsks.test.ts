import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../api/client';
import { ApiError } from '../../api/errors';
import { createNpcAskApi, NPC_ASKS, parseAskAnswer, parseAskOptions, type NpcAsk } from './npcAsks';

const CHILD = 'child-1';
const CONVERSATION = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const AREA = { kind: 'area', regionId: 'treasure-rush-cove' } as const;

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

describe('npc asks contract', () => {
  it('is the closed set the server accepts', () => {
    expect(NPC_ASKS).toEqual(['HINT', 'NEXT_STEP', 'ABOUT_HERE']);
  });

  it('keeps known asks once, skips unknown ones and blank labels', () => {
    const options = parseAskOptions({
      contractVersion: 1,
      asks: [
        { ask: 'HINT', label: 'Can I have a hint?' },
        { ask: 'CHAT', label: 'Talk about anything' },
        { ask: 'NEXT_STEP', label: '   ' },
        { ask: 'ABOUT_HERE', label: 'Where am I?' },
        { ask: 'HINT', label: 'Again?' },
      ],
    });
    expect(options).toEqual([
      { ask: 'HINT', label: 'Can I have a hint?' },
      { ask: 'ABOUT_HERE', label: 'Where am I?' },
    ]);
  });

  it('rejects a malformed list', () => {
    expect(() => parseAskOptions({ asks: 'HINT' })).toThrow(ApiError);
    expect(() => parseAskOptions({ asks: [{ ask: 'HINT' }] })).toThrow(ApiError);
  });

  it('reads an answer, and an older server without the echoed ask', () => {
    const hint = {
      text: 'Next on your quest: Find the map pieces.',
      source: 'FALLBACK',
      speech: null,
    };
    expect(parseAskAnswer({ contractVersion: 1, hint, ask: 'NEXT_STEP' }, 'NEXT_STEP')).toEqual({
      ask: 'NEXT_STEP',
      text: hint.text,
      source: 'FALLBACK',
    });
    expect(parseAskAnswer({ contractVersion: 1, hint }, 'HINT').ask).toBe('HINT');
    expect(() => parseAskAnswer({ hint: { ...hint, source: 'MODEL' } }, 'HINT')).toThrow(ApiError);
  });
});

describe('npc ask API', () => {
  it('lists asks with a GET on the hint route and sends no body', async () => {
    const { client, fetch } = setup(
      json(200, { contractVersion: 1, asks: [{ ask: 'HINT', label: 'Can I have a hint?' }] }),
    );
    const api = createNpcAskApi(client, CHILD, AREA);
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
    const api = createNpcAskApi(client, CHILD, { kind: 'place', placeSlug: 'pirate-builder-bay' });
    const answer = await api.ask('pirate-pip', CONVERSATION, 'ABOUT_HERE');
    expect(answer).toEqual({ ask: 'ABOUT_HERE', text: 'Welcome to Treasure Cove!', source: 'AI' });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toContain('places/pirate-builder-bay/npcs/pirate-pip/');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ ask: 'ABOUT_HERE' });
  });

  it('refuses an unknown ask before any request', async () => {
    const { client, fetch } = setup(json(200, {}));
    const api = createNpcAskApi(client, CHILD, AREA);
    await expect(
      api.ask('pirate-pip', CONVERSATION, 'TELL_ME_ANYTHING' as NpcAsk),
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a refused ask (409) so the host keeps the node line', async () => {
    const { client } = setup(json(409, { error: { code: 'dialogue_unavailable', message: 'x' } }));
    const api = createNpcAskApi(client, CHILD, AREA);
    await expect(api.ask('pirate-pip', CONVERSATION, 'NEXT_STEP')).rejects.toBeInstanceOf(ApiError);
  });
});
