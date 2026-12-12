/**
 * LAI-15 negative paths: a Realm, 3D region or Place the client does not know (not published yet,
 * retired, or a mistyped link). The page itself says calmly that it is not open; these tests pin
 * that its ways out still work: Welcome Harbor and Leave island, once each, inside this child's
 * island, and never a Realm or step-back exit that would point at something that does not exist.
 */
import { describe, expect, it } from 'vitest';
import { exitPlaceForPath, realmExitFor, standardExits } from './standardExits';
import { returnLabel } from './destinations';
import { safeReturnPath } from './safePath';

const C = 'child-1';
const ROOT = `/island/${C}`;

function exitsAt(pathname: string) {
  return standardExits({ childId: C, pathname }).map(({ kind, href }) => ({ kind, href }));
}

describe('unknown or unpublished destinations (LAI-15)', () => {
  it('an unknown Realm hub has no Realm exit, only Welcome Harbor and Leave island', () => {
    expect(realmExitFor(C, 'no-such-realm')).toBeNull();
    expect(exitsAt(`${ROOT}/worlds/no-such-realm`)).toEqual([
      { kind: 'harbor', href: ROOT },
      { kind: 'leave', href: `${ROOT}/realms` },
    ]);
  });

  it('an unknown 3D region is still a scene: the harbor exit opens the 3D harbor', () => {
    expect(exitPlaceForPath(C, `${ROOT}/explore/no-such-region`)).toEqual({
      inScene: true,
      realmSlug: null,
      previous: null,
    });
    expect(exitsAt(`${ROOT}/explore/no-such-region`)).toEqual([
      { kind: 'harbor', href: `${ROOT}/explore/welcome-harbor` },
      { kind: 'leave', href: `${ROOT}/realms` },
    ]);
  });

  it('an unknown Place, and an adventure inside one, offer no step back to it', () => {
    for (const path of [
      `${ROOT}/locations/no-such-place`,
      `${ROOT}/locations/no-such-place/adventures/no-such-adventure`,
    ]) {
      const exits = exitsAt(path);
      expect(exits.map((exit) => exit.kind)).toEqual(['harbor', 'leave']);
    }
  });

  it('a carried return to an unknown region is never trusted for its name', () => {
    const exits = standardExits({
      childId: C,
      pathname: `${ROOT}/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`,
      carriedReturn: `${ROOT}/explore/no-such-region`,
    });
    // The unknown scene has no registered name, so the step back is the adventure's own Place.
    expect(exits[0]).toEqual({
      kind: 'previous',
      label: 'Back to Pirate Builder Bay',
      href: `${ROOT}/locations/pirate-builder-bay`,
    });
  });

  it('a safe-shaped return to an unknown region keeps a neutral label; the page decides access', () => {
    const back = `${ROOT}/explore/no-such-region`;
    expect(safeReturnPath(C, back)).toBe(back);
    expect(returnLabel(C, back)).toBe('Back to exploring');
  });

  it('every exit of every unknown destination stays inside this child’s island, once each', () => {
    const paths = [
      `${ROOT}/worlds/no-such-realm`,
      `${ROOT}/explore/no-such-region`,
      `${ROOT}/locations/no-such-place`,
      `${ROOT}/locations/no-such-place/adventures/x`,
      `${ROOT}/realms/no-such-realm`,
      `${ROOT}/no-such-section/deeper`,
      `${ROOT}/explore/%E0%A4%A`,
    ];
    for (const path of paths) {
      const hrefs = standardExits({ childId: C, pathname: path })
        .map((exit) => exit.href)
        .filter((href): href is string => href !== null);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      for (const href of hrefs) expect(href === ROOT || href.startsWith(`${ROOT}/`)).toBe(true);
      // A way home is always offered; "Leave island" too, except on the Realms pages themselves.
      expect(hrefs.some((href) => href === ROOT || href === `${ROOT}/explore/welcome-harbor`)).toBe(
        true,
      );
      if (!path.startsWith(`${ROOT}/realms`)) expect(hrefs).toContain(`${ROOT}/realms`);
    }
  });
});
