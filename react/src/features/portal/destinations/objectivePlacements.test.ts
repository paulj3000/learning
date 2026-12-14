import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  OBJECTIVE_SUBJECT_KIND,
  resolveObjectiveLocation,
  type ObjectiveSubjectId,
  type ServerAccess,
} from '@lai/game-engine/navigation';
import { describe, expect, it } from 'vitest';
import { read } from '../../../api/parse';
import { quest } from '../../../api/play/parse';
import { bootstrapJson } from '../../../test/playFixtures';
import * as parse from '../../../api/play/parse';
import { SOURCE_LOCATION_MANIFESTS } from '../../island-map/three/runtime/manifests';
import {
  manifestPlacements,
  objectivePlacementIndex,
  placePlacements,
  regionBootstrapPlacements,
  withRegionPlacements,
} from './objectivePlacements';
import { worldGraph } from './worldGraph';

/** The subject field of each primitive, as the server reads it (lai/apps/quests/engine.py). */
const FIELD: Record<string, string> = {
  TALK_TO: 'npcId',
  HELP_NPC: 'npcId',
  DELIVER: 'npcId',
  FIND: 'itemId',
  CRAFT: 'itemId',
  SOLVE: 'adventureSlug',
  BUILD: 'changeKey',
  EXPLORE: 'locationSlug',
  DISCOVER: 'discoveryKey',
};

interface AuthoredObjective {
  kind: string;
  [field: string]: unknown;
}

function authoredSubjects(): ObjectiveSubjectId[] {
  const file = resolve(__dirname, '../../../../../content/exported/quests.json');
  const data = JSON.parse(readFileSync(file, 'utf8')) as
    | { quests: { stages: { objectives: AuthoredObjective[] }[] }[] }
    | { stages: { objectives: AuthoredObjective[] }[] }[];
  const quests = Array.isArray(data) ? data : data.quests;
  const subjects = new Set<ObjectiveSubjectId>();
  for (const authored of quests) {
    for (const stage of authored.stages) {
      for (const objective of stage.objectives) {
        const kind = OBJECTIVE_SUBJECT_KIND[objective.kind as keyof typeof OBJECTIVE_SUBJECT_KIND];
        const value = objective[FIELD[objective.kind] ?? ''];
        if (kind && typeof value === 'string') subjects.add(`${kind}:${value}`);
      }
    }
  }
  return [...subjects];
}

const graph = worldGraph();
const index = objectivePlacementIndex();

const ALL_OPEN: ServerAccess = {
  version: 1,
  places: [...graph.nodes.values()]
    .filter((node) => node.placeSlug !== null)
    .map((node) => ({ slug: node.placeSlug as string, open: true })),
  areas: [],
};

