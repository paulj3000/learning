# AI-06 and AI-07: design and test plan, and the AI-08 gate checklist

- **Status:** Planning document, not a decision. Draft for review; not owner accepted.
- **Last reviewed:** 2026-12-13 (sections 2.1 and 4 reconciled with `main` `a35f2d60`, after the milestone 1 merges)
- Agent: LAI-10. Cards: LAI-AI-06 (`r3I0iK5q`), LAI-AI-07 (`jGSNwmiy`, LAI-10 since OD-25),
  LAI-AI-08 (`wdpMbxTK`).
- Source: the owner decisions OD-5, OD-6, OD-11, OD-25 and OD-27 in
  `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `f0f5d25b` on
  `claude/happy-hopper-nfj7c3`, not yet on `main`).
- Traced commit: `origin/main` @ `0fc9950b`, re-checked at `66d91987` and at `a35f2d60` on
  2026-12-13. Since `0fc9950b` the only change to a traced path is OD-3's swap to the
  authored-copy rule in `lai/apps/ai/adventure/components.py`, which does not affect this plan.
- Builds on the gap map in [ai-director-readiness.md](ai-director-readiness.md) (slices D0 to D5
  and Q1). This plan does not repeat it.
- **No behaviour change.** Implementation of AI-06 starts only after the owner accepts AI-04 and
  AI-05. AI-07 starts only after AI-06. No gate is bypassed to keep a planning date.

## 1. Fixed rules for both cards

These come from the cards, the owner decisions and the product rules. Every test plan below checks
them.

1. **Server authority.** Neither card grades, writes progress, mastery, rewards, unlocks or world
   changes. The director and the assembler choose among options the server already approved, and
   the existing engines do the rest.
2. **Closed choice.** A model may only pick from an eligible set that deterministic code built. A
   model may never name an option.
3. **Deterministic fallback.** Every decision has an authored default chosen by code. With AI off,
   provider failure, a timeout, malformed output, an open breaker, an exhausted budget or the kill
   switch, the child gets the default and play continues.
4. **Reproducible.** The same recorded inputs and the same catalog version give the same decision.
5. **No time pressure** (OD-11, ADR-053). No countdowns, no session end, no forced navigation, no
   manipulative rewards.
6. **One backbone** (ADR-033). No second catalog, progress model or AI service. AI calls go through
   `run_turn` only.
7. **Flags off by default.** The `LAI_AI_ADVENTURE_ENGINE_*` flags, and `LAI_AI_ADVENTURE_PACING_ENABLED`
   (#365), stay off until the owner turns them on.

## 2. AI-06, the AI Game Director

**Card acceptance:** select pacing, optional objectives, hints and validated route variants from
learning and gameplay events; bounded and reproducible decisions; no direct world or scoring
mutation; divergent profiles and stable replays tested.

### 2.1 What exists, and what remains

| Piece | State | Where |
|---|---|---|
| Decision contract v1 (lines, components) | On `main` | `lai/apps/ai/adventure/contracts.py`, `game/src/contracts/adventureDirector.ts`, `tests/contracts/adventure-director-v1.json` |
| Eligible hint components and authored default | On `main` | `lai/apps/ai/adventure/components.py` (`eligible`, `default_component`) |
| Contract v2: `pacing` and `hintOffer` (D1) | Merged: #354 (`20ab324d`), approved by OD-11; not owner accepted | `lai/apps/ai/adventure/contracts_v2.py`, `game/src/contracts/adventureDirectorV2.ts`, `tests/contracts/adventure-director-v2.json` |
| Deterministic pacing rule behind its own default-off flag (D2) | Merged: #365 (`43922f3a`), approved by OD-11; `LAI_AI_ADVENTURE_PACING_ENABLED`, default off; not owner accepted | `lai/apps/ai/adventure/pacing.py` |
| Optional model choice among eligible pacing values (D3) | Merged: #453 (`035a83fe`), flags off; not owner accepted. At most one model call per signal: the pacing choice runs only when no component-choice call ran (manager ruling, LAI-10 follow-up branch `feature/LAI-10-ai-06-one-call-per-signal`) | `lai/apps/ai/services/director_pacing.py`, `pacing.eligible_pacing` |
| Optional objectives and validated route variants (D4) | Merged: #454 (`a9998bc5`), contract v3 behind `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` (OD-30), default off; not owner accepted | Needs the Navigation Engine access rule, on `main`: `lai/apps/game_sessions/destination_access.py` |
| Consumer of v2 in a realm | Not started | AI-08 (Treasure Rush) is the first |

### 2.2 Design of the remaining slices

- **D3, model choice.** A `TurnSpec` whose output schema is a single enum: one of the pacing values
  D2 marked eligible, or one of the eligible hint component ids. Built through `run_turn`, so the
  kill switch, breaker, budget, Guardrail, audit and fallback all apply unchanged. Any invalid or
  missing answer gives D2's value. Off unless `MODEL_CHOICE` and the pacing flag are both on.
- **D4, optional objectives and route variants.**
  - Input: the authored variants of the current quest stage (optional objectives and alternate
    routes already in the catalog `Quest` stages).
  - Eligibility: a variant is eligible only if every destination it names is open for this child
    by `destination_access` (`Access(open=True)`), and every asset it references resolves as
    published through `apps/assets/resolver.py`.
  - Choice: deterministic first, by pacing and the child's recorded attempts; a model may pick
    among the eligible variants only under D3's rules.
  - Output: a variant id in contract v2 (a new optional `routeVariant` field, added as v3 beside v2
    if the owner approves; it changes no v1 or v2 field).
- **Reproducibility.** A decision is a pure function of (child's recorded events, mastery status,
  age band, catalog version, flags). Where a tie needs breaking, the seed is a hash of the session
  id and step index, never a random call or the clock.

### 2.3 AI-06 test plan

All tests are targeted pytest or vitest, with the fake provider only. Names are proposed.

| ID | What it proves | Proposed file |
|---|---|---|
| T6-1 | Divergent profiles (a struggling and a fluent learner, the same quest) get different pacing and hint offers | `lai/apps/ai/tests/test_director_pacing.py` (exists in #365; extend) |
| T6-2 | Stable replay: the same event history and catalog version give byte-identical decisions over 100 runs and across processes | `lai/apps/ai/tests/test_director_replay.py` |
| T6-3 | Flags off (each one) give exactly the v1 response and zero extra queries | extend `TestPacingFlagOD11` |
| T6-4 | D3 provider raising, timing out, malformed, disabled, breaker open, budget exhausted: each gives the D2 value and a 200 | `lai/apps/ai/tests/test_director_model_choice.py` |
| T6-5 | A model answer naming a value outside the eligible set is rejected and audited INVALID_CONTENT | same file |
| T6-6 | A route variant whose destination is locked or hidden for this child is never chosen, and a hidden one is never revealed | `lai/apps/game_sessions/tests/test_director_route_variants.py` |
| T6-7 | No decision writes progress, mastery, rewards, unlocks or world changes (row counts unchanged across a director call) | `lai/apps/game_sessions/tests/test_adventure_director_api.py` (extend) |
| T6-8 | Child isolation: child B's events never influence child A's decision; another parent's child gives 404 | same file |
| T6-9 | Python and TypeScript contract parity for any new field, through golden vectors | `tests/contracts/adventure-director-v2.json` (from #354) |

## 3. AI-07, dynamic quest generation

**Card acceptance:** assemble approved mechanics, locations and objectives; validate
reachability, assets, rewards and educational correctness before publication or use; seed,
version and fall back; reuse AP-06 where applicable. No generated unapproved destinations, direct
rewards or unlock mutations.

### 3.1 Inputs on `main`, and what is missing

| Input | State |
|---|---|
| Quests: the catalog `Quest` (authorable, revisioned) and the server quest engine | On `main`: `lai/apps/catalog/models.py` `Quest`; `lai/apps/quests/engine.py` (`advance_quest`, provable objective kinds) |
| Destination access | On `main`: `lai/apps/game_sessions/destination_access.py` |
| Published assets | On `main`: `lai/apps/assets/resolver.py` |
| Mechanic descriptor (which puzzle kinds exist and what they need) | On `main`: EML-02, #342 (merged `8be59b9a`); ADR-082 Accepted (OD-31, #452 merged `ff91ab8e`). `lai/apps/regions/puzzles.py` `describe` |
| AP-06 daily missions | **Missing** (`docs/ai/AI_RUNTIME_AUDIT.md`, row AP-06). Nothing to reuse yet |

### 3.2 Design

- **Assembly is selection, not invention.** The assembler builds a quest plan only from catalog
  ids: an approved mechanic (EML-02 descriptor), open destinations, objective kinds the server
  quest engine can prove (BUILD, FIND, CRAFT, COLLECT, SOLVE, TALK_TO, DISCOVER), and published
  assets. A model may only choose among candidates the validator already accepted (see the
  staff-path ruling below: not through `run_turn`).
- **Validator Q1 (pure function).** `validate_quest_plan(plan, child_context, catalog_version)`
  returns a list of typed issues. It rejects:
  - a destination that is not open for this child (or does not exist);
  - an objective kind the server cannot prove;
  - an asset that does not resolve as published;
  - any reward that is not an existing authored reward id, and any reward amount at all (rewards
    come only from `grant_quest_completion_rewards` on completion);
  - any unlock or world-change write;
  - a question pool or skill outside the child's age band (educational correctness: the plan
    names skills and pools; answers are still graded by the existing graders);
  - an unreachable stage graph (every stage reachable from the entry; the completion stage
    reachable).
- **Seed, version, fallback.** A plan records its seed, the catalog version and the validator
  version. AI off or any failure gives the deterministic first valid candidate (manager ruling,
  below); with no valid candidate, no draft is made and the authored quest stays as published.
- **Persistence (OD-29, 2026-12-13): option (a).** Assembled plans become draft `Quest`
  revisions that an administrator reviews and publishes in Django Admin (ADR-047). No child sees
  a plan before publication, and there is no second catalog.
- **Validator Q1 is merged** (#455, `aef3ea34`; not owner accepted):
  `lai/apps/quests/plan_validator.py`, plan schema `lai.quest-plan` v1, tests T7-1 and T7-2 in
  `lai/apps/quests/tests/test_quest_plan_validator.py`.
- **Assembly rulings (manager, 2026-12-13, the reading of OD-29 the owner approved; no owner
  revisit needed).** Built by LAI-10 on branch `feature/LAI-10-ai-07-quest-assembly`
  (`lai/apps/quests/assembly.py`):
  - **Administrator-side only.** A Quest admin action ("Assemble a draft variant"), at most five
    quests at a time. There is no child-facing or public API and no runtime path. It needs
    active staff with `edit_content_draft`, deny by default (anonymous, no permission, inactive
    and non-staff are tested).
  - **Never published automatically.** The result is `authoring.create_draft`. Publishing is
    the usual ADR-047 step. The draft's note records the base quest id, seed, catalog version,
    validator, plan and prompt versions, and the choice.
  - **Band-start context only.** `validate_band_plan(plan, band, catalog_version)`, using
    `ChildAccess.band_start`, checks a plan for any child of the band with no world changes. A
    draft of one quest serves all its bands, so a candidate must pass for every band the quest
    serves. A destination opened only by a world change is refused (tested).
  - **Candidates from authored parts.** Each candidate is the base quest's published body plus
    one optional objective, copied unchanged from an active authored quest, in one stage. The
    seed sets the order. At most six valid candidates are kept. The base quest's authored
    consequences stay in the draft, and the plan the validator sees has none.
  - **The model step follows the Question Studio staff path (#434), not `run_turn`.**
    - Why: `run_turn` is child-scoped. It applies child, family and session caps and budgets,
      and writes `AIInteractionAudit`, a child-owned row with a non-null child. Assembly has no
      child, and it never writes an audit row with a placeholder child.
    - Studio's own reason, in `apps/question_studio/generation.py`, is the precedent.
    - The step applies the AIServiceControl kill switch, Studio's generation switch and daily
      staff token cap (`StudioLimits`; no new or raised setting), the routed client (approved
      models, privacy review, provider fallback) and its circuit breaker.
    - It makes at most one call per assembly. The closed candidate-id enum is checked again in
      code.
    - Every call is charged to Studio's daily staff cap through `StaffModelSpend`, an additive
      table that Studio's `tokens_today` sums with its batches (manager ruling, 2026-12-13).
    - The prompt holds only catalog ids and authored copy, with no child data (tested).
    - AI off, the kill switch, Studio off, an exhausted cap, an open breaker, a Guardrail block,
      a provider error or an invalid id each give the first valid candidate (one test each).
    - The `lai.ai.assembly` log line holds ids, versions, the outcome and token counts only.

### 3.3 AI-07 test plan

| ID | What it proves | Proposed file |
|---|---|---|
| T7-1 | The validator rejects each forbidden case in section 3.2, one test per case, with the issue path | `lai/apps/quests/tests/test_quest_plan_validator.py` |
| T7-2 | A valid plan from authored parts passes, and `advance_quest` runs it to completion with the existing engine | same file |
| T7-3 | Candidates are authored parts only, each valid in the band-start context for every band; the same seed and catalog version give the same candidates | `lai/apps/ai/tests/test_quest_assembly.py` |
| T7-4 | One model call at most, through the staff path; every gate and failure mode gives the first valid candidate; no `AIInteractionAudit` row | same file |
| T7-5 | A model answer naming an id outside the candidates is rejected; the result is a draft revision (never published) with its provenance, behind EDIT permission in the service and the admin action | same file |
| T7-6 | Unsafe quest content (AI-18 "unsafe quests"): authored copy in a plan passes the authored-copy rule; any generated line passes the model-output rule | Plan copy: LAI-09's `lai/apps/quests/tests/test_quest_plan_copy_safety.py` (#457), with the AI-18 sets by reference. Assembly: `test_quest_assembly.py` (the copy is authored; the model returns an id only and no model text is stored) |
| T7-7 | No child data reaches the prompt (assembly takes no child), and different seeds give different valid plans. Reworded by the manager's ruling under OD-29: drafts are per quest and band, not per child | same file |

### 3.4 Questions for the owner

- **A.** Persistence of assembled quests: (a) draft revisions published by an administrator, or
  (b) runtime selection only.
- **B.** Whether D4's `routeVariant` needs a contract v3 or may wait for AI-08's needs.
- **C.** AI-07 depends on EML-02 (#342, ADR-082 Proposed) for the mechanic descriptor.

Answered by the owner on 2026-12-13 ("yes to all"; `docs/engineering/owner-decisions-2026-12-12-four-engine.md`,
branch `claude/happy-hopper-nfj7c3` at `7f2d8eb4`):

- **OD-29 (A):** (a). Assembled quests are saved as draft `Quest` revisions that an administrator
  reviews and publishes in Django Admin (ADR-047). No child sees one before publication.
- **OD-30 (B):** `routeVariant` is added now as an optional field in director contract v3,
  additive to v2, behind a flag that defaults to off.
- **OD-31 (C):** ADR-082 is accepted, and #342 (EML-02) may merge once it passes peer review and
  CI at a recorded head. ADR-083 and ADR-084 stay Proposed.
- **OD-32:** AI-04 and AI-05 are Owner Accepted (not Complete). AI-06 and AI-07 may start.

## 4. What AI-17 close-out and AI-18 sign-off still need

Reconciled with `main` `a35f2d60` on 2026-12-13: every milestone 1 PR is merged (#304, #394,
#424, #425, #426, #427, #434, #442, #423 with #430, and #446, which replaced #441). The owner
reports releasing the #424 alarms and the #434 worker (OD-28). The exact, ordered owner actions
live in `docs/engineering/ai-pilot-safety-readiness.md` section 6 (on `main` with #423), so this
section only summarises them.

### 4.1 AI-17 (cost management and caching, `RWof2XRo`, Development Complete)

| Item | State | From the owner |
|---|---|---|
| #394 breaker single-probe gate and privacy-refusal fix | Merged (`f2342005`) | none |
| #304 LAI-AI-20 settings in `base.py` | Merged (`eddd99f2`); the pacing flag is declared beside the engine flags in #365 (not AI-17) | none |
| #424 `ai.cost v1` filters and alarms in CDK | Merged (`700b4b48`); released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28) | none |
| #425 local load test, fake provider | Merged (`41a2a938`) | none |
| #434 Question Studio worker privacy review and back-off | Merged (`7abcf729`); released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28) | none |
| The four #379 retry notes | Fixed or documented by #394 | none |
| AI-FU-1 (LAI-CORE-T67, the Bedrock runbook, #265) | AI-17's code does not depend on it (LAI-09, #463); two owner-gated steps overlap | Price settings; Gate A tuning (readiness section 6) |
| Budget, breaker and alarm thresholds | Pilot defaults | Tune at Gate A with an authorized live run |
| Response cache | Off by default | Decide for the pilot |
| Card acceptance | Development Complete | Owner acceptance |

### 4.2 AI-18 (child safety and adversarial testing, `pXCvAn86`)

| Item | State | From the owner |
|---|---|---|
| OD-3: #393 and #402 (option B) | **Merged** (`40146ce5`, `66d91987`) | Done: the input-screen change (a bare mention is accepted; requests stay refused) was acknowledged with the merge authorization, 2026-12-13 |
| #426 three more probes refused | Merged (`d289ed57`) | none |
| #427 SafetyEvent on a contract refusal of a personal-information request | Merged (`0c1bc0f6`) | none |
| #446 postcode and residence-request widening (replaced #441) | Merged (`a35f2d60`) | none |
| #442 log-capture tests: exception logs carry no child data | Merged (`7f4b3950`) | none |
| Q01 evidence map, #423, with #430 (owner actions, section 6) | Merged (`2b0191ce`) | Carry out section 6 |
| Consent record (Q01 gap 1) | No `ParentConsent` model | Decide whether the per-child switch is enough for the pilot |
| Deployed Guardrail parity (Q01 gap 2) | Unverified | Authorize a read-only AWS check |
| The card's dependencies AI-06 and AI-07 ("unsafe quests") | Waiting on AI-04 and AI-05 acceptance | LAI-10 supplies the validator; LAI-09 adds the cases (T7-6) |
| Live Guardrail run of the adversarial suite | Not run | Authorize and attend |
| Browser QA with AI on and off for a test child | Not run | Owner QA |
| Safety sign-off | Not given | Owner safety acceptance before any rollout |

## 5. AI-08 sequence (OD-27)

Planning targets, not commitments. No gate is bypassed to keep a date.

| Target | Gate | Who |
|---|---|---|
| 12-13 | LAI-CORE-T295 and the Crocodile Creek playthrough (`docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md`) | Owner |
| 12-14 | Owner acceptance of AI-04 and AI-05 | Owner |
| 12-15 | AI-06 Development Complete (D3, D4 on top of #354 and #365 once merged) | LAI-10 |
| 12-17 | AI-07 Development Complete (validator first, then assembly) | LAI-10 |
| 12-18 | AI-17 close-out (section 4.1) | LAI-09, owner |
| 12-19 | AI-18 sign-off (section 4.2) | LAI-09, owner |
| 12-20 | AI-08 pilot ready | LAI-10 |
| 12-21 | Pilot Owner QA | Owner |

Work that needs no owner gate runs in parallel now: this plan, AI-17 and AI-18 preparation by
LAI-09, and LAI-10's reviews.
