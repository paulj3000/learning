import { createWorldExtensionRegistry } from '../runtime/extensionRegistry';
import { tideTrialSceneExtension } from './tideTrial/tideTrialScene';
import { clockworkMachineryExtension } from './clockworkMachinery/clockworkMachineryScene';
import { sanctuaryArtExtension } from './sanctuaryArt/sanctuaryArtScene';
import { castleTaleExtension } from './castleTale/castleTaleScene';
import { regionPlaySceneExtension } from './regionPlay/regionPlayScene';
import { createEngineBridgeExtension } from '../../../game-engine/bridge/engineBridge';
import { currentClaimsBinding, forwardClaim } from '../runtime/gameplayClaimSink';
import { livingWorldExtension } from './livingWorld/livingWorldScene';
import { VIEW_EXTENSION_IDS } from './viewExtensionIds';
import { MY_ISLAND_ENABLED } from '../../../my-island/config';
import { myIslandSlotsExtension } from '../../../my-island/islandSlotsScene';

/**
 * Every bespoke world mechanic the app ships (ADR-032). A manifest names an
 * extension by id; the generic runtime finds it here and never imports a
 * mechanic directly. Registering a new one is adding it to these lists.
 *
 * - `tide-trial`: "Beat the Tide", Pirate Builder Bay's Explorer bridge
 *   repair (engine Phase 7).
 * - `clockwork-machinery`: Clockwork Harbor's placeholder machinery - the
 *   lighthouse mechanism, the lamp, the clock hand, the golden gears
 *   (engine Phase 9).
 * - `adaptive-adventure-entrance`: a spot that opens whichever authored
 *   variant a child's demonstrated skill is ready for (engine Phase 9).
 * - `sanctuary-art`: the Dragon's Sanctuary's placeholder art - the hearth,
 *   the rune sockets, the sealed gates, Ember's silhouette (engine Phase 9).
 * - `castle-tale`: Storykeeper Castle's learning, which runs in the room -
 *   the state variants, Quill's gestures, the three seating puzzles, the
 *   easel, and the in-world adventure and story hosts (engine Phase 9).
 * - `living-world`: the Living World Engine's gentle day in a realm that binds it, only when
 *   `VITE_LAI_LWE_ENABLED=true` (LWE-20; no manifest binds it otherwise).
 * - `region-play`: a region published from Django (TR-7): draws its chests
 *   from the child's server state and hands its NPC and chest interactions
 *   to the play API.
 */
export const SOURCE_WORLD_EXTENSIONS = createWorldExtensionRegistry([
  tideTrialSceneExtension,
  clockworkMachineryExtension,
  sanctuaryArtExtension,
  castleTaleExtension,
  regionPlaySceneExtension,
  livingWorldExtension,
  // GE-070 / GE-065: Game Engine Core capabilities inside the live runtime for an Area whose
  // scene declares `engineBridge`. Claims go to the visit's sink (E15) once its session exists.
  createEngineBridgeExtension({ onGameplayEvent: forwardClaim, claims: currentClaimsBinding }),
  // MLI-06: the island's landmark sites, only in a build with VITE_LAI_MY_ISLAND_ENABLED=true.
  ...(MY_ISLAND_ENABLED ? [myIslandSlotsExtension] : []),
]);

/** Every extension id with a scene half, a React half, or both. */
export const SOURCE_EXTENSION_IDS: readonly string[] = [
  ...new Set([...SOURCE_WORLD_EXTENSIONS.ids(), ...VIEW_EXTENSION_IDS]),
];
