import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST } from '../island-map/three/assets/manifest';
import { sourceSceneAssets } from '../island-map/three/assets/scenePreload';
import { getSourceAssetUsage } from '../island-map/three/runtime/sourceLocationAssetUsage';
import { SOURCE_LOCATION_MANIFESTS } from '../island-map/three/runtime/manifests';
import { MY_ISLAND_MANIFEST } from './islandManifest';
import { D5_PLACEHOLDER_ASSET_ID } from './islandSlotView';

const root = resolve(__dirname, '../../../..');
const gltfPath = resolve(root, 'react/public/models/island-lighthouse-placeholder.gltf');
const provenancePath = resolve(root, 'docs/assets/ISLAND-LIGHTHOUSE-PLACEHOLDER-PROVENANCE.md');

describe('My Island placeholder lighthouse asset (MLI-06, D5)', () => {
  const entry = ASSET_MANIFEST.find((e) => e.id === D5_PLACEHOLDER_ASSET_ID);

  it('is a generated original (no licence or attribution field, like the others), served from our own path, and exists on disk', () => {
    expect(entry).toBeDefined();
    expect(entry?.licence).toBeUndefined();
    expect(entry?.attribution).toBeUndefined();
    expect(entry?.url).toBe('/models/island-lighthouse-placeholder.gltf');
    expect(existsSync(gltfPath)).toBe(true);
  });

  it('makes no external fetch: every buffer is a data URI and there are no images', () => {
    const doc = JSON.parse(readFileSync(gltfPath, 'utf8')) as {
      buffers: Array<{ uri?: string }>;
      images?: unknown[];
    };
    expect(doc.images ?? []).toHaveLength(0);
    for (const buffer of doc.buffers) expect(buffer.uri).toMatch(/^data:/);
    expect(readFileSync(gltfPath, 'utf8')).not.toMatch(/https?:\/\//);
  });

  it('stays inside the polygon budget and carries the placeholder mark', () => {
    const doc = JSON.parse(readFileSync(gltfPath, 'utf8')) as {
      accessors: Array<{ count: number }>;
      meshes: Array<{ name?: string; primitives: Array<{ indices: number }> }>;
    };
    const triangles = doc.meshes
      .flatMap((mesh) => mesh.primitives)
      .reduce((sum, primitive) => sum + doc.accessors[primitive.indices]!.count / 3, 0);
    expect(triangles).toBeLessThan(500);
    expect(readFileSync(gltfPath, 'utf8')).toContain('PlaceholderMarkRing');
  });

  it('has a provenance record stating original, no third-party source, budget and LOW handling', () => {
    expect(existsSync(provenancePath)).toBe(true);
    const text = readFileSync(provenancePath, 'utf8');
    for (const phrase of [
      D5_PLACEHOLDER_ASSET_ID,
      'scripts/generate-world-assets.ts',
      'None. No download',
      'No third-party material',
      '376 triangles',
      'LOW render tier',
      'nothing is purchased',
    ]) {
      expect(text.toLowerCase()).toContain(phrase.toLowerCase());
    }
  });

  it('is served but never preloaded: no scene lists it, so no scene preload fetches it', () => {
    expect(getSourceAssetUsage().get(D5_PLACEHOLDER_ASSET_ID) ?? []).toEqual([]);
    for (const manifest of [...SOURCE_LOCATION_MANIFESTS, MY_ISLAND_MANIFEST]) {
      expect(sourceSceneAssets(manifest.regionId) ?? [], manifest.regionId).not.toContain(
        D5_PLACEHOLDER_ASSET_ID,
      );
    }
  });

  it('is exported like every other generated original: no licence field, so no invented evidence', () => {
    const generated = ASSET_MANIFEST.filter((e) => e.licence === undefined);
    expect(generated.map((e) => e.id)).toContain(D5_PLACEHOLDER_ASSET_ID);
  });
});
