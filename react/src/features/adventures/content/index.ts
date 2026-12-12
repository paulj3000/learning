import type { AdventureDefinition } from '../engine/types';
import type { AgeBandValue } from '../../child-profile/constants';
import { REPAIR_THE_MOONLIGHT_BRIDGE } from './repairTheMoonlightBridge';
import { THREE_PLANKS_FOR_THE_BRIDGE } from './threePlanksForTheBridge';
import { THE_TIDE_GATE_CALCULATION } from './theTideGateCalculation';
import { THE_STORYKEEPERS_TALE } from './theStorykeepersTale';
import { QUILLS_PICTURE_STORY } from './quillsPictureStory';
import { PAINTED_WORDS_ADVENTURES } from './thePaintedWords';
import { BUZZ_AND_THE_WAGGLE_DANCE } from './buzzAndTheWaggleDance';
import { EMBER_MOUNTAIN_CHAPTER_ADVENTURES } from './emberMountainChapterAdventures';
import { DINOSAUR_EXPEDITION_ADVENTURES } from './dinosaurExpeditionAdventures';
import { ROBOT_RESCUE_ADVENTURES } from './robotRescueAdventures';
import { BUTTERFLY_GARDEN_ADVENTURES } from './butterflyGardenAdventures';
import { CASTLES_SECRET_DOOR_ADVENTURES } from './castlesSecretDoorAdventures';
import { CREATURE_CARE_COVE_ADVENTURES } from './creatureCareCoveAdventures';
import { DARK_LIGHTHOUSE_ADVENTURES } from './darkLighthouseAdventures';
import { WRITING_ROOM_STORIES } from './writingRoomStories';

/**
 * The butterfly and secret-door arc challenges carry a story-only
 * pseudo-location slug, so `getAdventureTemplatesForLocation` keeps
 * returning exactly the card-based adventure each real island location
 * already had (Phase 15). The dragon, dinosaur and robot chapters belong to
 * the secret Place their story unlocks (LAI-NAV-03 M-SEC-1): The Dragon's
 * Sanctuary, Fossil Ridge Camp and Bolt's Workshop, which had no adventure
 * of their own.
 */
export const ADVENTURE_TEMPLATES: AdventureDefinition[] = [
  REPAIR_THE_MOONLIGHT_BRIDGE,
  THREE_PLANKS_FOR_THE_BRIDGE,
  THE_TIDE_GATE_CALCULATION,
  THE_STORYKEEPERS_TALE,
  QUILLS_PICTURE_STORY,
  ...PAINTED_WORDS_ADVENTURES,
  BUZZ_AND_THE_WAGGLE_DANCE,
  ...EMBER_MOUNTAIN_CHAPTER_ADVENTURES,
  ...DINOSAUR_EXPEDITION_ADVENTURES,
  ...ROBOT_RESCUE_ADVENTURES,
  ...BUTTERFLY_GARDEN_ADVENTURES,
  ...CASTLES_SECRET_DOOR_ADVENTURES,
  // Phase 29: a second world's content, registered exactly like the first
  // world's. The engine has no notion of which island an adventure is on.
  ...CREATURE_CARE_COVE_ADVENTURES,
  // Clockwork Harbor chapter one, as three level-indexed variants of one
  // story beat (`docs/regions/clockwork.md` section 10). The engine has no
  // notion of difficulty either: `resolveAdventureForSkillLevel` picks among
  // these, and `resolveAdventureForAgeBand` still works on them unchanged.
  ...DARK_LIGHTHOUSE_ADVENTURES,
  // SC-final-B: the Writing Room's write-your-story activity, one template per band.
  ...WRITING_ROOM_STORIES,
];

export function getAdventureTemplate(slug: string): AdventureDefinition | undefined {
  return ADVENTURE_TEMPLATES.find((template) => template.slug === slug);
}

/**
 * Whether this adventure is authored for this child's age band.
 *
 * A named function rather than an inline `ageBands.includes(...)` because
 * the rule has to hold on *every* route that can start an adventure, and it
 * did not: `IslandLocationPage` checked it from Phase 2, while the
 * explorable world views (Phase 9 onward) started their `START_ADVENTURE`
 * interactions without checking at all. A child could be told "not
 * available for your age yet" on the location page and then be handed the
 * same adventure by walking into it, which is the exact failure CLAUDE.md
 * section 3 rules out ("never show content merely because it is
 * available") and the Definition of Done's "age bands are respected" means.
 *
 * Grep for this name to find every place the guarantee is enforced.
 */
export function isAdventureForAgeBand(
  template: AdventureDefinition,
  ageBand: AgeBandValue,
): boolean {
  return template.ageBands.includes(ageBand);
}

