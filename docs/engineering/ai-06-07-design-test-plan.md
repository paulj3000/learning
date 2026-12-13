# AI-06 and AI-07: design and test plan, and the AI-08 gate checklist

- **Status:** Planning document, not a decision. Draft for review; not owner accepted.
- **Last reviewed:** 2026-12-13
- Agent: LAI-10. Cards: LAI-AI-06 (`r3I0iK5q`), LAI-AI-07 (`jGSNwmiy`, LAI-10 since OD-25),
  LAI-AI-08 (`wdpMbxTK`).
- Source: the owner decisions OD-5, OD-6, OD-11, OD-25 and OD-27 in
  `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `f0f5d25b` on
  `claude/happy-hopper-nfj7c3`, not yet on `main`).
- Traced commit: `origin/main` @ `0fc9950b`. Paths below are read at that commit.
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
| Contract v2: `pacing` and `hintOffer` (D1) | Open, #354 `38e63bb6`, approved by OD-11 | |
| Deterministic pacing rule behind its own default-off flag (D2) | Open, #365 `7ab38292`, approved by OD-11 | `lai/apps/ai/adventure/pacing.py` |
| Optional model choice among eligible pacing values (D3) | Not started | |
| Optional objectives and validated route variants (D4) | Not started | Needs the Navigation Engine access rule, on `main`: `lai/apps/game_sessions/destination_access.py` |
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
| Mechanic descriptor (which puzzle kinds exist and what they need) | **Not on `main`.** EML-02, #342 (`6e29ce8f`, open); ADR-082 Proposed |
| AP-06 daily missions | **Missing** (`docs/ai/AI_RUNTIME_AUDIT.md`, row AP-06). Nothing to reuse yet |

### 3.2 Design

- **Assembly is selection, not invention.** The assembler builds a quest plan only from catalog
  ids: an approved mechanic (EML-02 descriptor), open destinations, objective kinds the server
  quest engine can prove (BUILD, FIND, CRAFT, COLLECT, SOLVE, TALK_TO, DISCOVER), and published
  assets. A model may only order or choose among candidates the validator already accepted, through
  `run_turn`, as in D3.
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
  version. Any validation failure, or AI off, gives the authored quest the plan was built from.
- **Persistence is an owner decision (question A below).** Either (a) assembled plans become draft
  `Quest` revisions that an administrator publishes in Django Admin (ADR-047), or (b) they are
  per-child runtime selections among authored variants, never stored as content. Both avoid a
  second catalog. No code until the owner chooses.

### 3.3 AI-07 test plan

| ID | What it proves | Proposed file |
|---|---|---|
| T7-1 | The validator rejects each forbidden case in section 3.2, one test per case, with the issue path | `lai/apps/quests/tests/test_quest_plan_validator.py` |
| T7-2 | A valid plan from authored parts passes, and `advance_quest` runs it to completion with the existing engine | same file |
| T7-3 | Reproducible: the same seed and catalog version give the same plan | `lai/apps/ai/tests/test_quest_assembly.py` |
| T7-4 | Provider failure modes (as T6-4) give the authored quest | same file |
| T7-5 | A model answer naming an id outside the candidates is rejected | same file |
| T7-6 | Unsafe quest content (AI-18 "unsafe quests"): authored copy in a plan passes the authored-copy rule; any generated line passes the model-output rule | same file, shared with LAI-09's AI-18 suite by reference, not duplicated |
| T7-7 | Two children with different profiles get different valid plans; neither sees the other's data | same file |

### 3.4 Questions for the owner

- **A.** Persistence of assembled quests: (a) draft revisions published by an administrator, or
  (b) runtime selection only.
- **B.** Whether D4's `routeVariant` needs a contract v3 or may wait for AI-08's needs.
- **C.** AI-07 depends on EML-02 (#342, ADR-082 Proposed) for the mechanic descriptor.

## 4. What AI-17 close-out and AI-18 sign-off still need

### 4.1 AI-17 (cost management and caching, `RWof2XRo`, Development Complete)

| Item | From LAI-09 | From the owner |
|---|---|---|
| #394, breaker single-probe gate and privacy-refusal fix (`4ad93ba9`, approved by LAI-10) | Keep it current with `main` | Merge authorization |
| #304, LAI-AI-20: declare the AI settings in `base.py` (`708d1cc7`) | Keep current; add `LAI_AI_ADVENTURE_PACING_ENABLED` beside the engine flags (#365) | Merge authorization |
| The four #379 retry notes (tracked in AI-EVIDENCE-01, #392) | Confirm each is fixed (#394) or documented | none |
| `ai.cost v1` alarms: `docs/AI_COST_CONTROLS.md` lists them for `infra/lib/aiGuardrailStack.ts`, but no such alarm is in that file on `main` | Add the metric filters and alarms with a CDK test | Deploy approval |
| "Load and failure tests" (card scope): failure tests exist (`test_cost_controls.py`, #375, #379); no load test found | A bounded concurrency test of budgets and the breaker with the fake provider | none |
| AI-FU-1 reference: it is LAI-CORE-T67, the Bedrock runbook (#265) | Confirm whether AI-17 depends on it | none |
| Budget and breaker thresholds | none | Tune at Gate A with an authorized live run |
| Response cache | none | Turning it on is an owner decision (off by default) |
| Card acceptance | Close-out comment with heads and tests | Owner acceptance |

### 4.2 AI-18 (child safety and adversarial testing, `pXCvAn86`)

| Item | From LAI-09 | From the owner |
|---|---|---|
| #393 more request phrasings (`9d8c49e4`, approved by LAI-10) | Keep current | Merge authorization |
| #402 OD-3 option B (`f5066253`, approved by LAI-10, `issuecomment-7665415825`) | Retarget to `main` after #393 | Merge authorization, and an explicit acknowledgement that the input screen now accepts a bare mention (requests stay refused) |
| Q01 safety evidence document (`sNbHKrd8`): `docs/engineering/ai-pilot-safety-readiness.md` is not on `main` | Write it, mapping consent, PII, injection, provider failure, cost and fail-closed checks to tests | none |
| The card's dependencies AI-06 and AI-07 ("unsafe quests") | Add the unsafe-quest cases once T7-6 exists (LAI-10 supplies the validator) | none |
| A live Guardrail run of the adversarial suite | Prepare the run book; no live call | Authorize and attend the run |
| Browser QA with AI on and off for a test child | none | Owner QA |
| Safety sign-off | Close-out comment with heads and tests | Owner safety acceptance before any rollout |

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
