import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  IslandExitProvider,
  useExitParticipant,
  useIslandExit,
  useRegisterPreviousExit,
} from './IslandExitContext';
import { StandardExitControls } from './StandardExitControls';

const CHILD = 'child-1';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Participant({ save, needsConfirm }: { save(): Promise<void>; needsConfirm?(): boolean }) {
  useExitParticipant({ save, needsConfirm });
  return null;
}

function renderAt(path: string, island: ReactNode = null, saveTimeoutMs?: number) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <IslandExitProvider childId={CHILD} saveTimeoutMs={saveTimeoutMs}>
        <StandardExitControls />
        {island}
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
}

const where = () => screen.getByTestId('where').textContent;

describe('StandardExitControls (D-NAV-16)', () => {
  it('shows the step back, the harbor and Leave island in a 3D scene, each with a picture', () => {
    renderAt(`/island/${CHILD}/explore/castle-writing-room`);
    const list = screen.getByRole('list', { name: 'Ways back' });
    const names = Array.from(list.querySelectorAll('button')).map((b) => b.textContent);
    expect(names).toEqual(['Back to Storykeeper Castle', 'Back to Welcome Harbor', 'Leave island']);
    for (const button of list.querySelectorAll('button')) {
      expect(button.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('from a 3D scene, the harbor exit opens the 3D harbor (D-NAV-16b)', async () => {
    renderAt(`/island/${CHILD}/explore/firepeak-volcano`);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/explore/welcome-harbor`));
  });

  it('from an app page, the harbor exit opens the Welcome Harbor page', async () => {
    renderAt(`/island/${CHILD}/locations/pirate-builder-bay`);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}`));
  });

  it('saves what is in flight before it navigates', async () => {
    let finish: () => void = () => undefined;
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    renderAt(`/island/${CHILD}/explore/crocodile-creek`, <Participant save={save} />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Treasure Cove' }));
    expect(save).toHaveBeenCalledOnce();
    expect(where()).toBe(`/island/${CHILD}/explore/crocodile-creek`);
    finish();
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/explore/treasure-rush-cove`));
  });

  it('never traps the child: a failing or hanging save still lets them go (LAI 06)', async () => {
    renderAt(
      `/island/${CHILD}/explore/firepeak-heart`,
      <>
        <Participant save={() => Promise.reject(new Error('offline'))} />
        <Participant save={() => new Promise<void>(() => undefined)} />
      </>,
      20,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back to Firepeak Volcano' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/explore/firepeak-volcano`));
  });

  it('mid-encounter, asks with two equal plain choices and nothing to answer', async () => {
    renderAt(
      `/island/${CHILD}/explore/firepeak-volcano`,
      <Participant save={() => Promise.resolve()} needsConfirm={() => true} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back to Welcome Harbor' }));
    const dialog = screen.getByRole('dialog', { name: 'Leave this place now?' });
    expect(dialog).toHaveTextContent('You can come back and keep going any time.');
    expect(dialog.querySelector('input')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Go now' }));
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/explore/welcome-harbor`));
  });

  it('an overlay step back closes the overlay, with no navigation, and goes when it closes', async () => {
    function Panel() {
      const [open, setOpen] = useState(true);
      return open ? <PanelBody onClose={() => setOpen(false)} /> : <p>Panel closed</p>;
    }
    function PanelBody({ onClose }: { onClose(): void }) {
      useRegisterPreviousExit({ label: 'Back to Storykeeper Castle', onSelect: onClose });
      return <p>Story panel</p>;
    }
    renderAt(`/island/${CHILD}/explore/storykeeper-castle`, <Panel />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(screen.getByText('Panel closed')).toBeInTheDocument();
    expect(where()).toBe(`/island/${CHILD}/explore/storykeeper-castle`);
    expect(screen.queryByRole('button', { name: 'Back to Storykeeper Castle' })).toBeNull();
  });

  it('is reachable by keyboard alone', async () => {
    renderAt(`/island/${CHILD}/explore/firepeak-volcano`);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Back to Welcome Harbor' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(where()).toBe(`/island/${CHILD}/explore/welcome-harbor`));
  });

  it("the exit context only follows this child's own pages (LAI 08)", async () => {
    function Trigger({ href }: { href: string }) {
      const exit = useIslandExit();
      return (
        <button type="button" onClick={() => exit?.requestLeave({ href })}>
          go
        </button>
      );
    }
    for (const href of ['//evil.example', '/island/other-child/realms', 'https://evil.example/']) {
      const { unmount } = renderAt(
        `/island/${CHILD}/explore/firepeak-volcano`,
        <Trigger href={href} />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'go' }));
      await waitFor(() => expect(where()).toBe(`/island/${CHILD}/realms`));
      unmount();
    }
  });

  it('renders nothing outside child mode', () => {
    render(
      <MemoryRouter>
        <StandardExitControls />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('list', { name: 'Ways back' })).toBeNull();
  });
});
