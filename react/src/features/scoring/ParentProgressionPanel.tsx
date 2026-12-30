import { LearningInsightsPanel } from '../parent-dashboard/LearningInsightsPanel';
import { humanizeKey } from './format';
import { useScoringSummary } from './useScoringSummary';
import type { ScoringEnabledSummary } from './types';
import styles from './scoring.module.css';

export interface ParentProgressionPanelProps {
  childId: string;
  /** When given, the learning insights (activity, questions, mastery over time) sit in the same panel. */
  nickname?: string;
}

/**
 * The parent's one progress view (ADR-099): Learning Points, stars, subject mastery and the
 * existing learning insights together. No transcripts and no child free text. XP, levels and
 * coins are not activated, so they are not shown. Learning Points are a record of practice, never
 * described as a measure of mastery.
 */
export function ParentProgressionPanel({ childId, nickname }: ParentProgressionPanelProps) {
  const state = useScoringSummary(childId);
  if (state.status === 'disabled') return null;
  if (state.status === 'loading') return <p className={styles.muted}>Loading progress...</p>;
  if (state.status === 'error') return <p role="alert">{state.message}</p>;
  return <PanelView summary={state.summary} childId={childId} nickname={nickname} />;
}

function PanelView({
  summary,
  childId,
  nickname,
}: {
  summary: ScoringEnabledSummary;
  childId: string;
  nickname?: string;
}) {
  const { totals } = summary;
  return (
    <section className={styles.card} aria-labelledby="parent-progression">
      <h2 className={styles.title} id="parent-progression">
        Learning progress
      </h2>
      {summary.policy.provisional ? (
        <p className={styles.notice} role="note">
          Provisional development values. These numbers are for testing and may change.
        </p>
      ) : null}
      <ul className={styles.list}>
        <li>Learning Points: {totals.learningPoints}</li>
        <li>Stars found: {totals.stars}</li>
      </ul>
      <p className={styles.muted}>
        Learning Points count questions answered and skills practised. They are a record of
        practice, not a measure of how well a skill is mastered. Mastery is shown by subject below.
      </p>
      <h3 className={styles.title}>Mastery by subject</h3>
      {summary.subjects.length === 0 ? (
        <p className={styles.muted}>Subjects will appear as your child learns.</p>
      ) : (
        <ul className={styles.list}>
          {summary.subjects.map((s) => (
            <li key={s.subject}>
              {humanizeKey(s.subject)}: {s.objectives} skills, {s.proficient} proficient,{' '}
              {s.mastered} mastered
            </li>
          ))}
        </ul>
      )}
      <h3 className={styles.title}>Adventures</h3>
      {summary.adventures.length === 0 ? (
        <p className={styles.muted}>Adventure results will appear after the first visit.</p>
      ) : (
        <ul className={styles.list}>
          {summary.adventures.map((a) => (
            <li key={a.scopeKey}>
              {humanizeKey(a.scopeKey)}: {a.stars} of {a.maxStars} stars, {a.learningPoints}{' '}
              Learning Points
            </li>
          ))}
        </ul>
      )}
      {nickname ? <LearningInsightsPanel childId={childId} nickname={nickname} /> : null}
    </section>
  );
}
