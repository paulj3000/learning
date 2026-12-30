import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { WorldActionPanel } from './WorldActionPanel';
import { WELCOME_HARBOR_INTERACTIONS, type WorldInteraction } from '../../worldObjects';
import type { AgeBandValue } from '../../../child-profile/constants';

/**
 * LAI-15: a path out of the 3D Welcome Harbor never drops the child onto a 2D Place page when the
 * Place has a 3D scene (the approved "no 2D hop between 3D destinations" rule). The harbor's
 * walk-ins are rendered through the real panel with the real interaction table, so a change to
 * either one is caught here.
 */
const CHILD = 'child-1';
const HARBOR_SCENE = `/island/${CHILD}/explore/welcome-harbor`;
const BANDS: AgeBandValue[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];

function harborPath(id: string): WorldInteraction {
  const interaction = WELCOME_HARBOR_INTERACTIONS.find((candidate) => candidate.id === id);
  if (!interaction) throw new Error(`no harbor interaction ${id}`);
  return interaction;
}

function goThereHref(interaction: WorldInteraction, ageBand: AgeBandValue): string {
  const view = render(
    <MemoryRouter>
      <WorldActionPanel
        childId={CHILD}
        ageBand={ageBand}
        interaction={interaction}
        onDismiss={vi.fn()}
        onDiscovered={vi.fn()}
        regionId="welcome-harbor"
      />
    </MemoryRouter>,
  );
  const href = screen.getByRole('link', { name: 'Go there' }).getAttribute('href') ?? '';
  view.unmount();
  return href;
}

/** The path part of an href, and its carried `returnTo`. */
function parse(href: string): { path: string; returnTo: string | null } {
  const url = new URL(href, 'http://app.test');
  return { path: url.pathname, returnTo: url.searchParams.get('returnTo') };
}

const SCENE_PATHS: Array<[interactionId: string, regionId: string]> = [
  ['moonlight-bridge-crossing', 'pirate-builder-bay'],
  ['forest-entrance', 'wonderwild-forest'],
  ['castle-entrance', 'storykeeper-castle'],
  ['mountain-path', 'dragons-sanctuary'],
  ['fossil-ridge-path', 'fossil-ridge-camp'],
];

describe('3D Welcome Harbor paths open 3D scenes, not 2D Place pages (LAI-15)', () => {
  it.each(SCENE_PATHS)(
    '%s opens explore/%s for a Pathfinder and an Explorer, coming back to the harbor walk',
    (interactionId, regionId) => {
      for (const band of ['PATHFINDER', 'EXPLORER'] as const) {
        const { path, returnTo } = parse(goThereHref(harborPath(interactionId), band));
        expect(path, band).toBe(`/island/${CHILD}/explore/${regionId}`);
        expect(returnTo, band).toBe(HARBOR_SCENE);
      }
    },
  );

  it('opens the Sanctuary and the camp in 3D for a Sprout too (owner decisions, no band entry)', () => {
    for (const id of ['mountain-path', 'fossil-ridge-path', 'forest-entrance']) {
      expect(parse(goThereHref(harborPath(id), 'SPROUT')).path, id).toMatch(
        new RegExp(`^/island/${CHILD}/explore/`),
      );
    }
  });

  it("keeps a Sprout's own entry for the bay: the adventure, never the Place page", () => {
    // D-NAV-01-A: a Sprout starts the bay's adventure directly.
    expect(parse(goThereHref(harborPath('moonlight-bridge-crossing'), 'SPROUT')).path).toBe(
      `/island/${CHILD}/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`,
    );
  });

  it('opens the 3D castle from the harbor path for every band (LAI-NAV-02d)', () => {
    for (const band of BANDS) {
      expect(parse(goThereHref(harborPath('castle-entrance'), band)).path, band).toBe(
        `/island/${CHILD}/explore/storykeeper-castle`,
      );
    }
  });

  it('never lands a harbor path with a 3D scene on its bare 2D Place page, in any band', () => {
    const hops: string[] = [];
    for (const [interactionId, regionId] of SCENE_PATHS) {
      for (const band of BANDS) {
        const { path } = parse(goThereHref(harborPath(interactionId), band));
        if (path === `/island/${CHILD}/locations/${regionId}`)
          hops.push(`${band} ${interactionId}`);
      }
    }
    expect(hops, 'harbor paths that hop to a 2D Place page').toEqual([]);
  });
});

/**
 * Before NAV-ENGINE-02c (#359) this file also asserted that the panel refused an unproven
 * prerequisite on the client. 02c moved access to the server (`GET /api/v1/children/{id}/destinations/`
 * read at scene entry, fail closed); those cases are covered by the world graph and
 * destinationsV1NegativePaths tests, so the panel is only checked for not inventing a scene.
 */
describe('a path to a Place with no 3D scene never invents one (LAI-15)', () => {
  it('does not build an explore link for an unknown Place', () => {
    const href = parse(
      goThereHref(
        {
          id: 'path',
          type: 'LOCATION',
          trigger: 'APPROACH',
          title: 'A path',
          targetId: 'path',
          action: { kind: 'NAVIGATE', to: 'locations/no-such-place' },
        },
        'PATHFINDER',
      ),
    ).path;
    expect(href).not.toBe(`/island/${CHILD}/explore/no-such-place`);
  });
});
