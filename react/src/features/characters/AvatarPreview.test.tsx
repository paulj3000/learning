import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AvatarPreview, type MountPreview } from './AvatarPreview';
import type { AvatarOptions } from './avatarOptions';
import type { ServedAppearance } from '../npc-manager/engine/servedAppearance';

const BASE = {
  key: 'fox',
  baseRef: 'ada@1',
  rig: {
    key: 'lai-humanoid',
    version: 1,
    joints: {},
    sockets: {},
    socketOffsets: {},
    clips: { required: [], optional: [], names: {}, libraryRef: null },
  },
  parts: [],
} as ServedAppearance;

const OPTIONS: AvatarOptions = {
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [
        { key: 'none', label: 'No hat', locked: false, lockedHint: null, part: null },
        {
          key: 'sun',
          label: 'Sun hat',
          locked: false,
          lockedHint: null,
          part: { kind: 'MESH', ref: 'hat@1', colour: null, socket: 'head' },
        },
      ],
    },
  ],
};

function fakeMount() {
  const handle = { setAppearance: vi.fn(async () => ({})), resize: vi.fn(), dispose: vi.fn() };
  const mount = vi.fn(async () => handle) as unknown as MountPreview;
  return { handle, mount };
}
const load = vi.fn();

describe('AvatarPreview', () => {
  it('mounts once, redraws the pending look on each change and disposes on unmount', async () => {
    const { handle, mount } = fakeMount();
    const view = render(
      <AvatarPreview base={BASE} options={OPTIONS} selection={{}} load={load} mount={mount} />,
    );
    await waitFor(() => expect(handle.setAppearance).toHaveBeenCalledTimes(1));
    expect(handle.resize).toHaveBeenCalledWith(220, 220);
    view.rerender(
      <AvatarPreview
        base={BASE}
        options={OPTIONS}
        selection={{ hat: 'sun' }}
        load={load}
        mount={mount}
      />,
    );
    await waitFor(() => expect(handle.setAppearance).toHaveBeenCalledTimes(2));
    const drawn = (handle.setAppearance.mock.calls[1] as unknown[])[0] as ServedAppearance;
    expect(drawn.parts[0]).toMatchObject({ slot: 'hat', key: 'sun', ref: 'hat@1' });
    expect(mount).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(handle.dispose).toHaveBeenCalledTimes(1);
  });

  it('says so in plain words when the model cannot load, and never throws', async () => {
    const mount = vi.fn(async () => {
      throw new Error('preview_model_unavailable');
    }) as unknown as MountPreview;
    render(
      <AvatarPreview base={BASE} options={OPTIONS} selection={{}} load={load} mount={mount} />,
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/not ready/);
  });

  it('draws nothing when there is no base appearance', () => {
    const { mount } = fakeMount();
    render(
      <AvatarPreview base={null} options={OPTIONS} selection={{}} load={load} mount={mount} />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(mount).not.toHaveBeenCalled();
  });

  it('disposes a preview that finishes mounting after the screen was left', async () => {
    let finish: (h: unknown) => void = () => {};
    const handle = { setAppearance: vi.fn(), resize: vi.fn(), dispose: vi.fn() };
    const mount = vi.fn(
      () => new Promise((resolve) => (finish = resolve)),
    ) as unknown as MountPreview;
    const view = render(
      <AvatarPreview base={BASE} options={OPTIONS} selection={{}} load={load} mount={mount} />,
    );
    view.unmount();
    finish(handle);
    await waitFor(() => expect(handle.dispose).toHaveBeenCalledTimes(1));
    expect(handle.setAppearance).not.toHaveBeenCalled();
  });

  it('draws on a fresh canvas for every mount, asks to release the context and removes the canvas', async () => {
    const seen: HTMLCanvasElement[] = [];
    const flags: unknown[] = [];
    const handle = { setAppearance: vi.fn(async () => ({})), resize: vi.fn(), dispose: vi.fn() };
    const mount = vi.fn(async (canvas: HTMLCanvasElement, _s: unknown, o?: unknown) => {
      seen.push(canvas);
      flags.push(o);
      return handle;
    }) as unknown as MountPreview;
    const view = render(
      <AvatarPreview base={BASE} options={OPTIONS} selection={{}} load={load} mount={mount} />,
    );
    await waitFor(() => expect(seen).toHaveLength(1));
    expect(view.container.contains(seen[0])).toBe(true);
    expect(seen[0].getAttribute('role')).toBe('img');
    expect(flags[0]).toMatchObject({ releaseContext: true });
    view.rerender(
      <AvatarPreview
        base={{ ...BASE, baseRef: 'bo@1' }}
        options={OPTIONS}
        selection={{}}
        load={load}
        mount={mount}
      />,
    );
    await waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[1]).not.toBe(seen[0]);
    expect(view.container.contains(seen[0])).toBe(false);
    view.unmount();
    expect(seen[1].isConnected).toBe(false);
  });
});
