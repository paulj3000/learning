import { describe, expect, it, vi } from 'vitest';
import { fetchAvatarOptionsResult } from './avatarOptions';
import { ApiError } from '../../api/errors';
import type { ApiClient } from '../../api/client';

const GOOD = {
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [{ key: 'none', label: 'No hat', locked: false }],
    },
  ],
  selection: { parts: {} },
  customization: { childMayChange: true },
};

function clientThat(outcome: () => Promise<unknown>) {
  return { request: vi.fn(outcome) } as unknown as ApiClient;
}

describe('fetchAvatarOptionsResult', () => {
  it('maps 403 avatar_customization_off to "off", not to "unavailable"', async () => {
    const api = clientThat(() =>
      Promise.reject(new ApiError('forbidden', { status: 403, code: 'avatar_customization_off' })),
    );
    await expect(fetchAvatarOptionsResult(api, 'c1')).resolves.toEqual({ status: 'off' });
  });

  it('keeps every other refusal as "unavailable": another 403, 404 and 401', async () => {
    const others = [
      new ApiError('forbidden', { status: 403, code: 'something_else' }),
      new ApiError('forbidden', { status: 403 }),
      new ApiError('not_found', { status: 404 }),
      new ApiError('unauthenticated', { status: 401 }),
      new ApiError('network', { code: 'timeout' }),
    ];
    for (const error of others) {
      const api = clientThat(() => Promise.reject(error));
      await expect(fetchAvatarOptionsResult(api, 'c1')).resolves.toEqual({
        status: 'unavailable',
      });
    }
  });

  it('answers "ok" with the customization the server sent, and "unavailable" for a bad body', async () => {
    const ok = await fetchAvatarOptionsResult(
      clientThat(() => Promise.resolve({ status: 200, data: GOOD })),
      'c1',
    );
    expect(ok.status).toBe('ok');
    if (ok.status === 'ok') expect(ok.answer.customization).toEqual({ childMayChange: true });
    const bad = await fetchAvatarOptionsResult(
      clientThat(() => Promise.resolve({ status: 200, data: { slots: [] } })),
      'c1',
    );
    expect(bad).toEqual({ status: 'unavailable' });
  });
});
