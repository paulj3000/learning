# AI Director readiness: prerequisites and implementation gap map (LAI-ORCH-Q02)

- **Status:** Evidence and planning document (LAI-ORCH-Q02), not a decision. Draft for review;
  not owner accepted.
- **Last reviewed:** 2026-12-12 (section 7 added after the owner decisions of that day)
- Ticket: LAI-ORCH-Q02 (Trello `BqoDrMEf`). Agent: LAI-10.
- Covers: LAI-AI-06, the AI Game Director (`r3I0iK5q`), and LAI-AI-07, dynamic quest generation
  (`jGSNwmiy`).
- Traced commit: `origin/main` @ `8c888709` (PR #305). Every path and line below is read at that
  commit.
- Method: read-only inspection of the repository plus Trello and GitHub metadata. No code
  changed, no tests run, no model or AWS calls.
- Anything that could not be checked locally is marked **unverified**.
- This document plans; it does not implement or enable AI generation.

## 1. Summary

- **AI-06's code dependencies are on `main`.** AI-03 (#280), AI-04 (#298) and AI-05 (#293)
  are merged, and so is AI-02, the shared engine it extends (#284). Whether the owner has
  *accepted* each one is **unverified** (Trello records owner acceptance, not git).
- **AI-06 can start only with bounded, deterministic slices.** Its card asks for
  "versioned Navigation Engine destination/objective contracts", and none is on `main` yet.
  NAV-ENGINE-01 (#302) and NAV-05 (#297) are open drafts. Route variants (section 5, D4) wait
  for them.
- **AI-07 is not ready.** It depends on AI-06. Its natural input, the EML-02 mechanic
  descriptor (#342), is an open draft behind ADR-082, which is Proposed.
- **Everything already in place is server-authoritative with an authored floor.** Section 3
  lists each decision and its fallback. A director built on these parts inherits that.
- **D-AI-2 stays in force.** It keeps `react/src/features/adaptive/selection.ts` and
  `lai/apps/education/director.py` for the initial release. The #298 chest pick is a separate
  consumer and stays as it is. AI-06's consolidation plan is section 6 of
  `docs/ai/ADAPTIVE_SELECTORS.md` (#309, open draft).

## 2. Prerequisites

| Ticket | What it provides | State on `main` @ `8c888709` | Evidence |
|---|---|---|---|
| LAI-AI-02 | Shared AI Adventure Engine: signal in, authored decision out, flags, realm allowlist | Merged (#284). **Off by default**: the three flags are read with defaults and not yet declared in settings | `lai/apps/ai/services/adventure_director.py:114` (`decide`), `lai/apps/ai/adventure/flags.py`, `lai/apps/ai/adventure/components.py:203` (`eligible`), `:222` (`default_component`), `lai/apps/game_sessions/adventure_ai_views.py`; tests `lai/apps/ai/tests/test_adventure_contracts.py`, `test_adventure_components.py`, `lai/apps/game_sessions/tests/test_adventure_director_api.py`; contract `game/src/contracts/adventureDirector.ts`, `tests/contracts/adventure-director-v1.json` |
| LAI-AI-03 | Learning profile and the parent's adaptive switch (`LearningPreferences.adaptive_enabled`) | Merged (#280) | `lai/apps/education/models.py:234`, `lai/apps/education/learning_profile_api.py`, `lai/apps/education/learning_profile.py`, `lai/apps/ai/services/learner.py`; tests `lai/apps/education/tests/test_learning_profile.py` |
| LAI-AI-04 | Mastery-adaptive chest question choice and safe bank hints | Merged (#298). React presentation of hints is LAI-AI-22, draft #346 | `lai/apps/question_studio/adaptive.py`, `lai/apps/question_studio/selection.py:138` (`pick_bank_challenge`), `:173` (`bank_hints`); tests `lai/apps/question_studio/tests/test_adaptive.py`; doc `docs/ai/ADAPTIVE_CHALLENGES.md` |
| LAI-AI-05 | Context-aware NPC asks (closed set: HINT, NEXT_STEP, ABOUT_HERE) | Merged (#293) | `lai/apps/ai/services/npc_hint.py`, `lai/apps/npcs/ai.py`, `lai/apps/npcs/views_ai.py`; tests `lai/apps/npcs/tests/test_ai_hint_api.py` |
| LAI-AI-20 | Declares the `LAI_AI_ADVENTURE_ENGINE_*` settings in `config/settings/base.py` | Open draft #304 (LAI-09) | Not on `main`; `flags.py` reads `getattr(settings, ..., default)` until it lands |
| LAI-AI-21 | Two-selector record (D-AI-2) and the AI-06 consolidation plan | Open draft #309 | `docs/ai/ADAPTIVE_SELECTORS.md` on `docs/LAI-AI-21-adaptive-selectors` |
| Navigation Engine contracts | Versioned destinations and objectives that AI-06 must consume | **Not on `main`.** NAV-ENGINE-01 graph validator #302 and NAV-05 destination matrix #297 are open drafts | `git log origin/main --grep NAV-ENGINE` is empty |
| EML-02 mechanic descriptor | Read-only description of each puzzle kind, for AI-07 assembly | **Not on `main`.** Draft #342; ADR-082 Proposed | `docs/DECISIONS.md` (ADR-082 to 084 Proposed) |
| LAI-AI-18 | Safety and adversarial gate before any live rollout | Not started (Trello Ready) | Required by AI-06 and AI-07 before rollout, not before deterministic code |

## 3. Server-authoritative decisions and their fallbacks

Every row is a decision the server makes today. "Floor" is what the child gets when the model
is unavailable, disabled, slow, over limit, blocked, or returns something invalid.

| Decision | Where | Model's role | Floor | Writes |
|---|---|---|---|---|
| Any model turn at all | `lai/apps/ai/services/pipeline.py:135` (`run_turn`) | n/a: applies parent `ChildProfile.ai_enabled` (`lai/apps/users/models.py:209`), `LAI_AI_PROVIDER`, the `AIServiceControl` kill switch, circuit breaker, usage limits, Guardrail and output policy | The route's `TurnSpec` fallback | Audit row (metadata only), usage counters, safety event when one applies |
| Adventure beat (AI-02) | `adventure_director.py:114` | Picks one eligible component id; `_checked` (`:95`) requires it to be eligible | `default_component` or `source: "DISABLED"` | Only what `run_turn` writes |
| Castle ambient event | `lai/apps/game_sessions/castle_views.py`, `lai/apps/regions/castle_events.py:292`, `:318` | Picks one eligible event id | `default_event`, `source: "FALLBACK"` | Display counter |
| NPC hint and asks | `npc_hint.py`, `npcs/ai.py` | Phrases one short answer from published context | Persona `fallbackLines` and `grounded_fallback` | Only what `run_turn` writes |
| Companion and tutor lines | `lai/apps/ai/services/companion.py`, `tutor.py` | Phrases one line | `lai/apps/ai/fallbacks.py` | Only what `run_turn` writes |
| Chest question | `question_studio/selection.py:138`, `adaptive.py` | None | Authored `ChallengeSpec` when the pool is short | Challenge attempt (server-graded) |
| Variant at the Clockwork lighthouse | `react/src/features/adaptive/selection.ts` | None | `unavailableMessage` | None |
| Adult suggestions | `lai/apps/education/director.py:262` | None | `hasPersonalizedSignal: false`, section hidden | None |
| Quest progress | `lai/apps/quests/engine.py:93` (`advance_quest`), `lai/apps/quests/services.py` | None | n/a: deterministic over server state | `QuestProgress`, rewards through `inventory.services` |

Invariants that AI-06 and AI-07 must keep:

- **The model chooses, it does not author.** The ADR-065 pattern applies: the server computes
  the eligible set, the model returns an id, and an unknown id becomes the default.
- **No grading, scoring, reward, unlock, mastery or world change ever comes from a model or a
  signal.** The decision contracts have closed key sets.
- **Gameplay never waits on a model.**
- **The parent switches win.** `ai_enabled` withholds the model's choice. `adaptive_enabled`
  withholds evidence, and the director falls back to the age band.

## 4. Gaps

| # | Gap | Blocks | Owner |
|---|---|---|---|
| G1 | No Navigation Engine destination or objective contract on `main` | AI-06 route variants and optional objectives | NAV-ENGINE (#302, #297) |
| G2 | `LAI_AI_ADVENTURE_ENGINE_*` not declared in settings | Turning AI-02 on anywhere, so also any AI-06 slice that extends it | LAI-09 (#304) |
| G3 | `docs/ai/AI_ADVENTURE_ENGINE.md` is cited by `adventure_director.py`, `adventure/__init__.py`, `adventure/components.py` and `adventure_ai_views.py` but does not exist | Reviewers of any AI-06 slice | LAI-09 or LAI-10 (docs only, separate ticket) |
| G4 | The AI-02 signal vocabulary has no pacing or learning-event signals: only `area.entered`, `quest.step.started`, `quest.step.completed`, `help.requested`, `challenge.retried` (`lai/apps/ai/adventure/contracts.py`) | AI-06 pacing | AI-06, contract v2 |
| G5 | Component kinds are presentation only (`NARRATION`, `HINT_OFFER`, `ENCOURAGEMENT`, `AMBIENT_CUE`); there is no kind for an optional objective or a route variant | AI-06 optional objectives and routes | AI-06 plus G1 |
| G6 | `components.json` covers only `treasure-rush` (7) and `firepeak` (1) | Any realm beyond those two | Content |
| G7 | No mechanic descriptor on `main` | AI-07 assembly | EML-02 (#342), ADR-082 |
| G8 | Variant selection is split three ways (D-AI-2) | AI-06 consolidation, by design deferred | Owner (ADAPTIVE_SELECTORS.md section 7) |
| G9 | Owner acceptance of AI-02 to AI-05 not visible in git | Rollout, not development | **Unverified**; owner |

## 5. Smallest non-overlapping future slices

Each slice is deterministic first. A model may choose only among eligible authored options, and
only behind the existing flags. Each slice names what it must not touch, so it does not overlap
with LAI-09 (pipeline, providers, AI-18) or with the Navigation Engine.

| Slice | Work | Depends on | Must not touch | Targeted validation |
|---|---|---|---|---|
| D0 | Restore `docs/ai/AI_ADVENTURE_ENGINE.md` from the AI-02 code and contract (G3) | none | Code | `make docs-check` |
| D1 | **Bounded director interface, no behaviour.** Typed Python and TypeScript contracts for an AI-06 decision: a closed set of `pacing` values and an optional `hintOffer` reference, versioned like `lai.adventure-decision`, with golden vectors in `tests/contracts/`. Nothing consumes it yet | #304 for the flag names only | `pipeline.py`, providers, AI-02 v1 contract (add v2 beside it) | `python -m pytest -q lai/apps/ai/tests/test_adventure_contracts.py`; `npx vitest run src/contracts/adventureDirector.test.ts` (in `game/`) |
| D2 | **Deterministic pacing rule.** A pure server function from server-recorded learning events (attempt outcomes, `help.requested`, `challenge.retried`) plus mastery status to a pacing value. It respects `adaptive_enabled`. No model call | D1 | Grading, mastery writes, quest state | New `lai/apps/ai/tests/test_director_pacing.py`: divergent profiles give divergent pacing; the same inputs always give the same output; adaptive off gives the band default |
| D3 | **Optional model choice for D2.** A `TurnSpec` in which the model may pick only among the pacing values D2 marks eligible, through `run_turn`. Off unless `MODEL_CHOICE` is on | D2, #304, AI-18 before rollout | `pipeline.py` (consume only) | Fake-provider tests: failure, timeout, malformed output, disabled, each giving the D2 value |
| D4 | **Validated route variants and optional objectives.** Choose only among variants the Navigation Engine has validated as reachable | G1 contracts merged, D1 | Navigation Engine code | Tests against NAV validator fixtures: an unreachable variant is never chosen |
| D5 | **Selector consolidation.** Steps 0 to 10 of ADAPTIVE_SELECTORS.md section 6 | Owner ADR (step 0), D-AI-2 lifted | Both selectors until the ADR | As listed there |
| Q1 | **AI-07 assembly validator.** A pure validator that accepts only approved mechanics, locations and objectives, and checks reachability and assets. No generation | AI-06 D4, EML-02 merged | Quest engine, rewards | Validator unit tests: unapproved destination, direct reward and unlock mutation are all rejected |

Recommended order: D0 and D1 now (no open gate), D2 next, D3 after AI-18, D4 after G1, then
D5 and Q1 once their owner decisions and contracts land.

## 6. Open questions for the owner

1. Do AI-02 to AI-05 count as accepted prerequisites for AI-06, given that they are merged
   (G9)? **Still open.** On 2026-12-12 AI-03 is Complete, and AI-04 and AI-05 are Development
   Complete without owner acceptance.
2. ~~Is pacing (D2) in scope for the initial release, or only hint offers?~~ **Decided, OD-11**
   (section 7).
3. The level model for D5: the same question as ADAPTIVE_SELECTORS.md section 7.1. **Still open.**

## 7. Owner decisions of 2026-12-12 and ownership

The Owner Decision Directive (owner decisions, `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `75fe1209`, not yet on `main`))
changes this plan as follows.

- **OD-11, the director contract v2 and pacing (D1, D2: #354, #365).** The contract change is
  approved, including deterministic pacing and the term "support in place". Pacing never ends a
  session, adds a time limit or countdown, pressures the child to stop, forces navigation,
  manipulates engagement or rewards, or makes gameplay depend on AI.
  - Pacing ships in v1.0 behind `LAI_AI_ADVENTURE_PACING_ENABLED`, which defaults off and stays
    off until it is validated and separately approved. A test proves the off state changes
    nothing (#365).
  - The full Dynamic Adventure Director (D3 onward) is **not** a release prerequisite. It is
    post-release (v1.1) work, apart from what AI-07 and AI-08 need.
- **OD-5, AI-08 (`wdpMbxTK`).** AI-08 waits for its blockers, with no scope reduction and no
  bypass. Its orchestrator agent is LAI-10. The blocker map (AI-07 through AI-06, AI-17, AI-18,
  LAI-CORE-T295 and the Crocodile Creek owner acceptance) is a comment on that card, dated
  2026-12-12.
- **OD-6, the realm AI cards.** AI-09 to AI-13 are reassigned from LAI-13 to LAI-10. No
  implementation starts until the applicable AI-08 dependencies are met.

**AI ownership after OD-5 and OD-6** (cards as of 2026-12-12):

| Card | Subject | Agent | Gate |
|---|---|---|---|
| LAI-AI-06 (`r3I0iK5q`) | AI Game Director (this plan) | LAI-10 | Owner acceptance of AI-04 and AI-05 (question 1) |
| LAI-AI-07 (`jGSNwmiy`) | Dynamic quest generation | LAI-10 (OD-25, 2026-12-13; LAI-13 before) | AI-06 |
| LAI-AI-08 (`wdpMbxTK`) | Treasure Rush AI pilot | LAI-10 (OD-5) | AI-07, AI-17, AI-18, LAI-CORE-T295, Creek owner acceptance |
| LAI-AI-09 (`3H9hiE48`) | Storykeeper's Castle AI integration | LAI-10 (OD-6) | AI-08 |
| LAI-AI-10 (`wM97u8lK`) | Firepeak AI integration | LAI-10 (OD-6) | AI-08 |
| LAI-AI-11 to LAI-AI-13 | The remaining realm AI cards | LAI-10 (OD-6) | AI-08 |
