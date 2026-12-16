import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IslandLayout } from './IslandLayout';

const state = vi.hoisted(() => ({ status: 'signedOut' as 'loading' | 'signedIn' | 'signedOut' }));
vi.mock('../child-auth/ChildSessionContext', () => ({
  useChildSession: () => ({ status: state.status, session: null, signOut: vi.fn() }),
}));

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/island/child-1/travel']}>
      <IslandLayout childId="child-1">
        <p>Somewhere on the island</p>
      </IslandLayout>
    </MemoryRouter>,
  );
}

const PARENT_EXIT = { name: 'Adults: exit to parent space' };

describe('IslandLayout adult exit and a child signed in on their own (ADR-075)', () => {
  beforeEach(() => {
    state.status = 'signedOut';
  });

  it('offers the adult exit when a parent is playing with the child', () => {
    renderLayout();
    expect(screen.getByRole('button', PARENT_EXIT)).toBeInTheDocument();
  });

  it('hides the adult exit and offers Sign out when the child signed in on their own', () => {
    state.status = 'signedIn';
    renderLayout();
    expect(screen.queryByRole('button', PARENT_EXIT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });
});
