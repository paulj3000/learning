import type { ApiClient } from '../../api/client';

/**
 * Parent learning insights (AP-09), read from Django's
 * `children/{id}/learning-insights/?days=7|30|90` (lai/apps/scoring/insights.py).
 *
 * Counts and minutes only: Django aggregates server-side and resolves the child through the
 * signed-in parent, so this module never sees an answer, a question's text, a place or another
 * child's record. The definitions of every figure are in docs/PARENT_LEARNING_INSIGHTS.md and
 * are repeated, in plain words, in `INSIGHT_DEFINITIONS` so the parent can read them on screen.
 */

export const INSIGHT_WINDOWS = [7, 30, 90] as const;
export type InsightWindow = (typeof INSIGHT_WINDOWS)[number];

export const MASTERY_LEVELS = ['INTRODUCED', 'DEVELOPING', 'PROFICIENT', 'MASTERED'] as const;
export type InsightMasteryLevel = (typeof MASTERY_LEVELS)[number];

export interface LearningInsights {
  window: { days: InsightWindow; start: string; end: string };
  hasActivity: boolean;
  hasHistory: boolean;
  activity: { activeDays: number; sessionsStarted: number; adventuresCompleted: number };
  time: { estimatedPlayMinutes: number; sessionMinutesCap: number };
  questions: {
    answered: number;
    correct: number;
    correctWithoutHelp: number;
    partlyCorrect: number;
    notYetCorrect: number;
  };
  skillMastery: {
    skillsPracticed: number;
    skillsPracticedInWindow: number;
    byLevel: Record<InsightMasteryLevel, number>;
  };
  progress: {
    adventuresCompleted: number;
    skillsPracticed: number;
    skillsProficientOrMastered: number;
  };
}

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function counts<K extends string>(raw: unknown, keys: readonly K[]): Record<K, number> | undefined {
  if (!isRecord(raw)) return undefined;
  const out = {} as Record<K, number>;
  for (const key of keys) {
    const value = raw[key];
    if (!isCount(value)) return undefined;
    out[key] = value;
  }
  return out;
}

/** Reads Django's response (contract version 1), or undefined if it does not match. */
export function readLearningInsights(raw: unknown): LearningInsights | undefined {
  if (!isRecord(raw) || raw.contractVersion !== 1) return undefined;
  const window = raw.window;
  if (
    !isRecord(window) ||
    !INSIGHT_WINDOWS.includes(window.days as InsightWindow) ||
    typeof window.start !== 'string' ||
    typeof window.end !== 'string'
  ) {
    return undefined;
  }
  if (typeof raw.hasActivity !== 'boolean' || typeof raw.hasHistory !== 'boolean') {
    return undefined;
  }
  const activity = counts(raw.activity, [
    'activeDays',
    'sessionsStarted',
    'adventuresCompleted',
  ] as const);
  const time = counts(raw.time, ['estimatedPlayMinutes', 'sessionMinutesCap'] as const);
  const questions = counts(raw.questions, [
    'answered',
    'correct',
    'correctWithoutHelp',
    'partlyCorrect',
    'notYetCorrect',
  ] as const);
  const mastery = isRecord(raw.skillMastery) ? raw.skillMastery : undefined;
  const masteryCounts = counts(mastery, ['skillsPracticed', 'skillsPracticedInWindow'] as const);
  const byLevel = counts(mastery?.byLevel, MASTERY_LEVELS);
  const progress = counts(raw.progress, [
    'adventuresCompleted',
    'skillsPracticed',
    'skillsProficientOrMastered',
  ] as const);
  if (!activity || !time || !questions || !masteryCounts || !byLevel || !progress) {
    return undefined;
  }
  return {
    window: { days: window.days as InsightWindow, start: window.start, end: window.end },
    hasActivity: raw.hasActivity,
    hasHistory: raw.hasHistory,
    activity,
    time,
    questions,
    skillMastery: { ...masteryCounts, byLevel },
    progress,
  };
}

export class LearningInsightsUnavailable extends Error {
  constructor() {
    super('Learning insights could not be read.');
    this.name = 'LearningInsightsUnavailable';
  }
}

/** One child's insights for the chosen window. Throws if the response is not the contract. */
export async function fetchLearningInsights(
  api: ApiClient,
  childId: string,
  days: InsightWindow = 7,
): Promise<LearningInsights> {
  const response = await api.request(
    'GET',
    `children/${encodeURIComponent(childId)}/learning-insights/?days=${days}`,
  );
  const insights = readLearningInsights(response.data);
  if (!insights) throw new LearningInsightsUnavailable();
  return insights;
}

/** Parent-facing words for each figure; mirrors docs/PARENT_LEARNING_INSIGHTS.md. */
export const INSIGHT_DEFINITIONS = {
  activeDays:
    'A day counts when an adventure or free play was started or used, or a question was answered (UTC days).',
  estimatedPlayMinutes:
    'Time from the start of each play session to its last activity, up to two hours per session. An estimate, not a timer.',
  questions:
    'Answers the island checked: adventure steps, chest challenges, puzzles and story checks. "Without help" means no hints were used.',
  skillMastery:
    'Every skill practiced at least once, at its current level. A skill not practiced for a long time may show one level lower until it is practiced again.',
  progress: 'Totals since the child started, not just this period.',
} as const;

