# Adaptive variant selectors: React `adaptive`, server `education.director`, and AI-06

- Ticket: LAI-AI-21 (Trello #396). Owner decision **D-AI-2**, approved 2026-12-07:
  - Keep both selectors for the initial production release.
  - Document each one and where they can disagree.
  - Plan the consolidation under AI-06.
  - No refactor now.
- Traced commit: `origin/main` @ `aabbdaa0` (PR #296).
  - The worktree branch `feature/lai-10-ai-adventure-integration` is at `5c53ef9a`.
  - Every file cited here is identical in both, except `AdventurePage.tsx`. That file was read
    on `origin/main`.
- AI-04's `lai/apps/question_studio/adaptive.py` is **not on `main`**. It is cited from branch
  `feature/LAI-AI-04-adaptive-challenges` @ `6138c522` (#298, worker WIP, unreviewed). Its
  line numbers may change before merge.
- Method: static read only. No code changed and no tests were run (docs-only ticket).

> **D-AI-2 record (refreshed 2026-12-12 against `main` @ `8c888709`, LAI-10).** Both adaptive
> selectors stay for the initial production release, unchanged:
> `react/src/features/adaptive/selection.ts` (variant choice) and `lai/apps/education/director.py`
> (adult suggestions). AI-04's chest pick (`lai/apps/question_studio/adaptive.py`) has since
> merged in #298. It is a separate consumer, not a third selector under D-AI-2, and also stays as
> it is. Consolidation remains AI-06 work (section 6). The line references below were traced at
> `aabbdaa0`; section 3.2's file is now on `main`.

## 0. Summary

The two selectors that D-AI-2 names answer **different questions**:

| | React adaptive selector | Server `education.director` | AI-04 `question_studio/adaptive.py` (not on `main`) |
|---|---|---|---|
| Question answered | *Which authored variant of one adventure should this child play?* | *Which adventures should an adult see suggested next for this child?* | *Which approved Question Studio question should this chest serve?* |
| Granularity | One variant set at one world spot | All adventures reachable for the band | One question in one chest pool |
| Level model | Per-**domain** level 1 to 5, from cumulative independent successes | Per-**skill** mastery status (LOCKED to MASTERED), with prerequisites and review decay | Per-skill mastery status, with decay but no prerequisites, mapped to EASY, MEDIUM or HARD |
| Child-facing? | Yes. It decides the puzzle the child plays | No. The output is rendered only on the parent dashboard | Yes. It decides the question the child answers |
| Where it runs | Browser | Django | Django |

They share one data source, the child's `SkillProgress` rows, but read them through different
models. That is the root of every inconsistency in section 4.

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

- **Domain evidence.** `listSkillProgress(childId)`, the child's `SkillProgress` rows from Django.
  They are mapped to `SkillEvidenceInput` and aggregated per domain:
  - `attempts` = the sum of `exposureCount`.
  - `successes` = the sum of `independentSuccessCount`. Supported successes count as attempts
    only.
  - Code: `AdaptiveAdventureEntranceOverlay.tsx:61-81`, `profile.ts:99-106`.
  - `lastPracticedAt` is passed in, but the profile ignores it: there is **no review decay**.
  - Prerequisites are **not consulted**.
- **Domain** (`config.domain`, for example `'math'`).
- **Candidate variant slugs** (`config.variantSlugs`). The overlay resolves these to local
  templates and filters them by the child's age band, `template.ageBands.includes(ageBand)`
  (`AdaptiveAdventureEntranceOverlay.tsx:84-89`).
- **Completion gate** (`config.completedChangeKey`). It is checked against
  `listAllWorldChanges(childId)` (`:66-68`).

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
  state (`AdaptiveAdventureEntranceOverlay.tsx:97-101`).
- On start: `resumeOrStartSession(childId, definition)`, then navigation to
  `/island/:childId/locations/<locationSlug>/adventures/<slug>` (`:114-128`).
  - `resumeOrStartSession` calls `POST children/<id>/adventures/<slug>/session/`
    (`react/src/features/adventures/api.ts:216-218`, `:248-258`), which is served by
    `lai/apps/game_sessions/adventure_views.py:97-106`.
  - Play then goes through `DjangoAdventureRunner` (`react/src/routes/AdventurePage.tsx:66-76`
    on `origin/main`). That runner starts through `AdventureStartView`
    (`lai/apps/game_sessions/views.py:185-194`), which applies the band filter in
    `content_reads.visible_adventure` (`content_reads.py:43`, `:47-52`).
- No progress is written by the selector itself.

### 1.5 Callers

| Caller | File |
|---|---|
| `adaptive-adventure-entrance` view extension overlay (the only production caller) | `react/src/features/island-map/three/extensions/adaptiveAdventureEntrance/AdaptiveAdventureEntranceOverlay.tsx:83` (`selectDifficultyLevel`), `:90` (`resolveAdventureForSkillLevel`) |
| Extension registration | `.../extensions/viewExtensions.tsx:2`, `:15`; id in `.../extensions/viewExtensionIds.ts:9`; config parser `.../adaptiveAdventureEntrance/adaptiveAdventureEntranceConfig.ts:36-61` |
| Tests only | `selection.test.ts`, `darkLighthouseAdventures.test.ts:3` |

### 1.6 Realms and adventures served

- There is exactly **one binding on `main`**: **Clockwork Harbor**, the lighthouse machine.
  - Binding: `react/src/features/island-map/three/runtime/manifests/clockworkHarbor.ts:364-375`.
  - Interaction: `:97-111`.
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
  `resolveAdventureForAgeBand` (`react/src/features/adventures/content/index.ts:91`). That
  choice is by age only, with no adaptive selection.

### 1.7 Fallbacks

| Condition | Behaviour |
|---|---|
| Extension config fails to parse | Overlay renders nothing (`Overlay.tsx:112`). The interaction's authored `SHOW_MESSAGE` ("The machine is quiet. Ask the Harbor Master about it.") still applies (`clockworkHarbor.ts:107-110`) |
| `config.domain` is not a known `LearningDomain` | Level 1 (`Overlay.tsx:82-83`) |
| No evidence in the domain | Level 1 (`selection.ts:56`) |
| No candidate is levelled, or none is in the child's band | `unavailableMessage` (`Overlay.tsx:97-101`) |
| `listAllWorldChanges` or `listSkillProgress` fails | `unavailableMessage` (`Overlay.tsx:102-103`) |
| World change already recorded | `completedMessage` (`Overlay.tsx:66-67`) |
| Session start fails | `adventureStartErrorMessage` (`Overlay.tsx:124-126`) |

## 2. Server selector: `education.director`

### 2.1 Code

- `lai/apps/education/director.py`, a Python port of the Amplify `getNextLearningActivity`
  Lambda (AMP-05, ADR-016; docstring `:1-24`).
  - Constants:
    - `SKILL_NEED_WEIGHT` (`:40-46`): INTRODUCED 3, DEVELOPING 2, PROFICIENT 1, LOCKED and
      MASTERED 0.
    - `COMPLETED_PENALTY = 4`, `RECENT_PENALTY = 3`, `RECENT_WINDOW = 3` (`:48-50`).
    - `MAX_SUGGESTIONS = 3` (`:52`).
  - Curriculum mirror: `SKILL_AGE_BANDS` (`:64-76`), pinned to the export by
    `test_the_curriculum_mirror_matches_the_export`.
  - Pure rules:
    - `resolve_skill_statuses` (`:87-118`): prerequisites resolved recursively; a cycle or an
      unknown skill is LOCKED.
    - `mastery_summaries` (`:121-131`, review decay).
    - `need_weights` (`:134-140`), `score_adventure` (`:172-198`).
    - `rank` (`:201-213`): ties break on the case-folded title, then the title, then the
      queryset order (`Adventure.Meta.ordering = ["sort_order", "slug"]`,
      `lai/apps/catalog/models.py:355-356`).
    - `has_personalized_signal` (`:216-218`).
  - Data assembly: `reachable_world_ids` (`:232-238`), `candidate_adventures` (`:241-259`),
    `next_learning_activity(child, *, now=None)` (`:262-299`).
- Mastery rules: `lai/apps/education/mastery.py`.
  - `compute_skill_status` (`:71-86`).
  - `apply_review_decay` (`:105-115`, `REVIEW_DECAY_DAYS = 21` at `:30`).
  - Thresholds (`:26-29`).
- Tests: `lai/apps/education/tests/test_director.py`. These cover ranking, reachability,
  completion and recent play, decay, Sprout filtering, determinism (`:260-263`), route scoping
  (`:298-319`) and default clock.
  - TypeScript reference and golden vectors: `react/src/features/director/select.ts`, used by
    `react/src/test/golden/buildGoldenVectors.ts:15` to produce `tests/golden/director.json`.

### 2.2 Inputs

- The child's `age_band`. This is the one hard filter (`:245`, `:279`).
- `WorldChange` keys, through `progression.services.world_change_keys`. These decide world
  reachability via `World.source["travelRequirement"]` (`:221-238`).
- `AdventureSession` rows of kind ADVENTURE, newest first. These give:
  - completed slugs;
  - recent slugs, which include every status (`:270-277`).
- `SkillProgress` rows for the band's curriculum skills (`:279-285`).
- `now`, for review decay. It defaults to `timezone.now()`.
- **Not read:** `Adventure.skill_level` and `Adventure.skill_domain`. Both are stored, at
  `lai/apps/catalog/models.py:352-353` and imported at `lai/apps/catalog/records.py:72-73`.

### 2.3 Output

```json
{"suggestions": [{"adventureSlug", "title", "score", "reasons": [{"kind", "skillId", "status", "weight", "storyId", "penalty"}]}],
 "hasPersonalizedSignal": bool}
```

- Up to 3 suggestions, best first (`director.py:288-299`).
- `CONTINUES_STORY` is never produced (`:22-23`).
- The output is deterministic for a given database state and `now`.
- No writes, no AI and no logging of child data (`:21`).

### 2.4 Callers

| Caller | File |
|---|---|
| Route `GET /api/v1/children/<id>/next-learning-activity/` | `lai/apps/education/urls.py:31-33`, `lai/apps/education/views.py:263-272` (`NextLearningActivityView`, child-scoped) |
| React client | `react/src/features/director/api.ts:106-116` (`fetchNextLearningActivity`), `:124-138` (`getNextLearningActivity`, never throws) |
| Parent dashboard (the only UI consumer) | `react/src/routes/ChildDashboard.tsx:254-262`, rendered at `:486-513` as title and explanation text, with **no link and no launch**. The route is `/home/children/:childId/dashboard` (`react/src/app/AppRoutes.tsx:180-183`), an adult surface |

### 2.5 Realms and adventures served

- Every active catalog `Adventure` for the child's band, at a reachable world, or at a
  story-only place with no `Location` (`director.py:241-259`).
- In practice that is every realm's catalogued adventures, including all three Dark
  Lighthouse variants, each as an **independent** candidate.
- It does not serve any child-facing surface. The reasons are adult-only by design
  (`views.py:267-268`, `ChildDashboard.tsx:493-499`).

### 2.6 Fallbacks

| Condition | Behaviour |
|---|---|
| Band with no authored skills, so every adventure ties | `hasPersonalizedSignal: false`. The dashboard hides the section (`ChildDashboard.tsx:261`) |
| Route error, network error, parse error or no Django build | `NO_SUGGESTION` (`api.ts:90`, `:135-137`). The section is hidden and the rest of the dashboard is unaffected |
| Unknown `kind` or status on the wire | Degrades to `NO_SKILLS_NEEDED` or `LOCKED` (`api.ts:51-76`) |
| Unknown skill or prerequisite cycle | `LOCKED` (`director.py:99-104`) |

## 3. AI-04 `question_studio/adaptive.py` (relevant, not on `main`)

### 3.1 On `main` today

- Treasure Rush chests that draw from a Question Studio pool pick a question with
  `secrets.choice(fresh)` (`lai/apps/question_studio/selection.py:157`). The pick is random and
  not adaptive.
- `pick_bank_challenge` is at `:136`. It is called from `lai/apps/game_sessions/play.py:290`.

### 3.2 On `feature/LAI-AI-04-adaptive-challenges` @ `6138c522` (#298)

`lai/apps/question_studio/adaptive.py`:

- **Inputs.** `SkillProgress`, through `education.mastery`:
  - `skill_statuses` (`:60-78`) calls `compute_skill_status(counts, True)`, so prerequisites are
    **ignored** (`:76`).
  - Review decay applies.
  - A missing row is INTRODUCED (`:63`).
- **Rules.**
  - `TARGET_DIFFICULTY` (`:37-43`): LOCKED and INTRODUCED aim at EASY, DEVELOPING and PROFICIENT
    at MEDIUM, MASTERED at HARD.
  - One rung easier when the last answer at this chest in this visit was wrong ("relief",
    `target_for` `:81-85`; wired in `selection.py:164` on that branch).
  - Closest difficulty wins, easier on a tie (`_rank` `:88-92`). This is deliberately the same
    tie rule as `react/src/features/adaptive/selection.ts`.
- **Output.**
  - One `(revision, challenge)`. Among the best tier, the pick is
    `stable_index(sha256(session, chest, attempt#))` (`:95-117`), so replays are stable.
  - `safe_hint` (`:120-144`).
- **Caller.** `selection.pick_bank_challenge` on that branch (`:138`, `:165-169`).
- **Realm.** Treasure Rush (Question Studio pools) only.
- **Fallback.** No pool, too few questions, or all used: the chest's authored `ChallengeSpec`
  generator.
- **Docs.** `docs/ai/ADAPTIVE_CHALLENGES.md` on that branch.

### 3.3 Why it matters here

- If AI-04 merges, it becomes a **third** child-facing difficulty decision.
- It uses the server mastery model, not React's domain levels.
- AI-06 should consolidate onto one model rather than three (section 6).

### 3.4 A fourth, narration-only notion

- `lai/apps/ai/services/learner.py:95-100` maps mastery status to NEW, PRACTISING or CONFIDENT
  for tutor prompts.
- It selects nothing and gates nothing.
- It is listed only so AI-06 keeps it aligned with whatever level vocabulary wins.

## 4. Known and possible inconsistencies

Risk scale, for the initial production release:

- **High**: a child sees a wrong or blocked experience on a common path.
- **Medium**: a child or parent can see a visible oddity on a plausible path.
- **Low**: cosmetic, adult-only, or reachable only off the normal path.

| # | Inconsistency | Known / possible | Child-facing effect | Release risk |
|---|---|---|---|---|
| I1 | **Different difficulty models for the same child and skill.** React: domain-aggregate level from summed independent successes (`profile.ts:29`, `:99-106`). Director: per-skill status (`director.py:121-131`). AI-04: status mapped to EASY, MEDIUM or HARD. Example: 8 independent maths successes across `counting-sets` and `addition-within-ten` make React level 3. The same rows can leave `subtraction-within-ten` INTRODUCED on the server, so AI-04 would aim EASY on subtraction while Clockwork serves the level-3 "groups" variant | Known (by construction) | A child can be stretched in Clockwork Harbor while being served the easiest Treasure Rush questions for a related skill, or the reverse. Each experience is internally sensible; together they look inconsistent to an attentive parent | **Medium** (once AI-04 merges); **Low** on `main` today |
| I2 | **Review decay.** React ignores `lastPracticedAt`. The server steps PROFICIENT and MASTERED down after 21 days (`mastery.py:105-115`) | Known | A child returning after a long break is still stretched in Clockwork Harbor, while the server treats them as rusty (dashboard needs, and AI-04 if merged) | **Low** |
| I3 | **Prerequisites.** React and AI-04 ignore them. The director resolves them recursively and can rank a skill LOCKED (`director.py:87-118`) | Known | React can serve the two-step variant, which practises subtraction, to a child whose subtraction is LOCKED on the server. The child sees a harder puzzle; nothing is locked, because the director never gates play | **Low** |
| I4 | **The director ignores `skill_level`, `skill_domain` and variant sets.** Each Dark Lighthouse variant is a separate candidate (`director.py:241-259`) | Known | None for the child. A parent may see "The Dark Lighthouse" twice (a Pathfinder can reach `counting` and `groups`), or a suggestion for a variant the machine would not serve | **Low** (adult-only, text-only) |
| I5 | **Shared world change, per-slug completion.** Any variant records `CLOCKWORK_LIGHTHOUSE_FIXED`, and the machine then shows `completedMessage` (`Overlay.tsx:66-67`). The director penalises only the played slug (`director.py:192-194`) | Known | None for the child. The parent dashboard can keep suggesting another "The Dark Lighthouse" variant the world spot no longer offers | **Low** |
| I6 | **Replay and resume across variants.** The overlay recomputes the variant on every open (`Overlay.tsx:55-110`). The ACTIVE-session uniqueness is per (child, adventure slug) (`lai/apps/game_sessions/models.py:170-173`), and `resumeOrStartSession` resumes only the chosen slug | Possible | A child who leaves the `counting` run half-finished, gains evidence elsewhere, and returns can be given `groups`. They start over on a different puzzle instead of resuming. The old session stays ACTIVE and appears in the director's "recent" list | **Medium** |
| I7 | **The server does not enforce the adaptive choice.** Session start checks band and activity (`content_reads.py:43`; classic route `adventure_views.py:97-106` checks only `_in_play`). It never checks skill level | Known | A stale client, a deep link or a future second entrance can start any in-band variant. A Pathfinder could reach `groups` without the stretch evidence. Out-of-band variants are refused by `AdventureStartView` on the play path | **Low** |
| I8 | **Determinism scope differs.** React is deterministic for the `SkillProgress` snapshot at fetch time, with no clock. The director is deterministic for the database plus `now`, because decay is time-based. AI-04 is deterministic per (session, chest, attempt) | Known | The same evidence can give a different dashboard order on a later day with no new play; Clockwork does not change. Only parents can see this | **Low** |
| I9 | **Domain mapping.** `patterns` is `logic` in React (`types.ts:136`), but the `groups` and `two-step` variants practise `patterns` and are levelled only on `math` | Known | Strong pattern work does not move the Clockwork level, and weak pattern work does not hold it back | **Low** |
| I10 | **Client-side evidence read.** The React selector depends on `listSkillProgress` succeeding and on the client's copy of the mapping and thresholds. A content or threshold change needs a frontend deploy, and old clients keep old rules | Possible | During a rollout, two devices for the same child can open different variants | **Low** |

No **High** items were found. The child-facing decision that exists on `main` today (Clockwork
variant choice) has one owner, React. The director never decides what a child plays.

## 5. Release rule (initial production release, per D-AI-2)

| Decision | Authoritative selector | Notes |
|---|---|---|
| Which levelled variant a child plays at an `adaptive-adventure-entrance` (today only the Clockwork Harbor lighthouse machine) | **React adaptive selector** (`react/src/features/adaptive/selection.ts`) | The server enforces only band and active state at start (I7). Nothing else may pick a variant for that spot |
| Which adventure to play at any other world spot | **Neither.** Authored `START_ADVENTURE` or `resolveAdventureForAgeBand` | Age band only |
| Which adventures to suggest to an adult | **Server `education.director`** | React only renders (`director/api.ts`). Output is adult-only, never shown to the child, never used to launch, lock or order child-facing content |
| Which Question Studio question a Treasure Rush chest serves | **Server.** On `main`: `selection.py:157` (random). If AI-04 merges: `question_studio/adaptive.py` | Server-only. React never chooses questions |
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
| 4 | **Server choice route.** For example `POST children/<id>/content/adventure-groups/<group>/start/`. Rules: (i) resume any ACTIVE session in the group first (fixes I6); (ii) if the completion change is present, return `completed`; (iii) otherwise choose with step 2 rules over in-band members and start through `start_or_resume_session`. Read-only selection, child-scoped, 404 across families. No reason text to the child | `python -m pytest -q lai/apps/game_sessions/tests/test_adventure_group_start.py` covering resume-first, completed, band filter, determinism, cross-family 404, unlevelled → unavailable | 3 |
| 5 | **Shadow mode (one release).** The overlay calls the route behind a flag while still computing locally, and records only a mismatch counter (no child data). Exit criterion: zero unexplained mismatches | `npx vitest run src/features/island-map/three/extensions/adaptiveAdventureEntrance` | 4 |
| 6 | **Flip.** The overlay uses the server result. Local selection remains only as an offline fallback for one release, then is deleted (`selection.ts`; keep `learning-profile` only if a parent view still needs it) | vitest as step 5, plus `src/features/adventures/content/darkLighthouseAdventures.test.ts` moved to a server catalog test | 5 |
| 7 | **Director becomes variant-aware.** Collapse a group to one candidate, the variant step 2 would choose, and treat completion per group via the shared world change (fixes I4, I5) | `python -m pytest -q lai/apps/education/tests/test_director.py` (new cases: one card per group, group completion), plus regenerate `tests/golden/director.json` | 3, 6 |
| 8 | **Optional model alignment** (if the ADR picked (b)). Route React-parity levels and AI-04 targets through one mastery-status mapping, with decay and prerequisites applied consistently (fixes I1, I2, I3, I9). This changes what children see, so it needs owner acceptance and a release note | `python -m pytest -q lai/apps/education/tests lai/apps/question_studio/tests/test_adaptive.py tests/golden` | 0(b), 7, AI-04 merged |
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
3. Should AI-04 adopt the shared level vocabulary before merge, or after AI-06 step 8?
