import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryArtifact } from '../adventures/api';
import { IslandExitProvider, StandardExitControls } from '../portal/exit';
import {
  WRITING_ROOM_LEAVE_WARNING,
  WritingRoomActivity,
  type WritingRoomDeps,
} from './WritingRoomActivity';

/**
 * LAI-NAV-16g (owner decision 16g, option B): the Writing Room's leave warning, through the
 * Navigation Engine's shared unsaved-work guard (LAI 04). LAI 08's rules: the draft stays in React
 * state only; the warning's "Put it on the shelf" is exactly the child's own shelve request.
 */
const CHILD = 'child-1';
const WRITE = `/island/${CHILD}/locations/castle-writing-room/write`;
const ROOM = `/island/${CHILD}/explore/castle-writing-room`;
const CASTLE = `/island/${CHILD}/explore/storykeeper-castle`;
const PARAGRAPH = 'The tiny fox found a shiny key and opened a garden full of stars.';
type Band = 'SPROUT' | 'PATHFINDER' | 'EXPLORER';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}
const where = () => screen.getByTestId('where').textContent;

function artifact(): StoryArtifact {
  return {
    id: 'artifact-1',
    childProfileId: CHILD,
    sessionId: 'session-1',
    templateSlug: 'x',
    title: 'My Story',
    scenes: [{ stepId: 'a', text: 'Saved by the server.', source: 'CHILD' as const }],
    createdAt: '2026-12-08T00:00:00Z',
  };
}

function renderRoom(ageBand: Band, saveStory?: WritingRoomDeps['saveStory']) {
  const deps = {
    startSession: vi.fn(async () => ({ id: 'session-1' })),
    saveStory: vi.fn(saveStory ?? (async () => artifact())),
  };
  render(
    <MemoryRouter initialEntries={[WRITE]}>
      <IslandExitProvider childId={CHILD}>
        <StandardExitControls />
        <Link to={CASTLE}>Castle door</Link>
        <Routes>
          <Route
            path="/island/:childId/locations/castle-writing-room/write"
            element={
              <WritingRoomActivity
                childId={CHILD}
                ageBand={ageBand}
                roomHref={ROOM}
                logHref={`/island/${CHILD}/log`}
                deps={deps}
              />
            }
          />
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
  return deps;
}

const backToRoom = () =>
  userEvent.click(screen.getByRole('button', { name: 'Back to the Writing Room' }));
const warning = () => screen.queryByRole('dialog', { name: WRITING_ROOM_LEAVE_WARNING.title });

async function explorerDraft(text = PARAGRAPH) {
  await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
  await userEvent.click(screen.getByRole('radio', { name: /lamp in the tower/i }));
  await userEvent.type(screen.getByRole('textbox'), text);
}

let fetchSpy: ReturnType<typeof vi.spyOn>;
let setItemSpy: ReturnType<typeof vi.spyOn>;
let idbOpen: ReturnType<typeof vi.fn>;
let cookieSet: ReturnType<typeof vi.fn<(value: string) => void>>;

beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
  idbOpen = vi.fn();
  vi.stubGlobal('indexedDB', { open: idbOpen });
  cookieSet = vi.fn<(value: string) => void>();
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    set: (value: string) => cookieSet(value),
    get: () => '',
  });
});

