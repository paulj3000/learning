import { ApiError, type ApiErrorKind } from '../../api/errors';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import type { PlayApi } from '../../api/play/playApi';
import {
  InvalidLocationManifestError,
  LocationManifestNotFoundError,
  type LocationManifestRepository,
} from '../island-map/three/runtime/locationManifestRepository';
import { SOURCE_MANIFEST_REGISTRIES } from '../island-map/three/runtime/sourceManifestRegistries';
import {
  SERVER_AREA_MANIFESTS,
  sourceLocationManifestRepository,
} from '../island-map/three/runtime/manifests';
import { BOLTS_WORKSHOP_MANIFEST } from '../island-map/three/runtime/manifests/boltsWorkshop';
import { ISLAND_LOCATIONS } from '../island/locations';
import { bootstrapJson } from '../../test/playFixtures';
import { createRegionManifestRepository } from './regionManifestRepository';

/**
 * LAI-NAV-04B (owner decision D1 option B, 2026-12-08): Bolt's Workshop is a bundled 3D layout
 * whose entry Django decides. The scene is served only on the server's 200 for this child; there
 * is no client unlock, age band rule or cached answer, and every failure keeps it closed.
 */

const REGION = 'bolts-workshop';

/** What LAI 06's `GET regions/bolts-workshop/` answers for a child allowed in (#318). */
function openBootstrap(scene: Record<string, unknown> = { bundledManifest: REGION }) {
  return read(
    bootstrapJson({
      region: {
        regionId: REGION,
        title: "Bolt's Workshop",
        locationSlug: 'bolts-workshop',
        version: 1,
        scene: { ...scene, copy: { title: "Bolt's Workshop" }, environment: {} },
      },
      spawn: {
        checkpointId: 'bolts-workshop:door',
        label: 'the workshop door',
        x: -8.5,
        z: 0,
        yaw: 0,
      },
      npcs: [],
      objects: [],
      chests: [],
    }),
    parse.regionBootstrap,
  );
}

function repositoryWith(getRegion: PlayApi['getRegion']): LocationManifestRepository {
  return createRegionManifestRepository({
    source: sourceLocationManifestRepository,
    api: { getRegion } as PlayApi,
    registries: SOURCE_MANIFEST_REGISTRIES,
    worldSlugFor: (slug) => ISLAND_LOCATIONS.find((location) => location.slug === slug)?.worldSlug,
    serverAreas: SERVER_AREA_MANIFESTS,
  });
}

describe("Bolt's Workshop: rendered only on the server's 200 (D1 option B)", () => {
  it('is the one server Area among the bundled manifests', () => {
    expect(SERVER_AREA_MANIFESTS.map((manifest) => manifest.regionId)).toEqual([REGION]);
  });

  it('serves the bundled scene after a 200 naming this Area and manifest', async () => {
    const getRegion = vi.fn(async () => openBootstrap());
    const manifest = await repositoryWith(getRegion).getPublished(REGION);
    expect(getRegion).toHaveBeenCalledWith(REGION);
    expect(manifest).toBe(BOLTS_WORKSHOP_MANIFEST);
  });

  it('asks the server on every visit: no cached unlock (a refresh or direct address asks again)', async () => {
    let open = true;
    const getRegion = vi.fn(async () => {
      if (open) return openBootstrap();
      throw new ApiError('not_found');
    });
    const repository = repositoryWith(getRegion);
    await expect(repository.getPublished(REGION)).resolves.toBe(BOLTS_WORKSHOP_MANIFEST);
    open = false;
    await expect(repository.getPublished(REGION)).rejects.toBeInstanceOf(
      LocationManifestNotFoundError,
    );
    expect(getRegion).toHaveBeenCalledTimes(2);
  });

  it('a 404 (locked, a Sprout, another family, unpublished) is the calm "not open yet"', async () => {
    const repository = repositoryWith(async () => {
      throw new ApiError('not_found');
    });
    await expect(repository.getPublished(REGION)).rejects.toBeInstanceOf(
      LocationManifestNotFoundError,
    );
  });

  it.each<ApiErrorKind>(['conflict', 'forbidden', 'unauthenticated', 'unavailable', 'network'])(
    'a %s failure keeps it closed ("couldn\'t be loaded"), never the scene',
    async (kind) => {
      const repository = repositoryWith(async () => {
        throw new ApiError(kind);
      });
      await expect(repository.getPublished(REGION)).rejects.toMatchObject({ kind });
    },
  );

  it.each([
    ['another manifest', { bundledManifest: 'something-else' }],
    ['no bundled manifest', {}],
  ])('a 200 naming %s stays closed', async (_name, scene) => {
    const repository = repositoryWith(async () => openBootstrap(scene));
    await expect(repository.getPublished(REGION)).rejects.toBeInstanceOf(
      InvalidLocationManifestError,
    );
  });

  it('a 200 for a different Area stays closed', async () => {
    const other = openBootstrap();
    const repository = repositoryWith(async () => ({
      ...other,
      region: { ...other.region, regionId: 'treasure-rush-cove' },
    }));
    await expect(repository.getPublished(REGION)).rejects.toBeInstanceOf(
      InvalidLocationManifestError,
    );
  });

  it('the source repository alone never serves it (a build without the Django API)', async () => {
    await expect(sourceLocationManifestRepository.getPublished(REGION)).rejects.toBeInstanceOf(
      LocationManifestNotFoundError,
    );
  });

  it("serves the child's platforming setting from the same answer", async () => {
    const repository = repositoryWith(async () => openBootstrap());
    await repository.getPublished(REGION);
    expect(repository.platformingRangeFor?.(REGION)).toBeDefined();
  });
});
