import type { ResourceScope } from '@lai/game-engine/core';
import { getLocationAssets } from '../runtime/sourceLocationAssetUsage';
import {
  preloadAssets as bundledPreloadAssets,
  type AssetLoader,
  type AssetPreloadResult,
  type PreloadAssetsOptions,
} from './assetLoader';

/**
 * Scene asset preload and unload for realm transitions (ASSET-PRELOAD-01).
 *
 * A scene's asset set is read from data that already exists: the source
 * location manifests, through `getLocationAssets`, which also feeds the
 * committed `content/derived/scene-asset-index.json` and the export's
 * `locationAssets`. There is no second registry. A scene id is opaque. Today
 * it is a manifest's `IslandLocation` slug or region id, for example
 * `welcome-harbor`, `pirate-builder-bay` or `castle-writing-room`.
 * Navigation maps its own destination ids onto these; this module knows
 * nothing about portals.
 *
 * The transition pattern:
 *   `await preloadScene(nextId, nextScope)`, then `previousScope.dispose()`.
 * Assets both scenes use never drop to zero handles, so they are not reloaded.
 */

/** A scene's manifest asset ids, or `undefined` for a scene with no 3D manifest. */
export type SceneAssetResolver = (sceneId: string) => readonly string[] | undefined;

/** The shipped resolver: every asset a scene loads, low-detail LOD twins included. */
export const sourceSceneAssets: SceneAssetResolver = (sceneId) =>
  getLocationAssets(sceneId)?.map((entry) => entry.id);

export interface PreloadSceneOptions extends PreloadAssetsOptions {
  /** Defaults to the bundled loader. */
  loader?: Pick<AssetLoader, 'preloadAssets'>;
  /** Defaults to `sourceSceneAssets`. */
  sceneAssets?: SceneAssetResolver;
}

export interface ScenePreloadResult extends AssetPreloadResult {
  sceneId: string;
}

const warnedUnknownScenes = new Set<string>();

/** The scene's asset ids, sorted and deduped; `[]` (with one warning per id) for an unknown scene. */
export function sceneAssetIds(
  sceneId: string,
  sceneAssets: SceneAssetResolver = sourceSceneAssets,
): readonly string[] {
  const ids = sceneAssets(sceneId);
  if (!ids) {
    if (!warnedUnknownScenes.has(sceneId)) {
      warnedUnknownScenes.add(sceneId);
      console.warn(`scene "${sceneId}" has no asset manifest; nothing to preload`);
    }
    return [];
  }
  return [...new Set(ids)].sort();
}

/**
 * Warms the cache with a scene's assets, held by `scope` until it is disposed.
 * A missing asset never rejects by default (`onMissing: 'placeholder'`): it is
 * listed in `missing` and shows its placeholder when the scene acquires it.
 * This differs from `acquireAsset`, whose default is `'reject'`. An unknown
 * scene resolves with empty lists.
 */
export async function preloadScene(
  sceneId: string,
  scope: ResourceScope,
  options: PreloadSceneOptions = {},
): Promise<ScenePreloadResult> {
  const { loader, sceneAssets, ...preloadOptions } = options;
  const ids = sceneAssetIds(sceneId, sceneAssets);
  const preload = loader ? loader.preloadAssets : bundledPreloadAssets;
  const result = await preload(ids, scope, preloadOptions);
  return { sceneId, ...result };
}
