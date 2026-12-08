import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDjangoClient, type FakeDjangoClient } from '../../test/fakeDjangoClient';

const holder = vi.hoisted(() => ({ client: null as FakeDjangoClient | null }));
vi.mock('../../api/djangoClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/djangoClient')>()),
  djangoClient: () => holder.client,
}));

import * as journeyApi from './journey';

const JOURNEY = 'children/child-1/learning-journey/';
let api: FakeDjangoClient;

beforeEach(() => {
  api = fakeDjangoClient();
  holder.client = api;
});

function skill(overrides: Record<string, unknown> = {}) {
  return {
    skillId: 'counting-sets',
    title: 'Counting sets of objects',
    description: 'Count a set of objects one at a time and give the total.',
    domain: null,
    prerequisiteSkillIds: [],
    status: 'DEVELOPING',
    practiced: true,
    needsReview: false,
    lastPracticedAt: '2026-11-01T10:00:00+00:00',
    adventures: [{ adventureSlug: 'count-crates', title: 'Count Crates', completed: true }],
    quests: [{ questSlug: 'repair', title: 'Repair it', status: 'ACTIVE' }],
    questionStudio: { publishedQuestionCount: 2, poolRegionIds: ['treasure-cove'] },
    ...overrides,
  };
}

function body(skills: unknown[]) {
  return {
    ageBand: 'PATHFINDER',
    skills,
    summary: { skillCount: 1, practicedCount: 1, masteredCount: 0 },
    resume: {
      adventure: {
        adventureSlug: 'count-crates',
        title: 'Count Crates',
        sessionId: 's-1',
        lastActivityAt: '2026-11-01T10:00:00+00:00',
      },
      quest: null,
      skillId: 'counting-sets',
    },
  };
}

describe('the Learning Journey on Django (AP-05)', () => {
  it('reads the server-derived journey unchanged', async () => {
    api.on('GET', JOURNEY, body([skill()]));
    expect(await journeyApi.getLearningJourney('child-1')).toEqual(body([skill()]));
  });

  it('rejects a status or quest state the client does not know', async () => {
    api.on('GET', JOURNEY, body([skill({ status: 'GENIUS' })]));
    await expect(journeyApi.getLearningJourney('child-1')).rejects.toMatchObject({
      kind: 'invalid_response',
    });
    const unknownQuest = { questSlug: 'q', title: 'Q', status: 'DONE' };
    api.on('GET', JOURNEY, body([skill({ quests: [unknownQuest] })]));
    await expect(journeyApi.getLearningJourney('child-1')).rejects.toMatchObject({
      kind: 'invalid_response',
    });
  });

  it('is read-only: the module has no write', () => {
    expect(Object.keys(journeyApi).sort()).toEqual([
      'MASTERY_INDICATOR_STEPS',
      'getLearningJourney',
      'masteryIndicatorStep',
    ]);
  });
});

describe('masteryIndicatorStep', () => {
  it('fills one step per status from INTRODUCED to MASTERED', () => {
    const steps = (['INTRODUCED', 'DEVELOPING', 'PROFICIENT', 'MASTERED'] as const).map((status) =>
      journeyApi.masteryIndicatorStep({ status, practiced: true }),
    );
    expect(steps).toEqual([1, 2, 3, journeyApi.MASTERY_INDICATOR_STEPS]);
  });

  it('never fills a step for a skill without graded evidence', () => {
    for (const status of ['LOCKED', 'INTRODUCED', 'MASTERED'] as const) {
      expect(journeyApi.masteryIndicatorStep({ status, practiced: false })).toBe(0);
    }
  });
});
