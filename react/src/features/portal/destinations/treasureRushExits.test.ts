import { describe, expect, it } from 'vitest';
import { PIRATE_BUILDER_BAY_MANIFEST } from '../../island-map/three/runtime/manifests/pirateBuilderBay';
import { sceneExit } from '../../island-map/three/runtime/ThreeLocationWorldView';
import { threeNavigationHref } from '../../island-map/three/runtime/navigationTarget';
import { CREATURE_CARE_COVE_ADVENTURES } from '../../adventures/content/creatureCareCoveAdventures';
import { standardExits } from './standardExits';

/*
  LAI-NAV-16 (owner decisions D-NAV-16, 16a, 16b option A, BAY-FALLBACK), LAI 01's destinations:
  Pirate Builder Bay (with Three Planks for the Bridge), Treasure Cove, Crocodile Creek, Pirate's
  Leap and Creature Care Cove. Each shows exactly its expected exits, by the shared resolver, with
  no two exits to one place and none to the page the child is on. LAI 04's own tests cover the
  resolver in general; these pin the exits a child sees in these places.
*/

const C = 'child-1';
const HARBOR_3D = `/island/${C}/explore/welcome-harbor`;
const HARBOR_PAGE = `/island/${C}`;
const LEAVE = `/island/${C}/realms`;
const BAY_3D = `/island/${C}/explore/pirate-builder-bay`;
const COVE_3D = `/island/${C}/explore/treasure-rush-cove`;
const CREEK_3D = `/island/${C}/explore/crocodile-creek`;
const BAY_PAGE = `/island/${C}/locations/pirate-builder-bay`;

/** The Adventures the cove's signpost and the bay launch (`treasure_rush_seed.BRIDGE_ADVENTURES`). */
const BRIDGE_ADVENTURES = [
  'three-planks-for-the-bridge',
  'repair-the-moonlight-bridge',
  'the-tide-gate-calculation',
];

function exitsAt(pathname: string, carriedReturn: string | null = null) {
  const exits = standardExits({ childId: C, pathname, carriedReturn });
  // Shared rules, checked on every page here: one exit per place, none to this page.
  const hrefs = exits.map((exit) => exit.href);
  expect(new Set(hrefs).size, pathname).toBe(hrefs.length);
  expect(hrefs, pathname).not.toContain(pathname);
  return exits.map((exit) => [exit.label, exit.href]);
}

describe('LAI 01 destinations show the standard exits (D-NAV-16)', () => {
  it("the 3D bay, the cove and Pirate's Leap inside it: the 3D harbor and Leave island only", () => {
    // Pirate's Leap is a course inside the cove's scene, so it has the cove's exits.
    for (const scene of [BAY_3D, COVE_3D]) {
      expect(exitsAt(scene)).toEqual([
        ['Back to Welcome Harbor', HARBOR_3D],
        ['Leave island', LEAVE],
      ]);
    }
  });

  it('Crocodile Creek steps back to Treasure Cove, then the 3D harbor and Leave island', () => {
    expect(exitsAt(CREEK_3D)).toEqual([
      ['Back to Treasure Cove', COVE_3D],
      ['Back to Welcome Harbor', HARBOR_3D],
      ['Leave island', LEAVE],
    ]);
  });

  it('a bridge adventure steps back to the 3D scene it was launched from: the bay or the cove', () => {
    for (const slug of BRIDGE_ADVENTURES) {
      const adventure = `${BAY_PAGE}/adventures/${slug}`;
      expect(exitsAt(adventure, BAY_3D)[0], slug).toEqual(['Back to Pirate Builder Bay', BAY_3D]);
      expect(exitsAt(adventure, COVE_3D)).toEqual([
        ['Back to Treasure Cove', COVE_3D],
        ['Back to Welcome Harbor', HARBOR_PAGE],
        ['Leave island', LEAVE],
      ]);
    }
  });

  it("a Sprout's Three Planks chosen from a card steps back to the bay's Place, not the card's page", () => {
    const adventure = `${BAY_PAGE}/adventures/three-planks-for-the-bridge`;
    for (const origin of [LEAVE, `${LEAVE}/learning-adventure-island`, HARBOR_PAGE]) {
      expect(exitsAt(adventure, origin)).toEqual([
        ['Back to Pirate Builder Bay', BAY_PAGE],
        ['Back to Welcome Harbor', HARBOR_PAGE],
        ['Leave island', LEAVE],
      ]);
    }
  });

  it('Creature Care Cove: its Places and Adventures add "Back to Creature Care Cove", its hub', () => {
    const hub = `/island/${C}/worlds/creature-care-cove`;
    // The hub itself has no exit to itself (owner rule, 2026-12-08: derived from the Realm's hub).
    expect(exitsAt(hub)).toEqual([
      ['Back to Welcome Harbor', HARBOR_PAGE],
      ['Leave island', LEAVE],
    ]);
    for (const place of ['cove-care-beach', 'lantern-tide-pools']) {
      expect(exitsAt(`/island/${C}/locations/${place}`), place).toEqual([
        ['Back to Creature Care Cove', hub],
        ['Back to Welcome Harbor', HARBOR_PAGE],
        ['Leave island', LEAVE],
      ]);
    }
    for (const adventure of CREATURE_CARE_COVE_ADVENTURES) {
      const place = `/island/${C}/locations/${adventure.locationSlug}`;
      expect(exitsAt(`${place}/adventures/${adventure.slug}`), adventure.slug).toEqual([
        ['Back to the Care Beach', place],
        ['Back to Creature Care Cove', hub],
        ['Back to Welcome Harbor', HARBOR_PAGE],
        ['Leave island', LEAVE],
      ]);
    }
  });
});

describe('the 3D bay keeps one harbor control and its accessible alternative', () => {
  it('its walkable path to the harbor leads where "Back to Welcome Harbor" does (door rule)', () => {
    const path = PIRATE_BUILDER_BAY_MANIFEST.interactions.find((i) => i.id === 'bay-harbor-exit');
    expect(path?.action).toEqual({ kind: 'NAVIGATE', to: 'world' });
    expect(threeNavigationHref(C, 'world')).toBe(HARBOR_3D);
  });

  it('keeps "Prefer not to walk in 3D?" (owner BAY-FALLBACK), which no standard exit repeats', () => {
    expect(sceneExit(C, PIRATE_BUILDER_BAY_MANIFEST)).toEqual({
      href: BAY_PAGE,
      label: 'Prefer not to walk in 3D? Use the location page instead',
    });
  });
});
