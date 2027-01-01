import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createIslandSnapshotSource } from './islandSnapshotSource';
import { SNAPSHOT_LIGHTHOUSE_READY } from './islandSnapshot.fixtures';
import { useMyIslandSnapshot } from './useMyIslandSnapshot';

describe('useMyIslandSnapshot', () => {
  it('loads the snapshot for the My Island region and clears it on leaving', async () => {
    const source = createIslandSnapshotSource();
    const load = vi.fn().mockResolvedValue(SNAPSHOT_LIGHTHOUSE_READY);
    const { unmount } = renderHook(() =>
      useMyIslandSnapshot('c1', 'my-island', { enabled: true, source, load }),
    );
    await waitFor(() => expect(source.get()).toBe(SNAPSHOT_LIGHTHOUSE_READY));
    expect(load).toHaveBeenCalledWith('c1');
    unmount();
    expect(source.get()).toBeNull();
  });

  it('makes no request for another region or with the flag off', () => {
    const source = createIslandSnapshotSource();
    const load = vi.fn();
    renderHook(() => useMyIslandSnapshot('c1', 'treasure-cove', { enabled: true, source, load }));
    renderHook(() => useMyIslandSnapshot('c1', 'my-island', { enabled: false, source, load }));
    expect(load).not.toHaveBeenCalled();
    expect(source.get()).toBeNull();
  });

  it('keeps the plain template when the fetch fails', async () => {
    const source = createIslandSnapshotSource();
    const load = vi.fn().mockRejectedValue(new Error('404'));
    renderHook(() => useMyIslandSnapshot('c1', 'my-island', { enabled: true, source, load }));
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(source.get()).toBeNull();
  });

  it('ignores a snapshot that arrives after the visit ended', async () => {
    const source = createIslandSnapshotSource();
    let resolve!: (v: typeof SNAPSHOT_LIGHTHOUSE_READY) => void;
    const load = vi.fn().mockReturnValue(new Promise((r) => (resolve = r)));
    const { unmount } = renderHook(() =>
      useMyIslandSnapshot('c1', 'my-island', { enabled: true, source, load }),
    );
    unmount();
    resolve(SNAPSHOT_LIGHTHOUSE_READY);
    await Promise.resolve();
    expect(source.get()).toBeNull();
  });
});
