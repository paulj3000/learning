import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IslandExitProvider,
  useExitParticipant,
  useRegisterUnsavedWork,
} from './IslandExitContext';
import { StandardExitControls } from './StandardExitControls';
import { UNSAVED_WORK_DEFAULTS, bypassUnsavedWorkWarnings, type UnsavedWork } from './unsavedWork';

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
});
