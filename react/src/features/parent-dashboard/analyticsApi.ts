/**
 * Learning Analytics Engine API client (ADR-095, LAE-00).
 *
 * Fetches subject-level analytics, learning history, skill trends and
 * recommendations from Django's LAE endpoints:
 *   GET  children/{id}/analytics/subject-summary/
 *   GET  children/{id}/analytics/learning-history/?days=7|30|90
 *   GET  children/{id}/analytics/skill-trends/?days=7|30|90
 *   GET  children/{id}/analytics/recommendations/
 *
 * Every read function validates the response shape and returns undefined on
 * any unexpected field rather than throwing, so callers always see a typed
 * value or undefined (never raw unknown data).
 */

import type { ApiClient } from '../../api/client';
import { childPath } from '../../api/djangoClient';

export type AnalyticsDays = 7 | 30 | 90;
export const ANALYTICS_DAYS: AnalyticsDays[] = [7, 30, 90];

// ---------------------------------------------------------------------------
// Subject summary
// ---------------------------------------------------------------------------

export interface SubjectRow {
  subjectSlug: string;
  displayName: string;
  evidenceCount: number;
  correctCount: number;
  skillsPracticed: number;
  skillsProficient: number;
  skillsMastered: number;
  lastPracticedAt: string | null;
  snapshotDate: string;
}

export interface SubjectSummary {
  subjects: SubjectRow[];
  childId: string;
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

function readSubjectRow(raw: unknown): SubjectRow | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.subjectSlug !== 'string' ||
    typeof r.displayName !== 'string' ||
    !isCount(r.evidenceCount) ||
    !isCount(r.correctCount) ||
    !isCount(r.skillsPracticed) ||
    !isCount(r.skillsProficient) ||
    !isCount(r.skillsMastered) ||
    (r.lastPracticedAt !== null && typeof r.lastPracticedAt !== 'string') ||
    typeof r.snapshotDate !== 'string'
  ) {
    return undefined;
  }
  return {
    subjectSlug: r.subjectSlug,
    displayName: r.displayName,
    evidenceCount: r.evidenceCount,
    correctCount: r.correctCount,
    skillsPracticed: r.skillsPracticed,
    skillsProficient: r.skillsProficient,
    skillsMastered: r.skillsMastered,
    lastPracticedAt: r.lastPracticedAt as string | null,
    snapshotDate: r.snapshotDate,
  };
}

export async function fetchSubjectSummary(
  api: ApiClient,
  childId: string,
): Promise<SubjectSummary | undefined> {
  const { data: raw } = await api.request('GET', childPath(childId, 'analytics/subject-summary/'));
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.subjects)) return undefined;
  const subjects: SubjectRow[] = [];
  for (const item of r.subjects) {
    const row = readSubjectRow(item);
    if (row) subjects.push(row);
  }
  return { subjects, childId: typeof r.childId === 'string' ? r.childId : childId };
}

// ---------------------------------------------------------------------------
// Learning history
// ---------------------------------------------------------------------------

export interface HistoryEntry {
  date: string;
  evidenceCount: number;
  correctCount: number;
  independentCount: number;
  adventureCompletions: number;
  skillsPracticed: string[];
  subjectsPracticed: string[];
  realmSlugs: string[];
}

export interface LearningHistory {
  days: number;
  entries: HistoryEntry[];
  childId: string;
}

function readHistoryEntry(raw: unknown): HistoryEntry | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.date !== 'string' ||
    !isCount(r.evidenceCount) ||
    !isCount(r.correctCount) ||
    !isCount(r.independentCount) ||
    !isCount(r.adventureCompletions) ||
    !Array.isArray(r.skillsPracticed) ||
    !Array.isArray(r.subjectsPracticed) ||
    !Array.isArray(r.realmSlugs)
  ) {
    return undefined;
  }
  return {
    date: r.date,
    evidenceCount: r.evidenceCount,
    correctCount: r.correctCount,
    independentCount: r.independentCount,
    adventureCompletions: r.adventureCompletions,
    skillsPracticed: r.skillsPracticed.filter((s): s is string => typeof s === 'string'),
    subjectsPracticed: r.subjectsPracticed.filter((s): s is string => typeof s === 'string'),
    realmSlugs: r.realmSlugs.filter((s): s is string => typeof s === 'string'),
  };
}

