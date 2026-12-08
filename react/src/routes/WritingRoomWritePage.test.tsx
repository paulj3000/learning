import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { WritingRoomWritePage } from './WritingRoomWritePage';

vi.mock('../features/island/IslandLayout', () => ({
  IslandLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../features/child-profile/api', () => ({
  getChildProfile: vi.fn(async (id: string) => ({
    id,
    nickname: 'Robin',
    ageBand: 'EXPLORER',
    avatarKey: 'fox',
    avatarPhotoKey: null,
  })),
}));

function SwitchChild() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate('/island/child-2/locations/castle-writing-room/write')}
    >
      Switch child
    </button>
  );
}

describe('WritingRoomWritePage: a child switch drops the draft (LAI-NAV-16g, LAI 08)', () => {
  it("never shows one child's unshelved draft to the next child", async () => {
    render(
      <MemoryRouter initialEntries={['/island/child-1/locations/castle-writing-room/write']}>
        <SwitchChild />
        <Routes>
          <Route
            path="/island/:childId/locations/castle-writing-room/write"
            element={<WritingRoomWritePage />}
          />
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Let us write' }));
    await userEvent.type(screen.getByRole('textbox'), 'A secret story about the moon.');
    await userEvent.click(screen.getByRole('button', { name: 'Switch child' }));
    // The next child starts at the book's first page, with nothing typed.
    expect(await screen.findByRole('button', { name: 'Let us write' })).toBeInTheDocument();
    expect(screen.queryByDisplayValue('A secret story about the moon.')).toBeNull();
  });
});
