# Adaptive variant selectors: React `adaptive`, server `education.director`, and AI-06

- Ticket: LAI-AI-21 (Trello #396). Owner decision **D-AI-2**, approved 2026-12-07:
  - Keep both selectors for the initial production release.
  - Document each one and where they can disagree.
  - Plan the consolidation under AI-06.
  - No refactor now.
- Traced commit: **`origin/main` @ `722e48f1`** (re-traced 2026-12-31, LAI-10). The first version
  was traced at `aabbdaa0` (PR #296). Every file path and line number below was re-read on
  `722e48f1`; where the code had moved, the text was rewritten, not just renumbered.
- AI-04's `lai/apps/question_studio/adaptive.py` **is on `main`** (#298, merge `179a6898`, an
  ancestor of `722e48f1`).
- Method: static read only. No code changed and no tests were run (docs-only ticket). Test names
  and counts are as found in the files, not re-run.

> **What changed on `main` since `aabbdaa0` (found in the 2026-12-31 re-trace).**
> - **ALE's one status table** (`lai/apps/education/ale_levels.py`, ADR-086): the director's need
>   weights, Question Studio's difficulty targets, the tutor's level and "known" now read one table.
>   The behaviour is unchanged (the file says so, and pins it with its own tests). React keeps its
>   own mirrors.
> - **N3, the parent's adaptive switch** (owner decision 2026-12-16): when the parent turns adaptive
>   play off, none of the three selectors reads skill evidence. Each falls back to the fixed
>   result a child with no evidence gets.
> - **The adventure entry gate** (LAI-ADV-LIFECYCLE-01, ADR-085): the Clockwork overlay no longer
>   starts a session. It navigates to the Adventure page, whose entry gate decides with the child
>   (continue, start over, play again).
> - **AI-04 merged** (#298): Treasure Rush chests that use a Question Studio pool pick the question
>   adaptively, not at random.
> - **DAD**: `apps/quests/dad/select.py` reuses the director's full ranking
>   (`director.ranked_candidates`). It is behind `LAI_DAD_ENABLED`, which settings do not define,
>   so it is off.

> **D-AI-2 record (refreshed 2026-12-31 against `main` @ `722e48f1`, LAI-10).** Both adaptive
> selectors stay for the initial production release, unchanged:
> `react/src/features/adaptive/selection.ts` (variant choice) and `lai/apps/education/director.py`
> (adult suggestions). AI-04's chest pick (`lai/apps/question_studio/adaptive.py`, merged in #298)
> is a separate consumer, not a third selector under D-AI-2, and also stays as it is.
> Consolidation remains AI-06 work (section 6). The line references below were traced at
> `722e48f1`.

## 0. Summary

The two selectors that D-AI-2 names answer **different questions**:

| | React adaptive selector | Server `education.director` | AI-04 `question_studio/adaptive.py` (on `main`) |
|---|---|---|---|
| Question answered | *Which authored variant of one adventure should this child play?* | *Which adventures should an adult see suggested next for this child?* | *Which approved Question Studio question should this chest serve?* |
| Granularity | One variant set at one world spot | All adventures reachable for the band | One question in one chest pool |
| Level model | Per-**domain** level 1 to 5, from cumulative independent successes | Per-**skill** mastery status (LOCKED to MASTERED), with prerequisites and review decay | Per-skill mastery status, with decay but no prerequisites, mapped to EASY, MEDIUM or HARD through ALE's table (`ale_levels.py`) |
| Child-facing? | Yes. It decides the puzzle the child plays | No. The output is rendered only on the parent dashboard | Yes. It decides the question the child answers |
| Where it runs | Browser | Django | Django |

They share one data source, the child's `SkillProgress` rows, but read them through different
models. That is the root of every inconsistency in section 4. All three honour the parent's
adaptive switch (N3): see sections 1.2, 2.2 and 3.

## 1. React adaptive selector

### 1.1 Code

- `react/src/features/adaptive/selection.ts`
  - Design note: `:5-33`. Grading, hints, transitions and fallbacks stay in the Adventure
    Engine; this module only picks a variant.
  - `selectDifficultyLevel(profile: DomainProfile): SkillLevel`: `:55-63`.
  - `resolveAdventureForSkillLevel(candidates, level)`: `:81-92`.
- Learning Profile it reads:
  - `react/src/features/learning-profile/profile.ts`: `computeLearningProfile` `:95-123`,
    `hasEvidence` `:55-57`, `MAX_DERIVED_LEVEL = 5` `:40`.
  - Level thresholds `[0, 3, 8, 15, 24]` independent successes: `:29`.
  - Confidence: `:75-83`, saturating at 12 attempts (`:43`).
- Skill-to-domain map: `react/src/features/learning-profile/types.ts:127-142`. Note that
  `patterns` maps to `logic`, not `math` (`:123-125`).
- Tests: `react/src/features/adaptive/selection.test.ts`. This includes "does not drop a level
  after a single failure" at `:62-70`.
  - Content check: `react/src/features/adventures/content/darkLighthouseAdventures.test.ts:96-104`.

### 1.2 Inputs

- **Domain evidence.** `readSkillProgress(childId)` (`react/src/features/mastery/api.ts:54-65`):
  the child's `SkillProgress` rows from Django, plus the parent's `adaptiveEnabled` switch
  (served by `lai/apps/education/views.py:73`). The rows are mapped to `SkillEvidenceInput` and
  aggregated per domain:
  - `attempts` = the sum of `exposureCount`.
  - `successes` = the sum of `independentSuccessCount`. Supported successes count as attempts
    only.
  - **N3:** when `adaptiveEnabled` is false, no row is used (`Overlay.tsx:75`), so the level is
    the fixed level 1 of a child with no evidence. If the field is absent (an API older than the
    client during a rollout), the client treats it as on (`mastery/api.ts:64`).
  - Code: `AdaptiveAdventureEntranceOverlay.tsx:65-85`, `profile.ts:99-106`.
  - `lastPracticedAt` is passed in, but the profile ignores it: there is **no review decay**.
  - Prerequisites are **not consulted**.
- **Domain** (`config.domain`, for example `'math'`).
- **Candidate variant slugs** (`config.variantSlugs`). The overlay resolves these to local
  templates and filters them by the child's age band, `template.ageBands.includes(ageBand)`
  (`AdaptiveAdventureEntranceOverlay.tsx:88-93`).
- **Completion gate** (`config.completedChangeKey`). It is checked against
  `listAllWorldChanges(childId)` (`:65-72`).

### 1.3 Rules

1. **No evidence in the domain gives level 1.** See `selection.ts:56`.
2. **Stretch.** If `confidence >= 0.7` and the success ratio is `>= 0.8`, the level is the
   profile level + 1, capped at 5. Otherwise it is the profile level. See `selection.ts:58-62`.
3. **Failure never demotes directly.** The level comes from cumulative successes.
4. **Variant choice.** Pick the levelled variant nearest the level, easier on a tie. Unlevelled
   variants are ignored. If nothing is levelled, the result is `undefined`. See
   `selection.ts:85-91`.

### 1.4 Output

- A single `AdventureDefinition` slug, or `undefined`.
- The overlay turns this into a `ready` state with a "Start the adventure" button, or a message
  state (`AdaptiveAdventureEntranceOverlay.tsx:100-105`).
- On start the overlay **only navigates** (`:119-127`): it builds the link with
  `adventureEntryHref` (`react/src/features/adventures/lifecycle/adventureEntryHref.ts`) and goes
  through the unsaved-work guard (`useGuardedNavigate`, `:57`). It starts and resumes nothing
  itself. (Before LAI-ADV-LIFECYCLE-01b it called `resumeOrStartSession`.)
  - The Adventure page puts every adventure behind `AdventureEntryGate`
    (`react/src/routes/AdventurePage.tsx:86-105`), which asks Django for the entry state of **that
    slug** (`GET children/<id>/adventures/<slug>/entry/`, `lai/apps/game_sessions/urls.py:43-47`
    and the `entry/start/`, `continue/`, `start-over/` and `play-again/` routes after it) and lets
    the child choose.
  - Play then goes through `DjangoAdventureRunner`, which starts through `AdventureStartView`
    (`lai/apps/game_sessions/views.py:185-200`). That applies the band filter in
    `content_reads.visible_adventure` (`content_reads.py:43`, `:47-52`) and, with
    `LAI_LIFECYCLE_START_BACKSTOP` on, refuses a silent replay
    (`lifecycle_views.backstop_refusal`, `lifecycle_views.py:81-90`).
  - The classic route `POST children/<id>/adventures/<slug>/session/` is still served by
    `adventure_views.py:92-118` (`AdventureSessionView`).
- No progress is written by the selector itself.

### 1.5 Callers

| Caller | File |
|---|---|
| `adaptive-adventure-entrance` view extension overlay (the only production caller) | `react/src/features/island-map/three/extensions/adaptiveAdventureEntrance/AdaptiveAdventureEntranceOverlay.tsx:87` (`selectDifficultyLevel`), `:94` (`resolveAdventureForSkillLevel`) |
| Extension registration | `.../extensions/viewExtensions.tsx:2`, `:15`; id in `.../extensions/viewExtensionIds.ts:9`; config parser `.../adaptiveAdventureEntrance/adaptiveAdventureEntranceConfig.ts:36-61` |
| Tests only | `selection.test.ts`, `darkLighthouseAdventures.test.ts:3` |

### 1.6 Realms and adventures served

- There is exactly **one binding on `main`**: **Clockwork Harbor**, the lighthouse machine.
  - Binding: `react/src/features/island-map/three/runtime/manifests/clockworkHarbor.ts:363-377`.
  - Interaction: `:96-111`.
  - `domain: 'math'`, `completedChangeKey: CLOCKWORK_LIGHTHOUSE_FIXED`.
- The candidates are the three Dark Lighthouse variants
  (`react/src/features/adventures/content/darkLighthouseAdventures.ts`):

| Slug | `skillLevel` | `ageBands` | Objectives |
|---|---|---|---|
| `the-dark-lighthouse-counting` (`:64`) | 1 | SPROUT, PATHFINDER (`:68`) | `counting-sets` |
| `the-dark-lighthouse-groups` (`:144`) | 3 | PATHFINDER, EXPLORER (`:148`) | `addition-within-ten`, `patterns` |
| `the-dark-lighthouse-two-step` (`:224`) | 5 | EXPLORER (`:228`) | `subtraction-within-ten`, `addition-within-ten`, `patterns` |

- All three share the title "The Dark Lighthouse" (`:66`, `:146`, `:226`).
- All three record the same `CLOCKWORK_LIGHTHOUSE_FIXED` world change (`:46-50`).
- Every other realm launches adventures by `START_ADVENTURE` or by
  `resolveAdventureForAgeBand` (`react/src/features/adventures/content/index.ts:94`). That
  choice is by age only, with no adaptive selection.

### 1.7 Fallbacks

| Condition | Behaviour |
|---|---|
| Extension config fails to parse | Overlay renders nothing (`Overlay.tsx:116`). The interaction's authored `SHOW_MESSAGE` ("The machine is quiet. Ask the Harbor Master about it.") still applies (`clockworkHarbor.ts:104-109`) |
| `config.domain` is not a known `LearningDomain` | Level 1 (`Overlay.tsx:86-87`) |
| No evidence in the domain | Level 1 (`selection.ts:56`) |
| Parent turned adaptive play off (N3) | Level 1: no evidence is used (`Overlay.tsx:75`) |
| No candidate is levelled, or none is in the child's band | `unavailableMessage` (`Overlay.tsx:100-105`) |
| `listAllWorldChanges` or `readSkillProgress` fails | `unavailableMessage` (`Overlay.tsx:106-107`) |
| World change already recorded | `completedMessage` (`Overlay.tsx:70-71`) |
| Chosen slug has no local template | `unavailableMessage` (`Overlay.tsx:119-123`) |
| Starting the adventure fails | Not handled here any more: the entry gate and runner show their own error states (not traced in this document) |

## 2. Server selector: `education.director`

### 2.1 Code

- `lai/apps/education/director.py`, a Python port of the Amplify `getNextLearningActivity`
  Lambda (AMP-05, ADR-016; docstring `:1-24`).
  - Constants:
    - `SKILL_NEED_WEIGHT = ale_levels.NEED_WEIGHT` (`director.py:41`; the table is
      `lai/apps/education/ale_levels.py:42-44`): INTRODUCED 3, DEVELOPING 2, PROFICIENT 1, LOCKED
      and MASTERED 0.
    - `COMPLETED_PENALTY = 4`, `RECENT_PENALTY = 3`, `RECENT_WINDOW = 3` (`:43-45`).
    - `MAX_SUGGESTIONS = 3` (`:47`).
  - Curriculum mirror: `SKILL_AGE_BANDS` (`:59`), pinned to the export by
    `test_the_curriculum_mirror_matches_the_export`.
  - Pure rules:
    - `resolve_skill_statuses` (`:82`): prerequisites resolved recursively; a cycle or an
      unknown skill is LOCKED. "Known" is `ale_levels.is_known` (`:101`).
    - `mastery_summaries` (`:113`, review decay).
    - `need_weights` (`:126`), `score_adventure` (`:164`).
    - `rank` (`:193`): ties break on the case-folded title, then the title, then the
      queryset order (`Adventure.Meta.ordering = ["sort_order", "slug"]`,
      `lai/apps/catalog/models.py:356`).
    - `has_personalized_signal` (`:208`).
  - Data assembly: `reachable_world_ids` (`:224`), `candidate_adventures` (`:233`),
    `ranked_candidates(child, *, now=None)` (`:254`, the one full ranking, with the N3 guard) and
    `next_learning_activity(child, *, now=None)` (`:291`, which cuts it to the top three).
- Mastery rules: `lai/apps/education/mastery.py`.
  - `compute_skill_status` (`:72`).
  - `apply_review_decay` (`:106`, `REVIEW_DECAY_DAYS = 21` at `:31`; "known" is
    `ale_levels.is_known`).
  - Thresholds (`:27-35`).
- Tests: `lai/apps/education/tests/test_director.py`. These cover ranking, reachability,
  completion and recent play, decay, Sprout filtering, determinism
  (`test_the_ranking_is_deterministic`, `:287`), route scoping (`:325-337`) and the default clock
  (`:349`).
  - TypeScript reference and golden vectors: `react/src/features/director/select.ts`, used by
    `react/src/test/golden/buildGoldenVectors.ts:15` to produce `tests/golden/director.json`.

### 2.2 Inputs

- The child's `age_band`. This is the one hard filter (`:233`, `:272`).
- `WorldChange` keys, through `progression.services.world_change_keys`. These decide world
  reachability via `World.source["travelRequirement"]` (`:213-230`).
- `AdventureSession` rows of kind ADVENTURE, newest first. These give:
  - completed slugs;
  - recent slugs, which include every status (`:262-270`).
- `SkillProgress` rows for the band's curriculum skills (`:272-281`), **only when the parent's
  adaptive switch is on** (`learning_profile.adaptive_enabled`, `learning_profile.py:232`, fails
  closed). When it is off (N3), no evidence is read, the need table is empty and the ranking is
  the fixed one a child with no practice gets. Play history (completed and recent) still applies.
- `now`, for review decay. It defaults to `timezone.now()`.
- **Not read:** `Adventure.skill_level` and `Adventure.skill_domain`. Both are stored, at
  `lai/apps/catalog/models.py:352-353` and imported at `lai/apps/catalog/records.py:72-73`.

### 2.3 Output

```json
{"suggestions": [{"adventureSlug", "title", "score", "reasons": [{"kind", "skillId", "status", "weight", "storyId", "penalty"}]}],
 "hasPersonalizedSignal": bool}
```

- Up to 3 suggestions, best first (`director.py:291-306`).
- `CONTINUES_STORY` is never produced (module docstring, `:22-23`).
- The output is deterministic for a given database state and `now`.
- No writes, no AI and no logging of child data (`:21`).

### 2.4 Callers

| Caller | File |
|---|---|
| Route `GET /api/v1/children/<id>/next-learning-activity/` | `lai/apps/education/urls.py:31-33`, `lai/apps/education/views.py:272-281` (`NextLearningActivityView`, child-scoped) |
| React client | `react/src/features/director/api.ts:106` (`fetchNextLearningActivity`), `:124` (`getNextLearningActivity`, never throws) |
| Parent dashboard (the only UI consumer) | `react/src/routes/ChildDashboard.tsx:255-262`, rendered from `:487` as title and explanation text, with **no link and no launch**. The route is `/home/children/:childId/dashboard` (`react/src/app/AppRoutes.tsx:190`), an adult surface |
| Dynamic Adventure Director (DAD), **off** | `lai/apps/quests/dad/select.py:141-142` reads the director's full ranking (`director.ranked_candidates`). Gated by `LAI_DAD_ENABLED` (`dad/flags.py:12`, read with `getattr(settings, ..., False)`; settings do not define it) |

### 2.5 Realms and adventures served

- Every active catalog `Adventure` for the child's band, at a reachable world, or at a
  story-only place with no `Location` (`director.py:233-251`).
- In practice that is every realm's catalogued adventures, including all three Dark
  Lighthouse variants, each as an **independent** candidate.
- It does not serve any child-facing surface. The reasons are adult-only by design
  (`views.py:275-277`, `ChildDashboard.tsx:487-505`).

### 2.6 Fallbacks

| Condition | Behaviour |
|---|---|
| Band with no authored skills, so every adventure ties | `hasPersonalizedSignal: false`. The dashboard hides the section (`ChildDashboard.tsx:262`) |
| Parent turned adaptive play off (N3) | No skill reasons, so `hasPersonalizedSignal: false` and the section is hidden |
| Route error, network error, parse error or no Django build | `NO_SUGGESTION` (`api.ts:90`, `:136`). The section is hidden and the rest of the dashboard is unaffected |
| Unknown `kind` or status on the wire | Degrades to `NO_SKILLS_NEEDED` or `LOCKED` (`api.ts:51-76`, not re-read in detail) |
| Unknown skill or prerequisite cycle | `LOCKED` (`director.py:95-99`) |

## 3. AI-04 `question_studio/adaptive.py` (on `main`, #298)

Merged as `179a6898`. The `secrets.choice` pick this document described at first no longer
exists: `lai/apps/question_studio/selection.py` has no `secrets` import.

### 3.1 Code and flow

- Caller: `lai/apps/game_sessions/play.py:318` calls `pick_bank_challenge(child.age_band, session,
  session.region_id, chest.entity_id)` (`question_studio/selection.py:138`).
  - It returns None, so the chest's authored `ChallengeSpec` generator is used, when the chest has
    no pool, the pool is below `min_pool_size`, or every eligible question is already used in this
    session (`selection.py:151-152`, `:160-161`).
  - Otherwise it reads the child's skill statuses (`adaptive.skill_statuses`, `:165`), builds a
    target per skill (`adaptive.target_for`, `:166-168`) and calls `adaptive.choose` (`:169`).
- `lai/apps/question_studio/adaptive.py`:
  - **Inputs.** `skill_statuses` (`:58-82`): each skill's status from `SkillProgress` through
    `mastery.compute_skill_status(counts, True)`, so prerequisites are **ignored** (`:62`
    docstring, `:80`), then read-time review decay (`:81`). A skill with no row is INTRODUCED.
  - **N3.** When the parent turned adaptive play off, no evidence is read and every skill reads as
    INTRODUCED (`:71-72`): the fixed easiest target.
  - **Rules.** `TARGET_DIFFICULTY` (`:38-41`) is built from ALE's one table
    (`ale_levels.py`): LOCKED and INTRODUCED aim at EASY, DEVELOPING and PROFICIENT at MEDIUM,
    MASTERED at HARD. One rung easier when the last answered attempt at this chest in this visit
    was wrong ("relief", `target_for` `:85-89`; computed in `selection.py:162-164`). The closest
    difficulty wins, easier on a tie (`_rank` `:92-96`), the same tie rule as
    `react/src/features/adaptive/selection.ts`.
  - **Output.** One `(revision, challenge)`. Among the best tier, the pick is
    `stable_index(sha256(session, chest, attempt#))` (`stable_index` `:99`, `choose` `:105`), so replays are stable. `safe_hint` (`:124`) decides whether the reviewed hint may
    be shown (`MAX_HINT_LENGTH = 300`, `:46`).
- **Realm.** Treasure Rush (Question Studio pools) only.
- **Fallback.** No pool, too few questions, or all used: the chest's authored `ChallengeSpec`
  generator.
- **Docs.** `docs/ai/ADAPTIVE_CHALLENGES.md`.

### 3.2 Why it matters here

- It is a **third** child-facing difficulty decision, now on `main`.
- It uses the server mastery model (ALE's table), not React's domain levels.
- AI-06 should consolidate onto one model rather than three (section 6).

### 3.3 A fourth, narration-only notion

- `lai/apps/ai/services/learner.py:96` maps mastery status to NEW, PRACTISING or CONFIDENT for tutor
  prompts, through `ale_levels.tutor_level` (ADR-086). When the parent turned adaptive play off,
  it reads no evidence (`:104`).
- It selects nothing and gates nothing.
- It is listed only so AI-06 keeps it aligned with whatever level vocabulary wins.

## 4. Known and possible inconsistencies

Risk scale, for the initial production release:

- **High**: a child sees a wrong or blocked experience on a common path.
- **Medium**: a child or parent can see a visible oddity on a plausible path.
- **Low**: cosmetic, adult-only, or reachable only off the normal path.

| # | Inconsistency | Known / possible | Child-facing effect | Release risk |
|---|---|---|---|---|
| I1 | **Different difficulty models for the same child and skill.** React: domain-aggregate level from summed independent successes (`profile.ts:29`, `:99-106`). Director: per-skill status (`director.py:113`). AI-04: status mapped to EASY, MEDIUM or HARD. Example: 8 independent maths successes across `counting-sets` and `addition-within-ten` make React level 3. The same rows can leave `subtraction-within-ten` INTRODUCED on the server, so AI-04 aims EASY on subtraction while Clockwork serves the level-3 "groups" variant. ALE's table (`ale_levels.py`) unified the server's status mappings (director, AI-04, tutor); React's levels are still separate | Known (by construction) | A child can be stretched in Clockwork Harbor while being served the easiest Treasure Rush questions for a related skill, or the reverse. Each experience is internally sensible; together they look inconsistent to an attentive parent | **Medium** (AI-04 is on `main`) |
| I2 | **Review decay.** React ignores `lastPracticedAt`. The server steps PROFICIENT and MASTERED down after 21 days (`mastery.py:106`, `:31`); the director and AI-04 both apply it | Known | A child returning after a long break is still stretched in Clockwork Harbor, while the server treats them as rusty (dashboard needs and Treasure Rush questions) | **Low** |
| I3 | **Prerequisites.** React and AI-04 ignore them (`adaptive.py:62`, `:80`). The director resolves them recursively and can rank a skill LOCKED (`director.py:82`) | Known | React can serve the two-step variant, which practises subtraction, to a child whose subtraction is LOCKED on the server. The child sees a harder puzzle; nothing is locked, because the director never gates play | **Low** |
| I4 | **The director ignores `skill_level`, `skill_domain` and variant sets.** Each Dark Lighthouse variant is a separate candidate (`director.py:233-251`) | Known | None for the child. A parent may see "The Dark Lighthouse" twice (a Pathfinder can reach `counting` and `groups`), or a suggestion for a variant the machine would not serve | **Low** (adult-only, text-only) |
| I5 | **Shared world change, per-slug completion.** Any variant records `CLOCKWORK_LIGHTHOUSE_FIXED`, and the machine then shows `completedMessage` (`Overlay.tsx:70-71`). The director penalises only the played slug (`score_adventure`, `director.py:164`; `ALREADY_COMPLETED`) | Known | None for the child. The parent dashboard can keep suggesting another "The Dark Lighthouse" variant the world spot no longer offers | **Low** |
| I6 | **Replay and resume across variants.** The overlay recomputes the variant on every open (`Overlay.tsx:60-112`). The ACTIVE-session uniqueness is per (child, adventure slug) (`lai/apps/game_sessions/models.py:191-195`), and the entry gate (`AdventurePage.tsx:86-105`) asks for the entry state of the chosen slug only (`urls.py:43-47`) | Possible | A child who leaves the `counting` run half-finished, gains evidence elsewhere, and returns can be given `groups`, whose entry gate offers a fresh start. The `counting` session is not offered. It stays ACTIVE and appears in the director's "recent" list. (Since LAI-ADV-LIFECYCLE-01b the overlay itself starts nothing; the gate shows the child the choices for the chosen slug. Not re-verified in a browser) | **Medium** |
| I7 | **The server does not enforce the adaptive choice.** Session start checks band and activity (`content_reads.py:47-52`; `AdventureStartView` `views.py:185-200`; the classic route `adventure_views.py:105` checks only `_in_play`). It never checks skill level | Known | A stale client, a deep link or a future second entrance can start any in-band variant. A Pathfinder could reach `groups` without the stretch evidence. Out-of-band variants are refused by `AdventureStartView` on the play path | **Low** |
| I8 | **Determinism scope differs.** React is deterministic for the `SkillProgress` snapshot at fetch time, with no clock. The director is deterministic for the database plus `now`, because decay is time-based. AI-04 is deterministic per (session, chest, attempt) | Known | The same evidence can give a different dashboard order on a later day with no new play; Clockwork does not change. Only parents can see this | **Low** |
| I9 | **Domain mapping.** `patterns` is `logic` in React (`learning-profile/types.ts:136`), but the `groups` and `two-step` variants practise `patterns` and are levelled only on `math` | Known | Strong pattern work does not move the Clockwork level, and weak pattern work does not hold it back | **Low** |
| I10 | **Client-side evidence read.** The React selector depends on `readSkillProgress` succeeding and on the client's copy of the mapping and thresholds. A content or threshold change needs a frontend deploy, and old clients keep old rules | Possible | During a rollout, two devices for the same child can open different variants | **Low** |
| I11 | **The parent's adaptive switch (N3) is read in two places with different failure modes.** The server fails **closed**: `adaptive_enabled` returns False if preferences cannot be read (`learning_profile.py:232-238`), and the director, AI-04 and the tutor then read no evidence. React reads the switch from the skill-progress route (`education/views.py:73`) and, if the field is **absent**, assumes on (`mastery/api.ts:64`, an API older than the client) | Possible (rollout only) | A deployed server that does not yet serve `adaptiveEnabled` would have the client use evidence the parent turned off, on one machine in Clockwork Harbor. A current server always sends the field | **Low** |

No **High** items were found. The child-facing decisions that exist on `main` today have one owner
each: Clockwork variant choice is React's, and Treasure Rush pool questions are AI-04's. The
director never decides what a child plays.

## 5. Release rule (initial production release, per D-AI-2)

| Decision | Authoritative selector | Notes |
|---|---|---|
| Which levelled variant a child plays at an `adaptive-adventure-entrance` (today only the Clockwork Harbor lighthouse machine) | **React adaptive selector** (`react/src/features/adaptive/selection.ts`) | The server enforces only band and active state at start (I7). Nothing else may pick a variant for that spot |
| Which adventure to play at any other world spot | **Neither.** Authored `START_ADVENTURE` or `resolveAdventureForAgeBand` | Age band only |
| Which adventures to suggest to an adult | **Server `education.director`** | React only renders (`director/api.ts`). Output is adult-only, never shown to the child, never used to launch, lock or order child-facing content |
| Which Question Studio question a Treasure Rush chest serves | **Server:** `question_studio/adaptive.py` through `selection.pick_bank_challenge` (`selection.py:138`) | Server-only. React never chooses questions |
| Grading, hints, transitions, mastery evidence, world changes | **Adventure Engine and the Django step runner.** Neither selector | Both selectors are read-only |

Recommended release guards, all docs or process only:

1. Do not add a second `adaptive-adventure-entrance` binding or new levelled variant sets before
   AI-06. Each one multiplies I4, I5 and I6.
2. Do not use the director's output to launch, order or gate anything a child sees.
3. Do not expose the React selector's level to the child, or the director's reasons to the
   child.
4. Note I6 in release QA: open the lighthouse machine, abandon, add evidence, and reopen. Accept
   or ticket the behaviour.

## 6. AI-06 consolidation plan

- **Target owner: the server.** A new pure module, suggested
  `lai/apps/education/adaptive.py`, owns *level* and *variant* choice.
- The director stays the suggestion ranker, but becomes variant-aware.
- React only renders the server's choice.
- Order is parity first, behaviour changes second, so the child sees no difference until the
  owner chooses one.

| Step | Work | Tests (by path) | Depends on |
|---|---|---|---|
| 0 | **ADR.** Record that the server owns variant and difficulty choice. Record the owner's choice of level model: (a) keep React's domain-level thresholds, or (b) move to per-skill mastery status with a documented mapping to `skillLevel` 1 to 5 and to EASY, MEDIUM, HARD. Recommendation: ship (a) in parity first, then decide (b) separately | none (decision) | owner |
| 1 | **Golden vectors for the React rules.** Add `computeLearningProfile`, `selectDifficultyLevel` and `resolveAdventureForSkillLevel` cases to `react/src/test/golden/buildGoldenVectors.ts`, committed to a new `tests/golden/adaptive.json`. Cover: no evidence, stretch boundary (confidence 0.7, ratio 0.8), cap at 5, single failure never demotes, easier on tie, unlevelled ignored, empty candidates | `npx vitest run src/test/golden/goldenVectors.test.ts src/features/adaptive` | 0 |
| 2 | **Python port, pure.** `lai/apps/education/adaptive.py` with the same constants and functions, plus the domain map. Add a curriculum-mirror test, like `SKILL_AGE_BANDS`, so the map cannot drift | `python -m pytest -q tests/golden/test_adaptive_python.py lai/apps/education/tests/test_adaptive.py` | 1 |
| 3 | **Variant sets on the server.** Represent a variant group in the catalog: a group key on `Adventure`, or an imported entrance config, with `skill_domain` and `skill_level`, which already exist (`catalog/models.py:352-353`). Import-time validation: at least one levelled member, all members at one location, one shared world change | `python -m pytest -q lai/apps/catalog/tests` (new import cases) | 2 |
| 4 | **Server choice route.** For example `POST children/<id>/content/adventure-groups/<group>/start/`. Rules: (i) resume any ACTIVE session in the group first (fixes I6); (ii) if the completion change is present, return `completed`; (iii) otherwise choose with step 2 rules over in-band members and hand the chosen slug to the existing entry gate (`adventures/<slug>/entry/`, ADR-085) rather than starting a session itself. Read-only selection, child-scoped, 404 across families. No reason text to the child. Honour the parent's adaptive switch (N3) as the director and AI-04 do | `python -m pytest -q lai/apps/game_sessions/tests/test_adventure_group_start.py` covering resume-first, completed, band filter, determinism, cross-family 404, unlevelled → unavailable | 3 |
| 5 | **Shadow mode (one release).** The overlay calls the route behind a flag while still computing locally, and records only a mismatch counter (no child data). Exit criterion: zero unexplained mismatches | `npx vitest run src/features/island-map/three/extensions/adaptiveAdventureEntrance` | 4 |
| 6 | **Flip.** The overlay uses the server result. Local selection remains only as an offline fallback for one release, then is deleted (`selection.ts`; keep `learning-profile` only if a parent view still needs it) | vitest as step 5, plus `src/features/adventures/content/darkLighthouseAdventures.test.ts` moved to a server catalog test | 5 |
| 7 | **Director becomes variant-aware.** Collapse a group to one candidate, the variant step 2 would choose, and treat completion per group via the shared world change (fixes I4, I5). `director.ranked_candidates` also feeds DAD (`quests/dad/select.py:141`, flag off), so keep its return shape or update DAD with it | `python -m pytest -q lai/apps/education/tests/test_director.py lai/apps/quests/tests` (new cases: one card per group, group completion; the DAD select tests, directory not re-checked), plus regenerate `tests/golden/director.json` | 3, 6 |
| 8 | **Optional model alignment** (if the ADR picked (b)). Route React-parity levels and AI-04 targets through one mastery-status mapping (the server half already shares `ale_levels.py`), with decay and prerequisites applied consistently (fixes I1, I2, I3, I9). This changes what children see, so it needs owner acceptance and a release note | `python -m pytest -q lai/apps/education/tests lai/apps/question_studio/tests/test_adaptive.py tests/golden` | 0(b), 7 |
| 9 | **Server enforcement.** The group start route becomes the only way to start a grouped variant. Direct starts of a grouped slug resume or redirect through the group (fixes I7) | `python -m pytest -q lai/apps/game_sessions/tests` (direct-start cases) | 6 |
| 10 | **Cleanup.** Remove the dead React selection code and update this document, `docs/ai/AI_RUNTIME_AUDIT.md` and `docs/IMPLEMENTATION_STATUS.md` | full targeted suites from steps 1 to 9 | 9 |

Throughout:

- No selector writes progress or calls a model.
- No reason ever reaches the child.
- A failure always degrades to the authored line, never to a blocked screen.

## 7. Open questions for the owner

1. Level model for AI-06: domain-level parity, (a), or per-skill status, (b) (step 0)?
2. Is I6 (restart on a different variant after evidence changes) acceptable for the initial
   release, or should it be fixed early? A client-only fix, resuming any ACTIVE session in
   `variantSlugs` first, is small but is a code change outside this ticket.
3. AI-04 has merged and already reads ALE's shared table. Should React's domain levels adopt that vocabulary before AI-06 step 8, or only as part of it?
