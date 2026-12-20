import { describe, expect, it } from 'vitest';
import {
  DESTINATIONS,
  destinationExit,
  destinationHref,
  destinationForRegion,
  entryFor,
  getDestination,
  resolveDestination,
  returnLabel,
} from './destinations';
import { isSafeInAppPath, safeReturnPath } from './safePath';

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
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'welcome-harbor',
        ageBand: 'EXPLORER',
        available: true,
      }),
    ).toMatchObject({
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
    const bay = resolveDestination({
      childId: CHILD,
      destinationId: 'pirate-builder-bay',
      ageBand: 'PATHFINDER',
      available: true,
    });
    expect(bay).toMatchObject({
      status: 'open',
      href: `/island/${CHILD}/explore/pirate-builder-bay`,
    });

    const sprout = resolveDestination({
      childId: CHILD,
      destinationId: 'pirate-builder-bay',
      ageBand: 'SPROUT',
      available: true,
    });
    if (sprout.status !== 'open') throw new Error('expected open');
    const [route, query] = sprout.href.split('?');
    expect(route).toBe(
      `/island/${CHILD}/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`,
    );
    const back = new URLSearchParams(query).get('returnTo');
    expect(back).toBe(`/island/${CHILD}`);
    expect(safeReturnPath(CHILD, back)).toBe(back);

    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER', null] as const) {
      const entry = entryFor(DESTINATIONS['pirate-builder-bay'], band).to;
      expect(JSON.stringify(entry)).not.toContain('treasure-rush-cove');
    }
  });

  it('resolves a destination the child cannot open yet to locked, never a link (R5)', () => {
    const result = resolveDestination({
      childId: CHILD,
      destinationId: 'treasure-cove',
      ageBand: 'EXPLORER',
      available: false,
    });
    expect(result.status).toBe('locked');
    expect(result).not.toHaveProperty('href');
  });

  it("holds no access rule of its own: locks are Django's answer (NAV-ENGINE-02c)", () => {
    // The mirrored world-change prerequisites are retired: `GET destinations/` decides, and
    // `placeCardEntry` shows the lock. The registry keeps only the child-facing words.
    for (const destination of Object.values(DESTINATIONS)) {
      expect(destination, destination.id).not.toHaveProperty('prerequisite');
    }
    expect(DESTINATIONS['firepeak-heart'].lockedHint).toBe(
      'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
    );
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'firepeak-heart',
        ageBand: 'EXPLORER',
        available: false,
      }),
    ).toMatchObject({
      status: 'locked',
      hint: 'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
    });
  });

  it('knows nothing about an unregistered or prototype id', () => {
    expect(getDestination('constructor')).toBeNull();
    expect(getDestination('__proto__')).toBeNull();
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'nowhere',
        ageBand: null,
        available: true,
      }),
    ).toEqual({ status: 'unknown' });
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
      expect(exit.label).not.toBe('Go back');
      expect(exit.label.toLowerCase().includes('harbor')).toBe(exit.href === `/island/${CHILD}`);
    }
  });

  // LAI-NAV-02d (owner decision 2026-12-20, superseding D-NAV-02-A).
  it('enters the 3D castle at its entrance for every band, Sprouts included', () => {
    expect(DESTINATIONS['storykeeper-castle'].entries.bands).toBeUndefined();
    expect(DESTINATIONS['storykeeper-castle'].scene).toEqual({
      regionId: 'storykeeper-castle',
      spawnId: 'storykeeper-castle:entrance',
    });
    for (const ageBand of ['SPROUT', 'PATHFINDER', 'EXPLORER', null] as const) {
      const castle = resolveDestination({
        childId: CHILD,
        destinationId: 'storykeeper-castle',
        ageBand,
        available: true,
      });
      expect(castle, String(ageBand)).toMatchObject({
        status: 'open',
        href: `/island/${CHILD}/explore/storykeeper-castle`,
      });
      const fromRealms = resolveDestination({
        childId: CHILD,
        destinationId: 'storykeeper-castle',
        ageBand,
        available: true,
        origin: `/island/${CHILD}/realms`,
      });
      if (fromRealms.status !== 'open') throw new Error('expected open');
      expect(fromRealms.href, String(ageBand)).toBe(
        `/island/${CHILD}/explore/storykeeper-castle?returnTo=${encodeURIComponent(`/island/${CHILD}/realms`)}`,
      );
      expect(fromRealms.href).not.toContain('quills-picture-story');
    }
  });

  it('keeps the castle locked or unknown without a way in (no client bypass)', () => {
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'storykeeper-castle',
        ageBand: 'SPROUT',
        available: false,
      }),
    ).toMatchObject({ status: 'locked' });
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'storykeeper-castle-annex',
        ageBand: 'SPROUT',
        available: true,
      }),
    ).toEqual({ status: 'unknown' });
  });

  it('returns the Writing Room to the castle it was entered from', () => {
    expect(destinationExit(CHILD, DESTINATIONS['castle-writing-room'])).toEqual({
      href: `/island/${CHILD}/explore/storykeeper-castle`,
      label: 'Back to Storykeeper Castle',
    });
  });

  it('carries the page a destination was chosen from, and its exit goes back there (R4, D1-R)', () => {
    const fromRealms = resolveDestination({
      childId: CHILD,
      destinationId: 'treasure-cove',
      ageBand: 'EXPLORER',
      available: true,
      origin: `/island/${CHILD}/realms`,
    });
    if (fromRealms.status !== 'open') throw new Error('expected open');
    expect(fromRealms.href).toBe(
      `/island/${CHILD}/explore/treasure-rush-cove?returnTo=${encodeURIComponent(`/island/${CHILD}/realms`)}`,
    );
    const carried = new URLSearchParams(fromRealms.href.split('?')[1]).get('returnTo');
    expect(destinationExit(CHILD, DESTINATIONS['treasure-cove'], carried)).toEqual({
      href: `/island/${CHILD}/realms`,
      label: 'Back to Realms',
    });

    // The default origin adds nothing to the URL.
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'treasure-cove',
        ageBand: 'EXPLORER',
        available: true,
        origin: `/island/${CHILD}`,
      }),
    ).toMatchObject({ href: `/island/${CHILD}/explore/treasure-rush-cove` });

    // The Heart, walked into from the volcano, goes back to the volcano by name.
    const volcano = `/island/${CHILD}/explore/firepeak-volcano`;
    expect(destinationExit(CHILD, DESTINATIONS['firepeak-heart'], volcano)).toEqual({
      href: volcano,
      label: 'Back to Firepeak Volcano',
    });

    // An unsafe or foreign origin is dropped: the destination's own return is used.
    for (const origin of ['https://evil.example/', `/island/${OTHER}/realms`, '//evil.example']) {
      expect(
        resolveDestination({
          childId: CHILD,
          destinationId: 'treasure-cove',
          ageBand: 'EXPLORER',
          available: true,
          origin,
        }),
      ).toMatchObject({ href: `/island/${CHILD}/explore/treasure-rush-cove` });
      expect(destinationExit(CHILD, DESTINATIONS['treasure-cove'], origin).href).toBe(
        `/island/${CHILD}`,
      );
    }
  });

  it('keeps an owner-decided finish over the origin (an entry with its own `then`)', () => {
    // No registry row uses `then` since LAI-NAV-02d; the mechanism stays for owner decisions.
    const castle = DESTINATIONS['storykeeper-castle'];
    const entry = {
      to: {
        kind: 'adventure' as const,
        locationSlug: 'storykeeper-castle',
        templateSlug: 'quills-picture-story',
      },
      then: {
        to: { kind: 'area' as const, regionId: 'storykeeper-castle' },
        title: 'Storykeeper Castle',
      },
    };
    const href = destinationHref(CHILD, castle, entry, `/island/${CHILD}/realms`);
    expect(new URLSearchParams(href.split('?')[1]).get('returnTo')).toBe(
      `/island/${CHILD}/explore/storykeeper-castle`,
    );
  });

  it("opens Clockwork Harbor in 3D; Bolt's Workshop is not a registered destination yet", () => {
    expect(
      resolveDestination({
        childId: CHILD,
        destinationId: 'clockwork-harbor',
        ageBand: 'PATHFINDER',
        available: true,
      }),
    ).toMatchObject({
      href: `/island/${CHILD}/explore/clockwork-harbor`,
    });
    expect(getDestination('bolts-workshop')).toBeNull();
  });

  it('opens the 3D fossil camp for every band', () => {
    const camp = { childId: CHILD, destinationId: 'fossil-ridge-camp', available: true };
    expect(resolveDestination({ ...camp, ageBand: 'SPROUT' })).toMatchObject({
      href: `/island/${CHILD}/explore/fossil-ridge-camp`,
    });
    expect(resolveDestination({ ...camp, ageBand: 'EXPLORER' })).toMatchObject({
      href: `/island/${CHILD}/explore/fossil-ridge-camp`,
    });
    expect(destinationExit(CHILD, DESTINATIONS['dragons-sanctuary']).label).toBe(
      'Back to Welcome Harbor',
    );
  });

  it('opens the 3D forest for every band, Sprouts included (D-NAV-02-E)', () => {
    for (const ageBand of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      expect(
        resolveDestination({
          childId: CHILD,
          destinationId: 'wonderwild-forest',
          ageBand,
          available: true,
        }),
      ).toMatchObject({
        href: `/island/${CHILD}/explore/wonderwild-forest`,
      });
    }
  });

  it('never routes a primary entry to a Phaser page (owner rule 2026-12-06)', () => {
    for (const destination of Object.values(DESTINATIONS)) {
      for (const ageBand of ['SPROUT', 'PATHFINDER', 'EXPLORER', null] as const) {
        const result = resolveDestination({
          childId: CHILD,
          destinationId: destination.id,
          ageBand,
          available: true,
        });
        if (result.status === 'open') expect(result.href).not.toMatch(/\/world(\/|$|\?)/);
      }
    }
  });

  it('finds the destination of a 3D region', () => {
    expect(destinationForRegion('treasure-rush-cove')?.id).toBe('treasure-cove');
    expect(destinationForRegion('welcome-harbor')?.id).toBe('welcome-harbor-walk');
    expect(destinationForRegion('somewhere-else')).toBeNull();
  });
});

describe('safe in-app paths (shared with LAI 08)', () => {
  it.each(['/island/x', '/home', '/island/x/explore/y?returnTo=%2Fisland'])(
    'accepts %s',
    (value) => {
      expect(isSafeInAppPath(value)).toBe(true);
    },
  );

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
    [
      'a registered 3D Area',
      `/island/${CHILD}/explore/treasure-rush-cove`,
      'Back to Treasure Cove',
    ],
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
