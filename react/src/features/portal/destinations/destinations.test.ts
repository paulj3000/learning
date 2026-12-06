import { describe, expect, it } from 'vitest';
import {
  DESTINATIONS,
  destinationExit,
  destinationForRegion,
  entryFor,
  getDestination,
  resolveDestination,
} from './destinations';
import { isSafeInAppPath, returnLabel, safeReturnPath } from './safePath';

const CHILD = 'child-a';
const OTHER = 'child-b';

describe('destination registry (LAI-NAV-04 contract)', () => {
  it('keys every destination by its own id and gates it on the server', () => {
    for (const [key, destination] of Object.entries(DESTINATIONS)) {
      expect(destination.id).toBe(key);
      expect(destination.gate).toBe('server');
      expect(destination.title.trim()).not.toBe('');
    }
  });

  it('names Welcome Harbor as the harbor page, with the 3D walk returning to it (D1)', () => {
    expect(resolveDestination({ childId: CHILD, destinationId: 'welcome-harbor', ageBand: 'EXPLORER', available: true })).toMatchObject({
      status: 'open',
      href: `/island/${CHILD}`,
    });
    const walk = DESTINATIONS['welcome-harbor-walk'];
    expect(walk.title).toBe('Welcome Harbor');
    expect(destinationExit(CHILD, walk)).toEqual({
      href: `/island/${CHILD}`,
      label: 'Back to Welcome Harbor',
    });
  });

  it('opens Pirate Builder Bay directly per band and never Treasure Cove (D-NAV-01-A, R2)', () => {
    const bay = resolveDestination({ childId: CHILD, destinationId: 'pirate-builder-bay', ageBand: 'PATHFINDER', available: true });
    expect(bay).toMatchObject({ status: 'open', href: `/island/${CHILD}/explore/pirate-builder-bay` });

    const sprout = resolveDestination({ childId: CHILD, destinationId: 'pirate-builder-bay', ageBand: 'SPROUT', available: true });
    if (sprout.status !== 'open') throw new Error('expected open');
    const [route, query] = sprout.href.split('?');
    expect(route).toBe(`/island/${CHILD}/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`);
    const back = new URLSearchParams(query).get('returnTo');
    expect(back).toBe(`/island/${CHILD}`);
    expect(safeReturnPath(CHILD, back)).toBe(back);

    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER', null] as const) {
      const entry = entryFor(DESTINATIONS['pirate-builder-bay'], band).to;
      expect(JSON.stringify(entry)).not.toContain('treasure-rush-cove');
    }
  });

  it('resolves a destination the child cannot open yet to locked, never a link (R5)', () => {
    const result = resolveDestination({ childId: CHILD, destinationId: 'treasure-cove', ageBand: 'EXPLORER', available: false });
    expect(result.status).toBe('locked');
    expect(result).not.toHaveProperty('href');
  });

  it('knows nothing about an unregistered or prototype id', () => {
    expect(getDestination('constructor')).toBeNull();
    expect(getDestination('__proto__')).toBeNull();
    expect(resolveDestination({ childId: CHILD, destinationId: 'nowhere', ageBand: null, available: true })).toEqual({ status: 'unknown' });
  });

  it('names the place every exit returns to, and only the harbor exit says harbor (D1-R)', () => {
    expect(destinationExit(CHILD, DESTINATIONS['crocodile-creek'])).toEqual({
      href: `/island/${CHILD}/explore/treasure-rush-cove`,
      label: 'Back to Treasure Cove',
    });
    expect(destinationExit(CHILD, DESTINATIONS['treasure-cove'])).toEqual({
      href: `/island/${CHILD}`,
      label: 'Back to Welcome Harbor',
    });
    expect(destinationExit(CHILD, DESTINATIONS['north-pole-village'])).toEqual({
      href: `/island/${CHILD}/realms/north-pole`,
      label: 'Back to North Pole',
    });
    for (const destination of Object.values(DESTINATIONS)) {
      const exit = destinationExit(CHILD, destination);
      expect(exit.label.toLowerCase().includes('harbor')).toBe(exit.href === `/island/${CHILD}`);
    }
  });

  it('starts the castle story for a Sprout, finishing with a walk inside the castle', () => {
    const sprout = resolveDestination({ childId: CHILD, destinationId: 'storykeeper-castle', ageBand: 'SPROUT', available: true });
    if (sprout.status !== 'open') throw new Error('expected open');
    const [route, query] = sprout.href.split('?');
    expect(route).toBe(`/island/${CHILD}/locations/storykeeper-castle/adventures/quills-picture-story`);
    const back = new URLSearchParams(query).get('returnTo');
    expect(back).toBe(`/island/${CHILD}/explore/storykeeper-castle`);
    expect(returnLabel(CHILD, back)).toBe('Walk inside the castle');
    expect(resolveDestination({ childId: CHILD, destinationId: 'storykeeper-castle', ageBand: 'EXPLORER', available: true })).toMatchObject({
      href: `/island/${CHILD}/explore/storykeeper-castle`,
    });
  });

  it('finds the destination of a 3D region', () => {
    expect(destinationForRegion('treasure-rush-cove')?.id).toBe('treasure-cove');
    expect(destinationForRegion('welcome-harbor')?.id).toBe('welcome-harbor-walk');
    expect(destinationForRegion('somewhere-else')).toBeNull();
  });
});

