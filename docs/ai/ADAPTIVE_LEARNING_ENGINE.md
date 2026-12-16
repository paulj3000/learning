# Adaptive Learning Engine (ALE), interface `ale.v0`

Status: **Proposed, implementation in progress** (NGE owner directive 2026-12-16, §5; owner LAI-09).
Behind `LAI_ALE_ENABLED`, which defaults to off. Nothing on the island calls it yet, and the
production release does not depend on it (directive §16).

The flag name and the candidate shape of `recommend()` are provisional until the shared NGE
contract v0 (LAI-14). D-AI-2 still holds: both existing adaptive selectors stay as they are
([ADAPTIVE_SELECTORS.md](ADAPTIVE_SELECTORS.md)).

## 1. Ownership and boundary

- **Code:** `lai/apps/education/ale.py`. **Tests:** `lai/apps/education/tests/test_ale.py`.
- **ALE recommends an objective, a difficulty and a hint level.** It never controls navigation,
  rendering or adventure execution, never decides correctness, and writes nothing.
- **Mastery stays the source of truth.** ALE reads `SkillProgress` and `SkillEvidence`, which only
  server-graded answers write (`education.mastery.apply_evidence`). It adds no mastery rule.
- **Mastery and game score stay separate.** ALE imports nothing from `apps.scoring`, and a test
  pins this.
- **No AI and no new provider.** ALE makes no model call. A later AI-assisted operation would go
  through the AI Engine (`lai/apps/ai`) only.
- **Movement never counts as evidence** (owner decision, 2026-12-16). Evidence is a graded answer
  to an objective. Jumping and movement difficulty are not recorded, so they can't lower mastery
  or a recommendation.
- **Isolation.** Every child read goes through `for_child(child)`. The output carries objective
  codes and closed labels only: no child id, nickname, counts per answer, timestamps or free text.

## 2. Interface

Both functions return `version: "ale.v0"`, `source` and a closed `reason` (set only on a fallback).

### `learner_state(child, *, now=None)`

Returns `{version, source, reason, skills, gaps}`. There is one entry in `skills` for each skill in
the child's age band, in curriculum order:

| Field | Meaning | Reused from |
|---|---|---|
| `objective` | The curriculum skill id | `director.skills_for_age_band` |
| `subject` | The objective's subject, or null when not in the catalog | `catalog.LearningObjective.domain` |
| `prerequisites` | Skill ids, for objective progression | authored curriculum |
| `realms` | Realms or regions the evidence came from, for cross-realm progress | `learning_profile._realms_by_objective` |
| `status` | `LOCKED` to `MASTERED`, with prerequisites and read-time review decay | `director.mastery_summaries` |
| `errorPattern` | `NONE`, `STALLED`, `NEEDS_SUPPORT` or `INCONSISTENT` (cumulative) | `SkillProgress.error_pattern` |
| `history` | Over the last 5 answers: `{independent, supported, missed}` | new, `SkillEvidence` |
| `recentSupport` | `NONE`, `INDEPENDENT`, `MIXED` or `NEEDED_HINTS` | the tutor's rule (`ai.services.learner`) |
| `repeatedMistake` | True when the last 3 answers on this skill were all wrong | new |
| `understanding` | `UNKNOWN`, `NOT_YET`, `EMERGING` or `SECURE` | new, from status and recent support |

`gaps` lists the skills with a repeated mistake, `NOT_YET` understanding, or a `STALLED` or
`NEEDS_SUPPORT` pattern.

### `recommend(child, objectives, *, now=None)`

Returns the learner state plus `recommendation: {objective, difficulty, hint, reason}`. Here
`objectives` is a list of objective codes in the caller's preferred order. Contract v0 may add
EML kind ids to it.

- **Objective:** among the offered skills that are in the child's band and not `LOCKED`, the one
  with the highest need weight (`director.need_weights`). A repeated mistake wins a tie, and after
  that the caller's order decides.
- **Difficulty:** `EASY`, `MEDIUM` or `HARD` from the status
  (`question_studio.adaptive.target_for`). After a repeated mistake it aims one rung easier.
- **Hint:** `{level, offerOpenly}`.
  - `level` is the first hint to show when the child asks or misses: 1 normally, 2 (more
    concrete) after a repeated mistake or a stall.
  - It is never support applied before the child's own attempt, so an unaided attempt, the only
    kind that raises mastery, is always possible.
- **Reason:** `NEEDS_PRACTICE`, `REPEATED_MISTAKE`, `KEEP_PRACTISING` or `NO_CANDIDATE`.

### Deterministic fallback

`source: "FALLBACK"` is returned in three cases. Each gives the same answer every time: the first
offered objective, `EASY`, hint level 1, and empty skill and gap lists.

| `reason` | When | What is read |
|---|---|---|
| `DISABLED` | The flag is off | Nothing at all (pinned: 0 queries) |
| `ADAPTIVE_OFF` | The parent turned adaptive play off (`LearningPreferences`) | The preference only |
| `UNAVAILABLE` | A database error | Logged by exception type only (ADR-025) |

## 3. Directive §5 coverage

| Capability | State |
|---|---|
| Individual learning profiles | `learner_state` |
| Subject and skill taxonomies | `subject` and `objective`. The curriculum stays authored content |
| Age-appropriate objectives, ages 3 to 8 | The age band filters the skills (Sprouts, Pathfinders, Explorers) |
| Skill mastery tracking | Reused (`education.mastery`) |
| Knowledge gaps | `gaps` |
| Performance history | `history` (recent). Full history stays in `SkillEvidence` |
| Difficulty and adaptive challenge recommendations | `recommend` |
| Hint recommendations | `recommendation.hint` |
| Repeated mistakes | `repeatedMistake` |
| Demonstrated understanding | `understanding` |
| Curriculum alignment and objective progression | `prerequisites`, plus `LOCKED` status from unmet prerequisites |
| Parent-facing progress data | Per skill, codes and labels only, no transcripts. Not exposed through a view yet (deferred to contract v0) |
| Cross-realm progress | `realms` |
| Deterministic, non-AI fallback | `source: "FALLBACK"` |
| AI through the AI Engine only | No AI used. Any later use goes through `lai/apps/ai` |
| Question Studio and scoring integration | Reuses Question Studio's difficulty ladder. Scoring is read-only from mastery, and ALE does not read scoring |
| Centralize existing logic | **Deferred:** consolidating the five status mappings and the two selectors is AI-06 work, held by D-AI-2 for the initial release |
| Interfaces for EML and DAD | **Pending** NGE contract v0. No endpoint and no consumer wiring yet |
