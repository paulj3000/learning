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
    skillId: 'addition-within-ten',
    title: 'Addition within ten',
    description: 'Add two numbers whose total is ten or less.',
    domain: null,
    status: 'DEVELOPING',
    practiced: true,
    needsReview: false,
    lastPracticedAt: '2026-11-01T10:00:00+00:00',
    buildsOn: [
      {
        relation: 'BUILDS_ON',
        skillId: 'counting-sets',
        title: 'Counting sets of objects',
        sameAgeBand: false,
        status: 'NOT_STARTED',
      },
    ],
    adventures: [{ adventureSlug: 'add-shells', title: 'Add Shells', completed: true }],
    quests: [{ questSlug: 'repair', title: 'Repair it', status: 'ACTIVE' }],
    questionStudio: { publishedQuestionCount: 2, poolRegionIds: ['treasure-cove'] },
    ...overrides,
  };
}

function body(skills: unknown[]) {
  return {
    ageBand: 'EXPLORER',
    skills,
    summary: { skillCount: 1, practicedCount: 1, masteredCount: 0 },
    resume: {
      adventure: {
        adventureSlug: 'add-shells',
        title: 'Add Shells',
        sessionId: 's-1',
        lastActivityAt: '2026-11-01T10:00:00+00:00',
      },
      quest: null,
      skillId: 'addition-within-ten',
    },
  };
}

describe('the Learning Journey on Django (AP-05)', () => {
  it('reads the server-derived journey unchanged', async () => {
    api.on('GET', JOURNEY, body([skill()]));
    expect(await journeyApi.getLearningJourney('child-1')).toEqual(body([skill()]));
  });

  it('reads a cross-band prerequisite as a neutral relation', async () => {
    api.on('GET', JOURNEY, body([skill({ status: 'NOT_STARTED', practiced: false })]));
    const [read] = (await journeyApi.getLearningJourney('child-1')).skills;
    expect(read.status).toBe('NOT_STARTED');
    expect(read.buildsOn).toEqual([
      expect.objectContaining({ relation: 'BUILDS_ON', sameAgeBand: false }),
    ]);
  });

  it('rejects LOCKED and any status, relation or quest state it does not know', async () => {
    for (const bad of [
      skill({ status: 'LOCKED' }),
      skill({ status: 'GENIUS' }),
      skill({ buildsOn: [{ ...skill().buildsOn[0], relation: 'REQUIRES' }] }),
      skill({ buildsOn: [{ ...skill().buildsOn[0], status: 'LOCKED' }] }),
      skill({ quests: [{ questSlug: 'q', title: 'Q', status: 'DONE' }] }),
    ]) {
      api.on('GET', JOURNEY, body([bad]));
      await expect(journeyApi.getLearningJourney('child-1')).rejects.toMatchObject({
        kind: 'invalid_response',
      });
    }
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
    for (const status of ['NOT_STARTED', 'INTRODUCED', 'MASTERED'] as const) {
      expect(journeyApi.masteryIndicatorStep({ status, practiced: false })).toBe(0);
    }
  });
});
