import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../../api/client';
import { createAdventureEntryApi } from './entryApi';

/** LAI-ADV-LIFECYCLE-01b: the client side of LAI-09's entry contract v1. */

/** Exactly `lifecycle.attempt_body` in LAI-09's #490 (contract v1). */
const OPEN = {
  id: '11111111-1111-4111-8111-111111111111',
  attempt: 2,
  status: 'ACTIVE',
  currentStepId: 'count',
  startedAt: '2026-12-14T10:00:00Z',
  lastActivityAt: '2026-12-14T10:05:00Z',
  checkpoint: { stepId: 'count', doneStepIds: ['intro'], valid: true },
  checkpointId: 'pirate-builder-bay:dock',
  objectives: ['count-to-10'],
  score: { stepsDone: 1, correctAnswers: 1, hintsUsed: 0 },
};

const ENTRY = {
  version: 1,
  adventureSlug: 'mend-bridge',
  state: 'IN_PROGRESS',
  actions: ['CONTINUE', 'START_OVER', 'GO_BACK'],
  openSession: OPEN,
  completionCount: 0,
  attemptCount: 1,
  lastCompletedAt: null,
  lastActivityAt: '2026-12-14T10:05:00Z',
  mayStartNew: true,
};

function client(data: unknown) {
  const request = vi.fn(async () => ({ status: 200, data }));
  return {
    request,
    api: createAdventureEntryApi('child 1', () => ({ request }) as unknown as ApiClient),
  };
}

describe('adventure entry API (contract v1)', () => {
  it('reads the entry state from the child-scoped entry path, with no side effects', async () => {
    const { request, api } = client(ENTRY);
    const entry = await api.get('mend-bridge');
    expect(request).toHaveBeenCalledWith(
      'GET',
      'children/child%201/adventures/mend-bridge/entry/',
      {
        signal: undefined,
      },
    );
    expect(entry.state).toBe('IN_PROGRESS');
    expect(entry.actions).toEqual(['CONTINUE', 'START_OVER', 'GO_BACK']);
    expect(entry.openSession?.checkpoint).toEqual({
      stepId: 'count',
      doneStepIds: ['intro'],
      valid: true,
    });
    expect(entry.openSession).toMatchObject({
      attempt: 2,
      checkpointId: 'pirate-builder-bay:dock',
      objectives: ['count-to-10'],
      score: { stepsDone: 1, correctAnswers: 1, hintsUsed: 0 },
    });
  });

  it.each([
    ['start', {}],
    ['continue', { sessionId: OPEN.id }],
    ['play-again', {}],
    ['start-over', { sessionId: OPEN.id }],
  ] as const)('posts %s with the request id', async (choice, extra) => {
    const { request, api } = client({
      entry: ENTRY,
      session: { session: { id: OPEN.id } },
      created: false,
      replayed: true,
    });
    const result = await api.decide('mend-bridge', choice, {
      requestId: 'req-1',
      sessionId: OPEN.id,
    });
    expect(request).toHaveBeenCalledWith(
      'POST',
      `children/child%201/adventures/mend-bridge/entry/${choice}/`,
      { body: { requestId: 'req-1', ...extra }, signal: undefined },
    );
    expect(result).toMatchObject({ sessionId: OPEN.id, created: false, replayed: true });
  });

  it('refuses to start over without the session the child confirmed', async () => {
    const { request, api } = client({});
    await expect(api.decide('mend-bridge', 'start-over', { requestId: 'r' })).rejects.toMatchObject(
      {
        kind: 'invalid_request',
      },
    );
    expect(request).not.toHaveBeenCalled();
  });

  it('drops actions it does not know rather than trusting them', async () => {
    const { api } = client({ ...ENTRY, actions: ['CONTINUE', 'DELETE_EVERYTHING', 'GO_BACK'] });
    expect((await api.get('mend-bridge')).actions).toEqual(['CONTINUE', 'GO_BACK']);
  });

  it.each([
    ['another contract version', { ...ENTRY, version: 2 }],
    ['an unknown state', { ...ENTRY, state: 'PAUSED_FOREVER' }],
    ['Continue offered with no open attempt', { ...ENTRY, openSession: null }],
  ])('fails closed on %s', async (_name, body) => {
    const { api } = client(body);
    await expect(api.get('mend-bridge')).rejects.toMatchObject({ kind: 'invalid_response' });
  });

  it('reads a NEW adventure with no open attempt', async () => {
    const { api } = client({
      ...ENTRY,
      state: 'NEW',
      actions: ['START'],
      openSession: null,
      attemptCount: 0,
    });
    const entry = await api.get('mend-bridge');
    expect(entry).toMatchObject({ state: 'NEW', openSession: null, title: null });
  });

  it('offers no new attempt when the child may not start one now', async () => {
    const { api } = client({
      ...ENTRY,
      state: 'COMPLETED',
      actions: ['PLAY_AGAIN', 'GO_BACK'],
      openSession: null,
      mayStartNew: false,
    });
    expect((await api.get('mend-bridge')).actions).toEqual(['GO_BACK']);
  });

  it('G19: offers no Start Over when the child may not start a new attempt now', async () => {
    // Even if a server sent START_OVER with mayStartNew false, the client never offers it.
    const { api } = client({
      ...ENTRY,
      actions: ['CONTINUE', 'START_OVER', 'GO_BACK'],
      mayStartNew: false,
    });
    expect((await api.get('mend-bridge')).actions).toEqual(['CONTINUE', 'GO_BACK']);
  });

  it('fails closed on an attempt number that is not an integer', async () => {
    const { api } = client({ ...ENTRY, openSession: { ...OPEN, attempt: { stepsDone: 1 } } });
    await expect(api.get('mend-bridge')).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});
