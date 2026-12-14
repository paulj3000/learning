import { describe, expect, it } from 'vitest';
import { buildWalkGrid, findWalkPath } from '@lai/game-engine/navigation';
import { arrivalCheckpoint, returnAnchors } from './arrival';
import { readArrivalFrom, withArrivalFrom } from './arrivalLink';
import { manifestWalkability } from './manifestWalkability';
import { HUB_REGION_ID, SOURCE_LOCATION_MANIFESTS } from './manifests';
import { navigateTarget, portalHref } from './portals';
import { portalRegistry } from '../../../portal/destinations/portalRegistry';
import { NO_WORLD_STATE } from './sceneLayout';

const CHILD = 'child-1';
const manifestOf = (regionId: string) =>
  SOURCE_LOCATION_MANIFESTS.find((manifest) => manifest.regionId === regionId)!;
const REGION_IDS = new Set(SOURCE_LOCATION_MANIFESTS.map((manifest) => manifest.regionId));

/** Every scene-to-scene portal a shipped 3D scene offers: [from, to]. */
const SCENE_PORTALS = SOURCE_LOCATION_MANIFESTS.flatMap((manifest) =>
  manifest.interactions.flatMap((interaction) => {
    if (interaction.action.kind !== 'NAVIGATE') return [];
    const target = navigateTarget(interaction.action.to);
    return target?.kind === 'area' && target.regionId !== manifest.regionId
      ? [[manifest.regionId, target.regionId] as const]
      : [];
  }),
);

