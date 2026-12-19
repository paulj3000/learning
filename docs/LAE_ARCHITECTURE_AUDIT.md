# LAE-00: Learning Analytics Engine — Architecture Audit

**Branch:** `feature/LAE-00-learning-analytics-engine`
**Baseline SHA:** `5f871cecc0bcdf1df52123c32c6511723c847ef4`
**Date:** 2026-12-17
**Agent:** AWS-02

---

## 1. Existing capabilities

### 1.1 Educational evidence (authoritative)

| Component | Location | What it provides |
|---|---|---|
| `SkillEvidence` | `lai/apps/education/models.py` | Per-child evidence rows from adventure sessions, challenge attempts, Area puzzle attempts, story checks. Linked by FK to source records. |
| `SkillProgress` | `lai/apps/education/models.py` | Per-child mastery counters: exposure, independent success, supported success, consecutive streak, last practiced. |
| `mastery.py` | `lai/apps/education/mastery.py` | Python port of the TypeScript mastery rules. `apply_evidence`, `compute_skill_status`, `compute_error_pattern`, `apply_review_decay`, `counts_of`. Pinned by golden vectors. |
| `services.py` | `lai/apps/education/services.py` | `record_attempt_evidence` — the only write path for evidence from challenge attempts and puzzle attempts. Idempotent via `get_or_create`. |
| `SkillStatus` | `lai/apps/education/models.py` | LOCKED, INTRODUCED, DEVELOPING, PROFICIENT, MASTERED |
| `ErrorPattern` | `lai/apps/education/models.py` | NONE, NEEDS_SUPPORT, INCONSISTENT, STALLED |

### 1.2 Learning profile and adaptive system

| Component | Location | What it provides |
|---|---|---|
| `learning_profile.py` | `lai/apps/education/learning_profile.py` | Derives learning profile from `SkillProgress`. Groups by domain, applies review decay, computes confidence. |
| `director.py` | `lai/apps/education/director.py` | `next_learning_activity` — adventure recommendations from mastery state and catalog. |
| `journey.py` | `lai/apps/education/journey.py` | Learning Journey — skill pathway for a child's age band. Read-only. |
| `LearningPreferences` | `lai/apps/education/models.py` | Parent-controlled adaptive settings per child. |

### 1.3 Catalog and curriculum

| Component | Location | What it provides |
|---|---|---|
| `LearningObjective` | `lai/apps/catalog/models.py` | Authoritative curriculum objectives. `code` (slug), `domain` (subject), `title`. |
| `Adventure` | `lai/apps/catalog/models.py` | Adventures with `world` FK and `active` flag. |
| `AdventureStep` | `lai/apps/catalog/models.py` | Steps with `objective_ids` (array of objective codes). |

### 1.4 Scoring and activity

| Component | Location | What it provides |
|---|---|---|
| `scoring/insights.py` | `lai/apps/scoring/insights.py` | Activity insights: active days, session time, question counts, mastery counts. For parent dashboard. Contract version 1. |
| `ScoringPolicy` / `AwardLedgerEntry` | `lai/apps/scoring/models.py` | Game economy (XP, doubloons). Separate from educational evidence. |

### 1.5 Parent dashboard (React)

| Component | Location | What it provides |
|---|---|---|
| `LearningInsightsPanel` | `react/src/features/parent-dashboard/LearningInsightsPanel.tsx` | AP-09 learning insights panel: activity, time, questions, skill mastery counts. |
| `learningInsights.ts` | `react/src/features/parent-dashboard/learningInsights.ts` | Fetches from `scoring/insights.py`. |
| `masteryOverview.ts` | `react/src/features/parent-dashboard/masteryOverview.ts` | Skill mastery overview. |
| `weeklySummary.ts` | `react/src/features/parent-dashboard/weeklySummary.ts` | Weekly activity summary. |

### 1.6 Existing API endpoints

| Endpoint | Purpose |
|---|---|
| `GET children/{id}/skill-progress/` | Child's mastery rows |
| `GET children/{id}/learning-profile/` | Derived learning profile |
| `GET children/{id}/learning-journey/` | Skill pathway |
| `GET children/{id}/next-learning-activity/` | Director suggestions |
| `GET children/{id}/learning-insights/?days=7|30|90` | Activity insights (scoring app) |
| `GET children/{id}/story-artifacts/` | Saved stories |

---

## 2. Reusable data models

- `SkillEvidence` — consume, never duplicate
- `SkillProgress` — consume, never duplicate
- `LearningObjective` — domain grouping for subject taxonomy
- `AdventureSession` — session activity and completion timing
- `ChallengeAttempt`, `PuzzleAttempt` — linked to evidence rows
- `Adventure`, `AdventureStep` — catalog lookup for recommendations

---

## 3. Missing functionality (gap analysis)

