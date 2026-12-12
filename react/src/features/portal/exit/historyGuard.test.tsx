import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Navigate,
  RouterProvider,
  createMemoryRouter,
  useLocation,
  useParams,
} from 'react-router-dom';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IslandExitProvider, useRegisterUnsavedWork } from './IslandExitContext';
import { bypassUnsavedWorkWarnings, rearmUnsavedWorkWarnings } from './unsavedWork';
import { StandardExitControls } from './StandardExitControls';

const A = 'child-a';
const B = 'child-b';
const castle = (c: string) => `/island/${c}/explore/storykeeper-castle`;
const room = (c: string) => `/island/${c}/explore/castle-writing-room`;

const WORDS = {
  title: 'Leave your story?',
  body: 'Your story is not on the shelf yet.',
  keepLabel: 'Keep writing',
  leaveLabel: 'Leave without saving',
};

let signedIn = true;
let setSignedIn: (value: boolean) => void = () => undefined;

function Draft({ shelve }: { shelve?: () => Promise<void> }) {
  const [text, setText] = useState('');
  useRegisterUnsavedWork({
    dirty: text.length > 0,
    ...WORDS,
    ...(shelve ? { save: { label: 'Put it on the shelf', run: shelve } } : {}),
  });
  return (
    <label>
      Story
      <input value={text} onChange={(event) => setText(event.target.value)} />
    </label>
  );
}

function Where() {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
}

/** Stands in for RequireParent + IslandLayout: the island is keyed to the child in the path. */
function Island({ shelve }: { shelve?: () => Promise<void> }) {
  const { childId = '' } = useParams();
  const { pathname } = useLocation();
  const [authed, setAuthed] = useState(signedIn);
  setSignedIn = setAuthed;
  if (!authed) return <Navigate to="/sign-in" replace state={{ from: 'island' }} />;
  return (
    <IslandExitProvider childId={childId}>
      <StandardExitControls />
      {/* Like the app: the Writing Room exists only on its own page. */}
      {pathname.endsWith('/castle-writing-room') ? <Draft shelve={shelve} /> : null}
      <Where />
    </IslandExitProvider>
  );
}

