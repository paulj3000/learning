import type { IslandLocation } from '../island/locations';
import type { RewardTable } from '../rewards/types';
import { HOME_WORLD_SLUG } from '../worlds/slugs';

/**
 * Crocodile Creek: Treasure Rush 2.0's vertical slice (GitHub #136; design
 * docs/TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md). Export-only, exactly like
 * `firepeakHeartContent.ts`: it reaches Django through `manage.py load_content`, after which
 * Django is authoritative (ADR-047).
 *
 * Its own Place and 3D Area (owner decision O-1, the ADR-073 precedent), so Treasure Cove is
 * untouched. The layout and the three puzzles are seed-authored in Django
 * (`lai/apps/regions/crocodile_creek_*.py`) with the same change keys as here.
 *
 * Owner decision O-8: Snappy's chest keeps an existing reward identity, the Palm Grove Pearl. The
 * course's own rule grants that existing item; there is no new keepsake. A child who already owns
 * the Pearl (from the cove's grove chest) gets no second one.
 */

export const CREEK_PLACE_SLUG = 'crocodile-creek';

/** World changes recorded at `crocodile-creek`. */
export const CREEK_CHANGE_KEYS = {
  /** The number stones solved: the shallows gate opens and Snappy floats up as a bridge. */
  stonesCrossed: 'CROCODILE_CREEK_STONES_CROSSED',
  /** The pattern pads solved: the waterfall gate opens. */
  waterfallOpen: 'CROCODILE_CREEK_WATERFALL_OPEN',
  /** The grotto bells solved: Snappy's chest opens. Also the course's completion record. */
  treasureFound: 'CROCODILE_CREEK_TREASURE_FOUND',
} as const;

export const CREEK_PUZZLE_IDS = ['cc-number-stones', 'cc-pattern-pads', 'cc-grotto-bells'] as const;

export const CREEK_REWARD_RULE_ID = 'reward-crocodile-creek-chest';

export const CREEK_LOCATIONS: readonly IslandLocation[] = [
  {
    slug: CREEK_PLACE_SLUG,
    worldSlug: HOME_WORLD_SLUG,
    title: 'Crocodile Creek',
    tagline: 'Hop, bounce and count your way to Snappy’s treasure.',
    description:
      'Snappy the crocodile guards a creek deep in the jungle. Jump the logs, cross the creek, climb to the waterfall and ring the grotto bells. Counting, patterns and number order open the way.',
    skills: ['Counting', 'Number order', 'Patterns', 'Times tables'],
    subjectAreas: ['MATH'],
    decoration: 'A jungle trail winds past the creek. Snappy is snoozing in the shallows.',
  },
];

export const CREEK_REWARD_RULES: RewardTable = [
  {
    id: CREEK_REWARD_RULE_ID,
    trigger: { type: 'WORLD_CHANGE', changeKey: CREEK_CHANGE_KEYS.treasureFound },
    itemIds: ['palm-grove-pearl'],
    message: 'You found Snappy’s treasure!',
  },
];

/** Export-only additions to the home Island's pack: the Place. No new item, NPC or quest. */
export const CREEK_PACK_ADDITIONS = {
  worldSlug: HOME_WORLD_SLUG,
  locationSlugs: [CREEK_PLACE_SLUG],
} as const;
