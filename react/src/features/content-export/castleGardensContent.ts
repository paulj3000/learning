import type { IslandLocation } from '../island/locations';
import { HOME_WORLD_SLUG } from '../worlds/slugs';

/**
 * The Enchanted Gardens: Storykeeper Castle 2.0's first wing and vertical slice, "The Garden of
 * Scattered Letters" (SC-R13-01, SC-R13-02; GitHub #172, #173; design
 * docs/STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md). Export-only, exactly like
 * `crocodileCreekContent.ts`: it reaches Django through `manage.py load_content`, after which
 * Django is authoritative (ADR-047).
 *
 * Its own Place and 3D Area (decision CD-2, the Crocodile Creek pattern and the ADR-073
 * precedent), so the shipped castle, its rooms, the Great Storybook and every child's castle
 * progress are untouched. The layout and the four puzzles are seed-authored in Django
 * (`lai/apps/regions/castle_gardens_*.py`) with the same change keys as here.
 *
 * No reward rule and no item: the restored page is the reward (decision CD-9, recommended). The
 * Great Storybook gains a garden page only with edition 3 (decision CD-7).
 */

export const GARDENS_PLACE_SLUG = 'castle-enchanted-gardens';

/** World changes recorded at `castle-enchanted-gardens`, one per learning interaction. */
export const GARDENS_CHANGE_KEYS = {
  /** L1 the Flower Gate solved: the vines unwind and the gate opens. */
  gateOpened: 'GARDEN_GATE_OPENED',
  /** L2 Letter Leap solved: the bridge of letters rises and the hedge arch opens. */
  bridgeRaised: 'GARDEN_BRIDGE_RAISED',
  /** L3 the Word Blocks solved: the terraces bloom and the bandstand hedge opens. */
  terraceBloomed: 'GARDEN_TERRACE_BLOOMED',
  /** L4 the Missing Page solved: the page flies home. Also the slice's completion record. */
  pageRestored: 'GARDEN_PAGE_RESTORED',
} as const;

export const GARDENS_PUZZLE_IDS = [
  'garden-flower-gate',
  'garden-letter-leap',
  'garden-word-blocks',
  'garden-missing-page',
] as const;

export const GARDENS_LOCATIONS: readonly IslandLocation[] = [
  {
    slug: GARDENS_PLACE_SLUG,
    worldSlug: HOME_WORLD_SLUG,
    title: 'The Enchanted Gardens',
    tagline: 'Hop, climb and spell to help the castle garden remember its words.',
    description:
      'The Inkstorm has scattered the letters of Mo Bramble’s garden behind Storykeeper Castle. Stand on the flowers, leap the letter stones, find the right word blocks and put a lost page of the Great Storybook back in order.',
    skills: ['Letters', 'Spelling', 'Rhyming', 'Story order'],
    subjectAreas: ['READING'],
    decoration: 'The flower beds are bare, and loose letters float on the pond.',
  },
];

/** Export-only additions to the home Island's pack: the Place. No new item, NPC or quest. */
export const GARDENS_PACK_ADDITIONS = {
  worldSlug: HOME_WORLD_SLUG,
  locationSlugs: [GARDENS_PLACE_SLUG],
} as const;