function setup(entries: string[], shelve?: () => Promise<void>) {
  const router = createMemoryRouter(
    [
      { path: '/island/:childId/*', element: <Island shelve={shelve} /> },
      { path: '/sign-in', element: <p>Sign in page</p> },
      { path: '/home', element: <p>Parent home</p> },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const back = (router: ReturnType<typeof setup>) => act(() => router.navigate(-1));
const forward = (router: ReturnType<typeof setup>) => act(() => router.navigate(1));
const where = () => screen.getByTestId('where').textContent;
const typeStory = () => userEvent.type(screen.getByLabelText('Story'), 'A dragon');

let fetchSpy: ReturnType<typeof vi.spyOn>;
let setItemSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  signedIn = true;
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  // LAI 08: the history guard reads "dirty" only: no network, no storage.
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(setItemSpy).not.toHaveBeenCalled();
  rearmUnsavedWorkWarnings();
  vi.restoreAllMocks();
});

describe('browser Back and Forward with unsaved work (LAI-NAV-16h)', () => {
  it('clean: Back and Forward go at once', async () => {
    const router = setup([castle(A), room(A)]);
    await back(router);
    expect(where()).toBe(castle(A));
    await forward(router);
    expect(where()).toBe(room(A));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dirty Back asks; Keep and Escape cancel it and keep the story', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    await back(router);
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(room(A));
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await back(router);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(where()).toBe(room(A));
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
  });

  it('Back, Keep, Back, Leave lands exactly one entry back, with no extra entries', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(castle(A)));
    expect(router.state.historyAction).toBe('POP');
    // Forward again reaches the room: the stack was never padded or looped.
    await forward(router);
    expect(where()).toBe(room(A));
  });

  it('dirty Forward asks too', async () => {
    const router = setup([room(A), castle(A)]);
    await back(router);
    await typeStory();
    await forward(router);
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(castle(A)));
  });

  it('a second Back while asking shows one warning only, and Leave goes one entry back', async () => {
    const router = setup(['/home', castle(A), room(A)]);
    await typeStory();
    await back(router);
    await back(router);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    // REV-02 c: exactly one entry back (the castle), never two (the parent home).
    await waitFor(() => expect(where()).toBe(castle(A)));
  });

  it('"Put it on the shelf" runs then goes; a failed save keeps the story and cancels', async () => {
    const shelve = vi.fn<() => Promise<void>>(() => Promise.reject(new Error('offline')));
    const router = setup([castle(A), room(A)], shelve);
    await typeStory();
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(where()).toBe(room(A));
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
    shelve.mockImplementation(() => Promise.resolve());
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await waitFor(() => expect(where()).toBe(castle(A)));
  });

  it('pushes and redirects are never held: links, exits, <Navigate> and direct entry', async () => {
    const router = setup([room(A)]);
    await typeStory();
    await act(() => router.navigate('/home', { replace: true }));
    expect(screen.getByText('Parent home')).toBeInTheDocument();
  });

  it('forced sign-out or expiry while dirty lands on sign-in, never held (LAI 08)', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    act(() => setSignedIn(false));
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.state).toEqual({ from: 'island' });
  });

  it('sign-out while a Back is held cancels it, so history is never stuck', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    await back(router);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    act(() => setSignedIn(false));
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    await back(router);
    expect(router.state.location.pathname).toBe(castle(A));
  });

  it('a Back to an account page is never held', async () => {
    const router = setup(['/sign-in', room(A)]);
    await typeStory();
    await back(router);
    expect(screen.getByText('Sign in page')).toBeInTheDocument();
  });

  it('child switch: Back into the other child shows no warning, and no draft crosses', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    // The parent switches child (a push, never held).
    await act(() => router.navigate(room(B)));
    expect(screen.getByLabelText('Story')).toHaveValue('');
    await back(router);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(where()).toBe(room(A));
  });

  it('a held Back changes neither the address nor the history (no entries added)', async () => {
    const router = setup(['/home', castle(A), room(A)]);
    await typeStory();
    await back(router);
    expect(router.state.location.pathname).toBe(room(A));
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(router.state.location.pathname).toBe(room(A));
    // REV-02 c: walk the whole stack with the work cleared. An extra entry anywhere (a re-pushed
    // room, a padded castle) would make one of these steps land in the wrong place.
    await userEvent.clear(screen.getByLabelText('Story'));
    await back(router);
    expect(where()).toBe(castle(A));
    await back(router);
    expect(screen.getByText('Parent home')).toBeInTheDocument();
    await forward(router);
    expect(where()).toBe(castle(A));
    await forward(router);
    expect(where()).toBe(room(A));
    await forward(router);
    expect(where()).toBe(room(A));
  });

  it('with the guards bypassed (sign-out, expiry), Back goes at once', async () => {
    const router = setup([castle(A), room(A)]);
    await typeStory();
    bypassUnsavedWorkWarnings();
    await back(router);
    expect(where()).toBe(castle(A));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('one blocker only: React Router never warns about a second one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const router = setup([castle(A), room(A)]);
    await typeStory();
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(warn.mock.calls.flat().join(' ')).not.toMatch(/blocker/i);
  });

  it('the reload and tab-close prompt still works on the data router', async () => {
    setup([room(A)]);
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await typeStory();
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('a link inside the island while dirty still warns, then goes (push guard unchanged)', async () => {
    const router = setup([room(A)]);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(castle(A)));
  });

  it('a held Back released by another move is dropped: Leave can never replay it (REV-02 a)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const router = setup(['/home', castle(A), room(A)]);
    await typeStory();
    await back(router);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // A push elsewhere (a redirect, a code-driven move) happens while the Back is held.
    await act(() => router.navigate(castle(A)));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(where()).toBe(castle(A));
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/blocker|invariant/i);
  });

  it('a second Back while "finish first" runs keeps one working dialog (REV-02 b)', async () => {
    let finish: () => void = () => undefined;
    const shelve = vi.fn<() => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const router = setup(['/home', castle(A), room(A)], shelve);
    await typeStory();
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await back(router);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Exactly one entry back, never two.
    expect(where()).toBe(castle(A));
  });

  it('Back then Forward with the warning open: Leave follows the first move, the Back (P3-6)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The room, with the castle behind it and the parent home ahead of it.
    const router = createMemoryRouter(
      [
        { path: '/island/:childId/*', element: <Island /> },
        { path: '/sign-in', element: <p>Sign in page</p> },
        { path: '/home', element: <p>Parent home</p> },
      ],
      { initialEntries: [castle(A), room(A), '/home'], initialIndex: 1 },
    );
    render(<RouterProvider router={router} />);
    await typeStory();
    await back(router);
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
    await forward(router);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(where()).toBe(room(A));
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(castle(A)));
    expect(screen.queryByText('Parent home')).toBeNull();
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/blocker|invariant/i);
  });

  it('Back then Forward, then Keep: the child stays, and the next Back still works (P3-6)', async () => {
    const router = createMemoryRouter(
      [
        { path: '/island/:childId/*', element: <Island /> },
        { path: '/home', element: <p>Parent home</p> },
      ],
      { initialEntries: [castle(A), room(A), '/home'], initialIndex: 1 },
    );
    render(<RouterProvider router={router} />);
    await typeStory();
    await back(router);
    await forward(router);
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(where()).toBe(room(A));
    await userEvent.clear(screen.getByLabelText('Story'));
    await back(router);
    expect(where()).toBe(castle(A));
  });

  describe('a held Back from full screen (owner decision P3-2, LAI 08)', () => {
    let current: Element | null = null;
    let stage: HTMLDivElement;
    let exit: ReturnType<typeof vi.fn<() => Promise<void>>>;
    let request: ReturnType<typeof vi.fn<(element: Element) => Promise<void>>>;

    beforeEach(() => {
      current = null;
      stage = document.createElement('div');
      document.body.append(stage);
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        get: () => current,
      });
      exit = vi.fn<() => Promise<void>>(() => {
        current = null;
        return Promise.resolve();
      });
      Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
      request = vi.fn<(element: Element) => Promise<void>>((element) => {
        current = element;
        return Promise.resolve();
      });
      Object.defineProperty(Element.prototype, 'requestFullscreen', {
        configurable: true,
        value(this: Element) {
          return request(this);
        },
      });
    });

    afterEach(() => {
      stage.remove();
      Reflect.deleteProperty(document, 'fullscreenElement');
      Reflect.deleteProperty(document, 'exitFullscreen');
      Reflect.deleteProperty(Element.prototype, 'requestFullscreen');
    });

    it('sign-out while the held Back waits: the move is reset and full screen never returns', async () => {
      const router = setup([castle(A), room(A)]);
      await typeStory();
      current = stage;
      await back(router);
      expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
      expect(exit).toHaveBeenCalledTimes(1);
      expect(router.state.blockers.size).toBeGreaterThan(0);
      bypassUnsavedWorkWarnings();
      act(() => setSignedIn(false));
      expect(await screen.findByText('Sign in page')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
      // The held move was reset, not left blocked: history is free again.
      expect([...router.state.blockers.values()].every((b) => b.state !== 'blocked')).toBe(true);
      await back(router);
      expect(router.state.location.pathname).toBe(castle(A));
      expect(request).not.toHaveBeenCalled();
      expect(document.fullscreenElement).toBeNull();
    });

    it('Keep on the held Back: the move is reset, the child stays, and full screen returns once', async () => {
      const router = setup([castle(A), room(A)]);
      await typeStory();
      current = stage;
      await back(router);
      expect(exit).toHaveBeenCalledTimes(1);
      await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(where()).toBe(room(A));
      expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
      expect([...router.state.blockers.values()].every((b) => b.state !== 'blocked')).toBe(true);
      expect(request).toHaveBeenCalledTimes(1);
      expect(request.mock.calls[0]?.[0]).toBe(stage);
      expect(document.fullscreenElement).toBe(stage);
    });
  });
});
