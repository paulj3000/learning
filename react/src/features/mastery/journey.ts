import { childPath, djangoClient } from '../../api/djangoClient';
import { read, type Reader } from '../../api/parse';
import type { SkillStatus } from './types';

/**
 * The Learning Journey (AP-05), read from Django (`GET children/<id>/learning-journey/`).
 *
 * Read-only and derived on the server (`lai/apps/education/journey.py`): the age band's skill
 * pathway with the Director's statuses, the reachable adventures and island quests that practise
 * each skill, the AI Question Studio questions published for it, and where to resume. There is
 * no write, and nothing here gates play: a child may leave an island or start any adventure
 * whatever the journey says.
 */

export type JourneyQuestStatus = 'NOT_STARTED' | 'ACTIVE' | 'COMPLETED';

export interface JourneyAdventure {
  adventureSlug: string;
  title: string;
  completed: boolean;
}

export interface JourneyQuest {
  questSlug: string;
  title: string;
  status: JourneyQuestStatus;
}

export interface JourneySkill {
  skillId: string;
  title: string;
  description: string;
  domain: string | null;
  prerequisiteSkillIds: string[];
  /** After review decay; see `needsReview`. */
  status: SkillStatus;
  /** True only when the server holds graded evidence for this skill. */
  practiced: boolean;
  /** The status was stepped down because the skill has not been practised for a while. */
  needsReview: boolean;
  lastPracticedAt: string | null;
  adventures: JourneyAdventure[];
  quests: JourneyQuest[];
  questionStudio: { publishedQuestionCount: number; poolRegionIds: string[] };
}

export interface LearningJourney {
  ageBand: string;
  skills: JourneySkill[];
  summary: { skillCount: number; practicedCount: number; masteredCount: number };
  resume: {
    adventure: {
      adventureSlug: string;
      title: string;
      sessionId: string;
      lastActivityAt: string;
    } | null;
    quest: {
      questSlug: string;
      title: string;
      currentStageId: string;
      lastUpdatedAt: string;
    } | null;
    skillId: string | null;
  };
}

const SKILL_STATUSES = ['LOCKED', 'INTRODUCED', 'DEVELOPING', 'PROFICIENT', 'MASTERED'] as const;
const QUEST_STATUSES = ['NOT_STARTED', 'ACTIVE', 'COMPLETED'] as const;

function strings(r: Reader): string[] {
  return r.array((v) => v.string());
}

function readSkill(r: Reader): JourneySkill {
  const studio = r.field('questionStudio');
  return {
    skillId: r.field('skillId').string(),
    title: r.field('title').string(),
    description: r.field('description').string(),
    domain: r.field('domain').nullable((v) => v.string()),
    prerequisiteSkillIds: strings(r.field('prerequisiteSkillIds')),
    status: r.field('status').oneOf(SKILL_STATUSES),
    practiced: r.field('practiced').boolean(),
    needsReview: r.field('needsReview').boolean(),
    lastPracticedAt: r.field('lastPracticedAt').nullable((v) => v.string()),
    adventures: r.field('adventures').array((a) => ({
      adventureSlug: a.field('adventureSlug').string(),
      title: a.field('title').string(),
      completed: a.field('completed').boolean(),
    })),
    quests: r.field('quests').array((q) => ({
      questSlug: q.field('questSlug').string(),
      title: q.field('title').string(),
      status: q.field('status').oneOf(QUEST_STATUSES),
    })),
    questionStudio: {
      publishedQuestionCount: studio.field('publishedQuestionCount').integer(),
      poolRegionIds: strings(studio.field('poolRegionIds')),
    },
  };
}

function readJourney(r: Reader): LearningJourney {
  const summary = r.field('summary');
  const resume = r.field('resume');
  return {
    ageBand: r.field('ageBand').string(),
    skills: r.field('skills').array(readSkill),
    summary: {
      skillCount: summary.field('skillCount').integer(),
      practicedCount: summary.field('practicedCount').integer(),
      masteredCount: summary.field('masteredCount').integer(),
    },
    resume: {
      adventure: resume.field('adventure').nullable((a) => ({
        adventureSlug: a.field('adventureSlug').string(),
        title: a.field('title').string(),
        sessionId: a.field('sessionId').string(),
        lastActivityAt: a.field('lastActivityAt').string(),
      })),
      quest: resume.field('quest').nullable((q) => ({
        questSlug: q.field('questSlug').string(),
        title: q.field('title').string(),
        currentStageId: q.field('currentStageId').string(),
        lastUpdatedAt: q.field('lastUpdatedAt').string(),
      })),
      skillId: resume.field('skillId').nullable((v) => v.string()),
    },
  };
}

export async function getLearningJourney(childProfileId: string): Promise<LearningJourney> {
  const response = await djangoClient().request(
    'GET',
    childPath(childProfileId, 'learning-journey/'),
  );
  return read(response.data, readJourney);
}

/** Steps on a skill's progress indicator, from "not practised yet" (0) to `MASTERED`. */
export const MASTERY_INDICATOR_STEPS = 4;

const STEP_BY_STATUS: Record<SkillStatus, number> = {
  LOCKED: 0,
  INTRODUCED: 1,
  DEVELOPING: 2,
  PROFICIENT: 3,
  MASTERED: 4,
};

/**
 * How many indicator steps to fill for a skill. A skill without graded evidence fills none,
 * whatever its status, so the indicator never claims progress the server has not seen.
 */
export function masteryIndicatorStep(skill: Pick<JourneySkill, 'status' | 'practiced'>): number {
  return skill.practiced ? STEP_BY_STATUS[skill.status] : 0;
}
