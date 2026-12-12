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

  it("keeps a Sprout's own entry for the bay and the castle: the adventure, never the Place page", () => {
    // D-NAV-01-A and the castle row: a Sprout starts the band's adventure directly.
    expect(parse(goThereHref(harborPath('moonlight-bridge-crossing'), 'SPROUT')).path).toBe(
      `/island/${CHILD}/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`,
    );
    expect(parse(goThereHref(harborPath('castle-entrance'), 'SPROUT')).path).toBe(
      `/island/${CHILD}/locations/storykeeper-castle/adventures/quills-picture-story`,
    );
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

describe('a prerequisite the interaction did not prove still fails closed (LAI-15)', () => {
  function path(to: string, requirements: WorldInteraction['requirements']): string {
    return parse(
      goThereHref(
        {
          id: 'path',
          type: 'LOCATION',
          trigger: 'APPROACH',
          title: 'A path',
          targetId: 'path',
          requirements,
          action: { kind: 'NAVIGATE', to },
        },
        'PATHFINDER',
      ),
    ).path;
  }

  it('does not open the Sanctuary from a path that never required its key', () => {
    // The Sanctuary needs DRAGON_OF_EMBER_MOUNTAIN_COMPLETE; this path only proved another key.
    const href = path('locations/dragons-sanctuary', [
      { type: 'WORLD_CHANGE_PRESENT', changeKey: 'BRIDGE_REPAIRED' },
    ]);
    expect(href).not.toBe(`/island/${CHILD}/explore/dragons-sanctuary`);
  });

  it('does not treat an absent key or no requirement as proof', () => {
    expect(
      path('locations/fossil-ridge-camp', [
        { type: 'WORLD_CHANGE_ABSENT', changeKey: 'DINOSAUR_EXPEDITION_COMPLETE' },
      ]),
    ).not.toBe(`/island/${CHILD}/explore/fossil-ridge-camp`);
    expect(path('locations/firepeak-heart', undefined)).not.toBe(
      `/island/${CHILD}/explore/firepeak-heart`,
    );
  });
});
