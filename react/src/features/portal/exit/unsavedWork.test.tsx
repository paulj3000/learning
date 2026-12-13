import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Link,
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IslandExitProvider,
  useExitParticipant,
  useGuardedNavigate,
  useRegisterUnsavedWork,
} from './IslandExitContext';
import { StandardExitControls } from './StandardExitControls';
import { isAuthPath } from '../destinations/safePath';
import {
  UNSAVED_WORK_DEFAULTS,
  bypassUnsavedWorkWarnings,
  rearmUnsavedWorkWarnings,
  shouldBlockHistoryPop,
  type HistoryMove,
  type UnsavedWork,
} from './unsavedWork';

const CHILD = 'child-1';
const ROOM = `/island/${CHILD}/explore/castle-writing-room`;
const CASTLE = `/island/${CHILD}/explore/storykeeper-castle`;
const HARBOR_3D = `/island/${CHILD}/explore/welcome-harbor`;

const STORY_WORDS = {
  title: 'Leave your story?',
  body: 'Your story is not on the shelf yet.',
  keepLabel: 'Keep writing',
  leaveLabel: 'Leave without saving',
};

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}
const where = () => screen.getByTestId('where').textContent;

/** A stand-in for the Writing Room: typing makes it dirty; shelving clears it. */
function Draft({
  words = STORY_WORDS,
  shelve,
}: {
  words?: Partial<UnsavedWork>;
  shelve?: () => Promise<void>;
}) {
  const [text, setText] = useState('');
  useRegisterUnsavedWork({
    dirty: text.length > 0,
    ...words,
    ...(shelve
      ? {
          save: {
            label: 'Put it on the shelf',
            run: async () => {
              await shelve();
              setText('');
            },
          },
        }
      : {}),
  });
  return (
    <label>
      Story
      <input value={text} onChange={(event) => setText(event.target.value)} />
    </label>
  );
}

function renderIsland(island: ReactNode, path = ROOM, childId = CHILD) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <IslandExitProvider childId={childId}>
        <StandardExitControls />
        {island}
        <Link to={CASTLE}>Castle door</Link>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
}

async function typeStory() {
  await userEvent.type(screen.getByLabelText('Story'), 'A dragon');
}

let fetchSpy: ReturnType<typeof vi.spyOn>;
let setItemSpy: ReturnType<typeof vi.spyOn>;
let idbSpy: ReturnType<typeof vi.fn>;
let cookieSpy: ReturnType<typeof vi.fn<(value: string) => void>>;

beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
  idbSpy = vi.fn();
  vi.stubGlobal('indexedDB', { open: idbSpy });
  cookieSpy = vi.fn<(value: string) => void>();
  Object.defineProperty(document, 'cookie', { configurable: true, get: () => '', set: cookieSpy });
});

