import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  navigationFindingKey,
  validateNavigationGraph,
  type NavigationDestinations,
  type NavigationGraphLink,
  type NavigationGraphPoint,
  type NavigationGraphScene,
  type NavigationRoutePattern,
  type WalkabilityInput,
} from '@lai/game-engine/navigation';
import type { WorldInteractionContext } from '../../worldObjects';
import { ALL_CHECKPOINTS, resolveSpawnCheckpoint } from '../../../discovery/checkpoints';
import { ISLAND_LOCATIONS } from '../../../island/locations';
import { WORLD_DEFINITIONS } from '../../../worlds/worlds';
import { STORY_DEFINITIONS } from '../../../story/content';
import { ADVENTURE_TEMPLATES } from '../../../adventures/content';
import type { AgeBandValue } from '../../../child-profile/constants';
import type { ThreeLocationManifest } from './locationManifest';
import { LOCATION_WORLD_ROUTE } from './locationWorldPath';
import { manifestForBand } from './manifestForBand';
import { manifestWalkability } from './manifestWalkability';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { threeRegionForNavigation } from './navigationTarget';
import { NO_WORLD_STATE } from './sceneLayout';

/**
 * NAV-ENGINE-01: the engine's navigation graph validator
 * (`game/src/navigation/graphValidation.ts`) over every shipped 3D manifest. Read-only: this
 * file adapts manifests into validator scenes and never edits them.
 *
 * Findings that exist on `main` today are in {@link KNOWN_FINDINGS}, each with the card that
 * owns the fix. A new finding fails this test; so does a fixed one still listed (remove the
 * entry in the fixing PR). See `docs/engineering/navigation/graph-validation.md`.
 */

interface KnownFinding {
  /** `navigationFindingKey`: `<kind>|<sceneId>|<subjectId>`. */
  key: string;
  /** The Trello card that owns the fix. */
  card: string;
  note: string;
}

/**
 * Recorded on 2026-12-07 against `main` at 5c53ef9a. No fix card exists yet for these, so each
 * points at this validator's card (NAV-ENGINE-01, #381) until LAI-17 raises the owning card; the
 * entry's `card` is then replaced. Details in `docs/engineering/navigation/graph-validation.md`.
 */
const NAV_ENGINE_01 = 'https://trello.com/c/JphjTJM7';

/** LAI-NAV-02c: found on 2026-12-12 against `main` at 8c888709 (after #288), with its own card. */
const LAI_NAV_02C = 'https://trello.com/c/9CByscz4';

const KNOWN_FINDINGS: readonly KnownFinding[] = [
  {
    key: 'REQUIRED_INTERACTION_UNREACHABLE|storykeeper-castle|castle-writing-room-door',
    card: LAI_NAV_02C,
    note:
      'Great Library: the always-open Writing Room door (LAI-NAV-02, D-NAV-02-B, every band) is ' +
      'not reachable on foot from the castle entrance in the Pathfinder and Explorer variants ' +
      '(engine isReachable; the Sprouts variant is clear). #314 does not fix it.',
  },
  {
    key: 'REQUIRED_INTERACTION_UNREACHABLE|storykeeper-castle|castle-painted-words',
    card: NAV_ENGINE_01,
    note:
      'Illustration Studio: the 0.3 m red, blue and yellow castle pads (above the 0.25 m step), ' +
      'the easel and the paint table seal the castle-painted-wall walk-in zone from walking ' +
      'links. Pathfinder platforming only; the Sprouts band variant is clear.',
  },
  {
    key: 'REQUIRED_INTERACTION_UNREACHABLE|storykeeper-castle|castle-painted-words-again',
    card: NAV_ENGINE_01,
    note: 'Same zone as castle-painted-words (the replay after STUDIO_PAGE_MENDED).',
  },
  {
    key:
      'REQUIRED_STEP_NO_WALK_ROUTE|storykeeper-castle|' +
      'secret-door-chapter-1-three-clues:order-the-clues:clue-note',
    card: NAV_ENGINE_01,
    note:
      'Great Library: the 0.3 m storybook-pathway pads (switched, hidden until their signal) and ' +
      'the storybook dais close the strip along the north shelves, so library-clue-note at ' +
      '(12, -2.4) is 3.3 m from the nearest walkable cell, past its 2.5 m approach range.',
  },
];

// ---------------------------------------------------------------- destinations

const ROUTE_ROOT = '/island/:childId';
const APP_ROUTES_SOURCE = readFileSync(resolve(process.cwd(), 'src/app/AppRoutes.tsx'), 'utf8');

