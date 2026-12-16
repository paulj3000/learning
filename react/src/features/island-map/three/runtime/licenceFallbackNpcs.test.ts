import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST, getAssetManifestEntry } from '../assets/manifest';
import { NPC_SPOTS } from '../clockworkHarborRegion';
import { locationAssetIds } from './locationAssetUsage';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { SOURCE_ASSET_USAGE_SOURCES } from './sourceLocationAssetUsage';

/**
 * ASSET-LIC-04 (licence audit C1, `docs/assets/LICENCE-AUDIT-2026-12-12.md`): the Quaternius
 * Modular Men models have no archived CC0 evidence, so no shipped scene may wear them. ASSET-LIC-09
 * (owner decision OD-22) then removed their manifest entries and files, so the site no longer
 * serves them; the rig tests use the original rigged test character instead.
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

  it('no longer ships the withheld models: no manifest entry, no file in the site build', () => {
    const ids = new Set(ASSET_MANIFEST.map((entry) => entry.id));
    for (const withheld of WITHHELD) {
      expect(ids.has(withheld), `${withheld} is still in ASSET_MANIFEST`).toBe(false);
      const file = resolve(process.cwd(), 'public/models', `${withheld}.gltf`);
      expect(existsSync(file), `${withheld}.gltf is still in react/public`).toBe(false);
    }
  });
});
