import { describe, expect, it } from 'vitest';
import {
  ADVENTURE_TEMPLATES,
  getAdventureTemplate,
  resolveAdventureForAgeBand,
} from '../adventures/content';
import type { AdventureDefinition } from '../adventures/engine';
import { tryParseAdaptiveEntranceConfig } from '../island-map/three/extensions/adaptiveAdventureEntrance/adaptiveAdventureEntranceConfig';
import { SOURCE_LOCATION_MANIFESTS } from '../island-map/three/runtime/manifests';
import { QUEST_DEFINITIONS } from './content';
import { advanceQuest } from './quest';
import { EMPTY_QUEST_CONTEXT, type QuestDefinition, type QuestState } from './types';

/**
 * Every quest can be finished by every band it is offered to (OD-38, OD-39, OD-40; LAI-09's
 * guards, 2026-12-14). Two traps were found by hand, one quest at a time, and these guards find
 * them for every quest:
 *
 * (a) **Band.** A required SOLVE names an adventure that serves every band the quest is offered
 *     to. A required BUILD on a key that adventures record has, for every such band, an adventure
 *     serving that band that records it. (tell-a-story-together offered EXPLORER a Pathfinder-only
 *     adventure; OD-40 removed the band. repair-the-bridge's SOLVE named the Pathfinder bridge
 *     adventure; OD-39 made it a BUILD.)
 * (b) **Variant.** A required SOLVE names the only adventure a child of the quest's bands can be
 *     served at that spot. If an entrance can serve another variant (the adaptive entrance by
 *     Learning Profile level, or `resolveAdventureForAgeBand` by band), finishing that variant
 *     would not count, and the stage must complete on the world change every variant records
 *     instead. (light-the-harbor's SOLVE named the groups variant; OD-39 made it a BUILD.)
 *
 * No case is expected to fail: no owner decision leaves a quest unfixed.
 */

const ADAPTIVE_ENTRANCE = 'adaptive-adventure-entrance';

/** The variant sets an adaptive entrance chooses between, from every shipped manifest. */
const ENTRANCE_VARIANTS: readonly (readonly string[])[] = SOURCE_LOCATION_MANIFESTS.flatMap(
  (manifest) =>
    manifest.extensions
      .filter((binding) => binding.extensionId === ADAPTIVE_ENTRANCE)
      .map((binding) => tryParseAdaptiveEntranceConfig(binding.config)?.variantSlugs ?? []),
);

function requiredObjectives(quest: QuestDefinition) {
  return quest.stages.flatMap((stage) =>
    stage.objectives
      .filter((objective) => !objective.optional)
      .map((objective) => ({ stageId: stage.id, objective })),
  );
}

function recordedKeys(adventure: AdventureDefinition): string[] {
  return adventure.steps
    .map((step) => step.presentation)
    .filter((presentation) => presentation.kind === 'world-change')
    .map((presentation) => presentation.payload.changeKey);
}

/** Every adventure that records `key`. */
function producersOf(key: string): AdventureDefinition[] {
  return ADVENTURE_TEMPLATES.filter((adventure) => recordedKeys(adventure).includes(key));
}

/** What a child of `band` could be served in place of `slug`, at its spot. */
function servedInsteadOf(slug: string, bands: readonly string[]): Set<string> {
  const adventure = getAdventureTemplate(slug);
  const served = new Set<string>();
  if (!adventure) return served;
  for (const band of bands) {
    const resolved = resolveAdventureForAgeBand(
      adventure.locationSlug,
      slug,
      band as AdventureDefinition['ageBands'][number],
    );
    if (resolved) served.add(resolved.slug);
  }
  for (const variants of ENTRANCE_VARIANTS) {
    if (!variants.includes(slug)) continue;
    for (const variant of variants) {
      const template = getAdventureTemplate(variant);
      if (template && template.ageBands.some((band) => bands.includes(band))) served.add(variant);
    }
  }
  return served;
}

