import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  Navigate,
  RouterProvider,
  createMemoryRouter,
  useLocation,
  useParams,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryArtifact } from '../adventures/api';
import { IslandExitProvider, StandardExitControls } from '../portal/exit';
import { bypassUnsavedWorkWarnings, rearmUnsavedWorkWarnings } from '../portal/exit/unsavedWork';
import {
  WRITING_ROOM_LEAVE_WARNING,
  WritingRoomActivity,
  type WritingRoomDeps,
} from './WritingRoomActivity';

/**
 * LAI-NAV-16h with the Writing Room (owner decisions 16g and 16h): browser Back and Forward while
 * a story is unsaved go through LAI 04's one central history guard (#323). The Writing Room adds
 * no routing of its own; these tests pin that the real activity behaves through it.
 */
const CHILD = 'child-1';
const ROOM = `/island/${CHILD}/explore/castle-writing-room`;
const WRITE = `/island/${CHILD}/locations/castle-writing-room/write`;
const PARAGRAPH = 'The tiny fox found a shiny key and opened a garden full of stars.';

let setSignedIn: (value: boolean) => void = () => undefined;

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

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

/** Stands in for RequireParent + IslandLayout around the write page. */
function Island({ deps }: { deps: WritingRoomDeps }) {
  const { childId = '' } = useParams();
  const { pathname } = useLocation();
  const [authed, setAuthed] = useState(true);
  setSignedIn = setAuthed;
  if (!authed) return <Navigate to="/sign-in" replace />;
  return (
    <IslandExitProvider childId={childId}>
      <StandardExitControls />
      {pathname === WRITE ? (
        <WritingRoomActivity
          childId={childId}
          ageBand="EXPLORER"
          roomHref={ROOM}
          logHref={`/island/${childId}/log`}
          deps={deps}
        />
      ) : null}
      <Where />
    </IslandExitProvider>
  );
}

function setup(saveStory?: WritingRoomDeps['saveStory']) {
  const deps = {
    startSession: vi.fn(async () => ({ id: 'session-1' })),
    saveStory: vi.fn(saveStory ?? (async () => artifact())),
  };
  const router = createMemoryRouter(
    [
      { path: '/island/:childId/*', element: <Island deps={deps} /> },
      { path: '/sign-in', element: <p>Sign in page</p> },
    ],
    { initialEntries: [ROOM, WRITE], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return { router, deps };
}

type Router = ReturnType<typeof setup>['router'];
const back = (router: Router) => act(() => router.navigate(-1));
const forward = (router: Router) => act(() => router.navigate(1));
const where = () => screen.getByTestId('where').textContent;
const warning = () => screen.queryByRole('dialog', { name: WRITING_ROOM_LEAVE_WARNING.title });
const dialogShelf = () =>
  Array.from(warning()!.querySelectorAll('button')).find(
    (button) => button.textContent === 'Put it on the shelf',
  )!;

async function draft() {
  await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
  await userEvent.click(screen.getByRole('radio', { name: /lamp in the tower/i }));
  await userEvent.type(screen.getByRole('textbox'), PARAGRAPH);
}

let fetchSpy: ReturnType<typeof vi.spyOn>;
let setItemSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  // LAI 08: the draft is never sent or stored (the shelve goes through the injected deps).
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(setItemSpy).not.toHaveBeenCalled();
  rearmUnsavedWorkWarnings();
  vi.restoreAllMocks();
});

describe('Writing Room: browser Back and Forward with an unsaved story (LAI-NAV-16h)', () => {
  it('a clean story: Back goes at once', async () => {
    const { router } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Let us write' }));
    await back(router);
    expect(where()).toBe(ROOM);
    expect(warning()).toBeNull();
  });

  it('while unsaved, Back shows the warning; Keep and Escape stay, with no history change', async () => {
    const { router } = setup();
    await draft();
    await back(router);
    expect(warning()).not.toBeNull();
    expect(router.state.location.pathname).toBe(WRITE);
    await userEvent.click(screen.getByRole('button', { name: 'Keep Writing' }));
    expect(warning()).toBeNull();
    expect(router.state.location.pathname).toBe(WRITE);
    await back(router);
    await userEvent.keyboard('{Escape}');
    expect(warning()).toBeNull();
    expect(router.state.location.pathname).toBe(WRITE);
    expect(screen.getByRole('textbox')).toHaveValue(PARAGRAPH);
    // No entry was added or dropped: Forward has nowhere to go, Back (once clean) is the room.
    await forward(router);
    expect(router.state.location.pathname).toBe(WRITE);
  });

  it('after a clean Back and Forward to the page, a new unsaved story is still guarded', async () => {
    const { router } = setup();
    await back(router);
    expect(where()).toBe(ROOM);
    await forward(router);
    await draft();
    await back(router);
    expect(warning()).not.toBeNull();
  });

  it('Leave Without Saving goes back exactly one entry and sends nothing', async () => {
    const { router, deps } = setup();
    await draft();
    await back(router);
    await userEvent.click(screen.getByRole('button', { name: 'Leave Without Saving' }));
    await waitFor(() => expect(where()).toBe(ROOM));
    expect(router.state.historyAction).toBe('POP');
    expect(deps.saveStory).not.toHaveBeenCalled();
    // The stack was neither padded nor looped: Forward reaches the write page again.
    await forward(router);
    expect(router.state.location.pathname).toBe(WRITE);
  });

  it('a failed shelve from the warning stays, with the whole draft and the usual line', async () => {
    const { router, deps } = setup(async () => {
      throw new Error('offline');
    });
    await draft();
    await back(router);
    await userEvent.click(dialogShelf());
    await waitFor(() => expect(warning()).toBeNull());
    expect(router.state.location.pathname).toBe(WRITE);
    expect(screen.getByRole('textbox')).toHaveValue(PARAGRAPH);
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again');
    expect(deps.saveStory).toHaveBeenCalledTimes(1);
  });

  it('a successful shelve from the warning goes back one entry, the story on the shelf', async () => {
    const { router, deps } = setup();
    await draft();
    await back(router);
    await userEvent.click(dialogShelf());
    await waitFor(() => expect(where()).toBe(ROOM));
    expect(deps.startSession).toHaveBeenCalledTimes(1);
    expect(deps.saveStory).toHaveBeenCalledTimes(1);
    expect(router.state.historyAction).toBe('POP');
  });

  it('sign-out while unsaved lands on sign-in at once, never held (LAI 08)', async () => {
    setup();
    await draft();
    act(() => setSignedIn(false));
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
    expect(warning()).toBeNull();
  });

  it('after sign-out or expiry sets the bypass, Back while unsaved is never held', async () => {
    const { router } = setup();
    await draft();
    // AuthContext sets this on sign-out and on session expiry, before its redirect (#313 B3).
    bypassUnsavedWorkWarnings();
    await back(router);
    expect(where()).toBe(ROOM);
    expect(warning()).toBeNull();
  });
});