export async function fetchLearningHistory(
  api: ApiClient,
  childId: string,
  days: AnalyticsDays,
): Promise<LearningHistory | undefined> {
  const { data: raw } = await api.request(
    'GET',
    childPath(childId, `analytics/learning-history/?days=${days}`),
  );
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.entries)) return undefined;
  const entries: HistoryEntry[] = [];
  for (const item of r.entries) {
    const entry = readHistoryEntry(item);
    if (entry) entries.push(entry);
  }
  return {
    days: typeof r.days === 'number' ? r.days : days,
    entries,
    childId: typeof r.childId === 'string' ? r.childId : childId,
  };
}

// ---------------------------------------------------------------------------
// Skill trends
// ---------------------------------------------------------------------------

export interface SkillTrend {
  skillCode: string;
  subjectSlug: string;
  currentLevel: string;
  windowDays: number;
  recentAttempts: number;
  recentCorrect: number;
  historicalAttempts: number;
  historicalCorrect: number;
  improving: boolean | null;
  lastPracticedAt: string | null;
}

export interface SkillTrends {
  days: number;
  skills: SkillTrend[];
  childId: string;
}

function readSkillTrend(raw: unknown): SkillTrend | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.skillCode !== 'string' ||
    typeof r.subjectSlug !== 'string' ||
    typeof r.currentLevel !== 'string' ||
    !isCount(r.recentAttempts) ||
    !isCount(r.recentCorrect) ||
    !isCount(r.historicalAttempts) ||
    !isCount(r.historicalCorrect)
  ) {
    return undefined;
  }
  return {
    skillCode: r.skillCode,
    subjectSlug: r.subjectSlug,
    currentLevel: r.currentLevel,
    windowDays: typeof r.windowDays === 'number' ? r.windowDays : 30,
    recentAttempts: r.recentAttempts,
    recentCorrect: r.recentCorrect,
    historicalAttempts: r.historicalAttempts,
    historicalCorrect: r.historicalCorrect,
    improving: r.improving === true ? true : r.improving === false ? false : null,
    lastPracticedAt: typeof r.lastPracticedAt === 'string' ? r.lastPracticedAt : null,
  };
}

export async function fetchSkillTrends(
  api: ApiClient,
  childId: string,
  days: AnalyticsDays,
): Promise<SkillTrends | undefined> {
  const { data: raw } = await api.request(
    'GET',
    childPath(childId, `analytics/skill-trends/?days=${days}`),
  );
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.skills)) return undefined;
  const skills: SkillTrend[] = [];
  for (const item of r.skills) {
    const skill = readSkillTrend(item);
    if (skill) skills.push(skill);
  }
  return {
    days: typeof r.days === 'number' ? r.days : days,
    skills,
    childId: typeof r.childId === 'string' ? r.childId : childId,
  };
}

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

export interface Recommendation {
  adventureSlug: string;
  subjectSlug: string;
  subjectDisplayName: string;
  skillCode: string;
  reasonCode: 'PRACTICE_NEEDED' | 'REVIEW_RECOMMENDED' | 'NEXT_SKILL' | 'PREVIOUSLY_ENJOYED';
  priority: number;
  generatedAt: string;
}

export interface Recommendations {
  recommendations: Recommendation[];
  childId: string;
}

const VALID_REASONS = new Set([
  'PRACTICE_NEEDED',
  'REVIEW_RECOMMENDED',
  'NEXT_SKILL',
  'PREVIOUSLY_ENJOYED',
]);

function readRecommendation(raw: unknown): Recommendation | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.adventureSlug !== 'string' ||
    typeof r.subjectSlug !== 'string' ||
    typeof r.subjectDisplayName !== 'string' ||
    typeof r.skillCode !== 'string' ||
    typeof r.reasonCode !== 'string' ||
    !VALID_REASONS.has(r.reasonCode) ||
    typeof r.priority !== 'number' ||
    typeof r.generatedAt !== 'string'
  ) {
    return undefined;
  }
  return {
    adventureSlug: r.adventureSlug,
    subjectSlug: r.subjectSlug,
    subjectDisplayName: r.subjectDisplayName,
    skillCode: r.skillCode,
    reasonCode: r.reasonCode as Recommendation['reasonCode'],
    priority: r.priority,
    generatedAt: r.generatedAt,
  };
}

export async function fetchRecommendations(
  api: ApiClient,
  childId: string,
): Promise<Recommendations | undefined> {
  const { data: raw } = await api.request('GET', childPath(childId, 'analytics/recommendations/'));
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.recommendations)) return undefined;
  const recommendations: Recommendation[] = [];
  for (const item of r.recommendations) {
    const rec = readRecommendation(item);
    if (rec) recommendations.push(rec);
  }
  return {
    recommendations,
    childId: typeof r.childId === 'string' ? r.childId : childId,
  };
}
