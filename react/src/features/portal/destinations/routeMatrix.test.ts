import { describe, expect, it } from 'vitest';
import {
  DESTINATIONS,
  destinationExit,
  destinationForRegion,
  resolveDestination,
  type PlayableDestination,
} from './destinations';
import { portalPath } from '../exit/adventureRoutes';
import { isSafeInAppPath } from './safePath';

/**
 * LAI-NAV-00 (#371) acceptance, in one place: the route matrix for every registered
 * destination and every age band. It adds no new rule; it is the table the owner asked for,
 * asserted, so a new destination or band entry that breaks any column fails here by name.
 *
 * Columns: opens at its own canonical route; never to another destination's scene or a Phaser
 * page; a locked answer carries no link; the exit stays in this child's app and names its place;
 * the entry never leaks another child's id.
 */

const CHILD = 'child-a';
const OTHER = 'child-b';
const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;
const ALL = Object.values(DESTINATIONS);

const rows = ALL.flatMap((destination) => BANDS.map((band) => [destination.id, band] as const));

function open(destination: PlayableDestination, band: (typeof BANDS)[number], child = CHILD) {
  const result = resolveDestination({
    childId: child,
    destinationId: destination.id,
    ageBand: band,
    available: true,
  });
  if (result.status !== 'open') throw new Error(`${destination.id} did not open`);
  return result;
}

describe('route matrix: every destination x every band (#371)', () => {
  it('has rows (the matrix is not silently empty)', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(14);
    expect(rows).toHaveLength(ALL.length * BANDS.length);
  });

  it.each(rows)('%s opens for %s at this child’s own in-app route', (id, band) => {
    const destination = DESTINATIONS[id];
    const { href } = open(destination, band);
    expect(isSafeInAppPath(href)).toBe(true);
    expect(href.startsWith(`/island/${CHILD}`)).toBe(true);
    expect(href).not.toContain(OTHER);
    expect(href).not.toMatch(/\/world(\/|$|\?)/);
  });

  it.each(rows)('%s for %s opens its own 3D scene, never another destination’s', (id, band) => {
    const destination = DESTINATIONS[id];
    const { entry, href } = open(destination, band);
    if (entry.to.kind === 'area') {
      expect(destinationForRegion(entry.to.regionId)?.id).toBe(id);
    }
    for (const other of ALL) {
      const region = other.scene?.regionId;
      if (!region || other.id === id) continue;
      // An exit's returnTo may name another place (the harbor), so test the path part only.
      const path = href.split('?')[0];
      expect(path.endsWith(`/explore/${region}`)).toBe(false);
    }
  });

  it.each(rows)('%s for %s: unavailable resolves to locked with no link', (id, band) => {
    const result = resolveDestination({
      childId: CHILD,
      destinationId: id,
      ageBand: band,
      available: false,
    });
    expect(result.status).toBe('locked');
    // No link of any kind: not an href, not an entry, nothing but the status, the registered
    // destination and a plain-words hint (which holds no path).
    expect(Object.keys(result).sort()).toEqual(['destination', 'hint', 'status']);
    if (result.status === 'locked') {
      expect(result).not.toHaveProperty('href');
      expect(result).not.toHaveProperty('entry');
      expect(result.hint ?? '').not.toMatch(/\/|https?:|href/i);
    }
  });

  it.each(rows)(
    '%s for %s: its exit is a safe route of this child that names a place',
    (id, band) => {
      const destination = DESTINATIONS[id];
      const exit = destinationExit(CHILD, destination);
      expect(isSafeInAppPath(exit.href)).toBe(true);
      expect(exit.href.startsWith(`/island/${CHILD}`)).toBe(true);
      expect(exit.label.trim().length).toBeGreaterThan(0);
      expect(exit.label).not.toMatch(/—/);
      // The band does not change where an exit goes: only the entry is banded.
      expect(destinationExit(CHILD, destination, null)).toEqual(exit);
      void band;
    },
  );

  it('gives no two destinations the same primary entry for the same band', () => {
    for (const band of BANDS) {
      const seen = new Map<string, string>();
      for (const destination of ALL) {
        const key = portalPath(CHILD, open(destination, band).entry.to);
        const previous = seen.get(key);
        // The harbor page and its 3D walk are two registered ways into the same home, by design.
        const pair = new Set([previous, destination.id]);
        const harborPair = pair.has('welcome-harbor') && pair.has('welcome-harbor-walk');
        if (previous && !harborPair) {
          throw new Error(`${previous} and ${destination.id} share ${key} for ${band}`);
        }
        seen.set(key, destination.id);
      }
    }
  });

  it('a different child gets that child’s own routes, nothing of the first', () => {
    for (const destination of ALL) {
      for (const band of BANDS) {
        const mine = open(destination, band, CHILD).href;
        const theirs = open(destination, band, OTHER).href;
        expect(theirs).not.toContain(CHILD);
        expect(theirs.replace(OTHER, CHILD)).toBe(mine);
      }
    }
  });
});
