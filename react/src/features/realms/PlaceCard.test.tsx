import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PlaceCard } from './PlaceCard';
import type { RealmPlace } from './realmCatalog';

const base: RealmPlace = {
  slug: 'firepeak-heart',
  title: 'Heart of Firepeak',
  tagline: '',
  description: '',
  skills: [],
  subjectAreas: [],
  thumbnailAssetId: null,
  adventureCount: 0,
  explored: true,
  questCount: 1,
  questsCompleted: 0,
  completed: false,
  href: null,
  area: { title: 'Firepeak Heart', href: '/play/x', inProgress: false },
};

const show = (place: RealmPlace) =>
  render(
    <MemoryRouter>
      <PlaceCard place={place} realmTitle="Firepeak" />
    </MemoryRouter>,
  );

describe('PlaceCard quest-based places', () => {
  it('counts offered quests as adventures', () => {
    show(base);
    expect(screen.getByText('1 adventure')).toBeInTheDocument();
  });
  it('shows Completed and still links in for replay', () => {
    show({ ...base, questsCompleted: 1, completed: true });
    expect(screen.getByText(/Completed/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Visit Firepeak Heart again/ })).toHaveAttribute(
      'href',
      '/play/x',
    );
  });
});

describe('PlaceCard direct entry (LAI-NAV-01)', () => {
  const place: RealmPlace = { ...base, area: null, href: '/island/c1/locations/firepeak-heart' };
  const showWith = (entry: Parameters<typeof PlaceCard>[0]['entry']) =>
    render(
      <MemoryRouter>
        <PlaceCard place={place} realmTitle="Firepeak" entry={entry} />
      </MemoryRouter>,
    );

  it('makes an open entry the primary link and keeps the Place page as a quiet fallback', () => {
    showWith({ status: 'open', href: '/island/c1/explore/firepeak-heart', label: 'Visit it' });
    expect(screen.getByRole('link', { name: /Visit it/ })).toHaveAttribute(
      'href',
      '/island/c1/explore/firepeak-heart',
    );
    expect(screen.getByRole('link', { name: /More ways to play here/ })).toBeInTheDocument();
  });

  it('shows a locked entry as a calm note with no link around it (R5)', () => {
    showWith({ status: 'locked', hint: 'Wake the volcano first.' });
    expect(screen.getByText('Wake the volcano first.')).toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  it('has calm default words when the registry gives no hint', () => {
    showWith({ status: 'locked', hint: null });
    expect(
      screen.getByText('This place is not open yet. Keep exploring to find the way in.'),
    ).toBeInTheDocument();
  });
});