describe('safe in-app paths (shared with LAI 08)', () => {
  it.each(['/island/x', '/home', '/island/x/explore/y?returnTo=%2Fisland'])('accepts %s', (value) => {
    expect(isSafeInAppPath(value)).toBe(true);
  });

  it.each([
    ['empty', ''],
    ['relative', 'island/x'],
    ['protocol-relative', '//evil.example/x'],
    ['double slash later', '/island//x'],
    ['backslash', '/\\evil.example'],
    ['scheme', 'javascript:alert(1)'],
    ['https', 'https://evil.example/'],
    ['whitespace', '/island/ x'],
    ['tab', '/\t/evil.example'],
    ['newline', '/island\n'],
    ['not a string', 42],
  ])('rejects %s', (_label, value) => {
    expect(isSafeInAppPath(value)).toBe(false);
  });
});

describe('destination return paths (R4)', () => {
  it.each([
    ['the harbor', `/island/${CHILD}`, 'Back to Welcome Harbor'],
    ['the Realm Explorer', `/island/${CHILD}/realms`, 'Back to Realms'],
    ['a Realm', `/island/${CHILD}/realms/learning-adventure-island`, 'Back to Realms'],
    ['a registered Realm', `/island/${CHILD}/realms/north-pole`, 'Back to North Pole'],
    ['a registered 3D Area', `/island/${CHILD}/explore/treasure-rush-cove`, 'Back to Treasure Cove'],
    ['an unregistered 3D Area', `/island/${CHILD}/explore/some-area`, 'Back to exploring'],
    ['a Place page', `/island/${CHILD}/locations/pirate-builder-bay`, null],
  ])('accepts %s', (_label, value, label) => {
    expect(safeReturnPath(CHILD, value)).toBe(value);
    expect(returnLabel(CHILD, value)).toBe(label);
  });

  it.each([
    ['another child', `/island/${OTHER}`],
    ['another child Area', `/island/${OTHER}/explore/treasure-rush-cove`],
    ['an external site', 'https://example.com/island/child-a'],
    ['a protocol-relative URL', `//example.com/island/${CHILD}`],
    ['a query', `/island/${CHILD}/explore/treasure-rush-cove?x=1`],
    ['a fragment', `/island/${CHILD}#x`],
    ['a trailing slash', `/island/${CHILD}/`],
    ['another page', `/island/${CHILD}/log`],
    ['an Adventure page', `/island/${CHILD}/locations/pirate-builder-bay/adventures/x`],
    ['a parent page', '/home'],
    ['a malformed escape', '/island/%E0%A4%A/realms'],
    ['dot segments', `/island/${CHILD}/explore/../../home`],
    ['nothing', null],
  ])('ignores %s', (_label, value) => {
    expect(safeReturnPath(CHILD, value)).toBeNull();
    expect(returnLabel(CHILD, value)).toBeNull();
  });
});
