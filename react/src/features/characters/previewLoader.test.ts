import { describe, expect, it, vi } from 'vitest';
import { previewLoadAsset } from './previewLoader';
import type { NpcModelLoader } from '../npc-manager/engine/createNpcRuntime';

describe('previewLoadAsset', () => {
  it('splits id@version and passes the signal through', async () => {
    const loader = vi.fn(async () => ({}) as never) as unknown as NpcModelLoader &
      ReturnType<typeof vi.fn>;
    const load = previewLoadAsset(loader);
    const signal = new AbortController().signal;
    await load('cae-ada@2', signal);
    expect(loader).toHaveBeenCalledWith({ assetId: 'cae-ada', version: 2 }, signal);
  });

  it('treats a bare id as the published version and supplies a signal when none is given', async () => {
    const loader = vi.fn(async () => ({}) as never);
    await previewLoadAsset(loader as unknown as NpcModelLoader)('cae-bo');
    const [ref, signal] = loader.mock.calls[0] as unknown as [unknown, AbortSignal];
    expect(ref).toEqual({ assetId: 'cae-bo', version: null });
    expect(signal.aborted).toBe(false);
  });

  it('does not read a non-numeric suffix as a version', async () => {
    const loader = vi.fn(async () => ({}) as never);
    await previewLoadAsset(loader as unknown as NpcModelLoader)('a@latest');
    expect((loader.mock.calls[0] as unknown[])[0]).toEqual({ assetId: 'a@latest', version: null });
  });
});
