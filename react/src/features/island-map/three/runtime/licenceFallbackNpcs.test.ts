import { describe, expect, it } from 'vitest';
import { getAssetManifestEntry } from '../assets/manifest';
import { NPC_SPOTS } from '../clockworkHarborRegion';
import { locationAssetIds } from './locationAssetUsage';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { SOURCE_ASSET_USAGE_SOURCES } from './sourceLocationAssetUsage';

/**
 * ASSET-LIC-04 (licence audit C1, `docs/assets/LICENCE-AUDIT-2026-12-12.md`): the Quaternius
 * Modular Men models have no archived CC0 evidence, so no shipped scene may wear them. Their
 * manifest entries and files are kept (nothing is deleted, and `cloneAsset.test.ts` still uses
 * the rig), so this guards the references, not the manifest.
 */
const WITHHELD = ['npc-harbor-master', 'npc-professor-ticktock'] as const;

describe('licence fallback NPCs (C1)', () => {
  it('no shipped location scene uses a withheld model', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      const ids = locationAssetIds(manifest, SOURCE_ASSET_USAGE_SOURCES);
      for (const withheld of WITHHELD) {
        expect(ids, `${manifest.locationSlug ?? manifest.regionId} uses ${withheld}`).not.toContain(
          withheld,
        );
      }
    }
  });

  it('gives Clockwork Harbor two distinct generated characters with no third-party licence', () => {
    const assets = NPC_SPOTS.map((npc) => npc.assetId);
    expect(assets).toEqual(['npc-pip', 'npc-quill']);
    for (const assetId of assets) {
      const entry = getAssetManifestEntry(assetId);
      expect(entry.kind).toBe('character');
      expect(entry.licence, `${assetId} is generated, not imported`).toBeUndefined();
      expect(entry.clips).toContain('Idle');
    }
  });

  it('keeps the withheld entries, so restoring them is a reference change only', () => {
    for (const withheld of WITHHELD) {
      expect(getAssetManifestEntry(withheld).url).toBe(`/models/${withheld}.gltf`);
    }
  });
});