afterEach(() => {
  // LAI 08: the unsaved-work path reads memory only: no network, no browser storage.
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(setItemSpy).not.toHaveBeenCalled();
  expect(idbSpy).not.toHaveBeenCalled();
  expect(cookieSpy).not.toHaveBeenCalled();
  // Back to the document's own cookie property.
  Reflect.deleteProperty(document, 'cookie');
  rearmUnsavedWorkWarnings();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('unsaved work warning (LAI-NAV-16g)', () => {
  it('nothing is asked while there is no unsaved work', async () => {
    renderIsland(<Draft />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a standard exit warns in the activity words; keep stays, focus starts on keep', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    const dialog = screen.getByRole('dialog', { name: 'Leave your story?' });
    expect(dialog).toHaveAccessibleDescription('Your story is not on the shelf yet.');
    expect(screen.getByRole('button', { name: 'Keep writing' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(where()).toBe(ROOM);
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
  });

  it('leave goes to the place first chosen (16b: the 3D harbor from a scene)', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(HARBOR_3D));
  });

  it('Escape keeps the work, and the keyboard alone reaches every choice', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Leave without saving' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/realms`));
  });

  it('focus is trapped in the warning (tablet and keyboard)', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    const keep = screen.getByRole('button', { name: 'Keep writing' });
    const leave = screen.getByRole('button', { name: 'Leave without saving' });
    await userEvent.tab();
    expect(leave).toHaveFocus();
    await userEvent.tab();
    expect(keep).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(leave).toHaveFocus();
  });

  it('the optional "finish first" action runs, then goes; a failure keeps the child here', async () => {
    const shelve = vi.fn(() => Promise.resolve());
    renderIsland(<Draft shelve={shelve} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    expect(shelve).toHaveBeenCalledOnce();
    await waitFor(() => expect(where()).toBe(CASTLE));
  });

  it('a failed "finish first" keeps the child with the work', async () => {
    renderIsland(<Draft shelve={() => Promise.reject(new Error('offline'))} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(where()).toBe(ROOM);
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
  });

  it('an ordinary in-app link or in-world portal warns, then follows the link', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('link', { name: 'Castle door' }));
    expect(where()).toBe(ROOM);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
  });

  it('a link opened in a new tab is let through untouched', async () => {
    renderIsland(<Draft />);
    await typeStory();
    fireEvent.click(screen.getByRole('link', { name: 'Castle door' }), { ctrlKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a reload or tab close asks the browser only while the work is unsaved', async () => {
    renderIsland(<Draft />);
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await typeStory();
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('one warning only: unsaved work replaces the mid-encounter confirm', async () => {
    function Encounter() {
      useExitParticipant({ save: () => Promise.resolve(), needsConfirm: () => true });
      return null;
    }
    renderIsland(
      <>
        <Encounter />
        <Draft />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
  });

  it('uses plain default words when the activity gives none', async () => {
    renderIsland(<Draft words={{}} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.getByRole('dialog', { name: UNSAVED_WORK_DEFAULTS.title })).toBeInTheDocument();
  });

  it('forced sign-out or session expiry is never blocked or delayed (LAI 08, ADR-053)', async () => {
    let expire: () => void = () => undefined;
    function Session() {
      const [signedIn, setSignedIn] = useState(true);
      expire = () => setSignedIn(false);
      return signedIn ? (
        <IslandExitProvider childId={CHILD}>
          <Draft />
          <Where />
        </IslandExitProvider>
      ) : (
        <Navigate to="/signin" replace />
      );
    }
    render(
      <MemoryRouter initialEntries={[ROOM]}>
        <Routes>
          <Route path="/signin" element={<p>Sign in</p>} />
          <Route path="*" element={<Session />} />
        </Routes>
      </MemoryRouter>,
    );
    await typeStory();
    act(() => expire());
    expect(await screen.findByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
  });

  it('a hard redirect can drop every warning at once', async () => {
    renderIsland(<Draft />);
    await typeStory();
    bypassUnsavedWorkWarnings();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
  });

  it('a child switch clears the unsaved state: the next child is never warned', async () => {
    const { rerender } = renderIsland(<Draft />);
    await typeStory();
    rerender(
      <MemoryRouter initialEntries={[`/island/child-2/explore/storykeeper-castle`]}>
        <IslandExitProvider childId="child-2">
          <StandardExitControls />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </IslandExitProvider>
      </MemoryRouter>,
    );
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('an activity still open across a child switch warns again for the new child', async () => {
    function Island({ childId }: { childId: string }) {
      return (
        <MemoryRouter initialEntries={[`/island/${childId}/explore/castle-writing-room`]}>
          <IslandExitProvider childId={childId}>
            <StandardExitControls />
            <Draft />
          </IslandExitProvider>
        </MemoryRouter>
      );
    }
    const { rerender } = render(<Island childId={CHILD} />);
    rerender(<Island childId="child-2" />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
  });

  it('the skip link and other links within the page never warn (LAI 12 M2)', async () => {
    renderIsland(
      <>
        <a href="#main-content">Skip to main content</a>
        <Draft />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('link', { name: 'Skip to main content' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a link to an account page is never held (LAI 12 B4)', async () => {
    renderIsland(
      <>
        <Link to="/sign-in">Sign in</Link>
        <Draft />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(where()).toBe('/sign-in');
  });

  it('Keep or Escape while "finish first" runs: no navigation when it ends (LAI 12 M1)', async () => {
    let finish: () => void = () => undefined;
    const shelve = () => new Promise<void>((resolve) => (finish = resolve));
    renderIsland(<Draft shelve={shelve} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saving...');
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    await act(async () => finish());
    expect(where()).toBe(ROOM);
  });

  it('Escape while "finish first" runs keeps the work; focus moves to Keep (LAI 12 M1)', async () => {
    let finish: () => void = () => undefined;
    const shelve = () => new Promise<void>((resolve) => (finish = resolve));
    renderIsland(<Draft shelve={shelve} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    // The shelf button disables itself; focus is on Keep, not lost to the page.
    expect(screen.getByRole('button', { name: 'Keep writing' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => finish());
    expect(where()).toBe(ROOM);
  });

  it('"finish first" ending after a sign-out began (before unmount) never navigates (LAI 12 B3 a)', async () => {
    let finish: () => void = () => undefined;
    const shelve = () => new Promise<void>((resolve) => (finish = resolve));
    renderIsland(<Draft shelve={shelve} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    act(() => {
      bypassUnsavedWorkWarnings();
    });
    await act(async () => finish());
    expect(where()).toBe(ROOM);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('an exit whose save ends after a sign-out began never navigates (LAI 12 B3 a)', async () => {
    let finish: () => void = () => undefined;
    function Saving() {
      useExitParticipant({ save: () => new Promise<void>((resolve) => (finish = resolve)) });
      return null;
    }
    renderIsland(<Saving />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    act(() => {
      bypassUnsavedWorkWarnings();
    });
    await act(async () => finish());
    expect(where()).toBe(ROOM);
  });

  it('the page behind the warning is inert', async () => {
    renderIsland(<Draft />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.getByLabelText('Story').closest('[inert]')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(screen.getByLabelText('Story').closest('[inert]')).toBeNull();
  });

  it('a save that ends after the island is gone (expiry) never navigates (LAI 12 B5)', async () => {
    let finish: () => void = () => undefined;
    function Saving() {
      useExitParticipant({ save: () => new Promise<void>((resolve) => (finish = resolve)) });
      return null;
    }
    let close: () => void = () => undefined;
    function Session() {
      const [open, setOpen] = useState(true);
      close = () => setOpen(false);
      return open ? (
        <IslandExitProvider childId={CHILD}>
          <StandardExitControls />
          <Saving />
        </IslandExitProvider>
      ) : (
        <Navigate to="/sign-in" replace />
      );
    }
    render(
      <MemoryRouter initialEntries={[ROOM]}>
        <Session />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    act(() => close());
    await waitFor(() => expect(where()).toBe('/sign-in'));
    await act(async () => finish());
    expect(where()).toBe('/sign-in');
  });

  it('"finish first" ending after sign-out or a child change never navigates', async () => {
    for (const ending of ['sign-out', 'child change'] as const) {
      let finish: () => void = () => undefined;
      const shelve = () => new Promise<void>((resolve) => (finish = resolve));
      let change: () => void = () => undefined;
      function Session() {
        const [state, setState] = useState<'a' | 'b' | 'out'>('a');
        change = () => setState(ending === 'sign-out' ? 'out' : 'b');
        if (state === 'out') return <Navigate to="/sign-in" replace />;
        const childId = state === 'a' ? CHILD : 'child-2';
        return (
          <IslandExitProvider childId={childId}>
            <StandardExitControls />
            <Draft shelve={shelve} />
          </IslandExitProvider>
        );
      }
      const { unmount } = render(
        <MemoryRouter initialEntries={[ROOM]}>
          <Session />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>,
      );
      await typeStory();
      await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
      await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
      act(() => change());
      const landed = ending === 'sign-out' ? '/sign-in' : ROOM;
      await waitFor(() => expect(where()).toBe(landed));
      await act(async () => finish());
      expect(where(), ending).toBe(landed);
      expect(screen.queryByRole('dialog')).toBeNull();
      unmount();
    }
  });

  it('after a bypass and re-arm, the same work is guarded again (LAI 12 B3)', async () => {
    renderIsland(<Draft />);
    await typeStory();
    bypassUnsavedWorkWarnings();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/realms`));
    rearmUnsavedWorkWarnings();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
  });

  it('two activities: any dirty one warns; the latest dirty one gives the words', async () => {
    function Second() {
      useRegisterUnsavedWork({ dirty: false, title: 'Leave your drawing?' });
      return null;
    }
    renderIsland(
      <>
        <Draft />
        <Second />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
  });

  it('a move made in code (an adventure start, a walk-in door) is guarded too (LAI 12 N1)', async () => {
    function Door() {
      const go = useGuardedNavigate();
      return (
        <button type="button" onClick={() => go(CASTLE)}>
          Walk through
        </button>
      );
    }
    renderIsland(
      <>
        <Draft />
        <Door />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Walk through' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a move made in code waits for the warning while work is unsaved', async () => {
    function Door() {
      const go = useGuardedNavigate();
      return (
        <button type="button" onClick={() => go(CASTLE)}>
          Walk through
        </button>
      );
    }
    renderIsland(
      <>
        <Draft />
        <Door />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Walk through' }));
    expect(where()).toBe(ROOM);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
  });

  it('a move made in code to an unsafe path is not followed (LAI 08)', async () => {
    function Door({ to }: { to: string }) {
      const go = useGuardedNavigate();
      return (
        <button type="button" onClick={() => go(to)}>
          {to}
        </button>
      );
    }
    renderIsland(
      <>
        <Door to="//evil.example" />
        <Door to="https://evil.example/" />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: '//evil.example' }));
    await userEvent.click(screen.getByRole('button', { name: 'https://evil.example/' }));
    expect(where()).toBe(ROOM);
  });

  it('a child switch by route parameter starts the activity fresh: no draft crosses', async () => {
    function Island() {
      const { childId = '' } = useParams();
      return (
        <IslandExitProvider childId={childId}>
          <StandardExitControls />
          <Draft />
          <Where />
        </IslandExitProvider>
      );
    }
    function Switch() {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => navigate('/island/child-2/explore/castle-writing-room')}
        >
          Switch child
        </button>
      );
    }
    render(
      <MemoryRouter initialEntries={[ROOM]}>
        <Switch />
        <Routes>
          <Route path="/island/:childId/*" element={<Island />} />
        </Routes>
      </MemoryRouter>,
    );
    await typeStory();
    // The parent menu switches child: a push outside the island's own guard.
    act(() => screen.getByRole('button', { name: 'Switch child' }).click());
    expect(await screen.findByLabelText('Story')).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('a full-screen 3D stage (LAI 12 M3)', () => {
  /** Stands in for the browser's Fullscreen API: `exit` ends full screen unless refused. */
  function stubFullscreen(refuse = false) {
    let current: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => current,
    });
    const exit = vi.fn(() => {
      if (refuse) return Promise.reject(new Error('refused'));
      current = null;
      return Promise.resolve();
    });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    return {
      exit,
      enter: (element: Element) => {
        current = element;
      },
    };
  }

  /** The 3D stage stand-in: the island's full-screen element, inside the inert wrapper. */
  function Stage() {
    return <div data-testid="stage">3D stage</div>;
  }

  afterEach(() => {
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
  });

  const storyIsInert = () => screen.getByLabelText('Story').closest('[inert]') !== null;

  it('the unsaved-work warning ends full screen first, so it is seen, reachable and focused', async () => {
    const fullscreen = stubFullscreen();
    renderIsland(
      <>
        <Stage />
        <Draft />
      </>,
    );
    await typeStory();
    fullscreen.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    expect(fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(document.fullscreenElement).toBeNull();
    const dialog = screen.getByRole('dialog', { name: 'Leave your story?' });
    expect(dialog.closest('[inert]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Keep writing' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(storyIsInert()).toBe(false);
  });

  it("the mid-encounter confirm (#310) ends full screen too: the shared guard, not a page's", async () => {
    const fullscreen = stubFullscreen();
    function Encounter() {
      useExitParticipant({ save: () => Promise.resolve(), needsConfirm: () => true });
      return null;
    }
    renderIsland(
      <>
        <Stage />
        <Encounter />
        <Draft />
      </>,
    );
    fullscreen.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(fullscreen.exit).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog');
    expect(dialog.closest('[inert]')).toBeNull();
    expect(storyIsInert()).toBe(true);
  });

  it('a browser that refuses to leave full screen still gets the warning, with no error', async () => {
    const fullscreen = stubFullscreen(true);
    renderIsland(
      <>
        <Stage />
        <Draft />
      </>,
    );
    await typeStory();
    fullscreen.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    expect(fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Leave your story?' })).toBeInTheDocument();
  });

  it('nothing leaves full screen while no dialog is open, or when not in full screen', async () => {
    const fullscreen = stubFullscreen();
    renderIsland(
      <>
        <Stage />
        <Draft />
      </>,
    );
    fullscreen.enter(screen.getByTestId('stage'));
    await typeStory();
    expect(fullscreen.exit).not.toHaveBeenCalled();
    fullscreen.enter(null as unknown as Element);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    expect(fullscreen.exit).not.toHaveBeenCalled();
  });

  it.each([
    ['Keep', async () => userEvent.click(screen.getByRole('button', { name: 'Keep writing' }))],
    ['Escape', async () => userEvent.keyboard('{Escape}')],
    [
      'Leave',
      async () => userEvent.click(screen.getByRole('button', { name: 'Leave without saving' })),
    ],
    [
      'a failed "finish first"',
      async () => userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' })),
    ],
  ])('inert is cleared on close by %s', async (_name, close) => {
    stubFullscreen();
    renderIsland(<Draft shelve={() => Promise.reject(new Error('offline'))} />);
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(storyIsInert()).toBe(true);
    await close();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(storyIsInert()).toBe(false);
  });
});

describe('Keep goes back into full screen (owner decision P3-2, option A)', () => {
  /** The Fullscreen API: leaving and entering, each of which the browser may refuse. */
  function fullscreenApi({ refuseEnter = false } = {}) {
    let current: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => current,
    });
    const exit = vi.fn(() => {
      current = null;
      return Promise.resolve();
    });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    const request = vi.fn((element: Element) => {
      if (refuseEnter) return Promise.reject(new TypeError('Permissions check failed'));
      current = element;
      return Promise.resolve();
    });
    Object.defineProperty(Element.prototype, 'requestFullscreen', {
      configurable: true,
      value(this: Element) {
        return request(this);
      },
    });
    return {
      exit,
      request,
      enter: (element: Element) => {
        current = element;
      },
    };
  }

  function Stage() {
    return <div data-testid="stage">3D stage</div>;
  }

  function Encounter() {
    useExitParticipant({ save: () => Promise.resolve(), needsConfirm: () => true });
    return null;
  }

  afterEach(() => {
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
    Reflect.deleteProperty(Element.prototype, 'requestFullscreen');
  });

  async function openWarningInFullscreen(api: ReturnType<typeof fullscreenApi>, island: ReactNode) {
    renderIsland(
      <>
        <Stage />
        {island}
      </>,
    );
    await typeStory();
    api.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(api.exit).toHaveBeenCalledTimes(1);
    expect(document.fullscreenElement).toBeNull();
  }

  it('Keep on the unsaved-work warning returns the stage to full screen, during the tap', async () => {
    const api = fullscreenApi();
    await openWarningInFullscreen(api, <Draft />);
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(api.request).toHaveBeenCalledTimes(1);
    expect(api.request.mock.calls[0]?.[0]).toBe(screen.getByTestId('stage'));
    expect(document.fullscreenElement).toBe(screen.getByTestId('stage'));
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
  });

  it("Keep playing on #310's mid-encounter confirm returns to full screen too", async () => {
    const api = fullscreenApi();
    renderIsland(
      <>
        <Stage />
        <Encounter />
      </>,
    );
    api.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(api.exit).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: /Keep playing/ }));
    expect(api.request).toHaveBeenCalledTimes(1);
    expect(document.fullscreenElement).toBe(screen.getByTestId('stage'));
  });

  it('Leave never re-enters full screen', async () => {
    const api = fullscreenApi();
    await openWarningInFullscreen(api, <Draft />);
    await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
    expect(api.request).not.toHaveBeenCalled();
    expect(document.fullscreenElement).toBeNull();
  });

  it('a successful "finish first" never re-enters full screen; nor does a failed one', async () => {
    const api = fullscreenApi();
    let outcome: 'ok' | 'fail' = 'fail';
    await openWarningInFullscreen(
      api,
      <Draft
        shelve={() => (outcome === 'ok' ? Promise.resolve() : Promise.reject(new Error('offline')))}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.request).not.toHaveBeenCalled();
    outcome = 'ok';
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
    expect(api.request).not.toHaveBeenCalled();
  });

  it('a browser that refuses re-entry is swallowed: the child stays in the normal view', async () => {
    const api = fullscreenApi({ refuseEnter: true });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await openWarningInFullscreen(api, <Draft />);
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(api.request).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(document.fullscreenElement).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it('Escape asks once; a browser that refuses it from that key leaves the normal view', async () => {
    const api = fullscreenApi({ refuseEnter: true });
    await openWarningInFullscreen(api, <Draft />);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.request).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(document.fullscreenElement).toBeNull();
    expect(screen.getByLabelText('Story')).toHaveValue('A dragon');
  });

  it('a dialog opened outside full screen: Keep never enters it', async () => {
    const api = fullscreenApi();
    renderIsland(
      <>
        <Stage />
        <Draft />
      </>,
    );
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(api.exit).not.toHaveBeenCalled();
    expect(api.request).not.toHaveBeenCalled();
  });

  it('after a bypass (sign-out, expiry) while the dialog is open, Keep never re-enters', async () => {
    const api = fullscreenApi();
    await openWarningInFullscreen(api, <Draft />);
    bypassUnsavedWorkWarnings();
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(api.request).not.toHaveBeenCalled();
  });

  it('sign-out or expiry unmounting the island while the dialog is open never re-enters', async () => {
    const api = fullscreenApi();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let expire: () => void = () => undefined;
    function Session() {
      const [signedIn, setSignedIn] = useState(true);
      expire = () => setSignedIn(false);
      return signedIn ? (
        <IslandExitProvider childId={CHILD}>
          <StandardExitControls />
          <Stage />
          <Draft />
        </IslandExitProvider>
      ) : (
        <Navigate to="/signin" replace />
      );
    }
    render(
      <MemoryRouter initialEntries={[ROOM]}>
        <Routes>
          <Route path="/signin" element={<p>Sign in</p>} />
          <Route path="*" element={<Session />} />
        </Routes>
      </MemoryRouter>,
    );
    await typeStory();
    api.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(api.exit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    bypassUnsavedWorkWarnings();
    act(() => expire());
    expect(await screen.findByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    // A stray Escape after the island is gone: nothing to keep, nothing re-enters.
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await userEvent.keyboard('{Escape}');
    expect(api.request).not.toHaveBeenCalled();
    expect(document.fullscreenElement).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it('a child switch while the dialog is open never re-enters, for either child', async () => {
    const api = fullscreenApi();
    const { rerender } = renderIsland(
      <>
        <Stage />
        <Draft />
      </>,
    );
    await typeStory();
    api.enter(screen.getByTestId('stage'));
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(api.exit).toHaveBeenCalledTimes(1);
    rerender(
      <MemoryRouter initialEntries={[ROOM]}>
        <IslandExitProvider childId="child-2">
          <StandardExitControls />
          <Stage />
          <Draft />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </IslandExitProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    await typeStory();
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep writing' }));
    expect(api.request).not.toHaveBeenCalled();
    expect(document.fullscreenElement).toBeNull();
  });
});

describe('the shared rules (LAI 12 B1, B4)', () => {
  const move = (historyAction: HistoryMove['historyAction'], next: string): HistoryMove => ({
    historyAction,
    currentLocation: { pathname: ROOM, search: '' },
    nextLocation: { pathname: next, search: '' },
  });
  const dirty = { bypassed: false, dirty: true };

  it('holds only a Back or Forward, while dirty, to another page that is not an account page', () => {
    expect(shouldBlockHistoryPop(move('POP', CASTLE), dirty)).toBe(true);
    expect(shouldBlockHistoryPop(move('POP', CASTLE), { bypassed: true, dirty: true })).toBe(false);
    expect(shouldBlockHistoryPop(move('POP', CASTLE), { bypassed: false, dirty: false })).toBe(
      false,
    );
    expect(shouldBlockHistoryPop(move('PUSH', CASTLE), dirty)).toBe(false);
    expect(shouldBlockHistoryPop(move('REPLACE', '/sign-in'), dirty)).toBe(false);
    expect(shouldBlockHistoryPop(move('POP', '/sign-in'), dirty)).toBe(false);
    expect(shouldBlockHistoryPop(move('POP', ROOM), dirty)).toBe(false);
  });

  it('knows the account pages', () => {
    for (const path of [
      '/sign-in',
      '/sign-up',
      '/confirm',
      '/forgot-password',
      '/sign-in/',
      '/Sign-In',
      '/sign-in?from=x',
      '/confirm#code',
    ]) {
      expect(isAuthPath(path), path).toBe(true);
    }
    expect(isAuthPath('/home')).toBe(false);
    expect(isAuthPath('/sign-in-help')).toBe(false);
    expect(isAuthPath(undefined)).toBe(false);
    expect(isAuthPath(42)).toBe(false);
    expect(isAuthPath(ROOM)).toBe(false);
  });
});
