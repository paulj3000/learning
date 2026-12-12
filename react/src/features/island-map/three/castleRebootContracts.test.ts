import { describe, expect, it } from 'vitest';
import {
  getAdventureTemplate,
  getAdventureTemplatesForLocation,
  resolveAdventureForAgeBand,
} from '../../adventures/content';
import type { AdventureDefinition } from '../../adventures/engine/types';
import type { AgeBandValue } from '../../child-profile/constants';
import { findIslandDiscovery } from '../../discovery/content';
import { getQuestDefinition } from '../../quests/content';
import { THE_CASTLES_SECRET_DOOR } from '../../story/content/theCastlesSecretDoor';
import { STORYKEEPER_CASTLE_INTERACTIONS } from '../worldObjects';
import { CASTLE_CHOICE_BINDINGS } from './castleChoiceBindings';
import {
  castleSceneryFor,
  castleTaleClaims,
  EXPLORER_ADVENTURE_POINTER,
  SECRET_DOOR_SCENERY_LINE,
  isSecretDoorStoryForBand,
  taleAdventureForBand,
} from './extensions/castleTale/castleTaleClaims';
import { castleTaleViewExtension } from './extensions/castleTale/castleTaleViewExtension';
import { CASTLE_CHAMBER_INTERACTIONS } from './castleChamber';
import { CASTLE_3D_EXIT_INTERACTIONS } from './castleLayout';
import { CASTLE_OBSERVATORY_INTERACTIONS } from './castleObservatory';
import { CASTLE_TROPHY_INTERACTIONS } from './castleTrophies';
import { STORYKEEPER_CASTLE_MANIFEST } from './runtime/manifests/storykeeperCastle';

/**
 * The Storykeeper Castle Reboot's compatibility contracts
 * (`docs/regions/storykeeper_castle_contracts.md`, SC-R01-04). Each block
 * pins something the reboot promised not to change, or something a later
 * phase is designed against, so the promise fails loudly rather than drifting.
 */

const BANDS: readonly AgeBandValue[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];

/** C-1: interaction ids, kinds, gates and actions, exactly as the reboot inherited them. */
const FROZEN_INTERACTIONS = [
  'castle-story-hall START_ADVENTURE ABSENT:FIRST_STORY_TOLD',
  'castle-story-hall-told SHOW_MESSAGE PRESENT:FIRST_STORY_TOLD',
  'talk-to-keeper-quill TALK_TO ALWAYS',
  // SC-R05-03 (owner approved): an addition, not a change to an inherited interaction.
  'talk-to-professor-orion TALK_TO ALWAYS',
  'castle-character-gallery SHOW_MESSAGE ALWAYS',
  'castle-setting-tower SHOW_MESSAGE ALWAYS',
  'castle-costume-room SHOW_MESSAGE ALWAYS',
  'castle-great-library SHOW_MESSAGE ALWAYS',
  'castle-illustration-studio SHOW_MESSAGE ALWAYS',
  'castle-painted-words START_ADVENTURE ABSENT:STUDIO_PAGE_MENDED',
  'castle-painted-words-again START_ADVENTURE PRESENT:STUDIO_PAGE_MENDED',
  'castle-harbor-exit NAVIGATE ALWAYS',
  'castle-tapestry-stair DISCOVER ALWAYS',
  'castle-secret-door START_STORY ABSENT:THE_CASTLES_SECRET_DOOR_COMPLETE',
  'castle-last-bookshelf NAVIGATE PRESENT:THE_CASTLES_SECRET_DOOR_COMPLETE',
];

function describeRequirement(requirement: { type: string; changeKey?: string }): string {
  if (requirement.type === 'WORLD_CHANGE_ABSENT') return `ABSENT:${requirement.changeKey}`;
  if (requirement.type === 'WORLD_CHANGE_PRESENT') return `PRESENT:${requirement.changeKey}`;
  return requirement.type;
}

/** The world changes an adventure's WORLD_CHANGE steps write, as `locationSlug/changeKey`. */
function worldChangesWrittenBy(adventure: AdventureDefinition): string[] {
  return adventure.steps.flatMap((step) => {
    const payload = (
      step.presentation as { payload?: { changeKey?: string; locationSlug?: string } }
    ).payload;
    return step.type === 'WORLD_CHANGE' && payload?.changeKey
      ? [`${payload.locationSlug}/${payload.changeKey}`]
      : [];
  });
}

