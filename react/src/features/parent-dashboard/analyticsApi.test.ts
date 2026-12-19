/**
 * Learning Analytics Engine API client tests (ADR-095, LAE-00).
 *
 * Tests that the read functions validate their response shapes and return
 * undefined on malformed data rather than propagating bad values.
 */

import { describe, expect, it, vi } from 'vitest';

import {
  fetchLearningHistory,
  fetchRecommendations,
  fetchSkillTrends,
  fetchSubjectSummary,
} from './analyticsApi';

function makeApi(response: unknown) {
  return { request: vi.fn().mockResolvedValue({ status: 200, data: response }) } as any;
}

const VALID_SUBJECT = {
  subjectSlug: 'mathematics',
  displayName: 'Mathematics',
  evidenceCount: 5,
  correctCount: 3,
  skillsPracticed: 2,
  skillsProficient: 1,
  skillsMastered: 0,
  lastPracticedAt: '2026-12-01T10:00:00+00:00',
  snapshotDate: '2026-12-01',
};

const VALID_ENTRY = {
  date: '2026-12-01',
  evidenceCount: 3,
  correctCount: 2,
  independentCount: 1,
  adventureCompletions: 1,
  skillsPracticed: ['addition-within-ten'],
  subjectsPracticed: ['mathematics'],
  realmSlugs: ['pirate-bay'],
};

const VALID_TREND = {
  skillCode: 'addition-within-ten',
  subjectSlug: 'mathematics',
  currentLevel: 'DEVELOPING',
  windowDays: 30,
  recentAttempts: 4,
  recentCorrect: 3,
  historicalAttempts: 2,
  historicalCorrect: 1,
  improving: true,
  lastPracticedAt: '2026-12-01T10:00:00+00:00',
};

const VALID_REC = {
  adventureSlug: 'treasure-rush',
  subjectSlug: 'mathematics',
  subjectDisplayName: 'Mathematics',
  skillCode: 'addition-within-ten',
  reasonCode: 'PRACTICE_NEEDED',
  priority: 10,
  generatedAt: '2026-12-01T10:00:00+00:00',
};

// ---------------------------------------------------------------------------
// fetchSubjectSummary
// ---------------------------------------------------------------------------

describe('fetchSubjectSummary', () => {
  it('returns valid subject list', async () => {
    const api = makeApi({ subjects: [VALID_SUBJECT], childId: 'abc' });
    const result = await fetchSubjectSummary(api, 'abc');
    expect(result).toBeDefined();
    expect(result?.subjects).toHaveLength(1);
    expect(result?.subjects[0].subjectSlug).toBe('mathematics');
  });

  it('returns undefined on non-object response', async () => {
    const api = makeApi('not-an-object');
    expect(await fetchSubjectSummary(api, 'abc')).toBeUndefined();
  });

  it('returns undefined when subjects is missing', async () => {
    const api = makeApi({ childId: 'abc' });
    expect(await fetchSubjectSummary(api, 'abc')).toBeUndefined();
  });

  it('skips malformed subject rows silently', async () => {
    const api = makeApi({ subjects: [VALID_SUBJECT, { bad: true }], childId: 'abc' });
    const result = await fetchSubjectSummary(api, 'abc');
    expect(result?.subjects).toHaveLength(1);
  });

  it('allows null lastPracticedAt', async () => {
    const api = makeApi({
      subjects: [{ ...VALID_SUBJECT, lastPracticedAt: null }],
      childId: 'abc',
    });
    const result = await fetchSubjectSummary(api, 'abc');
    expect(result?.subjects[0].lastPracticedAt).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// fetchLearningHistory
// ---------------------------------------------------------------------------

describe('fetchLearningHistory', () => {
  it('returns valid history', async () => {
    const api = makeApi({ days: 30, entries: [VALID_ENTRY], childId: 'abc' });
    const result = await fetchLearningHistory(api, 'abc', 30);
    expect(result?.entries).toHaveLength(1);
    expect(result?.entries[0].date).toBe('2026-12-01');
  });

  it('returns undefined on non-object response', async () => {
    const api = makeApi(null);
    expect(await fetchLearningHistory(api, 'abc', 30)).toBeUndefined();
  });

  it('skips malformed entries', async () => {
    const api = makeApi({ days: 30, entries: [VALID_ENTRY, { oops: true }], childId: 'abc' });
    const result = await fetchLearningHistory(api, 'abc', 30);
    expect(result?.entries).toHaveLength(1);
  });

  it('filters non-string skills', async () => {
    const api = makeApi({
      days: 30,
      entries: [{ ...VALID_ENTRY, skillsPracticed: ['valid', 123, null] }],
      childId: 'abc',
    });
    const result = await fetchLearningHistory(api, 'abc', 30);
    expect(result?.entries[0].skillsPracticed).toEqual(['valid']);
  });
});

// ---------------------------------------------------------------------------
// fetchSkillTrends
// ---------------------------------------------------------------------------

describe('fetchSkillTrends', () => {
  it('returns valid trends', async () => {
    const api = makeApi({ days: 30, skills: [VALID_TREND], childId: 'abc' });
    const result = await fetchSkillTrends(api, 'abc', 30);
    expect(result?.skills).toHaveLength(1);
    expect(result?.skills[0].skillCode).toBe('addition-within-ten');
    expect(result?.skills[0].improving).toBe(true);
  });

  it('returns null for improving when neither true nor false', async () => {
    const api = makeApi({
      days: 30,
      skills: [{ ...VALID_TREND, improving: 'maybe' }],
      childId: 'abc',
    });
    const result = await fetchSkillTrends(api, 'abc', 30);
    expect(result?.skills[0].improving).toBeNull();
  });

  it('returns undefined on non-object', async () => {
    const api = makeApi('bad');
    expect(await fetchSkillTrends(api, 'abc', 30)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// fetchRecommendations
// ---------------------------------------------------------------------------

describe('fetchRecommendations', () => {
  it('returns valid recommendations', async () => {
    const api = makeApi({ recommendations: [VALID_REC], childId: 'abc' });
    const result = await fetchRecommendations(api, 'abc');
    expect(result?.recommendations).toHaveLength(1);
    expect(result?.recommendations[0].reasonCode).toBe('PRACTICE_NEEDED');
  });

  it('rejects unknown reason code', async () => {
    const api = makeApi({
      recommendations: [{ ...VALID_REC, reasonCode: 'EVIL_CODE' }],
      childId: 'abc',
    });
    const result = await fetchRecommendations(api, 'abc');
    expect(result?.recommendations).toHaveLength(0);
  });

  it('returns undefined on non-object', async () => {
    const api = makeApi(42);
    expect(await fetchRecommendations(api, 'abc')).toBeUndefined();
  });

  it('returns empty list on empty recommendations array', async () => {
    const api = makeApi({ recommendations: [], childId: 'abc' });
    const result = await fetchRecommendations(api, 'abc');
    expect(result?.recommendations).toHaveLength(0);
  });
});
