import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AvatarCustomizer } from './AvatarCustomizer';
import { ApiError } from '../../api/errors';
import type { ApiClient } from '../../api/client';

/** The answer shapes LAI-09 agreed for Option 2 (backend PR #608, 2026-12-30). */
const options = (childMayChange: boolean | undefined) => ({
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [
        { key: 'none', label: 'No hat', locked: false },
        { key: 'sun', label: 'Sun hat', locked: false },
      ],
    },
  ],
  selection: { parts: {} },
  ...(childMayChange === undefined ? {} : { customization: { childMayChange } }),
});

function client(handlers: Record<string, (path: string, init?: unknown) => unknown>) {
  const request = vi.fn(async (method: string, path: string, init?: unknown) => {
    const result = handlers[`${method} ${path.includes('customization') ? 'switch' : 'avatar'}`];
    if (!result) throw new Error(`unexpected ${method} ${path}`);
    const data = await result(path, init);
    return { status: 200, data };
  });
  return { api: { request } as unknown as ApiClient, request };
}

const off403 = () =>
  Promise.reject(new ApiError('forbidden', { status: 403, code: 'avatar_customization_off' }));

describe('AvatarCustomizer, Option 2', () => {
  it('shows a parent the switch, with a plain-language explanation, and saves it', async () => {
    const { api, request } = client({
      'GET avatar': () => options(false),
      'PUT switch': () => ({ childMayChange: true }),
    });
    render(<AvatarCustomizer childId="c1" client={api} />);
    const toggle = await screen.findByRole('switch', {
      name: 'Let my child choose their own look',
    });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription(/nothing can be uploaded/);
    expect(toggle).toHaveAccessibleDescription(/turn this off at any time/);
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    expect(request).toHaveBeenCalledWith('PUT', 'children/c1/avatar/customization/', {
      body: { childMayChange: true },
    });
    expect(screen.getByText('Your child can now choose their own look.')).toBeInTheDocument();
  });

  it('turning it off says the current look stays, and a failure leaves it as it was', async () => {
    const { api } = client({
      'GET avatar': () => options(true),
      'PUT switch': () => Promise.reject(new ApiError('server', { status: 500 })),
    });
    render(<AvatarCustomizer childId="c1" client={api} />);
    const toggle = await screen.findByRole('switch');
    expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    expect(
      await screen.findByText('We could not change that. It is the same as before.'),
    ).toBeInTheDocument();
    expect(toggle).toBeChecked();
  });

  it('shows no switch when the server sends no customization (older server)', async () => {
    const { api } = client({ 'GET avatar': () => options(undefined) });
    render(<AvatarCustomizer childId="c1" client={api} />);
    await screen.findByRole('group', { name: 'Hat' });
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows a child nothing at all while the grown-up has not turned changing on (403)', async () => {
    const { api } = client({ 'GET avatar': off403 });
    const view = render(<AvatarCustomizer childId="c1" client={api} viewer="child" />);
    await waitFor(() => expect(view.container).toBeEmptyDOMElement());
    expect(screen.queryByText(/grown-up|switch|off/i)).toBeNull();
  });

  it('shows a child the choices, without the switch, and saves with the child client', async () => {
    const { api, request } = client({
      'GET avatar': () => options(true),
      'PUT avatar': () => ({ parts: { hat: 'sun' } }),
    });
    render(<AvatarCustomizer childId="c1" client={api} viewer="child" />);
    expect(await screen.findByRole('heading', { name: 'Change how I look' })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: /Sun hat/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Use this look' }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('PUT', 'children/c1/avatar/selection/', {
        body: { parts: { hat: 'sun' } },
      }),
    );
    expect(await screen.findByText('Your new look is saved.')).toBeInTheDocument();
  });

  it('a child whose switch is turned off after loading keeps the look and is told calmly', async () => {
    const { api } = client({
      'GET avatar': () => options(true),
      'PUT avatar': off403,
    });
    render(<AvatarCustomizer childId="c1" client={api} viewer="child" />);
    await userEvent.click(await screen.findByRole('radio', { name: /Sun hat/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Use this look' }));
    expect(
      await screen.findByText('We could not save that. Your avatar is the same as before.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /No hat/ })).toBeChecked();
  });
});