/**
 * C-5: the planned Great Storybook pages (reboot roadmap section 4.1), each
 * naming the existing record that restores it. Pages are derived, never
 * stored, so each source must be something authored content already writes.
 */
const PLANNED_PAGE_SOURCES = [
  {
    page: 'page-first-story',
    worldChange: 'storykeeper-castle/FIRST_STORY_TOLD',
    // Not Explorers: no Explorer castle mission writes it (found by this test, SC-R01-04).
    bands: ['SPROUT', 'PATHFINDER'],
  },
  {
    page: 'page-three-clues',
    worldChange: 'castle-secret-passage/SECRET_DOOR_CLUES_COLLECTED',
    bands: ['EXPLORER'],
  },
  {
    page: 'page-pattern-lock',
    worldChange: 'castle-secret-passage/CASTLE_SECRET_DOOR_OPENED',
    bands: ['EXPLORER'],
  },
  {
    page: 'page-what-was-waiting',
    worldChange: 'castle-secret-passage/THE_CASTLES_SECRET_DOOR_COMPLETE',
    bands: ['EXPLORER'],
  },
] as const;

/** Every world change a band's castle content can write, from the content itself. */
function worldChangesForBand(band: AgeBandValue): Set<string> {
  const written = new Set<string>();
  const tale = taleAdventureForBand(band);
  if (tale) worldChangesWrittenBy(tale).forEach((key) => written.add(key));
  if (isSecretDoorStoryForBand(band)) {
    for (const chapter of THE_CASTLES_SECRET_DOOR.chapters) {
      for (const scene of chapter.scenes) {
        if (scene.kind !== 'ADVENTURE') continue;
        const adventure = getAdventureTemplate(scene.templateSlug);
        if (adventure) worldChangesWrittenBy(adventure).forEach((key) => written.add(key));
      }
    }
    const completion = THE_CASTLES_SECRET_DOOR.completionWorldChange;
    if (completion) written.add(`${completion.locationSlug}/${completion.changeKey}`);
  }
  return written;
}

