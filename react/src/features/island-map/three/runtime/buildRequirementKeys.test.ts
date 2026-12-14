import { describe, expect, it } from 'vitest';
import type { WorldInteractionContext, WorldRequirement } from '../../worldObjects';
import type { ThreeLocationManifest } from './locationManifest';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { PIRATE_BUILDER_BAY_MANIFEST } from './manifests/pirateBuilderBay';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import {
  buildRequirementKeys,
  buildStateDigest,
  solidColliders,
  type BuildRequirementKeys,
} from './sceneLayout';

/**
 * GE-REQKEYS-01: the keys a scene reads when it is built, and a digest of which the child holds,
 * so a view rebuilds the scene when, and only when, a key it was built from changes (BR20 follow-up).
 */

const context = (
  worldChangeKeys: readonly string[],
  extra: Partial<WorldInteractionContext> = {},
): WorldInteractionContext => ({ worldChangeKeys, ownedItemIds: [], discoveryIds: [], ...extra });

/** Fields the view (not the build) evaluates, or whose world signals the engine raises live. */
const LIVE_FIELDS = new Set(['interactions', 'copy', 'entryRequirements', 'extensions']);

/**
 * Every requirement anywhere in the manifest outside the live fields, found by walking its data
 * rather than by name, so a new requirement-bearing field the helper does not know about shows up.
 */
function walkedKeys(manifest: ThreeLocationManifest): BuildRequirementKeys {
  const changes = new Set<string>();
  const items = new Set<string>();
  const discoveries = new Set<string>();
  const visit = (value: unknown, key: string | null, parent: unknown): void => {
    if (key !== null && LIVE_FIELDS.has(key) && parent === manifest) return;
    if (Array.isArray(value)) {
      if (key === 'requirements') {
        // A non-WORLD_STATE platform activation's requirements are never read.
        const activation = parent as { trigger?: string } | null;
        if (activation?.trigger !== undefined && activation.trigger !== 'WORLD_STATE') return;
        for (const requirement of value as WorldRequirement[]) {
          if ('changeKey' in requirement) changes.add(requirement.changeKey);
          if ('itemId' in requirement) items.add(requirement.itemId);
          if ('discoveryId' in requirement) discoveries.add(requirement.discoveryId);
        }
        return;
      }
      for (const entry of value) visit(entry, null, value);
      return;
    }
    if (value !== null && typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value)) visit(child, childKey, value);
    }
  };
  visit(manifest, null, null);
  return {
    worldChangeKeys: [...changes].sort(),
    itemIds: [...items].sort(),
    discoveryIds: [...discoveries].sort(),
  };
}

describe('buildRequirementKeys (GE-REQKEYS-01)', () => {
  it("lists Welcome Harbor's bridge key and nothing its interactions alone read", () => {
    expect(buildRequirementKeys(WELCOME_HARBOR_MANIFEST)).toEqual({
      worldChangeKeys: ['BRIDGE_REPAIRED'],
      itemIds: [],
      discoveryIds: [],
    });
    expect(buildRequirementKeys(PIRATE_BUILDER_BAY_MANIFEST).worldChangeKeys).toContain(
      'BRIDGE_REPAIRED',
    );
  });

  it.each(SOURCE_LOCATION_MANIFESTS.map((manifest) => [manifest.regionId, manifest] as const))(
    '%s: finds every build-time requirement a walk of the manifest finds',
    (_regionId, manifest) => {
      expect(buildRequirementKeys(manifest)).toEqual(walkedKeys(manifest));
    },
  );

  it('reads every build-time source, sorted and without repeats, and skips live ones', () => {
    const present = (changeKey: string): WorldRequirement[] => [
      { type: 'WORLD_CHANGE_PRESENT', changeKey },
    ];
    const manifest = {
      ...WELCOME_HARBOR_MANIFEST,
      environment: {
        ...WELCOME_HARBOR_MANIFEST.environment,
        variants: [{ requirements: present('SKY'), backgroundColor: 0 }],
      },
      lights: [{ id: 'l', requirements: present('LIGHT') }],
      surfaces: [{ id: 's', requirements: [{ type: 'ITEM_OWNED', itemId: 'lamp' }] }],
      effects: [{ id: 'e', requirements: [{ type: 'DISCOVERY_ABSENT', discoveryId: 'cave' }] }],
      props: [{ entityId: 'p', requirements: present('BRIDGE_REPAIRED') }],
      collectibles: [{ entityId: 'c', requirements: [{ type: 'ITEM_ABSENT', itemId: 'gem' }] }],
      platforming: {
        platforms: [
          { id: 'w', activation: { trigger: 'WORLD_STATE', requirements: present('RAISED') } },
          {
            id: 'x',
            activation: {
              trigger: 'SIGNAL',
              source: 'world:LIVE_SIGNAL',
              requirements: present('NOT_READ'),
            },
          },
        ],
      },
      copy: {
        ...WELCOME_HARBOR_MANIFEST.copy,
        statusLines: [{ text: 't', requirements: present('STATUS_ONLY') }],
      },
      entryRequirements: present('ENTRY_ONLY'),
    } as unknown as ThreeLocationManifest;

    expect(buildRequirementKeys(manifest)).toEqual({
      worldChangeKeys: ['BRIDGE_REPAIRED', 'LIGHT', 'RAISED', 'SKY'],
      itemIds: ['gem', 'lamp'],
      discoveryIds: ['cave'],
    });
  });
});

describe('buildStateDigest (GE-REQKEYS-01)', () => {
  const keys = buildRequirementKeys(WELCOME_HARBOR_MANIFEST);

  it('changes when a key the scene was built from arrives, so the mended bridge is rebuilt', () => {
    const before = buildStateDigest(keys, context([]));
    const after = buildStateDigest(keys, context(['BRIDGE_REPAIRED']));
    expect(after).not.toBe(before);
    expect(solidColliders(WELCOME_HARBOR_MANIFEST, context([])).map((s) => s.id)).toContain(
      'harbor-bridge-gap',
    );
    expect(
      solidColliders(WELCOME_HARBOR_MANIFEST, context(['BRIDGE_REPAIRED'])).map((s) => s.id),
    ).not.toContain('harbor-bridge-gap');
  });

  it('stays the same for keys, items and discoveries the scene does not read', () => {
    const base = context(['BRIDGE_REPAIRED']);
    const busier = context(['TIDE_GATE_SET', 'BRIDGE_REPAIRED', 'SOMETHING_ELSE'], {
      ownedItemIds: ['gem'],
      discoveryIds: ['harbor-tide-pool'],
    });
    expect(buildStateDigest(keys, busier)).toBe(buildStateDigest(keys, base));
    // The same scene is built from either.
    expect(solidColliders(WELCOME_HARBOR_MANIFEST, busier).map((s) => s.id)).toEqual(
      solidColliders(WELCOME_HARBOR_MANIFEST, base).map((s) => s.id),
    );
  });

  it('is unambiguous whatever the keys contain, and treats absent lists as empty', () => {
    const odd: BuildRequirementKeys = {
      worldChangeKeys: ['A,B', 'A'],
      itemIds: ['B'],
      discoveryIds: [],
    };
    expect(buildStateDigest(odd, context(['A,B']))).not.toBe(
      buildStateDigest(odd, context(['A'], { ownedItemIds: ['B'] })),
    );
    expect(buildStateDigest(odd, { worldChangeKeys: [] })).toBe('[[],[],[]]');
  });
});
