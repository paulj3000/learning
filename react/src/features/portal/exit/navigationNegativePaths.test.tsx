/**
 * LAI-15 negative paths for the island exit (Navigation Engine, ENG-V1-00): repeated taps, the
 * session ending while an exit is saving, and the parent signing out mid-exit. Each must leave
 * saved progress alone (one save per participant, no second navigation) and must never block or
 * override the way to sign in.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  onSessionExpired,
  reportSessionExpired,
  resetSessionExpiryForTests,
} from '../../../api/sessionExpiry';
import { IslandExitProvider, useExitParticipant, useIslandExit, type IslandExit } from './index';

const CHILD = 'child-1';
const START = `/island/${CHILD}/explore/wonderwild-forest`;

let exitHandle: IslandExit | null = null;

function Participant({ save }: { save(): Promise<void> }) {
  useExitParticipant({ save });
  exitHandle = useIslandExit();
  return <p>Forest</p>;
}

function Where() {
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;
  return (
    <p data-testid="where">
      {location.pathname}
      {from ? ` from ${from}` : ''}
    </p>
  );
}

/**
 * A stand-in for the auth layer and `RequireParent`: while signed in it renders the island; once
 * the session ends it renders the sign-in redirect instead, remembering the page, as the real
 * guard does.
 */
function Guard({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(true);
  const location = useLocation();
  useEffect(
    () =>
      onSessionExpired(() => {
        setSignedIn(false);
        return true;
      }),
    [],
  );
  if (!signedIn) return <Navigate to="/signin" replace state={{ from: location }} />;
  return <>{children}</>;
}

function renderIsland(save: () => Promise<void>) {
  return render(
    <MemoryRouter initialEntries={[START]}>
      <Routes>
        <Route path="/signin" element={<Where />} />
        <Route path={`/island/${CHILD}/realms`} element={<Where />} />
        <Route path={`/island/${CHILD}`} element={<Where />} />
        <Route
          path="*"
          element={
            <Guard>
              <IslandExitProvider childId={CHILD} saveTimeoutMs={200}>
                <Participant save={save} />
              </IslandExitProvider>
            </Guard>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  exitHandle = null;
  resetSessionExpiryForTests();
});

describe('island exit negative paths (LAI-15)', () => {
  it('repeated or competing exit requests save once and navigate once, to the first choice', async () => {
    let finish: () => void = () => undefined;
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    renderIsland(save);
    await screen.findByText('Forest');

    act(() => {
      exitHandle!.requestLeave();
      exitHandle!.requestLeave();
      exitHandle!.requestLeave({ href: `/island/${CHILD}` });
    });
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    expect(await screen.findByTestId('where')).toHaveTextContent(`/island/${CHILD}/realms`);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('a save that fails because the session ended still lets the child out, once', async () => {
    const save = vi.fn(() => Promise.reject(new Error('401')));
    renderIsland(save);
    await screen.findByText('Forest');
    act(() => exitHandle!.requestLeave());
    expect(await screen.findByTestId('where')).toHaveTextContent(`/island/${CHILD}/realms`);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('the exit target is never one of another child, even when asked mid-save', async () => {
    let finish: () => void = () => undefined;
    renderIsland(() => new Promise<void>((resolve) => (finish = resolve)));
    await screen.findByText('Forest');
    act(() => exitHandle!.requestLeave({ href: '/island/child-2/explore/wonderwild-forest' }));
    await act(async () => finish());
    expect(await screen.findByTestId('where')).toHaveTextContent(`/island/${CHILD}/realms`);
  });

  /*
   * DEFECT (reported to the manager and LAI 12, 2026-12-12): when Django ends the session while
   * an exit is saving, the guard sends the parent to sign in, but the exit, which is still
   * awaiting its save, navigates afterwards and pulls the app off the sign-in page to its own
   * target. The real `RequireParent` then redirects again, remembering the exit target rather
   * than the page the parent was on. `IslandExitContext.leaveNow` should not navigate once its
   * provider has unmounted. The file is in the open navigation stack (#313/#323/#328), so the fix
   * belongs there. `it.fails` keeps this visible: it passes while the defect exists and fails once
   * it is fixed, at which point change it to `it`.
   */
  it.fails(
    'the session ending mid-exit leaves the parent on sign-in, remembering their page',
    async () => {
      let finish: () => void = () => undefined;
      renderIsland(() => new Promise<void>((resolve) => (finish = resolve)));
      await screen.findByText('Forest');

      act(() => exitHandle!.requestLeave());
      act(() => reportSessionExpired());
      expect(await screen.findByTestId('where')).toHaveTextContent(`/signin from ${START}`);

      await act(async () => finish());
      await waitFor(() =>
        expect(screen.getByTestId('where')).toHaveTextContent(`/signin from ${START}`),
      );
    },
  );

  it('signing out mid-exit sends the parent to sign in, and the island is gone', async () => {
    let finish: () => void = () => undefined;
    renderIsland(() => new Promise<void>((resolve) => (finish = resolve)));
    await screen.findByText('Forest');
    act(() => exitHandle!.requestLeave());
    act(() => reportSessionExpired());
    expect(await screen.findByTestId('where')).toHaveTextContent('/signin');
    expect(screen.queryByText('Forest')).not.toBeInTheDocument();
    // Never blocked: the sign-in page is reachable while the save is still pending.
    await act(async () => finish());
  });
});