describe('Storykeeper Castle reboot contracts', () => {
  it('C-1: keeps every castle interaction id, action and gate the reboot inherited', () => {
    const actual = STORYKEEPER_CASTLE_INTERACTIONS.map(
      (interaction) =>
        `${interaction.id} ${interaction.action.kind} ${(interaction.requirements ?? [])
          .map(describeRequirement)
          .join(',')}`,
    );
    expect(actual).toEqual(FROZEN_INTERACTIONS);
    // The inherited interactions come first and unchanged. Anything after them is a declared
    // addition (the Trophy Room's walk-up descriptions, SC-R03-03, and the Observatory's
    // observing points, SC-R03-04, and the Secret Chamber's, SC-R03-05), never an edit.
    const carried = STORYKEEPER_CASTLE_MANIFEST.interactions;
    expect(carried.slice(0, STORYKEEPER_CASTLE_INTERACTIONS.length)).toEqual(
      STORYKEEPER_CASTLE_INTERACTIONS,
    );
    expect(carried.slice(STORYKEEPER_CASTLE_INTERACTIONS.length)).toEqual([
      // LAI-NAV-02 (D-NAV-02-B): the Writing Room's plain door, 3D only.
      ...CASTLE_3D_EXIT_INTERACTIONS,
      ...CASTLE_TROPHY_INTERACTIONS,
      ...CASTLE_OBSERVATORY_INTERACTIONS,
      ...CASTLE_CHAMBER_INTERACTIONS,
    ]);
  });

  it('C-1: keeps the tapestry secret hidden from every list', () => {
    expect(STORYKEEPER_CASTLE_MANIFEST.hiddenInteractionIds).toContain('castle-tapestry-stair');
  });

  it('C-2: castle-tale claims the story hall and secret door only for bands it hosts (AUD-1)', () => {
    const config = {
      taleInteractionId: 'castle-story-hall',
      storyInteractionId: 'castle-secret-door',
    };
    expect(castleTaleClaims('castle-story-hall', config, 'SPROUT')).toBe(true);
    expect(castleTaleClaims('castle-story-hall', config, 'PATHFINDER')).toBe(true);
    expect(castleTaleClaims('castle-story-hall', config, 'EXPLORER')).toBe(false);
    expect(castleTaleClaims('castle-secret-door', config, 'SPROUT')).toBe(false);
    expect(castleTaleClaims('castle-secret-door', config, 'PATHFINDER')).toBe(false);
    expect(castleTaleClaims('castle-secret-door', config, 'EXPLORER')).toBe(true);
    expect(castleTaleClaims('talk-to-keeper-quill', config, 'PATHFINDER')).toBe(false);
  });

  it('C-2: the registered view extension applies the same band-aware claim', () => {
    const binding = STORYKEEPER_CASTLE_MANIFEST.extensions.find(
      (extension) => extension.extensionId === 'castle-tale',
    );
    const storyHall = STORYKEEPER_CASTLE_INTERACTIONS.find((i) => i.id === 'castle-story-hall');
    const secretDoor = STORYKEEPER_CASTLE_INTERACTIONS.find((i) => i.id === 'castle-secret-door');
    if (!binding || !storyHall || !secretDoor) throw new Error('castle fixtures missing');
    const claims = (interaction: typeof storyHall, ageBand: AgeBandValue) =>
      castleTaleViewExtension.claimsInteraction?.(interaction, { ageBand, config: binding.config });
    expect(claims(storyHall, 'PATHFINDER')).toBe(true);
    expect(claims(secretDoor, 'EXPLORER')).toBe(true);
    // LAI-NAV-02: a spot this band has no mission at is claimed as scenery and let go at once
    // (one calm line at most), instead of the generic panel's refusal or a wrong adventure. The
    // claim always closes, so AUD-1's "a claim that opens nothing and never closes" cannot recur.
    expect(claims(storyHall, 'EXPLORER')).toBe(true);
    expect(claims(secretDoor, 'SPROUT')).toBe(true);
    expect(claims(secretDoor, 'PATHFINDER')).toBe(true);
  });

  it("LAI-NAV-02: band-mismatched mission spots are scenery, with a pointer to the band's own adventure", () => {
    const config = {
      taleInteractionId: 'castle-story-hall',
      storyInteractionId: 'castle-secret-door',
    };
    const spot = (id: string) => STORYKEEPER_CASTLE_INTERACTIONS.find((i) => i.id === id)!;
    // The bands each spot is a mission for are untouched.
    expect(castleSceneryFor(spot('castle-story-hall'), config, 'SPROUT')).toBeUndefined();
    expect(castleSceneryFor(spot('castle-story-hall'), config, 'PATHFINDER')).toBeUndefined();
    expect(castleSceneryFor(spot('castle-secret-door'), config, 'EXPLORER')).toBeUndefined();
    expect(castleSceneryFor(spot('castle-painted-words'), config, 'PATHFINDER')).toBeUndefined();
    // An Explorer is pointed at the secret door; never told "not available".
    expect(castleSceneryFor(spot('castle-story-hall'), config, 'EXPLORER')).toEqual({
      line: EXPLORER_ADVENTURE_POINTER,
    });
    expect(castleSceneryFor(spot('castle-painted-words'), config, 'EXPLORER')).toEqual({
      line: EXPLORER_ADVENTURE_POINTER,
    });
    // A Sprout at the painted wall sees a wall, not Quill's Picture Story through the fallback.
    expect(castleSceneryFor(spot('castle-painted-words'), config, 'SPROUT')).toEqual({
      line: null,
    });
    // Younger children at the secret door are not sent to a story page that refuses them.
    for (const band of ['SPROUT', 'PATHFINDER'] as const) {
      expect(castleSceneryFor(spot('castle-secret-door'), config, band)).toEqual({
        line: SECRET_DOOR_SCENERY_LINE,
      });
    }
    // Nothing else in the castle is touched.
    expect(castleSceneryFor(spot('talk-to-keeper-quill'), config, 'EXPLORER')).toBeUndefined();
    for (const line of [EXPLORER_ADVENTURE_POINTER, SECRET_DOOR_SCENERY_LINE]) {
      expect(line).not.toMatch(/—|not available/);
    }
  });

  it('C-3: every band has exactly one castle mission, authored for that band', () => {
    expect(taleAdventureForBand('SPROUT')?.slug).toBe('quills-picture-story');
    expect(taleAdventureForBand('PATHFINDER')?.slug).toBe('the-storykeepers-tale');
    expect(isSecretDoorStoryForBand('EXPLORER')).toBe(true);
    for (const band of BANDS) {
      const missions = [taleAdventureForBand(band), isSecretDoorStoryForBand(band) || undefined];
      expect(missions.filter(Boolean)).toHaveLength(1);
      const tale = taleAdventureForBand(band);
      if (tale) expect(tale.ageBands).toContain(band);
    }
  });

  it('C-4: every 3D binding names a step and option the authored content owns', () => {
    for (const binding of CASTLE_CHOICE_BINDINGS) {
      const adventure = getAdventureTemplate(binding.templateSlug);
      const step = adventure?.steps.find((candidate) => candidate.id === binding.stepId);
      // A choice step's options, or an ordering step's items: either way, ids the content owns.
      const presentation = step?.presentation as
        { options?: readonly { id: string }[]; items?: readonly { id: string }[] } | undefined;
      const ids = [...(presentation?.options ?? []), ...(presentation?.items ?? [])].map(
        (option) => option.id,
      );
      expect(ids, binding.entityId).toContain(binding.optionId);
    }
    expect(STORYKEEPER_CASTLE_MANIFEST.adventureBindings).toBe(CASTLE_CHOICE_BINDINGS);
  });

  it.each(PLANNED_PAGE_SOURCES)(
    'C-5: $page is restorable from a world change its bands already write',
    ({ worldChange, bands }) => {
      for (const band of bands) {
        expect(worldChangesForBand(band), `${band}`).toContain(worldChange);
      }
    },
  );

  it('C-5: the hidden page comes from a discovery that exists and a hidden interaction', () => {
    expect(findIslandDiscovery('castle-tapestry-stair')).not.toBeNull();
    const tapestry = STORYKEEPER_CASTLE_INTERACTIONS.find(
      (interaction) => interaction.id === 'castle-tapestry-stair',
    );
    expect(tapestry?.action).toEqual({ kind: 'DISCOVER', discoveryId: 'castle-tapestry-stair' });
  });

  it('C-5: every band can restore at least one page, so no band sees an empty Storybook', () => {
    for (const band of BANDS) {
      const restorable = PLANNED_PAGE_SOURCES.filter((page) =>
        (page.bands as readonly AgeBandValue[]).includes(band),
      );
      expect(restorable.length, band).toBeGreaterThan(0);
    }
  });

  it('C-6: the island quest the Storybook quest will be modelled on still names castle content', () => {
    const quest = getQuestDefinition('tell-a-story-together');
    expect(quest?.giverNpcId).toBe('keeper-quill');
    const objectives = quest?.stages.flatMap((stage) => stage.objectives) ?? [];
    expect(objectives).toContainEqual(
      expect.objectContaining({ kind: 'SOLVE', adventureSlug: 'the-storykeepers-tale' }),
    );
  });
});

describe('M-SEC-1: the secret-door chapters stay story-only (LAI-NAV-02)', () => {
  it('never resolve at the castle Place, so no castle spot or card launches one standalone', () => {
    const castleTemplates = getAdventureTemplatesForLocation('storykeeper-castle').map(
      (t) => t.slug,
    );
    expect(castleTemplates.some((slug) => slug.startsWith('secret-door-chapter'))).toBe(false);
    // An Explorer at the story hall or the painted wall resolves to nothing (scenery), not chapter 1.
    expect(
      resolveAdventureForAgeBand('storykeeper-castle', 'the-storykeepers-tale', 'EXPLORER'),
    ).toBeUndefined();
    expect(
      resolveAdventureForAgeBand('storykeeper-castle', 'the-painted-words', 'EXPLORER'),
    ).toBeUndefined();
  });

  it('keep their pseudo-location, which their world changes and the Great Storybook are keyed on', () => {
    for (const slug of [
      'secret-door-chapter-1-three-clues',
      'secret-door-chapter-2-pattern-lock',
    ]) {
      const template = getAdventureTemplate(slug);
      expect(template?.locationSlug, slug).toBe('castle-secret-passage');
      expect(template?.ageBands, slug).toEqual(['EXPLORER']);
    }
  });
});
