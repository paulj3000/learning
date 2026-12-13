import {
  djangoAssetResolverFor,
  type DjangoAssetResolver,
} from '../../api/assets/djangoAssetResolver';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../../api/config';
import {
  createAssetLoader,
  enableKtx2Textures,
  type AssetLoader,
} from '../island-map/three/assets/assetLoader';
import type { AssetResolver } from '../island-map/three/assets/assetResolver';
import {
  DEFAULT_LOCATION_ENGINE_DEPS,
  envMaterialsFrom,
  type LocationEngineAssets,
} from '../island-map/three/runtime/createLocationEngine';
import type { LocationManifestRepository } from '../island-map/three/runtime/locationManifestRepository';

/**
 * Where a region's 3D models come from (TR-10, docs/ASSET_LIBRARY.md section 15).
 *
 * A region the play API serves (Treasure Cove) loads every model through the
 * Django asset library: the scene names a stable asset id, Django answers
 * with the published version's URL, and the shared loader fetches it. What an
 * administrator publishes and makes the default is what the child sees on
 * the next visit, with no new React build. Ids with nothing published fall
 * back to the bundled files, and a model neither can supply draws the
 * runtime's placeholder (TR-7a).
 *
 * Source-controlled regions keep the bundled loader exactly as before.
 *
 * Call it once per visit: each visit gets its own resolver and loader, so it
 * asks Django again and a newly published default is picked up on re-entry.
 * Within a visit, parsed models are cached by id as usual.
 */
export function regionAssetsFor(
  childId: string,
  regionId: string,
  source: LocationManifestRepository,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
  resolverFor: (childId: string, config: DjangoApiConfig) => AssetResolver = djangoAssetResolverFor,
): LocationEngineAssets {
  if (source.listRegionIds().includes(regionId)) {
    // Bundled models, but the Asset Manager's collision profiles still apply (one request).
    if (!childId) return DEFAULT_LOCATION_ENGINE_DEPS.assets;
    const profiles = resolverFor(childId, config);
    return hasCollisionProfiles(profiles)
      ? {
          ...DEFAULT_LOCATION_ENGINE_DEPS.assets,
          collisionProfiles: (ids) => profiles.collisionProfiles(ids),
        }
      : DEFAULT_LOCATION_ENGINE_DEPS.assets;
  }
  const resolver = resolverFor(childId, config);
  return {
    ...engineAssetsFrom(
      createAssetLoader(resolver),
      hasCollisionProfiles(resolver) ? resolver : undefined,
    ),
    // LAI-ENV-04: Asset Library materials and surface textures, through the same resolver.
    envMaterials: envMaterialsFrom(resolver),
  };
}

function hasCollisionProfiles(resolver: AssetResolver): resolver is DjangoAssetResolver {
  return typeof (resolver as Partial<DjangoAssetResolver>).collisionProfiles === 'function';
}

/**
 * The engine's view of one loader, and of its resolver's collision profiles
 * when it has them. `attachRenderer` gives this loader (and every other game
 * loader) KTX2 support for the engine's renderer, through the app-wide
 * reference-counted KTX2 loader (`ktx2Support`, ADR-070), so a published KTX2
 * model in region play decodes like a bundled one.
 */
export function engineAssetsFrom(
  loader: AssetLoader,
  profiles?: Pick<DjangoAssetResolver, 'collisionProfiles'>,
): LocationEngineAssets {
  return {
    loadModel: (assetId) => loader.loadAsset(assetId),
    instanced: (assetId, placements, scope) =>
      loader.acquireInstancedMesh(assetId, placements, scope),
    withLod: (assetId) => loader.instantiateWithLod(assetId),
    ...(profiles ? { collisionProfiles: (ids) => profiles.collisionProfiles(ids) } : {}),
    attachRenderer: (renderer) => enableKtx2Textures(renderer),
  };
}
