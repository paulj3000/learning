import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from './destinations';
import type { PlayableDestination } from './destinations';
import {
  EXIT_POLICY,
  realmExitFor,
  STANDARD_EXIT_ORDER,
  exitPlaceForPath,
  standardExits,
  type StandardExit,
} from './standardExits';

const C = 'child-1';
const HARBOR = `/island/${C}`;
const HARBOR_3D = `/island/${C}/explore/welcome-harbor`;
const REALMS = `/island/${C}/realms`;
const HOME_REALM = `/island/${C}/realms/learning-adventure-island`;
const portalPathFor = (child: string, regionId: string) => `/island/${child}/explore/${regionId}`;

function exitsAt(pathname: string, carriedReturn: string | null = null): StandardExit[] {
  return standardExits({ childId: C, pathname, carriedReturn });
}

function summary(pathname: string, carriedReturn: string | null = null) {
  return exitsAt(pathname, carriedReturn).map((exit) => [exit.kind, exit.label, exit.href]);
}

describe('standardExits (D-NAV-16)', () => {
  it('D-NAV-16a: a home-realm destination shows no realm exit, only the harbor and Leave island', () => {
    for (const region of [
      'firepeak-volcano',
      'storykeeper-castle',
      'wonderwild-forest',
      'pirate-builder-bay',
      'treasure-rush-cove',
    ]) {
      expect(summary(`/island/${C}/explore/${region}`)).toEqual([
        ['harbor', 'Back to Welcome Harbor', HARBOR_3D],
        ['leave', 'Leave island', REALMS],
      ]);
    }
    for (const page of [`/island/${C}/locations/pirate-builder-bay`, HARBOR, HOME_REALM]) {
      expect(exitsAt(page).map((exit) => exit.kind)).not.toContain('realm');
    }
  });

  it('North Pole hub: in its main destination there is no "Back to North Pole"', () => {
    expect(summary(`/island/${C}/explore/north-pole-village`)).toEqual([
      ['harbor', 'Back to Welcome Harbor', HARBOR_3D],
      ['leave', 'Leave island', REALMS],
    ]);
  });

  it('North Pole child: any place inside the Realm gets "Back to North Pole" to the village', () => {
    expect(realmExitFor(C, 'north-pole')).toEqual({
      kind: 'realm',
      label: 'Back to North Pole',
      href: `/island/${C}/explore/north-pole-village`,
    });
  });

  it('North Pole child: an adventure inside the Realm has one way back to its hub', () => {
    const village = `/island/${C}/explore/north-pole-village`;
    const exits = exitsAt(`/island/${C}/locations/north-pole-village/adventures/sleigh-count`);
    // The step back and "Back to North Pole" lead to the same hub, so they are one control.
    expect(exits.filter((exit) => exit.href === village)).toHaveLength(1);
    expect(exits.map((exit) => exit.kind)).toEqual(['previous', 'harbor', 'leave']);
  });

  it('Creature Care Cove: its Places lead back to its hub; the hub shows none', () => {
    expect(exitsAt(`/island/${C}/locations/cove-care-beach`)[0]).toEqual({
      kind: 'realm',
      label: 'Back to Creature Care Cove',
      href: `/island/${C}/worlds/creature-care-cove`,
    });
    // On the hub itself there is no exit to it.
    expect(exitsAt(`/island/${C}/worlds/creature-care-cove`).map((e) => e.kind)).toEqual([
      'harbor',
      'leave',
    ]);
  });

  it('a step back within the adventure comes first: Writing Room, creek, Heart', () => {
    expect(exitsAt(`/island/${C}/explore/castle-writing-room`)[0]).toEqual({
      kind: 'previous',
      label: 'Back to Storykeeper Castle',
      href: `/island/${C}/explore/storykeeper-castle`,
    });
    expect(exitsAt(`/island/${C}/explore/crocodile-creek`)[0]).toEqual({
      kind: 'previous',
      label: 'Back to Treasure Cove',
      href: `/island/${C}/explore/treasure-rush-cove`,
    });
    expect(exitsAt(`/island/${C}/explore/firepeak-heart`)[0]).toEqual({
      kind: 'previous',
      label: 'Back to Firepeak Volcano',
      href: `/island/${C}/explore/firepeak-volcano`,
    });
  });

  it('a scene whose registered return is the harbor has no separate step back', () => {
    for (const region of ['wonderwild-forest', 'storykeeper-castle', 'treasure-rush-cove']) {
      expect(exitsAt(`/island/${C}/explore/${region}`).map((exit) => exit.kind)).toEqual([
        'harbor',
        'leave',
      ]);
    }
  });

  it('an adventure steps back to the scene it was launched from, else to its Place', () => {
    const bay = `/island/${C}/explore/pirate-builder-bay`;
    const adventure = `/island/${C}/locations/pirate-builder-bay/adventures/fix-the-bridge`;
    expect(exitsAt(adventure, bay)[0]).toEqual({
      kind: 'previous',
      label: 'Back to Pirate Builder Bay',
      href: bay,
    });
    const chapter = `/island/${C}/locations/dragons-sanctuary/adventures/dragon-chapter-1`;
    expect(exitsAt(chapter)[0]).toMatchObject({
      kind: 'previous',
      href: `/island/${C}/locations/dragons-sanctuary`,
    });
  });

  it('an outside origin is never an exit of its own (Q-16c)', () => {
    const adventure = `/island/${C}/locations/pirate-builder-bay/adventures/three-planks`;
    for (const origin of [HARBOR, REALMS, HOME_REALM]) {
      const exits = exitsAt(adventure, origin);
      expect(exits.map((exit) => exit.kind)).toEqual(['previous', 'harbor', 'leave']);
      expect(exits[0]?.href).toBe(`/island/${C}/locations/pirate-builder-bay`);
    }
  });

  it('a writing activity inside a Place steps back to its 3D room', () => {
    expect(exitsAt(`/island/${C}/locations/castle-writing-room/write`)[0]).toEqual({
      kind: 'previous',
      label: 'Back to the Writing Room',
      href: `/island/${C}/explore/castle-writing-room`,
    });
  });

  it('the Welcome Harbor page shows no exit to itself; the Realms pages offer no "Leave island"', () => {
    expect(exitsAt(HARBOR).map((exit) => exit.kind)).toEqual(['leave']);
    expect(exitsAt(`${HARBOR}/`).map((exit) => exit.kind)).toEqual(['leave']);
    expect(exitsAt(REALMS).map((exit) => exit.kind)).toEqual(['harbor']);
    expect(exitsAt(HOME_REALM).map((exit) => exit.kind)).toEqual(['harbor']);
    expect(exitsAt(`/island/${C}/realms/north-pole`).map((exit) => exit.kind)).toEqual(['harbor']);
  });

  it('an overlay replaces the step back with its own, which closes rather than navigates', () => {
    const exits = standardExits({
      childId: C,
      pathname: `/island/${C}/explore/storykeeper-castle`,
      overlay: { label: 'Back to Storykeeper Castle' },
    });
    expect(exits[0]).toEqual({ kind: 'previous', label: 'Back to Storykeeper Castle', href: null });
  });

  it('every registered destination, and any future one, gets Welcome Harbor and Leave island, once each, in order', () => {
    for (const destination of Object.values(DESTINATIONS)) {
      if (!destination.scene || destination.scene.regionId === 'welcome-harbor') continue;
      const exits = exitsAt(portalPathFor(C, destination.scene.regionId));
      const kinds = exits.map((exit) => exit.kind);
      expect(kinds).toContain('harbor');
      expect(kinds).toContain('leave');
      const hrefs = exits.map((exit) => exit.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(kinds).toEqual(STANDARD_EXIT_ORDER.filter((kind) => kinds.includes(kind)));
      for (const exit of exits)
        expect(exit.href).not.toBe(portalPathFor(C, destination.scene.regionId));
    }
    // An unregistered 3D Area still gets the island-wide exits.
    expect(exitsAt(`/island/${C}/explore/a-realm-added-next-year`).map((e) => e.kind)).toEqual([
      'harbor',
      'leave',
    ]);
  });

  it('pages outside any Realm (journal, treasures, library) get Welcome Harbor and Leave island', () => {
    for (const page of ['quests', 'log', 'library', 'travel']) {
      expect(exitsAt(`/island/${C}/${page}`).map((exit) => exit.kind)).toEqual(['harbor', 'leave']);
    }
  });

  it('D-NAV-16b: from a 3D scene the harbor exit is the 3D harbor; from a page, the harbor page', () => {
    for (const region of ['firepeak-volcano', 'north-pole-village', 'storykeeper-castle']) {
      const harbor = exitsAt(`/island/${C}/explore/${region}`).find((e) => e.kind === 'harbor');
      expect(harbor?.href).toBe(HARBOR_3D);
    }
    for (const page of [
      `/island/${C}/locations/pirate-builder-bay`,
      `/island/${C}/locations/pirate-builder-bay/adventures/fix-the-bridge`,
      `/island/${C}/quests`,
      REALMS,
      HOME_REALM,
    ]) {
      expect(exitsAt(page).find((e) => e.kind === 'harbor')?.href).toBe(HARBOR);
    }
    // Every harbor exit uses the same words.
    const labels = new Set(
      [`/island/${C}/explore/firepeak-volcano`, `/island/${C}/quests`].map(
        (page) => exitsAt(page).find((e) => e.kind === 'harbor')?.label,
      ),
    );
    expect([...labels]).toEqual(['Back to Welcome Harbor']);
  });

  it('inside the 3D harbor there is no exit to itself', () => {
    expect(exitsAt(HARBOR_3D).map((e) => e.kind)).not.toContain('harbor');
  });

  it('every Realm has at most one hub, and only a non-home Realm with a hub gets a realm exit', () => {
    const realms = new Set(Object.values(DESTINATIONS).map((d) => d.realmSlug));
    for (const realm of realms) {
      const hubs = Object.values(DESTINATIONS).filter((d) => d.realmSlug === realm && d.realmHub);
      expect(hubs.length, realm).toBeLessThanOrEqual(1);
    }
    expect(realmExitFor(C, 'learning-adventure-island')).toBeNull();
  });

  it('a future Realm inherits hub and child exits from its registry rows alone', () => {
    const base = {
      realmSlug: 'moon-base',
      gate: 'server' as const,
      returnTo: { to: { kind: 'island-explorer' as const }, title: 'Welcome Harbor' },
    };
    const future = [
      {
        ...base,
        id: 'moon-base-dome',
        title: 'Moon Base',
        realmHub: true as const,
        entries: { default: { to: { kind: 'area' as const, regionId: 'moon-base-dome' } } },
        scene: { regionId: 'moon-base-dome', spawnId: null },
      },
      {
        ...base,
        id: 'moon-crater',
        title: 'The Crater',
        entries: { default: { to: { kind: 'area' as const, regionId: 'moon-crater' } } },
        scene: { regionId: 'moon-crater', spawnId: null },
      },
    ] as unknown as PlayableDestination[];
    expect(realmExitFor(C, 'moon-base', future)).toEqual({
      kind: 'realm',
      label: 'Back to Moon Base',
      href: `/island/${C}/explore/moon-base-dome`,
    });
  });

  it('the owner policy is data: each harbor target is one setting', () => {
    expect(EXIT_POLICY.harbor).toEqual({
      fromScene: { kind: 'area', regionId: 'welcome-harbor' },
      fromPage: { kind: 'island-explorer' },
    });
  });
});

describe('standardExits safety (LAI 08)', () => {
  const adventure = `/island/${C}/locations/pirate-builder-bay/adventures/fix-the-bridge`;
  const place = `/island/${C}/locations/pirate-builder-bay`;

  it.each([
    ['another child', '/island/other-child/explore/pirate-builder-bay'],
    ['off-site', 'https://evil.example/island/child-1/explore/pirate-builder-bay'],
    ['protocol-relative', '//evil.example/x'],
    ['backslash', '/\\evil.example'],
    ['encoded dots', `/island/${C}/explore/%2e%2e`],
    ['dot segments', `/island/${C}/explore/../../other-child`],
    ['a query', `/island/${C}/explore/pirate-builder-bay?x=1`],
    ['a fragment', `/island/${C}/explore/pirate-builder-bay#x`],
    ['a script URL', 'javascript:alert(1)'],
  ])('a carried return to %s falls back to the Place, never followed', (_name, carried) => {
    const exits = exitsAt(adventure, carried);
    expect(exits[0]).toMatchObject({ kind: 'previous', href: place });
    for (const exit of exits) {
      expect(exit.href === null || exit.href.startsWith(`/island/${C}`)).toBe(true);
    }
  });

  it('a valid own scene is kept', () => {
    const bay = `/island/${C}/explore/pirate-builder-bay`;
    expect(exitsAt(adventure, bay)[0]?.href).toBe(bay);
  });

  it('encodes the child id, so a crafted id cannot point at another child', () => {
    const crafted = 'a/../other';
    const exits = standardExits({
      childId: crafted,
      pathname: `/island/${encodeURIComponent(crafted)}/explore/firepeak-volcano`,
    });
    for (const exit of exits) {
      expect(exit.href?.startsWith(`/island/${encodeURIComponent(crafted)}`)).toBe(true);
    }
  });

  it('a path of another child yields no Realm and no step back', () => {
    expect(exitPlaceForPath(C, '/island/other-child/explore/firepeak-volcano')).toEqual({
      inScene: false,
      realmSlug: null,
      previous: null,
    });
  });

  it('the exit modules never build an /island/ path by hand', () => {
    for (const file of [
      './standardExits.ts',
      './harborTarget.ts',
      '../exit/StandardExitControls.tsx',
      '../exit/IslandExitContext.tsx',
      '../../island-map/three/runtime/navigationTarget.ts',
    ]) {
      const source = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');
      expect(source, file).not.toMatch(/`\/island\/\$\{/);
    }
    // The 3D view's exit code (sceneExit and the not-found and locked links).
    const view = readFileSync(
      fileURLToPath(
        new URL('../../island-map/three/runtime/ThreeLocationWorldView.tsx', import.meta.url),
      ),
      'utf8',
    );
    const exitSection = view.slice(view.indexOf('export function sceneExit'));
    expect(exitSection.slice(0, exitSection.indexOf('\n}\n'))).not.toMatch(/`\/island\/\$\{/);
    expect(view).not.toMatch(/to=\{`\/island\/\$\{childId\}`\}/);
  });
});
