import { getAdventureTemplate, resolveAdventureForAgeBand } from '../../../../adventures/content';
import {
  PAINTED_WORDS_AGAIN_SLUG,
  PAINTED_WORDS_SLUG,
} from '../../../../adventures/content/thePaintedWords';
import type { WorldInteraction } from '../../../worldObjects';
import { THE_STORYKEEPERS_TALE } from '../../../../adventures/content/theStorykeepersTale';
import type { AdventureDefinition } from '../../../../adventures/engine/types';
import type { AgeBandValue } from '../../../../child-profile/constants';
import { isStoryForAgeBand } from '../../../../story/engine/eligibility';
import { THE_CASTLES_SECRET_DOOR } from '../../../../story/content/theCastlesSecretDoor';
import type { CastleTaleConfig } from './castleTaleConfig';

/** Which adventure this band tells with Quill (SC-10): the Tale, the Picture Story, or none. */
export function taleAdventureForBand(ageBand: AgeBandValue): AdventureDefinition | undefined {
  return resolveAdventureForAgeBand(
    THE_STORYKEEPERS_TALE.locationSlug,
    THE_STORYKEEPERS_TALE.slug,
    ageBand,
  );
}

/** ADR-027: the Story Engine's own gate, asked rather than restated here. */
export function isSecretDoorStoryForBand(ageBand: AgeBandValue): boolean {
  return isStoryForAgeBand(THE_CASTLES_SECRET_DOOR, ageBand);
}

/**
 * Whether `castle-tale` takes over an interaction for this band
 * (Storykeeper Castle Reboot audit, finding AUD-1). It claims the story
 * hall and the secret door only when it will actually host something there.
 * A claim it cannot honour would open nothing and never close, so an
 * interaction this band has no castle mission for stays with the generic
 * panel instead.
 */
export function castleTaleClaims(
  interactionId: string,
  config: Pick<CastleTaleConfig, 'taleInteractionId' | 'storyInteractionId'>,
  ageBand: AgeBandValue,
): boolean {
  if (interactionId === config.taleInteractionId)
    return taleAdventureForBand(ageBand) !== undefined;
  if (interactionId === config.storyInteractionId) return isSecretDoorStoryForBand(ageBand);
  return false;
}

/**
 * SC-JMP: the Painted Words, hosted in the Illustration Studio so its three painted pads can
 * answer. `castle-tale` takes over the wall's two interactions (first play and replay) only for a
 * band the mission is authored for (Pathfinders); any other band leaves the wall to the generic
 * panel, and a claim is never made that would open nothing (C-2).
 */
export function paintedWordsAdventureFor(
  interaction: Pick<WorldInteraction, 'action'>,
  ageBand: AgeBandValue,
): AdventureDefinition | undefined {
  if (interaction.action.kind !== 'START_ADVENTURE') return undefined;
  const { templateSlug } = interaction.action;
  if (templateSlug !== PAINTED_WORDS_SLUG && templateSlug !== PAINTED_WORDS_AGAIN_SLUG) {
    return undefined;
  }
  const template = getAdventureTemplate(templateSlug);
  return template && template.ageBands.includes(ageBand) ? template : undefined;
}

/** What an Explorer hears at a castle mission that is not theirs: where theirs is (LAI-NAV-02). */
export const EXPLORER_ADVENTURE_POINTER =
  'Your castle adventure is in the Great Library. Look for the door with no handle.';

/** What a younger child hears at the secret door, which is the Explorers' story (LAI-NAV-02). */
export const SECRET_DOOR_SCENERY_LINE =
  'A door with no handle. It stays shut for now. The Writing Room has its own door on this wall.';

/**
 * LAI-NAV-02 (castle-local, agreed with LAI 04 as option (a)): a castle mission spot that this
 * band has no mission at. Walking up to one used to open the generic panel with "This adventure
 * is not available for your age yet" (an Explorer at the story hall or the painted wall), launch
 * the wrong adventure through the band fallback (a Sprout at the painted wall got Quill's Picture
 * Story), or offer a story page that then refused the child (a Sprout or Pathfinder at the secret
 * door). `castle-tale` now claims these and treats them as scenery, with at most one calm line
 * saying where this child's own adventure is. `undefined` when the spot is this band's mission
 * (or not a mission spot at all), so it is handled exactly as before.
 */
export function castleSceneryFor(
  interaction: Pick<WorldInteraction, 'id' | 'action'>,
  config: Pick<CastleTaleConfig, 'taleInteractionId' | 'storyInteractionId'>,
  ageBand: AgeBandValue,
): { line: string | null } | undefined {
  if (interaction.id === config.taleInteractionId && !taleAdventureForBand(ageBand)) {
    return { line: isSecretDoorStoryForBand(ageBand) ? EXPLORER_ADVENTURE_POINTER : null };
  }
  if (interaction.id === config.storyInteractionId && !isSecretDoorStoryForBand(ageBand)) {
    return { line: SECRET_DOOR_SCENERY_LINE };
  }
  if (
    interaction.action.kind === 'START_ADVENTURE' &&
    (interaction.action.templateSlug === PAINTED_WORDS_SLUG ||
      interaction.action.templateSlug === PAINTED_WORDS_AGAIN_SLUG) &&
    !paintedWordsAdventureFor(interaction, ageBand)
  ) {
    return { line: isSecretDoorStoryForBand(ageBand) ? EXPLORER_ADVENTURE_POINTER : null };
  }
  return undefined;
}
