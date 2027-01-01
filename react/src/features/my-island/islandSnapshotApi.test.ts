import { describe, expect, it, vi } from 'vitest';
import { getIslandSnapshot, parseIslandSnapshot } from './islandSnapshotApi';
import { SNAPSHOT_LIGHTHOUSE_READY } from './islandSnapshot.fixtures';
import type { ApiClient } from '../../api/client';

const clientReturning = (data: unknown) =>
  ({ request: vi.fn().mockResolvedValue({ data }) }) as unknown as ApiClient & {
    request: ReturnType<typeof vi.fn>;
  };

describe('island snapshot API', () => {
  it('parses the server shape into the typed snapshot', () => {
    const wire = JSON.parse(JSON.stringify(SNAPSHOT_LIGHTHOUSE_READY));
    expect(parseIslandSnapshot(wire)).toEqual(SNAPSHOT_LIGHTHOUSE_READY);
  });

  it('refuses an unknown schema version, slot id, state or pending reason', () => {
    const base = () => JSON.parse(JSON.stringify(SNAPSHOT_LIGHTHOUSE_READY));
    const v = base();
    v.schemaVersion = 2;
    expect(() => parseIslandSnapshot(v)).toThrow();
    const s = base();
    s.slots[0].slotId = 'castle';
    expect(() => parseIslandSnapshot(s)).toThrow();
    const st = base();
    st.slots[0].state = 'done';
    expect(() => parseIslandSnapshot(st)).toThrow();
    const p = base();
    p.slots[0].options[0].assetRef = { kind: 'pending', pendingReason: 'OTHER' };
    expect(() => parseIslandSnapshot(p)).toThrow();
    expect(() => parseIslandSnapshot(null)).toThrow();
  });

  it('GETs only children/<id>/island/ with no body', async () => {
    const client = clientReturning(JSON.parse(JSON.stringify(SNAPSHOT_LIGHTHOUSE_READY)));
    await getIslandSnapshot('c 1', client);
    expect(client.request).toHaveBeenCalledTimes(1);
    expect(client.request).toHaveBeenCalledWith('GET', 'children/c%201/island/');
  });

  it('refuses an empty child id without a request', async () => {
    const client = clientReturning({});
    await expect(getIslandSnapshot('', client)).rejects.toThrow();
    expect(client.request).not.toHaveBeenCalled();
  });
});
