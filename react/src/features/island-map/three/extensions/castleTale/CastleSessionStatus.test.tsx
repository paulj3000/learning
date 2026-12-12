import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IslandExitProvider, StandardExitControls } from '../../../../portal/exit';
import {
  BACK_TO_CASTLE_LABEL,
  CastleSessionLoading,
  CastleSessionUnavailable,
  useCastlePanelExit,
} from './CastleSessionStatus';

const CHILD = 'child-1';
const CASTLE = `/island/${CHILD}/explore/storykeeper-castle`;

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

/** A castle story panel stand-in: open until its registered step back closes it. */
function Panel({ onClosed }: { onClosed: () => void }) {
  useCastlePanelExit(onClosed);
  return <p>Keeper Quill opens a story.</p>;
}

function Castle() {
  const [open, setOpen] = useState(true);
  const [closes, setCloses] = useState(0);
  return (
    <>
      {open ? (
        <Panel
          onClosed={() => {
            setOpen(false);
            setCloses((n) => n + 1);
          }}
        />
      ) : (
        <button type="button" onClick={() => setOpen(true)}>
          Walk back to Keeper Quill
        </button>
      )}
      <p data-testid="closes">{closes}</p>
    </>
  );
}

function renderCastle() {
  return render(
    <MemoryRouter initialEntries={[CASTLE]}>
      <IslandExitProvider childId={CHILD}>
        <StandardExitControls />
        <Castle />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
}

const exitNames = () =>
  Array.from(
    screen.getByRole('list', { name: 'Ways back' }).querySelectorAll('button'),
    (button) => button.textContent,
  );

describe('castle story panel states (SC-R12 child-facing states)', () => {
  it('announces opening politely', () => {
    render(<CastleSessionLoading message="Opening your story..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Opening your story...');
  });

  it('explains a story that cannot open calmly, and leaves the way back to the standard exits', () => {
    render(<CastleSessionUnavailable message="Something went wrong opening your story." />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong opening your story.');
    expect(alert).toHaveTextContent('You can keep exploring the castle');
    expect(alert.textContent).not.toMatch(/—/);
    // D-NAV-16: no link or button of its own; the registered step back closes the panel.
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('putting a castle story down (D-NAV-16, LAI-NAV-02)', () => {
  it('shows "Back to Storykeeper Castle" as the step back while a panel is open, with the harbor and Leave island', () => {
    renderCastle();
    const names = exitNames();
    // Not an exact list: the contract may add exits (a parent Realm); these must be there.
    expect(names[0]).toBe(BACK_TO_CASTLE_LABEL);
    expect(names).toContain('Back to Welcome Harbor');
    expect(names).toContain('Leave island');
    expect(names).not.toContain('Not now');
    expect(new Set(names).size).toBe(names.length);
  });

  it('closes the panel in place: no navigation, and the step back goes with it', async () => {
    renderCastle();
    await userEvent.click(screen.getByRole('button', { name: BACK_TO_CASTLE_LABEL }));
    expect(screen.getByTestId('closes')).toHaveTextContent('1');
    expect(screen.getByTestId('where')).toHaveTextContent(CASTLE);
    expect(screen.queryByText('Keeper Quill opens a story.')).toBeNull();
    // In the castle itself there is no step back: the harbor and Leave island remain.
    expect(screen.queryByRole('button', { name: BACK_TO_CASTLE_LABEL })).toBeNull();
    expect(exitNames()).toContain('Back to Welcome Harbor');
  });

  it('registers again when the panel reopens, and closes only once per press', async () => {
    renderCastle();
    await userEvent.click(screen.getByRole('button', { name: BACK_TO_CASTLE_LABEL }));
    await userEvent.click(screen.getByRole('button', { name: 'Walk back to Keeper Quill' }));
    expect(screen.getByText('Keeper Quill opens a story.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: BACK_TO_CASTLE_LABEL }));
    expect(screen.getByTestId('closes')).toHaveTextContent('2');
    expect(screen.getByTestId('where')).toHaveTextContent(CASTLE);
  });

  it('does nothing outside child mode (no exit provider), so a bare render never throws', () => {
    render(<Panel onClosed={() => undefined} />);
    expect(screen.getByText('Keeper Quill opens a story.')).toBeInTheDocument();
  });
});