describe('objective placements from authored scenes (NAV-ENGINE-03b)', () => {
  it('names only entities the scene holds, in registered destinations', () => {
    for (const rows of index.values()) {
      for (const placement of rows) {
        const node = graph.nodes.get(placement.destinationId);
        expect(node, placement.subject).toBeDefined();
        if (placement.entityId === null) continue;
        const manifest = SOURCE_LOCATION_MANIFESTS.find(
          (candidate) => candidate.regionId === node?.scene?.regionId,
        );
        const held = new Set([
          ...(manifest?.npcs ?? []).map((npc) => npc.entityId),
          ...(manifest?.props ?? []).map((prop) => prop.entityId),
          ...(manifest?.collectibles ?? []).map((item) => item.entityId),
          ...(manifest?.scenery ?? []).map((item) => item.id),
        ]);
        expect(held.has(placement.entityId), `${placement.subject} ${placement.entityId}`).toBe(
          true,
        );
      }
    }
  });

  it('places each Place on its own destination, with nothing to mark', () => {
    const rows = placePlacements(graph);
    expect(rows.find((row) => row.subject === 'place:pirate-builder-bay')).toEqual({
      subject: 'place:pirate-builder-bay',
      destinationId: 'pirate-builder-bay',
      entityId: null,
    });
    // The home hub has no Place: it is never an objective's place.
    expect(rows.some((row) => row.destinationId === 'welcome-harbor')).toBe(false);
  });

  it('every source scene contributes, and no row is invented for a scene outside the graph', () => {
    const rows = manifestPlacements(graph, SOURCE_LOCATION_MANIFESTS);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(graph.nodes.has(row.destinationId)).toBe(true);
  });

  it('resolves every authored subject a shipped scene places, and never guesses the rest', () => {
    const subjects = authoredSubjects();
    const found = subjects.filter(
      (subject) =>
        resolveObjectiveLocation(graph, index, subject, {
          band: 'PATHFINDER',
          access: ALL_OPEN,
          hereDestinationId: null,
        }).kind === 'location',
    );
    const missing = subjects.filter((subject) => !found.includes(subject));
    // A coverage floor, not a target: what has no authored placement is listed in the status file.
    // Pinned coverage on main content: every NPC, discovery and adventure subject a shipped scene
    // authors. The rest (world changes made by adventures and Django puzzles, two items, Bolt's
    // Workshop, Pirate's Cove care beach, the lighthouse adventure) have no authored placement yet
    // and are listed in docs/status/2026-12-13-nav-engine-03b-objective-join.md.
    // OD-39 (2026-12-14): repair-the-bridge's repair stage is a BUILD on BRIDGE_REPAIRED, which
    // the scene's bridge adventure spot now places (a START_ADVENTURE spot places the world
    // changes its adventure records); the same rule places FIRST_STORY_TOLD and
    // STUDIO_PAGE_MENDED at the castle spots whose adventures record them.
    expect([...found].sort()).toEqual(
      [
        'adventure:the-storykeepers-tale',
        'discovery:bay-tide-tunnel',
        'discovery:castle-tapestry-stair',
        'discovery:harbor-keepers-door',
        'discovery:harbor-tide-pool',
        'discovery:wonderwild-glow-moss',
        'discovery:wonderwild-glowworm-cave',
        'npc:harbor-master',
        'npc:keeper-quill',
        'npc:pirate-pip',
        'world-change:BRIDGE_REPAIRED',
        'world-change:FIRST_STORY_TOLD',
        'world-change:STUDIO_PAGE_MENDED',
      ].sort(),
    );
    for (const subject of missing) {
      expect(
        resolveObjectiveLocation(graph, index, subject, {
          band: 'PATHFINDER',
          access: ALL_OPEN,
          hereDestinationId: null,
        }),
      ).toEqual({ kind: 'none', reason: 'no-placement' });
    }
  });
});

describe('OD-39: a BUILD on a key an adventure records points at that adventure', () => {
  it('places BRIDGE_REPAIRED wherever the bridge adventure is started', () => {
    const bridge = (index.get('adventure:repair-the-moonlight-bridge') ?? []).map(
      (row) => `${row.destinationId}/${row.entityId}`,
    );
    const built = (index.get('world-change:BRIDGE_REPAIRED') ?? []).map(
      (row) => `${row.destinationId}/${row.entityId}`,
    );
    expect(bridge.length).toBeGreaterThan(0);
    expect(built).toEqual(bridge);
  });
});

describe('a Django Area adds its own placements while the child is there', () => {
  const bootstrap = read(bootstrapJson(), parse.regionBootstrap);

  it("reads the Area's NPCs from its bootstrap", () => {
    const rows = regionBootstrapPlacements(graph, bootstrap);
    const pip = bootstrap.npcs[0];
    expect(pip).toBeDefined();
    expect(rows).toContainEqual({
      subject: `npc:${pip!.npcId}`,
      destinationId: expect.any(String),
      entityId: pip!.entityId,
    });
    expect(withRegionPlacements(bootstrap).get(`npc:${pip!.npcId}`)?.length).toBeGreaterThan(0);
  });

  it('gives nothing for an Area the graph does not know', () => {
    const elsewhere = { ...bootstrap, region: { ...bootstrap.region, regionId: 'no-such-area' } };
    expect(regionBootstrapPlacements(graph, elsewhere)).toEqual([]);
  });
});

describe('the quest parser reads the server subject (additive)', () => {
  const base = {
    questId: 'q',
    title: 'Q',
    summary: '',
    giverNpcId: null,
    status: 'ACTIVE',
    currentStageId: 's',
    completedAt: null,
  };
  function objective(extra: Record<string, unknown>) {
    return read(
      {
        ...base,
        stages: [
          {
            id: 's',
            title: 'S',
            complete: false,
            objectives: [{ id: 'o', label: 'O', optional: false, complete: false, ...extra }],
          },
        ],
      },
      quest,
    ).stages[0]!.objectives[0]!;
  }

  it('keeps a well-formed subject', () => {
    expect(objective({ subject: 'npc:pirate-pip' }).subject).toBe('npc:pirate-pip');
  });

  it('treats absent, null or malformed as no subject, never as an error', () => {
    expect(objective({}).subject).toBeNull();
    expect(objective({ subject: null }).subject).toBeNull();
    expect(objective({ subject: 'skill:counting' }).subject).toBeNull();
    expect(objective({ subject: 42 }).subject).toBeNull();
  });
});
