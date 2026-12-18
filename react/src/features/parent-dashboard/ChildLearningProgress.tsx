/**
 * Child-facing learning progress summary (ADR-095, LAE-00, section 16).
 *
 * Shows recently practiced skills and accomplishments in age-appropriate,
 * encouraging language.  Uses the LAE learning-history endpoint.
 *
 * Rules:
 * - No competitive rankings or comparisons with other children.
 * - No negative labels or punitive language.
 * - No XP, coins, streaks or manipulative engagement patterns.
 * - Celebrating effort and practice, not just correctness.
 */

import { useEffect, useState } from 'react';

import type { ApiClient } from '../../api/client';
import { djangoClient } from '../../api/djangoClient';
import { fetchLearningHistory, type LearningHistory } from './analyticsApi';

export interface ChildLearningProgressProps {
  childId: string;
  nickname: string;
  api?: ApiClient;
}

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; history: LearningHistory };

function formatSubject(slug: string): string {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function EncouragingMessage({ history }: { history: LearningHistory }) {
  const recentDays = history.entries.filter((e) => e.evidenceCount > 0);
  if (recentDays.length === 0) {
    return (
      <p className="clp-message">
        Your next adventure is waiting! Each question you answer teaches you something new.
      </p>
    );
  }

  const totalActivities = recentDays.reduce((sum, e) => sum + e.evidenceCount, 0);
  const allSubjects = Array.from(
    new Set(recentDays.flatMap((e) => e.subjectsPracticed)),
  );
  const allSkills = Array.from(new Set(recentDays.flatMap((e) => e.skillsPracticed)));

  return (
    <div className="clp-summary">
      <p className="clp-message">
        {totalActivities === 1
          ? 'You answered 1 learning question recently.'
          : `You answered ${totalActivities} learning questions over the last ${history.days} days.`}
      </p>
      {allSubjects.length > 0 && (
        <p className="clp-subjects">
          You practiced{' '}
          {allSubjects.map((s) => formatSubject(s)).join(allSubjects.length > 1 ? ' and ' : '')}
          .
        </p>
      )}
      {allSkills.length > 0 && (
        <p className="clp-skills">
          You worked on {allSkills.length} {allSkills.length === 1 ? 'skill' : 'different skills'}.
          Keep it up!
        </p>
      )}
    </div>
  );
}

/**
 * Age-appropriate learning progress summary for a child.
 *
 * This component is intentionally simple and positive.  It does not display
 * correctness rates, skill levels, or any metric that could cause comparison
 * anxiety.  It celebrates participation and practice.
 */
export function ChildLearningProgress({
  childId,
  nickname,
  api,
}: ChildLearningProgressProps) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const client = api ?? djangoClient();

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    fetchLearningHistory(client, childId, 7)
      .then((history) => {
        if (!cancelled) {
          setState(history ? { kind: 'ready', history } : { kind: 'error' });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [client, childId]);

  if (state.kind === 'loading') return null;
  if (state.kind === 'error') return null;

  return (
    <section className="child-learning-progress" aria-label="Your recent learning">
      <EncouragingMessage history={state.history} />
    </section>
  );
}