/** Every child route under `/island/:childId` that `AppRoutes.tsx` declares, root-relative. */
function childRoutePatterns(): string[] {
  const literal = [...APP_ROUTES_SOURCE.matchAll(/path="([^"]+)"/g)].map((match) => match[1]);
  return [...literal, LOCATION_WORLD_ROUTE]
    .filter((path) => path === ROUTE_ROOT || path.startsWith(`${ROUTE_ROOT}/`))
    .map((path) => path.slice(ROUTE_ROOT.length).replace(/^\//, ''));
}

const REGION_IDS = new Set(SOURCE_LOCATION_MANIFESTS.map((manifest) => manifest.regionId));

const PARAM_CATALOGUES: Readonly<Record<string, readonly string[]>> = {
  locationSlug: ISLAND_LOCATIONS.map((location) => location.slug),
  worldSlug: WORLD_DEFINITIONS.map((world) => world.slug),
  storySlug: STORY_DEFINITIONS.map((story) => story.slug),
  templateSlug: ADVENTURE_TEMPLATES.map((adventure) => adventure.slug),
  regionId: [...REGION_IDS],
};

function destinations(): NavigationDestinations {
  const routes: NavigationRoutePattern[] = childRoutePatterns().map((pattern) => ({
    pattern,
    params: Object.fromEntries(
      [...pattern.matchAll(/:(\w+)/g)]
        .map((match) => match[1])
        .filter((name) => name in PARAM_CATALOGUES)
        .map((name) => [name, PARAM_CATALOGUES[name]]),
    ),
  }));
  return { routes, regionFor: (to) => threeRegionForNavigation(to), regionIds: REGION_IDS };
}

// ---------------------------------------------------------------- manifest adapter

const PRESENT_TYPES = new Set(['WORLD_CHANGE_PRESENT', 'ITEM_OWNED', 'DISCOVERY_PRESENT']);

/** The world state where every key the manifest asks to be present is present (gates open). */
function progressedState(manifest: ThreeLocationManifest): WorldInteractionContext {
  const worldChangeKeys = new Set<string>();
  const ownedItemIds = new Set<string>();
  const discoveryIds = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const record = value as Record<string, unknown>;
    if (typeof record.type === 'string' && PRESENT_TYPES.has(record.type)) {
      if (typeof record.changeKey === 'string') worldChangeKeys.add(record.changeKey);
      if (typeof record.itemId === 'string') ownedItemIds.add(record.itemId);
      if (typeof record.discoveryId === 'string') discoveryIds.add(record.discoveryId);
    }
    Object.values(record).forEach(visit);
  };
  visit(manifest);
  return {
    worldChangeKeys: [...worldChangeKeys],
    ownedItemIds: [...ownedItemIds],
    discoveryIds: [...discoveryIds],
  };
}

function linksOf(manifest: ThreeLocationManifest): NavigationGraphLink[] {
  const links: NavigationGraphLink[] = manifest.interactions.flatMap((interaction) =>
    interaction.action.kind === 'NAVIGATE'
      ? [{ sourceId: interaction.id, to: interaction.action.to }]
      : [],
  );
  links.push({ sourceId: 'copy.altNav', to: manifest.copy.altNav.to });
  return links;
}

function checkpointsOf(manifest: ThreeLocationManifest, spawnId: string): NavigationGraphPoint[] {
  const region = manifest.checkpoints.ids.flatMap((id) => {
    if (id === spawnId) return [];
    const checkpoint = ALL_CHECKPOINTS.find((candidate) => candidate.id === id);
    return checkpoint ? [{ id, x: checkpoint.x, z: checkpoint.z }] : [];
  });
  const course = (manifest.platforming?.checkpoints ?? []).map((checkpoint) => ({
    id: `course:${checkpoint.id}`,
    x: checkpoint.x,
    z: checkpoint.z,
  }));
  return [...region, ...course];
}

/**
 * `manifestWalkability` plus a rect target for every zone not already a target. A step option
 * can be a place the child stands (the castle's tower windows are walk-in zones, not props), and
 * `walkTargetsOf` only exposes zones through an interaction.
 */
function walkabilityWithZones(
  manifest: ThreeLocationManifest,
  context: WorldInteractionContext,
): WalkabilityInput {
  const input = manifestWalkability(manifest, context);
  const ids = new Set((input.targets ?? []).map((target) => target.id));
  const zones = manifest.zones
    .filter((zone) => !ids.has(zone.rect.id))
    .map((zone) => ({ id: zone.rect.id, rect: zone.rect }));
  return { ...input, targets: [...(input.targets ?? []), ...zones] };
}

function sceneOf(base: ThreeLocationManifest, band?: AgeBandValue): NavigationGraphScene {
  const manifest = band ? manifestForBand(base, band) : base;
  const spawn = resolveSpawnCheckpoint(manifest.regionId, undefined);
  const hidden = new Set(manifest.hiddenInteractionIds ?? []);
  return {
    id: band ? `${manifest.regionId}@${band}` : manifest.regionId,
    states: [
      { label: 'start', input: walkabilityWithZones(manifest, NO_WORLD_STATE) },
      { label: 'progressed', input: walkabilityWithZones(manifest, progressedState(manifest)) },
    ],
    spawn: { id: spawn.id, x: spawn.x, z: spawn.z },
    checkpoints: checkpointsOf(manifest, spawn.id),
    requiredInteractionIds: manifest.interactions
      .map((interaction) => interaction.id)
      .filter((id) => !hidden.has(id)),
    requiredSteps: manifest.adventureBindings.map((binding) => ({
      id: `${binding.templateSlug}:${binding.stepId}:${binding.optionId}`,
      targetId: binding.entityId,
    })),
    jumpingEnabled: manifest.movement?.jump?.enabled !== false,
    // Links do not change by band; report them once, on the base scene.
    links: band ? [] : linksOf(manifest),
  };
}

/** Every shipped manifest, plus one scene per age band that replaces its platforming. */
function shippedScenes(): NavigationGraphScene[] {
  return SOURCE_LOCATION_MANIFESTS.flatMap((manifest) => [
    sceneOf(manifest),
    ...(Object.keys(manifest.platformingByBand ?? {}) as AgeBandValue[]).map((band) =>
      sceneOf(manifest, band),
    ),
  ]);
}

// ---------------------------------------------------------------- tests

describe('navigation graph validation over every shipped 3D manifest (NAV-ENGINE-01)', () => {
  const scenes = shippedScenes();
  const findings = validateNavigationGraph(scenes, destinations());
  const found = findings.map(navigationFindingKey);

  it('covers every shipped manifest', () => {
    const ids = new Set(scenes.map((scene) => scene.id));
    for (const manifest of SOURCE_LOCATION_MANIFESTS) expect(ids).toContain(manifest.regionId);
  });

  it('reads the route table from AppRoutes.tsx', () => {
    const patterns = childRoutePatterns();
    expect(patterns).toContain('');
    expect(patterns).toContain('explore/:regionId');
    expect(patterns).toContain('locations/:locationSlug');
  });

  it('checks every NAVIGATE exit and alt-nav link the manifests author', () => {
    const links = scenes.flatMap((scene) => scene.links ?? []);
    expect(links.length).toBeGreaterThan(SOURCE_LOCATION_MANIFESTS.length);
    expect(links.map((link) => link.to)).toContain('world');
  });

  it('catches an orphaned NAVIGATE and an off-ground spawn on a copied manifest (control)', () => {
    const base = SOURCE_LOCATION_MANIFESTS[0];
    const broken: ThreeLocationManifest = {
      ...base,
      interactions: [
        ...base.interactions,
        {
          id: 'control-exit',
          type: 'LOCATION',
          trigger: 'TAP',
          title: 'Nowhere',
          targetId: 'control-exit',
          action: { kind: 'NAVIGATE', to: 'locations/no-such-place' },
        },
      ],
    };
    const scene = { ...sceneOf(broken), spawn: { id: 'control-spawn', x: 1e4, z: 1e4 } };
    const keys = validateNavigationGraph([scene], destinations()).map(navigationFindingKey);
    expect(keys).toContain(`ORPHANED_NAVIGATE_TARGET|${base.regionId}|control-exit`);
    expect(keys).toContain(`SPAWN_OFF_WALKABLE|${base.regionId}|control-spawn`);
  });

  it('finds nothing beyond the documented allowlist', () => {
    const allowed = new Set(KNOWN_FINDINGS.map((entry) => entry.key));
    const unexpected = findings.filter((finding) => !allowed.has(navigationFindingKey(finding)));
    expect(unexpected).toEqual([]);
  });

  it('lists no allowlist entry that no longer occurs (remove it in the fixing PR)', () => {
    const stale = KNOWN_FINDINGS.filter((entry) => !found.includes(entry.key));
    expect(stale).toEqual([]);
  });

  it('gives every allowlist entry a card and a note, once', () => {
    const keys = KNOWN_FINDINGS.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of KNOWN_FINDINGS) {
      expect(entry.card).toMatch(/^https:\/\/trello\.com\/c\/\w+/);
      expect(entry.note.trim()).not.toBe('');
    }
  });
});