/**
 * The adventure to run at `locationSlug` for this child, preferring the one
 * the world interaction names.
 *
 * A world spot names one `templateSlug`, but a location can hold more than
 * one adventure telling the same story at different bands - Pirate Builder
 * Bay holds "Repair the Moonlight Bridge" (Pathfinder) and "Three Planks for
 * the Bridge" (Sprout). Resolving here means the authored interaction stays a
 * single entry and adding a band variant is purely a content change, rather
 * than every world view growing a branch per band.
 *
 * Returns `undefined` when the location has nothing for this band, which
 * callers must render as the authored "not available for your age yet" line
 * rather than starting something anyway.
 */
export function resolveAdventureForAgeBand(
  locationSlug: string,
  preferredSlug: string,
  ageBand: AgeBandValue,
): AdventureDefinition | undefined {
  const preferred = getAdventureTemplate(preferredSlug);
  if (preferred && isAdventureForAgeBand(preferred, ageBand)) return preferred;

  /*
    Where several templates match one band, take the gentlest.

    Until Clockwork Harbor a location never had two for the same band, and
    `adventureInvariants.test.ts` says why: this used to `.find()` the first
    match, so a second one would make which adventure a child got an accident
    of authoring order. Level-indexed variants (`skillLevel`) deliberately do
    put several at one band, because the child's Learning Profile picks
    between them - but that is `resolveAdventureForSkillLevel`'s job, and this
    function has no profile to consult. Sorting by level keeps its answer
    deterministic and makes it the easiest variant rather than an arbitrary
    one, matching the same "prefer easier on a tie" rule the adaptive selector
    uses: succeeding and carrying on beats stalling.

    Unlevelled templates sort first, so every location authored before this
    keeps exactly the behaviour it had.
  */
  return getAdventureTemplatesForLocation(locationSlug)
    .filter((template) => isAdventureForAgeBand(template, ageBand))
    .sort((a, b) => (a.skillLevel ?? 0) - (b.skillLevel ?? 0))[0];
}

/**
 * The story chapters that belong to a secret Place (LAI-NAV-03 M-SEC-1): an ordered sequence, not
 * rival adventures. The Place's card route offers the first chapter a band can play, which
 * authoring order makes chapter 1 (`resolveAdventureForAgeBand` sorts unlevelled templates
 * stably), so the one-adventure-per-band invariants skip these and check that order instead.
 */
export const SECRET_PLACE_STORY_CHAPTERS: Readonly<Record<string, readonly string[]>> = {
  'dragons-sanctuary': EMBER_MOUNTAIN_CHAPTER_ADVENTURES.map((template) => template.slug),
  'fossil-ridge-camp': DINOSAUR_EXPEDITION_ADVENTURES.map((template) => template.slug),
  'bolts-workshop': ROBOT_RESCUE_ADVENTURES.map((template) => template.slug),
};

const STORY_CHAPTER_SLUGS = new Set(Object.values(SECRET_PLACE_STORY_CHAPTERS).flat());

/**
 * A secret Place's story chapters this band can play, in story order; empty for any other Place.
 * The Place page lists these instead of one "Start" link, so it offers what its card counts
 * (LAI-NAV-03 M-SEC-1, owner decision D-B). Titles, not numbers: a story may have a chapter with
 * no adventure (the dragon's chapter 4 is narration only).
 */
export function storyChaptersForPlace(
  placeSlug: string,
  ageBand: AgeBandValue,
): AdventureDefinition[] {
  return (SECRET_PLACE_STORY_CHAPTERS[placeSlug] ?? []).flatMap((slug) => {
    const template = getAdventureTemplate(slug);
    return template && isAdventureForAgeBand(template, ageBand) ? [template] : [];
  });
}

/** Whether a template is one of a secret Place's ordered story chapters. */
export function isSecretPlaceStoryChapter(slug: string): boolean {
  return STORY_CHAPTER_SLUGS.has(slug);
}

export function getAdventureTemplatesForLocation(locationSlug: string): AdventureDefinition[] {
  return ADVENTURE_TEMPLATES.filter((template) => template.locationSlug === locationSlug);
}

export * from './learningObjectives';
export * from './thePaintedWords';
export * from './paintedWordsBank';
export * from './wonderWallQuestions';
export * from './emberMountainChapterAdventures';
export * from './dinosaurExpeditionAdventures';
export * from './robotRescueAdventures';
export * from './butterflyGardenAdventures';
export * from './castlesSecretDoorAdventures';
export * from './creatureCareCoveAdventures';
export * from './darkLighthouseAdventures';
export * from './writingRoomStories';
export {
  REPAIR_THE_MOONLIGHT_BRIDGE,
  THREE_PLANKS_FOR_THE_BRIDGE,
  THE_TIDE_GATE_CALCULATION,
  THE_STORYKEEPERS_TALE,
  QUILLS_PICTURE_STORY,
  BUZZ_AND_THE_WAGGLE_DANCE,
};
