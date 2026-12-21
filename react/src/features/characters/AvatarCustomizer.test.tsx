import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AvatarCustomizer } from './AvatarCustomizer';
import { ApiError } from '../../api/errors';
import type { ApiClient } from '../../api/client';

const OPTIONS = {
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [
        { key: 'none', label: 'No hat', locked: false },
        { key: 'sun', label: 'Sun hat', locked: false },
        { key: 'crown', label: 'Story crown', locked: true, lockedHint: 'Finish the Castle story' },
      ],
    },
    {
      slot: 'top',
      defaultKey: 'plain',
      options: [{ key: 'plain', label: 'Plain', locked: false }],
    },
  ],
  selection: { parts: {} },
};

function fakeClient(over: Partial<Record<'GET' | 'PUT' | 'DELETE', () => unknown>> = {}) {
  const request = vi.fn(async (method: string) => {
    const handler = over[method as 'GET'];
    if (handler) return { status: 200, data: await handler() };
    if (method === 'GET') return { status: 200, data: OPTIONS };
    if (method === 'PUT') return { status: 200, data: { parts: { hat: 'sun' } } };
    return { status: 204, data: null };
  });
  return { client: { request } as unknown as ApiClient, request };
}

describe('AvatarCustomizer', () => {
  it('shows curated options, locked ones with a hint, and saves nothing until confirmed', async () => {
    const { client, request } = fakeClient();
    render(<AvatarCustomizer childId="c1" client={client} />);
    expect(await screen.findByRole('group', { name: 'Hat' })).toBeInTheDocument();
    const crown = screen.getByRole('radio', { name: /Story crown/ });
    expect(crown).toBeDisabled();
    expect(screen.getByText('Finish the Castle story')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /No hat/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Sun hat/ }));
    expect(request).not.toHaveBeenCalledWith('PUT', expect.anything(), expect.anything());
    expect(screen.getByRole('button', { name: 'Use this look' })).toBeEnabled();
  });

  it('saves the pending look on confirm and says so', async () => {
    const onConfirmed = vi.fn();
    const { client, request } = fakeClient();
    render(<AvatarCustomizer childId="c1" client={client} onConfirmed={onConfirmed} />);
    await userEvent.click(await screen.findByRole('radio', { name: /Sun hat/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Use this look' }));
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith({ hat: 'sun' }));
    expect(request).toHaveBeenCalledWith('PUT', 'children/c1/avatar/selection/', {
      body: { parts: { hat: 'sun' } },
    });
    expect(screen.getByText('Your new look is saved.')).toBeInTheDocument();
  });

  it('goes back to the confirmed look and keeps it when the server refuses', async () => {
    const { client } = fakeClient({
      PUT: () => {
        throw new ApiError('invalid_request', { status: 400, code: 'invalid_selection' });
      },
    });
    render(<AvatarCustomizer childId="c1" client={client} />);
    await userEvent.click(await screen.findByRole('radio', { name: /Sun hat/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Use this look' }));
    expect(await screen.findByText('That one is not ready yet. Try another.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /No hat/ })).toBeChecked();
  });

  it('undoes a pending change with "Back to how it was"', async () => {
    const { client } = fakeClient();
    render(<AvatarCustomizer childId="c1" client={client} />);
    await userEvent.click(await screen.findByRole('radio', { name: /Sun hat/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Back to how it was' }));
    expect(screen.getByRole('radio', { name: /No hat/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Use this look' })).toBeDisabled();
  });

  it('resets to the default through DELETE', async () => {
    const { client, request } = fakeClient({
      GET: () => ({ ...OPTIONS, selection: { parts: { hat: 'sun' } } }),
    });
    render(<AvatarCustomizer childId="c1" client={client} />);
    expect(await screen.findByRole('radio', { name: /Sun hat/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Start again' }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('DELETE', 'children/c1/avatar/selection/'),
    );
    expect(await screen.findByRole('radio', { name: /No hat/ })).toBeChecked();
  });

  it('renders nothing when the feature is off or the answer is unusable', async () => {
    const { client } = fakeClient({ GET: () => ({ nonsense: true }) });
    const { container } = render(<AvatarCustomizer childId="c1" client={client} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('ignores slots without a usable default and never invents options', async () => {
    const { client } = fakeClient({
      GET: () => ({
        slots: [
          { slot: 'hat', defaultKey: 'gone', options: [{ key: 'sun', label: 'Sun hat' }] },
          { slot: 'bogus', defaultKey: 'x', options: [{ key: 'x', label: 'X' }] },
        ],
      }),
    });
    const { container } = render(<AvatarCustomizer childId="c1" client={client} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('hands the pending look to the preview on each change, before anything is saved', async () => {
    const { client, request } = fakeClient();
    const renderPreview = vi.fn((_look: Record<string, string>) => <div data-testid="preview" />);
    render(<AvatarCustomizer childId="c1" client={client} renderPreview={renderPreview} />);
    await screen.findByRole('group', { name: 'Hat' });
    await userEvent.click(screen.getByRole('radio', { name: /Sun hat/ }));
    const last = renderPreview.mock.calls.at(-1)?.[0] as Record<string, string>;
    expect(last.hat).toBe('sun');
    expect(screen.getByTestId('preview')).toBeInTheDocument();
    expect(request).not.toHaveBeenCalledWith('PUT', expect.anything(), expect.anything());
  });

  it('never previews a locked option', async () => {
    const { client } = fakeClient();
    const renderPreview = vi.fn((_look: Record<string, string>) => null);
    render(<AvatarCustomizer childId="c1" client={client} renderPreview={renderPreview} />);
    await screen.findByRole('group', { name: 'Hat' });
    await userEvent.click(screen.getByRole('radio', { name: /Story crown/ }));
    const looks = renderPreview.mock.calls.map((c) => c[0] as Record<string, string>);
    expect(looks.every((l) => l.hat !== 'crown')).toBe(true);
  });
});

describe('AvatarCustomizer appearance answer (optional)', () => {
  it('hands the preview the served appearance when sent, and null when not', async () => {
    const seen: unknown[] = [];
    const served = {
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
    };
    const withIt = fakeClient({ GET: () => ({ ...OPTIONS, appearance: served }) });
    const first = render(
      <AvatarCustomizer
        childId="c1"
        client={withIt.client}
        renderPreview={(_s, _o, a) => {
          seen.push(a);
          return null;
        }}
      />,
    );
    await screen.findByRole('group', { name: 'Hat' });
    expect((seen.at(-1) as { baseRef: string }).baseRef).toBe('ada@1');
    first.unmount();
    const without = fakeClient();
    render(
      <AvatarCustomizer
        childId="c1"
        client={without.client}
        renderPreview={(_s, _o, a) => {
          seen.push(a);
          return null;
        }}
      />,
    );
    await screen.findByRole('group', { name: 'Hat' });
    expect(seen.at(-1)).toBeNull();
  });
});
