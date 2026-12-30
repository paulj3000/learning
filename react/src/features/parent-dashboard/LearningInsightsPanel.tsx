import { useEffect, useState } from 'react';

import type { ApiClient } from '../../api/client';
import { djangoClient } from '../../api/djangoClient';
import {
  INSIGHT_WINDOWS,
  describeLearningInsights,
  fetchLearningInsights,
  type InsightWindow,
  type LearningInsights,
} from './learningInsights';
import styles from './LearningInsightsPanel.module.css';

export interface LearningInsightsPanelProps {
  childId: string;
  nickname: string;
  /** Injected in tests; the app's Django client otherwise. */
  api?: ApiClient;
  headingId?: string;
}

type State =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; insights: LearningInsights };

/**
 * AP-09: activity, time, questions, skill mastery and progress for one child, read from
 * Django's parent-scoped aggregate. Every group carries its definition, and every quiet
 * period has its own empty state. Failing to load costs only this panel.
 */
export function LearningInsightsPanel({
  childId,
  nickname,
  api,
  headingId = 'learning-insights-heading',
}: LearningInsightsPanelProps) {
  const [days, setDays] = useState<InsightWindow>(7);
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    fetchLearningInsights(api ?? djangoClient(), childId, days)
      .then((insights) => {
        if (!cancelled) setState({ kind: 'ready', insights });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [api, childId, days]);

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>Learning insights</h2>
      <label className={styles.periodLabel}>
        Period{' '}
        <select
          className={styles.periodSelect}
          value={days}
          onChange={(event) => setDays(Number(event.target.value) as InsightWindow)}
        >
          {INSIGHT_WINDOWS.map((option) => (
            <option key={option} value={option}>
              Last {option} days
            </option>
          ))}
        </select>
      </label>
      {state.kind === 'loading' && <p role="status">Loading learning insights…</p>}
      {state.kind === 'error' && (
        <p role="alert">Learning insights could not be loaded. Please try again later.</p>
      )}
      {state.kind === 'ready' && <InsightsBody insights={state.insights} nickname={nickname} />}
    </section>
  );
}

function InsightsBody({ insights, nickname }: { insights: LearningInsights; nickname: string }) {
  const view = describeLearningInsights(insights, nickname);
  if (view.emptyMessage) return <p>{view.emptyMessage}</p>;
  return (
    <div>
      {view.groups.map((group) => (
        <div key={group.id} data-insight-group={group.id}>
          <h3>{group.title}</h3>
          <p>{group.definition}</p>
          {group.emptyMessage ? (
            <p>{group.emptyMessage}</p>
          ) : (
            <dl>
              {group.figures.map((figure) => (
                <div key={figure.id}>
                  <dt>{figure.label}</dt>
                  <dd>{figure.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ))}
    </div>
  );
}