afterEach(() => {
  // LAI 08: no network, no browser storage, no cookies for the draft (the shelve request goes
  // through the injected `deps`, the same seam the child's own button uses).
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(setItemSpy).not.toHaveBeenCalled();
  expect(idbOpen).not.toHaveBeenCalled();
  expect(cookieSet).not.toHaveBeenCalled();
  // @ts-expect-error: drop the test's own cookie property again.
  delete document.cookie;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Writing Room leave warning (LAI-NAV-16g)', () => {
  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    '%s: no warning for an empty or unchanged story',
    async (band) => {
      const deps = renderRoom(band);
      await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
      await backToRoom();
      await waitFor(() => expect(where()).toBe(ROOM));
      expect(warning()).toBeNull();
      expect(deps.startSession).not.toHaveBeenCalled();
    },
  );

  it('warns in the owner words once a Sprout has picked; Keep Writing keeps the picks', async () => {
    renderRoom('SPROUT');
    await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
    await userEvent.click(screen.getByRole('button', { name: /the sea/i }));
    const nextPrompt = screen.getByRole('heading', { level: 1 }).textContent;
    await backToRoom();
    const dialog = warning();
    expect(dialog).not.toBeNull();
    expect(dialog).toHaveAccessibleDescription(WRITING_ROOM_LEAVE_WARNING.body);
    expect(screen.getByRole('button', { name: 'Keep Writing' })).toHaveFocus();
    // A Sprout has no shelve button of their own, so the warning offers none.
    expect(screen.queryByRole('button', { name: 'Put it on the shelf' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Keep Writing' }));
    expect(warning()).toBeNull();
    expect(screen.queryByTestId('where')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(nextPrompt);
  });

  it('Leave Without Saving goes to the place first chosen, and sends nothing', async () => {
    const deps = renderRoom('PATHFINDER');
    await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
    await userEvent.click(screen.getByRole('button', { name: 'the little fox' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave Without Saving' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/realms`));
    expect(deps.startSession).not.toHaveBeenCalled();
    expect(deps.saveStory).not.toHaveBeenCalled();
  });

  it('Escape keeps the whole draft, the typed words included', async () => {
    renderRoom('EXPLORER');
    await explorerDraft();
    await backToRoom();
    await userEvent.keyboard('{Escape}');
    expect(warning()).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue(PARAGRAPH);
    expect(screen.getByRole('radio', { name: /lamp in the tower/i })).toBeChecked();
  });

  it('an in-app link warns too, then follows the link on leave', async () => {
    renderRoom('EXPLORER');
    await explorerDraft();
    await userEvent.click(screen.getByRole('link', { name: 'Castle door' }));
    expect(warning()).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Leave Without Saving' }));
    await waitFor(() => expect(where()).toBe(CASTLE));
  });

  it('a reload or tab close asks the browser only while the story is unsaved', async () => {
    renderRoom('EXPLORER');
    await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await userEvent.click(screen.getByRole('radio', { name: /lamp in the tower/i }));
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('offers "Put it on the shelf" only when the child could shelve it themselves', async () => {
    renderRoom('EXPLORER');
    await explorerDraft('Too short.');
    await backToRoom();
    const dialog = warning();
    expect(dialog).not.toBeNull();
    // The page's own button is disabled for this paragraph, so the warning offers none.
    expect(
      Array.from(dialog!.querySelectorAll('button')).map((button) => button.textContent),
    ).not.toContain('Put it on the shelf');
  });

  it('"Put it on the shelf" sends exactly the child\'s own shelve request, then goes', async () => {
    const deps = renderRoom('EXPLORER');
    await explorerDraft();
    await backToRoom();
    const dialog = warning();
    await userEvent.click(
      // The warning's own button, not the page's.
      Array.from(dialog!.querySelectorAll('button')).find(
        (button) => button.textContent === 'Put it on the shelf',
      )!,
    );
    await waitFor(() => expect(where()).toBe(ROOM));
    expect(deps.startSession).toHaveBeenCalledTimes(1);
    expect(deps.saveStory).toHaveBeenCalledTimes(1);
    expect(deps.saveStory).toHaveBeenCalledWith(CHILD, 'session-1', [
      { stepId: 'pick-a-starter', optionIds: ['starter-lamp'] },
      { stepId: 'write-the-story', text: PARAGRAPH },
    ]);
  });

  it('a Pathfinder\'s shelve sends only complete sentences, as "I am finished" does', async () => {
    const deps = renderRoom('PATHFINDER');
    await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
    await userEvent.click(screen.getByRole('button', { name: 'the little fox' }));
    await userEvent.click(screen.getByRole('button', { name: 'lived' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next sentence' }));
    await userEvent.click(screen.getByRole('button', { name: 'Then' }));
    await userEvent.click(screen.getByRole('button', { name: 'they' }));
    await backToRoom();
    const shelf = Array.from(warning()!.querySelectorAll('button')).find(
      (button) => button.textContent === 'Put it on the shelf',
    );
    await userEvent.click(shelf!);
    await waitFor(() => expect(where()).toBe(ROOM));
    expect(deps.saveStory).toHaveBeenCalledWith(CHILD, 'session-1', [
      { stepId: 'sentence-1', optionIds: ['sentence-1-tile-2', 'sentence-1-tile-4'] },
      { stepId: 'sentence-2', optionIds: ['sentence-2-tile-1', 'sentence-2-tile-2'] },
    ]);
  });

  it.each(['PATHFINDER', 'EXPLORER'] as const)(
    "%s: the warning's shelve sends exactly what the page's own button sends (LAI 08)",
    async (band) => {
      const draft = async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
        if (band === 'EXPLORER') {
          await userEvent.click(screen.getByRole('radio', { name: /lamp in the tower/i }));
          await userEvent.type(screen.getByRole('textbox'), PARAGRAPH);
          return;
        }
        await userEvent.click(screen.getByRole('button', { name: 'the little fox' }));
        await userEvent.click(screen.getByRole('button', { name: 'lived' }));
        await userEvent.click(screen.getByRole('button', { name: 'Next sentence' }));
        await userEvent.click(screen.getByRole('button', { name: 'Then' }));
        await userEvent.click(screen.getByRole('button', { name: 'they' }));
      };
      // The page's own button, in one render.
      const page = renderRoom(band);
      await draft();
      await userEvent.click(
        screen.getByRole('button', {
          name: band === 'EXPLORER' ? 'Put it on the shelf' : 'I am finished',
        }),
      );
      await waitFor(() => expect(page.saveStory).toHaveBeenCalledTimes(1));
      cleanup();
      // The warning's choice, in a twin render with the same draft.
      const dialog = renderRoom(band);
      await draft();
      await backToRoom();
      const shelf = Array.from(warning()!.querySelectorAll('button')).find(
        (button) => button.textContent === 'Put it on the shelf',
      );
      await userEvent.click(shelf!);
      await waitFor(() => expect(dialog.saveStory).toHaveBeenCalledTimes(1));
      expect(dialog.startSession.mock.calls).toEqual(page.startSession.mock.calls);
      expect(dialog.saveStory.mock.calls).toEqual(page.saveStory.mock.calls);
    },
  );

  it('a failed shelve keeps the child here with the whole draft and the usual line', async () => {
    const deps = renderRoom('EXPLORER', async () => {
      throw new Error('offline');
    });
    await explorerDraft();
    await backToRoom();
    const shelf = Array.from(warning()!.querySelectorAll('button')).find(
      (button) => button.textContent === 'Put it on the shelf',
    );
    await userEvent.click(shelf!);
    await waitFor(() => expect(warning()).toBeNull());
    expect(screen.queryByTestId('where')).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue(PARAGRAPH);
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again');
    expect(deps.saveStory).toHaveBeenCalledTimes(1);
  });

  it('Keep Writing while it is going on the shelf: no move when the shelve finishes (LAI 12 B5)', async () => {
    let finish: (value: StoryArtifact) => void = () => undefined;
    const deps = renderRoom(
      'EXPLORER',
      () =>
        new Promise<StoryArtifact>((resolve) => {
          finish = resolve;
        }),
    );
    await explorerDraft();
    await backToRoom();
    const shelf = Array.from(warning()!.querySelectorAll('button')).find(
      (button) => button.textContent === 'Put it on the shelf',
    );
    await userEvent.click(shelf!);
    await waitFor(() => expect(deps.saveStory).toHaveBeenCalledTimes(1));
    expect(screen.getAllByText('Putting your story on the shelf...').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Keep Writing' }));
    await act(async () => finish(artifact()));
    // The story is on the shelf (the child's own request finished), and the child stayed here.
    expect(await screen.findByText(/What a story!/)).toBeInTheDocument();
    expect(screen.queryByTestId('where')).toBeNull();
  });

  it('after the story is on the shelf, leaving asks nothing', async () => {
    renderRoom('EXPLORER');
    await explorerDraft();
    await userEvent.click(screen.getByRole('button', { name: 'Put it on the shelf' }));
    expect(await screen.findByText(/What a story!/)).toBeInTheDocument();
    await backToRoom();
    expect(warning()).toBeNull();
    await waitFor(() => expect(where()).toBe(ROOM));
  });

  it('uses plain words with no em dashes', () => {
    for (const text of Object.values(WRITING_ROOM_LEAVE_WARNING)) expect(text).not.toMatch(/—/);
  });
});
