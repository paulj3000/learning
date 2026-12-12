import { childPath, djangoClient } from '../../api/djangoClient';
import { read, Reader } from '../../api/parse';
import type { SkillStatus } from '../mastery/types';

/**
 * The child's learning profile, read from Django (LAI-AI-03,
 * `GET children/<id>/learning-profile/`), and the parent's controls for it.
 *
 * Server-authoritative: Django derives every number from evidence it graded
 * itself (`lai/apps/education/learning_profile.py`). The client only reads the
 * profile and, as the parent, changes closed preferences. Nothing here writes
 * evidence, mastery or a level. `computeLearningProfile` in `profile.ts` stays
 * the offline, read-time aggregate for the Clockwork difficulty scale.
 *
 * Motor skill is not part of this contract: the platforming setting is its
 * own route (`gameplay-settings/`, ADR-077), and neither reads the other.
 */

export const AGE_BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const PREFERRED_MODALITIES = ['NO_PREFERENCE', 'LISTENING', 'PICTURES', 'HANDS_ON'] as const;
export type PreferredModality = (typeof PREFERRED_MODALITIES)[number];

export const SESSION_PACES = ['NO_PREFERENCE', 'SHORT', 'LONGER'] as const;
export type SessionPace = (typeof SESSION_PACES)[number];

const SKILL_STATUSES = ['LOCKED', 'INTRODUCED', 'DEVELOPING', 'PROFICIENT', 'MASTERED'] as const;
const ERROR_PATTERNS = ['NONE', 'NEEDS_SUPPORT', 'INCONSISTENT', 'STALLED'] as const;
const SOURCES = ['EVIDENCE', 'AGE_BAND'] as const;

export interface LearningPreferences {
  adaptiveEnabled: boolean;
  preferredModality: PreferredModality;
  sessionPace: SessionPace;
  /** Whether the parent has saved anything; false means the defaults. */
  saved: boolean;
}

export interface ProfileSkill {
  objective: string;
  subject: string;
  status: SkillStatus;
  errorPattern: (typeof ERROR_PATTERNS)[number] | null;
  attempts: number;
  independentSuccesses: number;
  supportedSuccesses: number;
  /** 0-1: how much evidence stands behind `status`, not how well the child did. */
  confidence: number;
  /** Authored realm or region slugs the evidence came from. */
  realms: string[];
}

export interface ProfileSubject {
  subject: string;
  objectives: number;
  known: number;
  attempts: number;
  independentSuccesses: number;
  confidence: number;
  realms: string[];
}

export interface AdaptiveProfile {
  /** `AGE_BAND` on cold start or when the parent turned adaptive play off. */
  source: (typeof SOURCES)[number];
  ageBand: AgeBand;
  skills: Record<string, { status: SkillStatus; settled: boolean }>;
  preferredModality: PreferredModality | null;
  sessionPace: SessionPace | null;
}

export interface ChildLearningProfile {
  version: number;
  ageBand: AgeBand;
  /** No evidence yet anywhere on the island: everything defaults to the age band. */
  coldStart: boolean;
  preferences: LearningPreferences;
  subjects: ProfileSubject[];
  skills: ProfileSkill[];
  adaptive: AdaptiveProfile;
}

export type PreferencesChange = Partial<Omit<LearningPreferences, 'saved'>>;

function readPreferences(r: Reader): LearningPreferences {
  return {
    adaptiveEnabled: r.field('adaptiveEnabled').boolean(),
    preferredModality: r.field('preferredModality').oneOf(PREFERRED_MODALITIES),
    sessionPace: r.field('sessionPace').oneOf(SESSION_PACES),
    saved: r.field('saved').boolean(),
  };
}

function readRealms(r: Reader): string[] {
  return r.field('realms').array((realm) => realm.string());
}

function readSkill(r: Reader): ProfileSkill {
  return {
    objective: r.field('objective').string(),
    subject: r.field('subject').string(),
    status: r.field('status').oneOf(SKILL_STATUSES),
    errorPattern: r.field('errorPattern').nullable((v) => v.oneOf(ERROR_PATTERNS)),
    attempts: r.field('attempts').integer(),
    independentSuccesses: r.field('independentSuccesses').integer(),
    supportedSuccesses: r.field('supportedSuccesses').integer(),
    confidence: r.field('confidence').number(),
    realms: readRealms(r),
  };
}

function readSubject(r: Reader): ProfileSubject {
  return {
    subject: r.field('subject').string(),
    objectives: r.field('objectives').integer(),
    known: r.field('known').integer(),
    attempts: r.field('attempts').integer(),
    independentSuccesses: r.field('independentSuccesses').integer(),
    confidence: r.field('confidence').number(),
    realms: readRealms(r),
  };
}

function readAdaptive(r: Reader): AdaptiveProfile {
  const skillsReader = r.field('skills');
  const skills: AdaptiveProfile['skills'] = {};
  for (const objective of Object.keys(skillsReader.object())) {
    const entry = new Reader(skillsReader.object()[objective], `${skillsReader.path}.${objective}`);
    skills[objective] = {
      status: entry.field('status').oneOf(SKILL_STATUSES),
      settled: entry.field('settled').boolean(),
    };
  }
  return {
    source: r.field('source').oneOf(SOURCES),
    ageBand: r.field('ageBand').oneOf(AGE_BANDS),
    skills,
    preferredModality: r.field('preferredModality').nullable((v) => v.oneOf(PREFERRED_MODALITIES)),
    sessionPace: r.field('sessionPace').nullable((v) => v.oneOf(SESSION_PACES)),
  };
}

export function readLearningProfile(data: unknown): ChildLearningProfile {
  return read(data, (r) => ({
    version: r.field('version').integer(),
    ageBand: r.field('ageBand').oneOf(AGE_BANDS),
    coldStart: r.field('coldStart').boolean(),
    preferences: readPreferences(r.field('preferences')),
    subjects: r.field('subjects').array(readSubject),
    skills: r.field('skills').array(readSkill),
    adaptive: readAdaptive(r.field('adaptive')),
  }));
}

export async function getLearningProfile(childProfileId: string): Promise<ChildLearningProfile> {
  const response = await djangoClient().request(
    'GET',
    childPath(childProfileId, 'learning-profile/'),
  );
  return readLearningProfile(response.data);
}

/** Parent only. Unknown fields or values are refused by the server (400). */
export async function updateLearningPreferences(
  childProfileId: string,
  change: PreferencesChange,
): Promise<LearningPreferences> {
  const response = await djangoClient().request(
    'PATCH',
    childPath(childProfileId, 'learning-profile/preferences/'),
    { body: { ...change } satisfies Record<string, unknown> },
  );
  return read(response.data, readPreferences);
}

/** Parent only: back to the defaults (adaptive on, no preference). */
export async function resetLearningPreferences(childProfileId: string): Promise<void> {
  await djangoClient().request(
    'DELETE',
    childPath(childProfileId, 'learning-profile/preferences/'),
  );
}
