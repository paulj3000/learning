import { describe, expect, it } from 'vitest';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import type { QuestEntry, RegionBootstrap } from '../../api/play/types';
import { FIREPEAK, firepeakBootstrapJson } from '../../test/firepeakFixtures';
import { chooseGuideTarget, nextObjectiveSubject } from './objectiveGuide';

/**
 * NAV-ENGINE-03c: in a Django Area the guide marks the next objective's own place when it stands
 * here, else #221's next puzzle; the band and the child's preference decide whether to mark at all.
 */

const base = read(firepeakBootstrapJson({ session: true }), parse.regionBootstrap);
const EMBER = base.npcs.find((npc) => npc.npcId === 'professor-ember')!;

function quest(overrides: Partial<QuestEntry>, subject: string | null = null): QuestEntry {
  return {
    questId: 'q',
    title: 'Q',
    summary: '',
    giverNpcId: 'professor-ember',
    status: 'ACTIVE',
    currentStageId: 's1',
    completedAt: null,
    stages: [
      {
        id: 's1',
        title: 'Stage',
        complete: false,
        objectives: [
          {
            id: 'done',
            label: 'Done',
            optional: false,
            complete: true,
            subject: null,
          },
          {
            id: 'optional',
            label: 'Optional',
            optional: true,
            complete: false,
            subject: 'npc:someone-else',
          },
          {
            id: 'next',
            label: 'Next',
            optional: false,
            complete: false,
            subject: subject as QuestEntry['stages'][number]['objectives'][number]['subject'],
          },
        ],
      },
    ],
    ...overrides,
  };
}

function withQuests(quests: QuestEntry[]): RegionBootstrap {
  return { ...base, quests };
}

describe('nextObjectiveSubject', () => {
  it("names the first unfinished required objective's subject in the current stage", () => {
    expect(nextObjectiveSubject([quest({}, 'npc:professor-ember')])).toBe('npc:professor-ember');
  });

  it('says nothing when the next objective has no subject (never guesses)', () => {
    expect(nextObjectiveSubject([quest({}, null)])).toBeNull();
  });

  it('points at the giver of a quest on offer, and at nothing when there is none', () => {
    expect(nextObjectiveSubject([quest({ status: 'AVAILABLE' })])).toBe('npc:professor-ember');
    expect(nextObjectiveSubject([quest({ status: 'AVAILABLE', giverNpcId: null })])).toBeNull();
    expect(nextObjectiveSubject([])).toBeNull();
  });
});

describe('chooseGuideTarget', () => {
  const input = {
    regionId: FIREPEAK,
    band: 'PATHFINDER' as const,
    preference: 'default' as const,
    nextPuzzleEntityId: 'firepeak-telescope',
  };

  it("marks the objective's entity here before the next puzzle", () => {
    expect(
      chooseGuideTarget({
        ...input,
        bootstrap: withQuests([quest({}, 'npc:professor-ember')]),
      }),
    ).toEqual({ entityId: EMBER.entityId, pulseOnChange: false, source: 'objective' });
  });

  it('keeps the next puzzle when the objective has no place here', () => {
    expect(
      chooseGuideTarget({ ...input, bootstrap: withQuests([quest({}, 'npc:not-in-this-area')]) }),
    ).toEqual({ entityId: 'firepeak-telescope', pulseOnChange: false, source: 'next-puzzle' });
    expect(chooseGuideTarget({ ...input, bootstrap: withQuests([]) }).source).toBe('next-puzzle');
  });

  it('follows the band profiles (OD-12): Sprouts pulse, Explorers see nothing unless they ask', () => {
    const bootstrap = withQuests([quest({}, 'npc:professor-ember')]);
    expect(chooseGuideTarget({ ...input, bootstrap, band: 'SPROUT' }).pulseOnChange).toBe(true);
    expect(chooseGuideTarget({ ...input, bootstrap, band: 'EXPLORER' })).toEqual({
      entityId: null,
      pulseOnChange: false,
      source: 'none',
    });
    expect(
      chooseGuideTarget({ ...input, bootstrap, band: 'EXPLORER', preference: 'on' }).entityId,
    ).toBe(EMBER.entityId);
  });

  it('"off" always wins, and nothing is marked before the Area loads', () => {
    const bootstrap = withQuests([quest({}, 'npc:professor-ember')]);
    expect(
      chooseGuideTarget({ ...input, bootstrap, band: 'SPROUT', preference: 'off' }).entityId,
    ).toBeNull();
    expect(chooseGuideTarget({ ...input, bootstrap: null }).entityId).toBeNull();
  });
});