export const INSIGHT_LEVEL_LABELS: Record<InsightMasteryLevel, string> = {
  INTRODUCED: 'Just started',
  DEVELOPING: 'Developing',
  PROFICIENT: 'Proficient',
  MASTERED: 'Mastered',
};

export interface InsightFigure {
  id: string;
  label: string;
  value: string;
}

export interface InsightGroup {
  id: 'activity' | 'time' | 'questions' | 'skillMastery' | 'progress';
  title: string;
  definition: string;
  figures: InsightFigure[];
  /** Shown instead of the figures when there is nothing to report for this group. */
  emptyMessage?: string;
}

export interface InsightsView {
  periodLabel: string;
  /** Shown instead of every group when the child has no learning history at all. */
  emptyMessage?: string;
  groups: InsightGroup[];
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return plural(minutes, 'minute', 'minutes');
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = plural(hours, 'hour', 'hours');
  return rest === 0 ? h : `${h} ${plural(rest, 'minute', 'minutes')}`;
}

function periodLabel(days: InsightWindow): string {
  return `Last ${days} days`;
}

/**
 * The panel's view model: plain-language groups with their definitions, and an empty state
 * per group (and overall) so a quiet period never reads as a broken page or a zero score.
 */
export function describeLearningInsights(
  insights: LearningInsights,
  nickname: string,
): InsightsView {
  const period = periodLabel(insights.window.days);
  if (!insights.hasHistory) {
    return {
      periodLabel: period,
      emptyMessage:
        `${nickname} hasn't started learning on the island yet. ` +
        'Insights will appear here after their first adventure.',
      groups: [],
    };
  }
  const quietMessage = `No play in the last ${insights.window.days} days.`;
  const { activity, time, questions, skillMastery, progress } = insights;
  return {
    periodLabel: period,
    groups: [
      {
        id: 'activity',
        title: 'Activity',
        definition: INSIGHT_DEFINITIONS.activeDays,
        emptyMessage: insights.hasActivity ? undefined : quietMessage,
        figures: [
          { id: 'activeDays', label: 'Days active', value: String(activity.activeDays) },
          {
            id: 'sessionsStarted',
            label: 'Play sessions started',
            value: String(activity.sessionsStarted),
          },
          {
            id: 'adventuresCompleted',
            label: 'Adventures completed',
            value: String(activity.adventuresCompleted),
          },
        ],
      },
      {
        id: 'time',
        title: 'Time on the island',
        definition: INSIGHT_DEFINITIONS.estimatedPlayMinutes,
        emptyMessage: insights.hasActivity ? undefined : quietMessage,
        figures: [
          {
            id: 'estimatedPlayMinutes',
            label: 'Estimated play time',
            value: formatMinutes(time.estimatedPlayMinutes),
          },
        ],
      },
      {
        id: 'questions',
        title: 'Questions',
        definition: INSIGHT_DEFINITIONS.questions,
        emptyMessage:
          questions.answered === 0
            ? `No questions answered in the last ${insights.window.days} days.`
            : undefined,
        figures: [
          { id: 'answered', label: 'Answered', value: String(questions.answered) },
          { id: 'correct', label: 'Correct', value: String(questions.correct) },
          {
            id: 'correctWithoutHelp',
            label: 'Correct without help',
            value: String(questions.correctWithoutHelp),
          },
          { id: 'partlyCorrect', label: 'Partly correct', value: String(questions.partlyCorrect) },
          { id: 'notYetCorrect', label: 'Not yet correct', value: String(questions.notYetCorrect) },
        ],
      },
      {
        id: 'skillMastery',
        title: 'Skill mastery',
        definition: INSIGHT_DEFINITIONS.skillMastery,
        emptyMessage: skillMastery.skillsPracticed === 0 ? 'No skills practiced yet.' : undefined,
        figures: [
          ...MASTERY_LEVELS.map((level) => ({
            id: level,
            label: INSIGHT_LEVEL_LABELS[level],
            value: String(skillMastery.byLevel[level]),
          })),
          {
            id: 'skillsPracticedInWindow',
            label: `Practiced in the last ${insights.window.days} days`,
            value: String(skillMastery.skillsPracticedInWindow),
          },
        ],
      },
      {
        id: 'progress',
        title: 'Progress so far',
        definition: INSIGHT_DEFINITIONS.progress,
        figures: [
          {
            id: 'adventuresCompletedTotal',
            label: 'Adventures completed',
            value: String(progress.adventuresCompleted),
          },
          {
            id: 'skillsPracticedTotal',
            label: 'Skills practiced',
            value: String(progress.skillsPracticed),
          },
          {
            id: 'skillsProficientOrMastered',
            label: 'Skills proficient or mastered',
            value: String(progress.skillsProficientOrMastered),
          },
        ],
      },
    ],
  };
}
