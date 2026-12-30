/**
 * Learning Analytics Engine panel (ADR-095, LAE-00).
 *
 * Extends the parent dashboard with subject-level analytics, skill trends and
 * evidence-based recommendations.  Reads from the LAE Django API.
 *
 * Loading, error and no-data states are all explicit — never silent.
 */

import { useEffect, useState } from 'react';

import type { ApiClient } from '../../api/client';
import { djangoClient } from '../../api/djangoClient';
import styles from './LearningAnalyticsPanel.module.css';
import {
  ANALYTICS_DAYS,
  fetchLearningHistory,
  fetchRecommendations,
  fetchSkillTrends,
  fetchSubjectSummary,
  type AnalyticsDays,
  type LearningHistory,
  type Recommendations,
  type SkillTrends,
  type SubjectSummary,
} from './analyticsApi';

export interface LearningAnalyticsPanelProps {
  childId: string;
  nickname: string;
  api?: ApiClient;
  headingId?: string;
}

type LoadState<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: T };

function useLaeData<T>(load: () => Promise<T | undefined>, deps: unknown[]): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ kind: 'loading' });
  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    load()
      .then((data) => {
        if (!cancelled) {
          setState(data !== undefined ? { kind: 'ready', data } : { kind: 'error' });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

function SubjectBreakdown({ summary }: { summary: SubjectSummary }) {
  if (summary.subjects.length === 0) {
    return (
      <p className="lae-empty">
        No subjects practiced yet. Complete educational activities to see progress here.
      </p>
    );
  }
  return (
    <table className="lae-subject-table" aria-label="Subject breakdown">
      <thead>
        <tr>
          <th scope="col">Subject</th>
          <th scope="col">Activities</th>
          <th scope="col">Skills practicing</th>
          <th scope="col">Skills strong in</th>
          <th scope="col">Fully learned</th>
        </tr>
      </thead>
      <tbody>
        {summary.subjects.map((s) => (
          <tr key={s.subjectSlug}>
            <td>{s.displayName}</td>
            <td>{s.evidenceCount}</td>
            <td>{s.skillsPracticed}</td>
            <td>{s.skillsProficient}</td>
            <td>{s.skillsMastered}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SkillTrendsList({ trends }: { trends: SkillTrends }) {
  if (trends.skills.length === 0) {
    return (
      <p className="lae-empty">
        No skill data yet. Answer educational questions to see trends here.
      </p>
    );
  }
  return (
    <ul className="lae-skill-list" aria-label="Skill progress">
      {trends.skills.map((s) => (
        <li key={s.skillCode} className="lae-skill-item">
          <span className="lae-skill-name">{s.skillCode.replace(/-/g, ' ')}</span>
          <span className="lae-skill-level" data-level={s.currentLevel}>
            {s.currentLevel}
          </span>
          {s.improving === true && (
            <span className="lae-skill-improving" aria-label="Improving">
              Improving
            </span>
          )}
          {s.improving === false && (
            <span className="lae-skill-needs-practice" aria-label="Could use more practice">
              More practice would help
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function RecommendationsList({ recs }: { recs: Recommendations }) {
  if (recs.recommendations.length === 0) {
    return (
      <p className="lae-empty">
        No recommendations yet. More learning activities will generate personalised suggestions.
      </p>
    );
  }
  return (
    <ul className="lae-recs-list" aria-label="Learning recommendations">
      {recs.recommendations.map((r) => (
        <li key={`${r.adventureSlug}-${r.skillCode}`} className="lae-rec-item">
          <span className="lae-rec-subject">{r.subjectDisplayName}</span>
          <span className="lae-rec-skill">{r.skillCode.replace(/-/g, ' ')}</span>
          {r.reasonCode === 'PRACTICE_NEEDED' && (
            <span className="lae-rec-reason">Great for practicing this skill</span>
          )}
          {r.reasonCode === 'REVIEW_RECOMMENDED' && (
            <span className="lae-rec-reason">A good review activity</span>
          )}
          {r.reasonCode === 'NEXT_SKILL' && (
            <span className="lae-rec-reason">Ready to try something new</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function LearningHistoryList({ history }: { history: LearningHistory }) {
  const active = history.entries.filter((e) => e.evidenceCount > 0);
  if (active.length === 0) {
    return <p className="lae-empty">No educational activities recorded in this period.</p>;
  }
  return (
    <ul className="lae-history-list" aria-label="Recent learning activity">
      {active.slice(0, 14).map((e) => (
        <li key={e.date} className="lae-history-item">
          <time dateTime={e.date}>{new Date(e.date).toLocaleDateString()}</time>
          <span>
            {e.evidenceCount} {e.evidenceCount === 1 ? 'question' : 'questions'}
            {e.correctCount > 0 && `, ${e.correctCount} correct`}
          </span>
          {e.subjectsPracticed.length > 0 && (
            <span className="lae-history-subjects">Subjects: {e.subjectsPracticed.join(', ')}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * LAE analytics panel for the parent dashboard.
 *
 * Shows subject breakdown, skill trends, learning history and recommendations
 * for one child.  Tabs separate the four sections.  Each section handles its
 * own loading and empty states independently.
 */
export function LearningAnalyticsPanel({
  childId,
  nickname,
  api,
  headingId = 'lae-analytics-heading',
}: LearningAnalyticsPanelProps) {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [tab, setTab] = useState<'subjects' | 'skills' | 'history' | 'recommendations'>('subjects');
  const client = api ?? djangoClient();

  const subjects = useLaeData(() => fetchSubjectSummary(client, childId), [client, childId]);
  const trends = useLaeData(() => fetchSkillTrends(client, childId, days), [client, childId, days]);
  const history = useLaeData(
    () => fetchLearningHistory(client, childId, days),
    [client, childId, days],
  );
  const recs = useLaeData(() => fetchRecommendations(client, childId), [client, childId]);

  return (
    <section aria-labelledby={headingId} className="lae-analytics-panel">
      <h2 id={headingId}>Learning Analytics for {nickname}</h2>

      <div className={`lae-controls ${styles.controls}`} role="group" aria-label="Time period">
        <label htmlFor="lae-days">Period</label>
        <select
          id="lae-days"
          className={styles.select}
          value={days}
          onChange={(e) => setDays(Number(e.target.value) as AnalyticsDays)}
        >
          {ANALYTICS_DAYS.map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </div>

      <div className={`lae-tabs ${styles.tabs}`} role="tablist" aria-label="Analytics sections">
        {(
          [
            { id: 'subjects', label: 'Subjects' },
            { id: 'skills', label: 'Skills' },
            { id: 'history', label: 'History' },
            { id: 'recommendations', label: 'Suggestions' },
          ] as const
        ).map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`lae-panel-${id}`}
            id={`lae-tab-${id}`}
            className={`lae-tab ${styles.tab}${tab === id ? ` lae-tab--active ${styles.tabActive}` : ''}`}
            onClick={() => setTab(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <div
        id={`lae-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`lae-tab-${tab}`}
        className="lae-tab-panel"
      >
        {tab === 'subjects' && (
          <>
            {subjects.kind === 'loading' && <p aria-live="polite">Loading subject data</p>}
            {subjects.kind === 'error' && (
              <p role="alert">Subject data could not be loaded. Please try again.</p>
            )}
            {subjects.kind === 'ready' && <SubjectBreakdown summary={subjects.data} />}
          </>
        )}

        {tab === 'skills' && (
          <>
            {trends.kind === 'loading' && <p aria-live="polite">Loading skill data</p>}
            {trends.kind === 'error' && (
              <p role="alert">Skill data could not be loaded. Please try again.</p>
            )}
            {trends.kind === 'ready' && <SkillTrendsList trends={trends.data} />}
          </>
        )}

        {tab === 'history' && (
          <>
            {history.kind === 'loading' && <p aria-live="polite">Loading activity history</p>}
            {history.kind === 'error' && (
              <p role="alert">Activity history could not be loaded. Please try again.</p>
            )}
            {history.kind === 'ready' && <LearningHistoryList history={history.data} />}
          </>
        )}

        {tab === 'recommendations' && (
          <>
            {recs.kind === 'loading' && <p aria-live="polite">Loading suggestions</p>}
            {recs.kind === 'error' && (
              <p role="alert">Suggestions could not be loaded. Please try again.</p>
            )}
            {recs.kind === 'ready' && <RecommendationsList recs={recs.data} />}
          </>
        )}
      </div>
    </section>
  );
}
