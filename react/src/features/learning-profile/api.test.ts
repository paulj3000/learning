import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDjangoClient, type FakeDjangoClient } from '../../test/fakeDjangoClient';

const holder = vi.hoisted(() => ({ client: null as FakeDjangoClient | null }));
vi.mock('../../api/djangoClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/djangoClient')>()),
  djangoClient: () => holder.client,
}));

import * as profileApi from './api';

const PROFILE = 'children/child-1/learning-profile/';
const PREFS = 'children/child-1/learning-profile/preferences/';

const DEFAULT_PREFS = {
  adaptiveEnabled: true,
  preferredModality: 'NO_PREFERENCE',
  sessionPace: 'NO_PREFERENCE',
  saved: false,
};

const COLD_START = {
  version: 1,
  ageBand: 'PATHFINDER',
  coldStart: true,
  preferences: DEFAULT_PREFS,
  subjects: [],
  skills: [],
  adaptive: {
    source: 'AGE_BAND',
    ageBand: 'PATHFINDER',
    skills: {},
    preferredModality: null,
    sessionPace: null,
  },
};

let api: FakeDjangoClient;

beforeEach(() => {
  api = fakeDjangoClient();
  holder.client = api;
});

describe('learning profile on Django (LAI-AI-03)', () => {
  it('reads a cold-start profile as the age band alone', async () => {
    api.on('GET', PROFILE, COLD_START);
    const profile = await profileApi.getLearningProfile('child-1');
    expect(profile.coldStart).toBe(true);
    expect(profile.adaptive.source).toBe('AGE_BAND');
    expect(profile.adaptive.skills).toEqual({});
    expect(profile.preferences).toEqual(DEFAULT_PREFS);
  });

  it('reads evidence across realms', async () => {
    api.on('GET', PROFILE, {
      ...COLD_START,
      coldStart: false,
      skills: [
        {
          objective: 'counting-sets',
          subject: 'numeracy',
          status: 'DEVELOPING',
          errorPattern: null,
          attempts: 4,
          independentSuccesses: 3,
          supportedSuccesses: 1,
          confidence: 0.25,
          realms: ['firepeak-volcano', 'home-island'],
        },
      ],
      subjects: [
        {
          subject: 'numeracy',
          objectives: 1,
          known: 0,
          attempts: 4,
          independentSuccesses: 3,
          confidence: 0.25,
          realms: ['firepeak-volcano', 'home-island'],
        },
      ],
      adaptive: {
        source: 'EVIDENCE',
        ageBand: 'PATHFINDER',
        skills: { 'counting-sets': { status: 'DEVELOPING', settled: false } },
        preferredModality: 'PICTURES',
        sessionPace: 'SHORT',
      },
    });
    const profile = await profileApi.getLearningProfile('child-1');
    expect(profile.skills[0].realms).toEqual(['firepeak-volcano', 'home-island']);
    expect(profile.adaptive.skills['counting-sets']).toEqual({
      status: 'DEVELOPING',
      settled: false,
    });
  });

  it('refuses a response outside the contract', async () => {
    api.on('GET', PROFILE, { ...COLD_START, ageBand: 'TEEN' });
    await expect(profileApi.getLearningProfile('child-1')).rejects.toThrow();
    api.on('GET', PROFILE, {
      ...COLD_START,
      adaptive: { ...COLD_START.adaptive, skills: { x: { status: 'GENIUS', settled: true } } },
    });
    await expect(profileApi.getLearningProfile('child-1')).rejects.toThrow();
  });

  it('sends only the changed preferences and reads back the saved row', async () => {
    api.on('PATCH', PREFS, (body: Record<string, unknown> | undefined) => ({
      ...DEFAULT_PREFS,
      ...body,
      saved: true,
    }));
    const saved = await profileApi.updateLearningPreferences('child-1', {
      adaptiveEnabled: false,
    });
    expect(api.calls).toEqual([{ method: 'PATCH', path: PREFS, body: { adaptiveEnabled: false } }]);
    expect(saved).toEqual({ ...DEFAULT_PREFS, adaptiveEnabled: false, saved: true });
  });

  it('resets preferences with a DELETE', async () => {
    api.on('DELETE', PREFS, null);
    await profileApi.resetLearningPreferences('child-1');
    expect(api.calls).toEqual([{ method: 'DELETE', path: PREFS }]);
  });
});
