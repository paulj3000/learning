import { describe, expect, it, vi } from 'vitest';
import { createChildSessionApi } from './childSessionApi';

const BODY = {
  child: { id: 'c1', nickname: 'Bramble', ageBand: 'PATHFINDERS', avatarKey: 'fox' },
  csrfToken: 'csrf',
  expiresAt: '2026-12-01T00:00:00Z',
  remembered: false,
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('childSessionApi.create', () => {
  it('posts the login to Django with the sign-in header and no Authorization', async () => {
    const fetchFn = vi.fn(async () => json(201, BODY));
    const result = await createChildSessionApi('http://x', fetchFn).create('bramble', 'pw', true);
    expect(result.ok).toBe(true);
    const [target, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe('http://x/api/v1/child-auth/session/');
    expect(init.credentials).toBe('same-origin');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-LAI-Child-Sign-In']).toBe('1');
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body as string)).toEqual({
      username: 'bramble',
      password: 'pw',
      remember: true,
    });
  });

  it('maps 403, 429 and 503 to calm failures', async () => {
    const run = async (status: number, code: string) =>
      createChildSessionApi('', async () => json(status, { error: { code, message: 'm' } })).create(
        'a',
        'b',
        false,
      );
    expect(await run(403, 'child_sign_in_unavailable')).toEqual({
      ok: false,
      failure: 'unavailable',
    });
    expect(await run(429, 'child_sign_in_paused')).toEqual({ ok: false, failure: 'throttled' });
    expect(await run(503, 'child_identity_unavailable')).toEqual({
      ok: false,
      failure: 'service_unavailable',
    });
  });
});

describe('childSessionApi.end', () => {
  it('sends the CSRF and sign-in headers, so an expired session still forgets the device', async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
    await createChildSessionApi('http://x', fetchFn).end('csrf');
    const [target, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe('http://x/api/v1/child-auth/session/end/');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-LAI-Child-CSRF']).toBe('csrf');
    expect(headers['X-LAI-Child-Sign-In']).toBe('1');
  });
});