describe('quest reachability guards', () => {
  it('finds the adaptive entrances it guards', () => {
    // Vacuity: the lighthouse entrance is the reason guard (b) exists.
    expect(
      ENTRANCE_VARIANTS.some((variants) => variants.includes('the-dark-lighthouse-groups')),
    ).toBe(true);
  });

  describe('(a) band: every required objective can be met by every band the quest is offered to', () => {
    for (const quest of QUEST_DEFINITIONS) {
      it(quest.id, () => {
        const problems: string[] = [];
        for (const { stageId, objective } of requiredObjectives(quest)) {
          if (objective.kind === 'SOLVE') {
            const adventure = getAdventureTemplate(objective.adventureSlug);
            for (const band of quest.ageBands) {
              if (!adventure?.ageBands.includes(band)) {
                problems.push(
                  `${stageId}/${objective.id}: ${objective.adventureSlug} has no ${band}`,
                );
              }
            }
          }
          if (objective.kind === 'BUILD') {
            const producers = producersOf(objective.changeKey);
            if (producers.length === 0) continue; // written by a quest, story or region, not an adventure
            for (const band of quest.ageBands) {
              if (!producers.some((adventure) => adventure.ageBands.includes(band))) {
                problems.push(
                  `${stageId}/${objective.id}: no ${band} adventure records ${objective.changeKey}`,
                );
              }
            }
          }
        }
        expect(problems).toEqual([]);
      });
    }
  });

  describe('(b) variant: a required SOLVE names the only adventure its spot can serve', () => {
    for (const quest of QUEST_DEFINITIONS) {
      it(quest.id, () => {
        const problems: string[] = [];
        for (const { stageId, objective } of requiredObjectives(quest)) {
          if (objective.kind !== 'SOLVE') continue;
          const served = [...servedInsteadOf(objective.adventureSlug, quest.ageBands)].sort();
          if (served.length !== 1 || served[0] !== objective.adventureSlug) {
            problems.push(
              `${stageId}/${objective.id}: names ${objective.adventureSlug} but a child can be served ${served.join(', ')}; use BUILD on the shared world change`,
            );
          }
        }
        expect(problems).toEqual([]);
      });
    }
  });
});

/**
 * OD-39: a child stuck on the repair stage before the change (they played another variant, so
 * they hold the key but never met the SOLVE) advances the next time the journal re-evaluates
 * their quests (`syncQuestProgress` runs `advanceQuest` and saves). The client engine finishes
 * the quest from the key alone; the server accepts that claim (`test_od39_build_on_world_change`).
 */
describe('OD-39: a child stuck on the repair stage advances on the client refresh', () => {
  const STUCK = [
    {
      questId: 'light-the-harbor',
      key: 'CLOCKWORK_LIGHTHOUSE_FIXED',
      first: 'hear-the-harbor-master-out',
      talk: 'lighthouse-talk-to-harbor-master',
      stage: 'restart-the-machine',
      objective: 'lighthouse-solve',
      last: 'the-lamp-turns-again',
    },
    {
      questId: 'repair-the-bridge',
      key: 'BRIDGE_REPAIRED',
      first: 'hear-pip-out',
      talk: 'bridge-talk-to-pip',
      stage: 'fix-the-bridge',
      objective: 'bridge-solve-adventure',
      last: 'bridge-stands-again',
    },
  ] as const;

  for (const stuck of STUCK) {
    it(`${stuck.questId}: the key alone completes both remaining stages, keeping what was done`, () => {
      const quest = QUEST_DEFINITIONS.find((definition) => definition.id === stuck.questId);
      if (!quest) throw new Error(`${stuck.questId} is missing`);
      const state: QuestState = {
        questId: stuck.questId,
        status: 'ACTIVE',
        currentStageId: stuck.stage,
        completedStageIds: [stuck.first],
        completedObjectiveIds: [stuck.talk],
        startedAt: '2026-12-01T00:00:00.000Z',
      };
      const without = advanceQuest(quest, state, EMPTY_QUEST_CONTEXT);
      expect(without.changed).toBe(false);

      // Played a variant other than the one the old SOLVE named: only the key is in context.
      const outcome = advanceQuest(quest, state, {
        ...EMPTY_QUEST_CONTEXT,
        worldChangeKeys: [stuck.key],
      });
      expect(outcome.state.status).toBe('COMPLETED');
      expect(outcome.justCompleted).toBe(true);
      expect(outcome.state.completedStageIds).toEqual([stuck.first, stuck.stage, stuck.last]);
      expect(outcome.state.completedObjectiveIds).toEqual(
        expect.arrayContaining([stuck.talk, stuck.objective]),
      );
    });
  }
});
