import { ApiError } from '../../../../api/errors';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkpointSaverFor,
  createCheckpointSaver,
  resetCheckpointSaversForTests,
} from './checkpointSaver';

/** LAI-ADV-LIFECYCLE-01c: checkpoint saves survive a network drop, and the newest one wins. */

afterEach(() => {
  vi.useRealTimers();
  resetCheckpointSaversForTests();
});

/** A server whose next answers we decide: each call waits until the test resolves or fails it. */
function fakeServer() {
  const calls: { id: string; ok: () => void; fail: () => void }[] = [];
  const stored: string[] = [];
  const save = vi.fn(
    (id: string) =>
      new Promise<void>((resolve, reject) => {
        calls.push({
          id,
          ok: () => {
            stored.push(id);
            resolve();
          },
          fail: () => reject(new Error('network')),
        });
      }),
  );
  return { save, calls, stored };
}

function setup(retryDelaysMs = [1000, 5000]) {
  vi.useFakeTimers();
  const server = fakeServer();
  let online: () => void = () => undefined;
  const saver = createCheckpointSaver({
    save: server.save,
    debounceMs: 500,
    retryDelaysMs,
    now: () => Date.now(),
    onOnline: (callback) => {
      online = callback;
      return () => undefined;
    },
  });
  return { saver, server, goOnline: () => online() };
}

const flushPromises = () => vi.advanceTimersByTimeAsync(0);

describe('createCheckpointSaver', () => {
  it('sends an idle checkpoint at once, then collapses a run into one save of the newest', async () => {
    const { saver, server } = setup();
    saver.request('harbor:dock');
    expect(server.calls.map((c) => c.id)).toEqual(['harbor:dock']);
    saver.request('harbor:square');
    saver.request('harbor:bridge');
    server.calls[0]!.ok();
    await flushPromises();
    // The quiet time after a save, then one save of the newest.
    await vi.advanceTimersByTimeAsync(499);
    expect(server.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.calls.map((c) => c.id)).toEqual(['harbor:dock', 'harbor:bridge']);
    server.calls[1]!.ok();
    await flushPromises();
    expect(saver.unsaved).toBeNull();
    expect(server.stored).toEqual(['harbor:dock', 'harbor:bridge']);
  });

  it('within the quiet time after a save, a new checkpoint waits for it', async () => {
    const { saver, server } = setup();
    saver.request('harbor:dock');
    server.calls[0]!.ok();
    await flushPromises();
    await vi.advanceTimersByTimeAsync(200);
    saver.request('harbor:bridge');
    expect(server.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(server.calls.map((c) => c.id)).toEqual(['harbor:dock', 'harbor:bridge']);
  });

  it('retries a dropped save with backoff until it is stored, without losing it', async () => {
    const { saver, server } = setup([1000, 5000]);
    saver.request('harbor:bridge');
    server.calls[0]!.fail();
    await flushPromises();
    expect(saver.unsaved).toBe('harbor:bridge');

    await vi.advanceTimersByTimeAsync(999);
    expect(server.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.calls).toHaveLength(2);
    server.calls[1]!.fail();
    await flushPromises();

    // The last delay repeats from here on.
    await vi.advanceTimersByTimeAsync(5000);
    expect(server.calls).toHaveLength(3);
    server.calls[2]!.fail();
    await flushPromises();
    await vi.advanceTimersByTimeAsync(5000);
    expect(server.calls).toHaveLength(4);
    server.calls[3]!.ok();
    await flushPromises();
    expect(server.stored).toEqual(['harbor:bridge']);
    expect(saver.unsaved).toBeNull();
  });

  it('tries again at once when the browser comes back online', async () => {
    const { saver, server, goOnline } = setup([60_000]);
    saver.request('harbor:bridge');
    server.calls[0]!.fail();
    await flushPromises();
    goOnline();
    await flushPromises();
    expect(server.calls).toHaveLength(2);
    server.calls[1]!.ok();
    await flushPromises();
    expect(server.stored).toEqual(['harbor:bridge']);
  });

  it('sends a newer checkpoint after the one in flight, so the newest is stored last', async () => {
    const { saver, server } = setup();
    saver.request('harbor:dock');
    saver.request('harbor:bridge'); // while harbor:dock is in flight
    server.calls[0]!.ok();
    await flushPromises();
    expect(saver.unsaved).toBe('harbor:bridge');
    await vi.advanceTimersByTimeAsync(500);
    server.calls[1]!.ok();
    await flushPromises();
    expect(server.stored).toEqual(['harbor:dock', 'harbor:bridge']);
    expect(saver.unsaved).toBeNull();
  });

  it('a dropped older save never overwrites a newer one', async () => {
    const { saver, server } = setup([1000]);
    saver.request('harbor:dock');
    saver.request('harbor:bridge');
    server.calls[0]!.fail(); // harbor:dock is dropped; harbor:bridge is now the newest
    await vi.advanceTimersByTimeAsync(1000);
    expect(server.calls.map((c) => c.id)).toEqual(['harbor:dock', 'harbor:bridge']);
    server.calls[1]!.ok();
    await flushPromises();
    expect(server.stored).toEqual(['harbor:bridge']);
  });

  it('pending() resolves only once the newest checkpoint is stored; flush skips the debounce', async () => {
    const { saver, server } = setup();
    await expect(saver.pending()).resolves.toBe(true);
    saver.request('harbor:bridge');
    let settled = false;
    void saver.pending().then(() => (settled = true));
    await flushPromises();
    expect(server.calls).toHaveLength(1);
    expect(settled).toBe(false);
    server.calls[0]!.ok();
    await flushPromises();
    expect(settled).toBe(true);
  });

  it('dispose stops retrying and releases anyone waiting', async () => {
    const { saver, server } = setup([1000]);
    saver.request('harbor:bridge');
    server.calls[0]!.fail();
    await flushPromises();
    const waiting = saver.pending();
    saver.dispose();
    // Released unsaved: a caller waiting to act on a stored save must not act.
    await expect(waiting).resolves.toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(server.save).toHaveBeenCalledTimes(1);
  });
});

describe('checkpointSaverFor', () => {
  it('is one saver per child, shared by every scene the child visits', () => {
    const save = vi.fn(async () => undefined);
    const first = checkpointSaverFor('child-a', save);
    expect(checkpointSaverFor('child-a', save)).toBe(first);
    expect(checkpointSaverFor('child-b', save)).not.toBe(first);
  });
});

describe('createCheckpointSaver robustness', () => {
  it('a save that throws is retried; one that returns nothing counts as done', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const saver = createCheckpointSaver({
      save: (() => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return undefined;
      }) as unknown as (id: string) => Promise<void>,
      retryDelaysMs: [1000],
      onOnline: () => () => undefined,
    });
    saver.request('harbor:bridge');
    await vi.advanceTimersByTimeAsync(0);
    expect(saver.unsaved).toBe('harbor:bridge');
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toBe(2);
    expect(saver.unsaved).toBeNull();
  });

  it('checkpointSaverFor hands the newest scene’s save to the shared saver', async () => {
    const first = vi.fn(async () => undefined);
    const second = vi.fn(async () => undefined);
    checkpointSaverFor('child-c', first);
    const saver = checkpointSaverFor('child-c', second);
    saver.request('harbor:bridge');
    await saver.pending();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('harbor:bridge');
  });
});

