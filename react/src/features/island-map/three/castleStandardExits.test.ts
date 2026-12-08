import { describe, expect, it } from 'vitest';
import { standardExits } from '../../portal/destinations/standardExits';
import { STORYKEEPER_CASTLE_INTERACTIONS } from '../worldObjects';
import { threeNavigationHref } from './runtime/navigationTarget';

/**
 * D-NAV-16 for Storykeeper Castle, the Writing Room and Wonderwild Forest (LAI-NAV-02). These
 * pin what each place must offer, not an exact list: the shared contract (LAI 04) may add exits.
 */
const C = 'child-1';
const path = (rest: string) => `/island/${C}/${rest}`;
const exitsAt = (pathname: string) => standardExits({ childId: C, pathname });
const kinds = (pathname: string) => exitsAt(pathname).map((exit) => exit.kind);
const hrefOf = (pathname: string, kind: string) =>
  exitsAt(pathname).find((exit) => exit.kind === kind)?.href;

describe('castle and forest standard exits (D-NAV-16)', () => {
  it.each(['explore/storykeeper-castle', 'explore/wonderwild-forest'])(
    '%s: the 3D harbor and Leave island, no step back and no home-realm exit (16a)',
    (rest) => {
      expect(kinds(path(rest))).toEqual(expect.arrayContaining(['harbor', 'leave']));
      expect(kinds(path(rest))).not.toContain('previous');
      expect(kinds(path(rest))).not.toContain('realm');
      // 16b option A: from a 3D scene, the 3D harbor, never the Welcome Harbor page.
      expect(hrefOf(path(rest), 'harbor')).toBe(path('explore/welcome-harbor'));
    },
  );

  it('the 3D Writing Room steps back to Storykeeper Castle', () => {
    const exits = exitsAt(path('explore/castle-writing-room'));
    expect(exits[0]).toMatchObject({
      kind: 'previous',
      label: 'Back to Storykeeper Castle',
      href: path('explore/storykeeper-castle'),
    });
    expect(exits.map((exit) => exit.kind)).toEqual(expect.arrayContaining(['harbor', 'leave']));
  });

  it('the writing page steps back to the 3D Writing Room, and its harbor is the harbor page', () => {
    const write = path('locations/castle-writing-room/write');
    expect(exitsAt(write)[0]).toMatchObject({
      kind: 'previous',
      label: 'Back to the Writing Room',
      href: path('explore/castle-writing-room'),
    });
    expect(hrefOf(write, 'harbor')).toBe(`/island/${C}`);
  });

  it('no place shows two exits to one target', () => {
    for (const rest of [
      'explore/storykeeper-castle',
      'explore/castle-writing-room',
      'explore/wonderwild-forest',
      'locations/castle-writing-room/write',
    ]) {
      const hrefs = exitsAt(path(rest))
        .map((exit) => exit.href)
        .filter((href): href is string => href !== null);
      expect(new Set(hrefs).size, rest).toBe(hrefs.length);
    }
  });
});

describe('the castle door to the harbor (owner door rule, 2026-12-08)', () => {
  it('stays in the castle and goes where "Back to Welcome Harbor" goes', () => {
    const door = STORYKEEPER_CASTLE_INTERACTIONS.find((i) => i.id === 'castle-harbor-exit');
    expect(door?.action).toEqual({ kind: 'NAVIGATE', to: 'world' });
    const to = door?.action.kind === 'NAVIGATE' ? door.action.to : '';
    expect(threeNavigationHref(C, to)).toBe(hrefOf(path('explore/storykeeper-castle'), 'harbor'));
  });
});
