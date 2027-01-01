import {
  ISLAND_SLOT_IDS,
  ISLAND_SNAPSHOT_SCHEMA_VERSION,
  type IslandSlotId,
  type IslandSlotSnapshot,
  type IslandSnapshot,
  type IslandVariantOption,
} from './snapshotTypes';

/**
 * Typed fixtures for the island scene tests (MLI-06) until the server snapshot (MLI-03) exists.
 * Test data only: the asset id below names no real model, and the lighthouse stays the contract's
 * `pending` reference (D5).
 */
export const FIXTURE_MODEL_ASSET_ID = 'fixture-landmark-model';

const pendingOption: IslandVariantOption = {
  variantKey: 'default',
  definitionId: 'lighthouse.default',
  assetRef: { kind: 'pending', pendingReason: 'D5_LIGHTHOUSE_ASSET' },
  isDefault: true,
};

const assetOption = (slotId: IslandSlotId): IslandVariantOption => ({
  variantKey: 'default',
  definitionId: `${slotId}.default`,
  assetRef: { kind: 'asset', assetId: FIXTURE_MODEL_ASSET_ID },
  isDefault: true,
});

const undeveloped = (slotId: IslandSlotId): IslandSlotSnapshot => ({
  slotId,
  state: 'undeveloped',
  chosen: null,
  options: [],
  revision: 0,
});

export function fixtureSnapshot(
  overrides: Partial<Record<IslandSlotId, IslandSlotSnapshot>> = {},
): IslandSnapshot {
  return {
    schemaVersion: ISLAND_SNAPSHOT_SCHEMA_VERSION,
    template: {
      templateId: 'my-island',
      templateVersion: 1,
      sceneRegionId: 'my-island',
      spawnId: 'spawn-dock',
      exitId: 'exit-home',
    },
    slots: ISLAND_SLOT_IDS.map((slotId) => overrides[slotId] ?? undeveloped(slotId)),
  };
}

export const SNAPSHOT_ALL_UNDEVELOPED = fixtureSnapshot();

export const SNAPSHOT_LIGHTHOUSE_READY = fixtureSnapshot({
  lighthouse: {
    slotId: 'lighthouse',
    state: 'ready',
    chosen: null,
    options: [pendingOption],
    revision: 0,
  },
});

export const SNAPSHOT_LIGHTHOUSE_BUILT_PENDING = fixtureSnapshot({
  lighthouse: {
    slotId: 'lighthouse',
    state: 'built',
    chosen: pendingOption,
    options: [pendingOption],
    revision: 1,
  },
});

export const SNAPSHOT_LIBRARY_BUILT_ASSET = fixtureSnapshot({
  library: {
    slotId: 'library',
    state: 'built',
    chosen: assetOption('library'),
    options: [assetOption('library')],
    revision: 1,
  },
});
