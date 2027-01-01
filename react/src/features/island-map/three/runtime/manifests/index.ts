import type { ThreeLocationManifest } from '../locationManifest';
import { createSourceManifestRepository } from '../locationManifestRepository';
import { SOURCE_MANIFEST_REGISTRIES } from '../sourceManifestRegistries';
import { WELCOME_HARBOR_MANIFEST } from './welcomeHarbor';
import { PIRATE_BUILDER_BAY_MANIFEST } from './pirateBuilderBay';
import { WONDERWILD_FOREST_MANIFEST } from './wonderwildForest';
import { CLOCKWORK_HARBOR_MANIFEST } from './clockworkHarbor';
import { DRAGONS_SANCTUARY_MANIFEST } from './dragonsSanctuary';
import { STORYKEEPER_CASTLE_MANIFEST } from './storykeeperCastle';
import { CASTLE_WRITING_ROOM_MANIFEST } from './castleWritingRoom';
import { FOSSIL_RIDGE_CAMP_MANIFEST } from './fossilRidgeCamp';
import { BOLTS_WORKSHOP_MANIFEST } from './boltsWorkshop';
import { MY_ISLAND_ENABLED } from '../../../../my-island/config';
import { MY_ISLAND_MANIFEST } from '../../../../my-island/islandManifest';

/**
 * Every source-controlled location manifest. Adding an ordinary location
 * is adding its manifest here; nothing else in the runtime changes.
 */
/**
 * GE-077: the 3D island hub. A Phaser `NAVIGATE 'world'` (the Phaser harbor) taken inside a
 * Three.js world lands here instead (`navigationTarget.ts`).
 */
export const HUB_REGION_ID = WELCOME_HARBOR_MANIFEST.regionId;

const BASE_SOURCE_LOCATION_MANIFESTS: readonly ThreeLocationManifest[] = [
  WELCOME_HARBOR_MANIFEST,
  PIRATE_BUILDER_BAY_MANIFEST,
  WONDERWILD_FOREST_MANIFEST,
  CLOCKWORK_HARBOR_MANIFEST,
  DRAGONS_SANCTUARY_MANIFEST,
  STORYKEEPER_CASTLE_MANIFEST,
  CASTLE_WRITING_ROOM_MANIFEST,
  FOSSIL_RIDGE_CAMP_MANIFEST,
  BOLTS_WORKSHOP_MANIFEST,
];

/**
 * MLI-06: the manifest list for a build. My Island is added only when `VITE_LAI_MY_ISLAND_ENABLED`
 * is on (not `false`; see config.ts); with it off the list is exactly the shipped nine (a test pins the identity).
 * Taking the flag as an argument lets the flag-aware tests build both lists in one run.
 */
export function buildSourceLocationManifests(
  myIslandEnabled: boolean,
): readonly ThreeLocationManifest[] {
  return myIslandEnabled
    ? [...BASE_SOURCE_LOCATION_MANIFESTS, MY_ISLAND_MANIFEST]
    : BASE_SOURCE_LOCATION_MANIFESTS;
}

export const SOURCE_LOCATION_MANIFESTS: readonly ThreeLocationManifest[] =
  buildSourceLocationManifests(MY_ISLAND_ENABLED);

/** The repository the app uses today. */
export const sourceLocationManifestRepository = createSourceManifestRepository(
  SOURCE_LOCATION_MANIFESTS,
  SOURCE_MANIFEST_REGISTRIES,
);

/**
 * LAI-NAV-04B: bundled layouts whose entry Django decides (`serverArea`). Only the per-child
 * region repository serves them, after the server's 200.
 */
export const SERVER_AREA_MANIFESTS: readonly ThreeLocationManifest[] =
  SOURCE_LOCATION_MANIFESTS.filter((manifest) => manifest.serverArea === true);
