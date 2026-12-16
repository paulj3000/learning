# Personalized parent learning reports: preparatory design (LAI-AI-15)

- **Status:** Design, docs only. The owner decided its open questions on 2026-12-12 (OD-10a to
  OD-10d, owner decisions, `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `75fe1209`, not yet on `main`); section 9).
  There is no code, and none starts until LAI-AI-08 clears, the card's other open dependency.
  LAI-AI-03 is Complete. Parent reporting does **not** block the first production release
  (OD-10d). This is not an ADR.
- **Last reviewed:** 2026-12-12 by LAI-10 (Trello `iUTihD3n`), after the owner decisions
- **Builds on:** `docs/PARENT_LEARNING_INSIGHTS.md` (AP-09, on `main`), `docs/AI_AND_CHILD_SAFETY.md`
  ("Parent transparency") and CLAUDE.md sections 4.6, 10 and 11, item 10.

## 1. Goal and non-goals

**Goal.** Give a parent a short, plain report on what one child practised and learned:
- every sentence is grounded in server-recorded, server-graded evidence;
- observed facts are always kept apart from suggestions drawn from them;
- there is never a diagnostic, comparative or predictive claim.

The report must read the same, fact for fact, whether AI is on or off.

**Non-goals:**
- **Transcripts.** No raw chat transcripts and no child free text (CLAUDE.md section 11, item 10).
- **Rankings.** No comparison with other children, age norms, grade levels, percentiles or
  leaderboards.
- **Inner states.** No inference about emotion, attention, personality, intelligence or
  development.
- **Second data models.** No second progress, mastery, scoring or reporting model (ADR-033). The
  report reads the canonical rows.
- **Exports.** No export pipeline or file format. The educator text view stays as it is.

## 2. What exists on `main` to reuse

| Piece | Where | What the report takes from it |
|---|---|---|
| Learning insights endpoint (AP-09) | `lai/apps/scoring/insights.py` (`learning_insights`, `:167`), `docs/PARENT_LEARNING_INSIGHTS.md` | Window parsing, the definitions of activity, questions, `correctWithoutHelp` and `byLevel`, the privacy rules and the empty states. The report's observed facts are these figures, unchanged |
| Mastery rules and review decay | `lai/apps/education/mastery.py` (`compute_skill_status`, `compute_error_pattern`, `apply_review_decay`) | Per-skill level and error pattern, which feed suggestions |
| Adult suggestions | `lai/apps/education/director.py:262` (`next_learning_activity`) | "Try next" adventure suggestions, with their existing closed reason kinds |
| Parent switches | `ChildProfile.ai_enabled` (`lai/apps/users/models.py:209`); `LearningPreferences.adaptive_enabled` (`lai/apps/education/models.py:251`, documented at `:242`) | Whether a model may phrase anything. `adaptive_enabled` does **not** hide the parent's own view: evidence is still recorded and shown to the parent |
| Child scoping | `ChildScopedAPIView` (`lai/apps/users/scoping.py:65`) | Parent-only access, with the same 404 for another family's child as for a missing one |
| AI pipeline | `run_turn` (`lai/apps/ai/services/pipeline.py:135`) | The only way a model is reached. It applies the switches, kill switch, breaker, limits, Guardrail, audit and fallback |
| Dashboard copy | `react/src/features/parent-dashboard/` (`learningInsights.ts`, `weeklySummary.ts`, `educatorReport.ts`, `masteryOverview.ts`) | The authored wording the deterministic report renders with |

## 3. Report model: observed facts and suggestions

A report is an ordered list of **statements**, built on the server from the rows above. Each
statement has exactly one kind.

| Kind | Meaning | Built by | Shown as |
|---|---|---|---|
| `OBSERVED` | A count or level read directly from records in the window, for example "answered 12 questions, 9 correct, 6 without hints", or "Counting sets: Proficient" | Aggregation only (the AP-09 definitions) | Plain fact, with the window ("in the last 7 days") |
| `SUGGESTION` | A next step drawn by a **published deterministic rule** from `OBSERVED` facts, for example "more practice with Counting sets may help" when the error pattern is `STALLED` | A rule table in code (section 4) | Labelled "Suggestion", with "Why we suggest this" listing the observed facts it rests on |

There is no third kind. In particular, a statement can never be a judgement, a cause ("because
they find it hard"), a prediction ("will master it soon") or a comparison.

**Learning statements need evidence (OD-10a).** Any statement about learning on one skill (its
level, such as "Counting sets: Proficient", or any `SUGGESTION` about it) appears only after at
least `MIN_EVIDENCE` = 5 relevant graded attempts on that skill. Below that, the report states
observed activity only, such as how many questions were answered. Five is a minimum evidence
threshold, not proof of mastery, and the report never presents it as one.

**Proposed wire shape** (`lai.parent-report`, version 1; illustrative, fixed only in R1):

```json
{
  "schema": "lai.parent-report", "version": 1,
  "window": { "days": 7, "start": "<ISO-8601>", "end": "<ISO-8601>" },
  "source": "DETERMINISTIC",
  "statements": [
    { "kind": "OBSERVED", "templateId": "questions.answered", "skillId": null,
      "values": { "answered": 12, "correct": 9, "correctWithoutHelp": 6 } },
    { "kind": "SUGGESTION", "templateId": "practice.more", "skillId": "counting-sets",
      "values": {}, "basis": ["skill.level", "skill.pattern.stalled"] }
  ]
}
```

- **Closed keys** at every level, as in the other contracts.
- **What `values` holds:** counts, closed levels and closed labels only. Never names, free text,
  answers, record ids or place names.
- **Rendering:** the text comes from authored, localizable templates keyed by `templateId`, so
  every sentence can be read aloud and translated (CLAUDE.md section 13).
- **`source`:** `DETERMINISTIC`, or `AI` when the optional phrasing layer (section 6) ordered the
  statements.

## 4. Grounding rules

1. **Every number is a figure from the database.** Each `OBSERVED` value equals the matching AP-09
   figure for the same child and window. A test compares them.
2. **Suggestions come only from the rule table.** Proposed starting rules, to be confirmed by
   the owner:
   - `STALLED` or `NEEDS_SUPPORT` on a practised skill → `practice.more`;
   - `PROFICIENT` with prerequisites met for the next skill → `try.next.skill`;
   - the director's top suggestion → `try.next.adventure` (its existing reason kinds);
   - a long-unpractised skill that has decayed → `revisit.skill`.

   The rule names the facts it used in `basis`.
3. **Minimum evidence (approved, OD-10a).** Every per-skill learning statement, an `OBSERVED`
   level or a `SUGGESTION`, needs at least `MIN_EVIDENCE` = 5 relevant graded attempts on that
   skill. Below that the report describes observed activity only. Five is a minimum, not mastery:
   no template may say or imply that 5 attempts mean a skill is learned. **No rates or
   percentages** are computed or shown, as in AP-09. Counts only.
4. **Inference is labelled.** "Suggestion" appears on every `SUGGESTION`, with "Why we suggest
   this", which lists only observed facts.
5. **Banned claims (approved, OD-10b).** Reports describe observed activity and never judge the
   child. No diagnostic, comparative, predictive, emotional, personality or pressure statement is
   allowed. A shared validator, run on every rendered sentence and on any AI output, rejects:
   - **diagnostic or clinical words:** for example dyslexia, ADHD, autism, delay, disorder,
     deficit, disability, diagnosis, assess, gifted, talented;
   - **comparative or normative wording:** behind, ahead, below or above grade, for their age,
     than other children, average, normal, percentile, rank;
   - **predictions:** will, should be able to by, on track to;
   - **emotional or personality claims:** frustrated, anxious, lazy, smart, bright, struggles
     with, finds it hard;
   - **pressure:** streak, don't miss, every day, come back, hurry;
   - **em dashes.**

   The authored templates are checked in tests. The list lives in one place. The owner approved
   it on 2026-12-12, and any addition goes through owner review.
6. **Nothing is stored.** The report is computed on read, as AP-09 is. Erasing the child or its
   history removes everything a report could be built from.

## 5. Authorization and child isolation

The endpoint is `GET /api/v1/children/{childId}/learning-report/?days=7|30|90`, on
`ChildScopedAPIView`, read-only.

| Requirement | Test (R1) |
|---|---|
| No token | 401 |
| Another family's child | 404 `not_found`, the same body as a missing child |
| A sibling's records never appear in this child's report | Two children of one parent with different evidence give different reports, each matching only its own rows |
| Another family's records never appear | Same check across families |
| Writes refused | POST, PUT, PATCH and DELETE give 405 |
| Unknown `days` | 400 `validation_error` with `details.days` |
| No identifying data in the body or logs | The response has no nickname, interests, free text, answers or ids. Logs carry the exception type only (ADR-025) |
| Children cannot reach it | Parent token only. No child-scoped or kiosk route exposes it |
| Admin view | Out of scope. Admins see no per-child report |

## 6. AI's role (optional) and the fallback when AI is off

**Default: no AI.** The deterministic report (sections 3 and 4) is complete on its own and is
what every parent sees first.

**An optional ordering layer: approved architecturally, disabled for v1.0 (OD-10c).** It ships
in no release until it is separately enabled, behind a flag that defaults off. It is post-release
(v1.1) work in the owner's execution priority. AI may only order approved statements and pick
authored intro text. It never generates claims, grades, statistics or conclusions. The
deterministic report works without AI. The layer follows the ADR-065 "choose, don't author"
pattern through `run_turn`:
- **Input:** the model receives only the statement list: template ids, closed labels, counts and
  authored skill titles. No nickname, no interests and no history beyond the window.
- **Output:** the model returns an **ordering** of statement ids plus one opening line chosen
  from an authored set (`intro.*` ids).
- **Validation:** unknown ids, missing statements, duplicates or any new text are rejected, and
  the deterministic order is used.
- **The model never writes a number, a suggestion or a sentence.** So it cannot introduce an
  ungrounded claim, and the banned-claims validator is a second wall, not the only one.

**Fallback matrix.** The report is never blocked or delayed by AI.

| Condition | Result |
|---|---|
| Parent `ai_enabled` off | Deterministic report, `source: "DETERMINISTIC"`. No model call, no audit row |
| `LAI_AI_PROVIDER=disabled`, kill switch, breaker open, usage limit | Deterministic report. `run_turn` audits the refusal as metadata only |
| Provider error, timeout, malformed or invalid choice, Guardrail block | Deterministic report, with the statement facts unchanged |
| `adaptive_enabled` off | The report is still shown, because it is the parent's own view (`education/models.py:242`). Only the phrasing layer is withheld |
| Read failure | The panel's existing error alert. The rest of the dashboard is unaffected, as in AP-09 |

A test asserts that, for the same records, the set of `(kind, templateId, skillId, values)` is
identical with AI on (fake provider), AI off and every failure mode. Only the order may differ.

## 7. Age bands

Statements use the skills of the child's age band and the existing level labels
(`SKILL_STATUS_LABELS`). Sprouts reports stay short: at most 3 statements, with observed facts
first. A report never mentions a skill outside the band, unless the child has evidence on it.

## 8. Slices (after LAI-AI-08 clears)

| Slice | What | Gate | Tests (by path) |
|---|---|---|---|
| R1 | `lai.parent-report` v1 contract and a deterministic builder over AP-09 figures, the mastery rules and the director, plus the endpoint (section 5) | LAI-AI-08; the banned list and `MIN_EVIDENCE` are approved (OD-10a, OD-10b); the owner confirms the section 4 rule table before any `SUGGESTION` ships | `lai/apps/scoring/tests/test_learning_report.py`: grounding equals AP-09, the rule table, minimum evidence, banned-claims scan of every template, isolation and authorization |
| R2 | Parent dashboard panel rendering statements from authored templates, with empty, error and "Suggestion" labelling. It sits beside `weeklySummary.ts`, which stays (OD-10d) | R1 | `react/src/features/parent-dashboard/learningReport.test.ts(x)` |
| R3 | Optional AI ordering layer through `run_turn`, flag off. **Post-release (v1.1); disabled for v1.0 (OD-10c)** | R1, LAI-AI-18 before rollout, and a separate owner decision to enable | Fake-provider tests: every failure mode gives the deterministic set; no new text accepted |
| R4 | Owner QA of the copy and a browser pass | R2 | Owner gate, not run by agents |

## 9. Owner decisions (2026-12-12)

The four questions this section asked were decided in the Owner Decision Directive
(owner decisions, `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `75fe1209`, not yet on `main`)):

| # | Question | Decision |
|---|---|---|
| OD-10a | The `MIN_EVIDENCE` threshold | **Approved.** At least 5 relevant attempts before a learning statement. No rates or percentages. Five is a minimum evidence threshold, not proof of mastery (sections 3 and 4) |
| OD-10b | The banned-claims list | **Approved.** No diagnostic, comparative, predictive, emotional, personality or pressure statements. Reports describe observed activity and never judge the child. Additions go through owner review (section 4) |
| OD-10c | The AI ordering layer | **Approved architecturally, disabled for v1.0.** AI may only order approved statements and pick authored intro text. It never generates claims, grades, statistics or conclusions. The deterministic report works without AI (section 6; R3 is post-release) |
| OD-10d | The report and `weeklySummary.ts` | **Both are kept** until validation supports consolidating them. Parent reporting does not block the first release |

**Still open:** the owner has not ruled on the suggestion rule table itself (section 4, rule 2).
R1 confirms it with the owner before any `SUGGESTION` ships. Until then, R1 may ship `OBSERVED`
statements only.