| Gap | LAE component |
|---|---|
| Subject-level aggregation (by domain) | `SubjectSnapshot` model + `rebuild_subject_snapshots` service |
| Daily historical activity breakdown | `LearningHistoryEntry` model + `update_history_entry` service (signal) |
| Cross-realm evidence aggregation | Implicit in `LearningHistoryEntry.realm_slugs` |
| Parent-facing subject breakdown API | `GET children/{id}/analytics/subject-summary/` |
| Parent-facing learning history API | `GET children/{id}/analytics/learning-history/` |
| Parent-facing skill trend API | `GET children/{id}/analytics/skill-trends/` |
| Parent-facing recommendations API | `GET children/{id}/analytics/recommendations/` |
| Evidence-based recommendations | `LearningRecommendation` model + `refresh_recommendations` service |
| Educational effectiveness (admin) | Django Admin views on `SubjectSnapshot` and `LearningHistoryEntry` |
| Historical backfill command | `rebuild_lae_history` management command |

---

## 4. Duplicated analytics logic (risks identified)

- The existing `scoring/insights.py` provides skill mastery counts and question counts for the parent dashboard. The LAE adds subject-level grouping and daily history. There is **no duplication** as long as the LAE does not reimplement the question counts or session-time metrics already in `insights.py`. The LAE is intentionally additive.
- The `director.py` module already provides adventure recommendations (`next_learning_activity`). The LAE `refresh_recommendations` provides **parent-facing** recommendations (different from the in-session director). They are separate concerns with different freshness requirements.
- Mastery computation is authoritative in `mastery.py`. The LAE **never recomputes** mastery — it only reads `SkillProgress.recent_level` and applies `apply_review_decay` at read time, exactly as the existing learning profile does.

---

## 5. Existing dashboard components

- `LearningInsightsPanel.tsx` — extended with `LearningAnalyticsPanel.tsx` (new component, no modification of existing)
- Existing `masteryOverview.ts` and `weeklySummary.ts` are not modified

---

## 6. Data quality issues

- `LearningObjective.domain` values are not normalised (may have mixed case or spaces). The LAE normalises to slugs via `domain_to_slug()`.
- Some `AdventureStep.objective_ids` arrays may be empty (no curriculum mapping). The LAE recommendation service only matches skills that exist in `SkillProgress`, so empty arrays produce no recommendations rather than errors.

---

## 7. Proposed public contracts

The LAE's public API surface for Deep Space Nine engine integration:

```typescript
// Evidence submission (via existing education.services)
// LAE consumes SkillEvidence rows via signal — no new submission API

// Parent analytics (new)
GET children/{id}/analytics/subject-summary/   -> SubjectSummary
GET children/{id}/analytics/learning-history/  -> LearningHistory
GET children/{id}/analytics/skill-trends/      -> SkillTrends
GET children/{id}/analytics/recommendations/   -> Recommendations
```

The Django service contracts (for adapter integration):
- `update_history_entry(child, utc_date)` — called by signal, safe to call directly
- `rebuild_subject_snapshots(child)` — idempotent rebuild
- `refresh_recommendations(child)` — idempotent recommendation refresh

---

## 8. Integration dependencies (pending)

| Engine | Interface needed | Blocker |
|---|---|---|
| QPE (ADR-091, PR #555) | Quest completion → SkillEvidence submission | Unmerged PR |
| NBDE (ADR-092, PR #556) | NPC-guided educational outcomes → SkillEvidence | Unmerged PR |
| LWE (ADR-093, PR #557) | Seasonal educational activities → SkillEvidence | Unmerged PR |
| OIE (ADR-094, PR #558) | Object interaction educational outcomes → SkillEvidence | Unmerged PR + OIE-27 |
| ALE (ADR-086) | Review scheduling coordination | Reserved ADR, unimplemented |

**No integration blocker prevents the LAE core from shipping.** All DSN engines will
submit evidence through `SkillEvidence`, which the LAE already consumes via signal.

---

## 9. Privacy and security risks

| Risk | Mitigation |
|---|---|
| `LearningHistoryEntry` could expose child skills to parent of different child | `ChildOwnedModel` + `ChildScopedAPIView` enforces child isolation |
| `SubjectSnapshot` could reveal cross-child data | Same mitigation |
| Recommendations could reference inaccessible adventures | `refresh_recommendations` only references active catalog adventures |
| `rebuild_lae_history` management command could be run on production without authorization | Command is dry-run by default; `--execute` requires deliberate opt-in; documented as production-gated |
| AI summaries could fabricate educational evidence | AI summaries are deferred (O6 in ADR-095); deterministic fallback is the only path |

---

## 10. Revised development estimate

| Category | Status |
|---|---|
| Core analytics backend (`apps.analytics`) | Complete |
| ADR-095 | Proposed |
| Django models + migration | Complete |
| Service layer | Complete |
| Signal handler | Complete |
| Management command (backfill) | Complete |
| Django Admin | Complete |
| API views and URLs | Complete |
| React API client | Complete |
| Parent dashboard panel | Complete |
| Child-facing progress component | Complete |
| Unit tests (Python) | Prepared; PostgreSQL required for execution |
| Unit tests (TypeScript) | Prepared; Node.js install required for execution |
| Cross-engine integration (DSN engines) | Pending unmerged PRs #555–558 |
| AI-assisted summaries | Deferred (ADR-095 O6; requires Bedrock authorization) |
| Historical backfill (production) | Requires owner authorization |
