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

describe('PlaceCard "Continue in" with a registry entry (LAI-NAV-03, LAI 04)', () => {
  const withEntry = (place: RealmPlace, href: string) =>
    render(
      <MemoryRouter>
        <PlaceCard
          place={place}
          realmTitle="Learning Adventure Island"
          entry={{ status: 'open', href, label: `Visit ${place.title}` }}
        />
      </MemoryRouter>,
    );

  it('says "Continue in" when the entry is the Area with the open session', () => {
    withEntry(
      {
        ...base,
        area: {
          title: 'Heart of Firepeak',
          href: '/island/c/explore/firepeak-heart',
          inProgress: true,
        },
      },
      '/island/c/explore/firepeak-heart?returnTo=%2Fisland%2Fc%2Frealms',
    );
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      '▶️Continue in Heart of Firepeak',
    ]);
  });

  it("keeps the entry's own label when it is another destination (a Sprout's bay adventure)", () => {
    withEntry(
      {
        ...base,
        slug: 'pirate-builder-bay',
        title: 'Pirate Builder Bay',
        area: {
          title: 'Treasure Cove',
          href: '/island/c/explore/treasure-rush-cove',
          inProgress: true,
        },
      },
      '/island/c/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge',
    );
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      '🧭Visit Pirate Builder Bay',
    ]);
  });
});