describe('createCheckpointSaver refusals (LAI-12 review)', () => {
  it.each([
    ['invalid_request', 400],
    ['unauthenticated', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['conflict', 409],
  ] as const)('a %s (%i) is sent once, then dropped and reported unsaved', async (kind, status) => {
    vi.useFakeTimers();
    const save = vi.fn(async () => {
      throw new ApiError(kind, { status });
    });
    const saver = createCheckpointSaver({ save, onOnline: () => () => undefined });
    saver.request('harbor:bridge');
    const waiting = saver.pending();
    await expect(waiting).resolves.toBe(false);
    expect(saver.unsaved).toBeNull();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('a transient ApiError (network, unavailable, server) is retried', async () => {
    vi.useFakeTimers();
    const save = vi
      .fn<(id: string) => Promise<void>>()
      .mockRejectedValueOnce(new ApiError('network'))
      .mockRejectedValueOnce(new ApiError('unavailable', { status: 503 }))
      .mockRejectedValueOnce(new ApiError('server', { status: 500 }))
      .mockResolvedValue(undefined);
    const saver = createCheckpointSaver({
      save,
      retryDelaysMs: [1000],
      onOnline: () => () => undefined,
    });
    saver.request('harbor:bridge');
    const waiting = saver.pending();
    await vi.advanceTimersByTimeAsync(3000);
    await expect(waiting).resolves.toBe(true);
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('a refused checkpoint does not stop a newer one reached meanwhile', async () => {
    vi.useFakeTimers();
    let reject: (error: unknown) => void = () => undefined;
    const save = vi
      .fn<(id: string) => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>((_resolve, r) => (reject = r)))
      .mockResolvedValue(undefined);
    const saver = createCheckpointSaver({ save, onOnline: () => () => undefined });
    saver.request('harbor:old');
    saver.request('harbor:new');
    const waiting = saver.pending();
    reject(new ApiError('invalid_request', { status: 400 }));
    await vi.advanceTimersByTimeAsync(0);
    await expect(waiting).resolves.toBe(true);
    expect(save.mock.calls).toEqual([['harbor:old'], ['harbor:new']]);
  });
});