describe('arriving through a portal (NAV-ENGINE-04b)', () => {
  it('returns from the Writing Room to the Great Library beside its door, not the castle doors', () => {
    const castle = manifestOf('storykeeper-castle');
    // The defect: the saved checkpoint is the Writing Room's, so the castle fell back to its first.
    const arrival = arrivalCheckpoint(castle, 'castle-writing-room', 'castle-writing-room:entry');
    expect(arrival).toMatchObject({
      reason: 'portal',
      checkpoint: { id: 'storykeeper-castle:library' },
    });
    expect(arrivalCheckpoint(castle, undefined, 'castle-writing-room:entry').checkpoint.id).toBe(
      'storykeeper-castle:entrance',
    );
  });

  it('carries `from` on the Writing Room door, and the castle reads it back', () => {
    const room = manifestOf('castle-writing-room');
    const back = room.interactions.find(
      (interaction) =>
        interaction.action.kind === 'NAVIGATE' &&
        interaction.action.to === 'world/storykeeper-castle',
    )!;
    const href = portalHref(
      CHILD,
      navigateTarget((back.action as { to: string }).to)!,
      undefined,
      'castle-writing-room',
    );
    expect(href).toBe('/island/child-1/explore/storykeeper-castle?from=castle-writing-room');
    const search = new URL(href, 'https://lai.invalid').searchParams;
    expect(readArrivalFrom(search, 'storykeeper-castle', REGION_IDS)).toBe('castle-writing-room');
  });

  it('carries `from` on a destination portal that opens a 3D scene: the mended bridge to the bay (BR20)', () => {
    const harbor = manifestOf(HUB_REGION_ID);
    const crossing = harbor.interactions.find(
      (interaction) => interaction.id === 'moonlight-bridge-crossing',
    )!;
    const to = (crossing.action as { to: string }).to;
    for (const band of ['PATHFINDER', 'EXPLORER'] as const) {
      const registry = portalRegistry(band);
      const href = portalHref(
        CHILD,
        navigateTarget(to, registry, REGION_IDS)!,
        registry,
        HUB_REGION_ID,
      );
      const url = new URL(href, 'https://lai.invalid');
      expect(url.pathname, band).toBe('/island/child-1/explore/pirate-builder-bay');
      // The way back is kept, and the bay knows the child came over the bridge.
      expect(url.searchParams.get('returnTo'), band).toBe('/island/child-1/explore/welcome-harbor');
      const from = readArrivalFrom(url.searchParams, 'pirate-builder-bay', REGION_IDS);
      expect(from, band).toBe(HUB_REGION_ID);
      // Beside the way back to the harbor, even when an older bay checkpoint was saved.
      const bay = manifestOf('pirate-builder-bay');
      expect(arrivalCheckpoint(bay, from, 'pirate-builder-bay:cove')).toMatchObject({
        reason: 'portal',
        checkpoint: { id: 'pirate-builder-bay:dock' },
      });
    }
    // A Sprout's entry is the bridge adventure page, not a scene: nothing is added to it.
    const sprout = portalRegistry('SPROUT');
    expect(
      portalHref(CHILD, navigateTarget(to, sprout, REGION_IDS)!, sprout, HUB_REGION_ID),
    ).not.toContain('from=');
  });

  it('gives every scene-to-scene portal a way back, and arrives on walkable ground', () => {
    expect(SCENE_PORTALS.length).toBeGreaterThan(0);
    for (const [from, to] of SCENE_PORTALS) {
      const arriving = manifestOf(to);
      expect(returnAnchors(arriving, from).length, `${from} -> ${to}`).toBeGreaterThan(0);
      const arrival = arrivalCheckpoint(arriving, from, undefined);
      expect(arrival.reason, `${from} -> ${to}`).toBe('portal');
      expect(arrival.checkpoint.regionId).toBe(to);
      const grid = buildWalkGrid(manifestWalkability(arriving, NO_WORLD_STATE));
      expect(grid.isFreeAt(arrival.checkpoint.x, arrival.checkpoint.z), arrival.checkpoint.id).toBe(
        true,
      );
    }
  });

  it("a portal arrival is walking-connected to the scene's first checkpoint, both ways (gate)", () => {
    // Any `from` the address can carry (a hand-edited one included) lands on a checkpoint the
    // child could also walk to from the scene's start, and walk back from: no jump, no shortcut
    // past anything the start side holds (LAI-11 review probe, made a gate).
    let arrivals = 0;
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      const first = arrivalCheckpoint(manifest, undefined, undefined).checkpoint;
      const grid = buildWalkGrid(manifestWalkability(manifest, NO_WORLD_STATE));
      for (const from of [...REGION_IDS, HUB_REGION_ID]) {
        if (from === manifest.regionId) continue;
        const arrival = arrivalCheckpoint(manifest, from, undefined);
        if (arrival.reason !== 'portal' || arrival.checkpoint.id === first.id) continue;
        arrivals += 1;
        const label = `${from} -> ${arrival.checkpoint.id}`;
        expect(findWalkPath(grid, first, arrival.checkpoint).status, label).toBe('REACHED');
        expect(findWalkPath(grid, arrival.checkpoint, first).status, `${label} (back)`).toBe(
          'REACHED',
        );
      }
    }
    expect(arrivals).toBeGreaterThan(0);
  });

  it('keeps the saved checkpoint, or the first one, without a portal or with a stray `from`', () => {
    const castle = manifestOf('storykeeper-castle');
    expect(arrivalCheckpoint(castle, undefined, 'storykeeper-castle:tower')).toMatchObject({
      reason: 'saved',
      checkpoint: { id: 'storykeeper-castle:tower' },
    });
    // A region the castle has no door to: no anchors, so the saved checkpoint stands.
    expect(arrivalCheckpoint(castle, 'wonderwild-forest', 'storykeeper-castle:tower').reason).toBe(
      'saved',
    );
  });

  it('ignores a malformed, unknown or same-scene `from` in the address', () => {
    const read = (query: string) =>
      readArrivalFrom(new URLSearchParams(query), 'storykeeper-castle', REGION_IDS);
    expect(read('')).toBeUndefined();
    expect(read('from=storykeeper-castle')).toBeUndefined();
    expect(read('from=not-a-region')).toBeUndefined();
    expect(read('from=..%2Fadmin')).toBeUndefined();
    expect(read('from=Castle-Writing-Room')).toBeUndefined();
    expect(read('from=castle-writing-room&x=1')).toBe('castle-writing-room');
  });

  it('adds `from` only for a well-formed region id', () => {
    expect(withArrivalFrom('/a', 'castle-writing-room')).toBe('/a?from=castle-writing-room');
    expect(withArrivalFrom('/a?b=1', 'castle-writing-room')).toBe(
      '/a?b=1&from=castle-writing-room',
    );
    expect(withArrivalFrom('/a', undefined)).toBe('/a');
    expect(withArrivalFrom('/a', '../x')).toBe('/a');
  });
});
