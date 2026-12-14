# AI Adventure Engine (LAI-AI-02)

Status: implemented on `main` (#284). **Off by default.** Restored 2026-12-12 by LAI-AI-25 from
the code and contract on `main` @ `8c888709`; four modules cited this file before it existed.
This document describes what the code does. It decides nothing new.

## 1. What it is

One child-scoped route turns a game moment (a *signal*) into presentation (a *decision*): the
authored words of one component, an optional speaking NPC and a closed cue. The server decides
everything:

- whether the engine answers at all for this realm;
- which authored components may answer;
- which one is shown.

A model, when allowed, only picks one id from the eligible set. It never writes the words and
never sees child data.

**A component is never progress.** Showing one grants, records and changes nothing.

## 2. Route

`POST /api/v1/children/<child_id>/adventure/director/`

| Item | Detail |
|---|---|
| URL | `lai/apps/game_sessions/urls.py:67` |
| View | `AdventureDirectorView` (`lai/apps/game_sessions/adventure_ai_views.py:22`), a `ChildScopedAPIView`: bearer only, the child must belong to the caller |
| Bad signal | 400 with paths and fixed messages only, never the submitted values |
| Unknown or foreign `sessionRef` | 404 (the same for both) |
| Another family's child | 404 |
| Anonymous | 401 |
| Success | 200 with one v1 decision (section 3), whatever the model did |

## 3. Contract v1

- **Source of truth:** `game/src/contracts/adventureDirector.ts`.
- **Python mirror:** `lai/apps/ai/adventure/contracts.py`.
- **Shared vectors:** both validators test against `tests/contracts/adventure-director-v1.json`,
  and an issue path is identical in both languages, so drift shows up.

### 3.1 Signal (`lai.adventure-signal`, version 1)

- **Keys (closed):** `schema`, `version`, `signalId`, `realmId`, `adventureId`, `sessionRef`,
  `type`, `payload` (`contracts.py:44`).
- **`type` and its payload keys** (`PAYLOAD_FIELDS`, `contracts.py:31`):

| `type` | `payload` |
|---|---|
| `area.entered` | `areaId` |
| `quest.step.started` | `questId`, `stepId` |
| `quest.step.completed` | `questId`, `stepId` |
| `help.requested` | `challengeId` |
| `challenge.retried` | `challengeId` |

- **Meaning:** a signal is a request for presentation, never a claim to be scored. Nothing that
  reads one may write progress, rewards, unlocks or mastery.
- **Validator:** `validate_signal` (`contracts.py:105`).

### 3.2 Decision (`lai.adventure-decision`, version 1)

- **Keys (closed):** `schema`, `version`, `signalId`, `source`, `component`.
- **`source`** is one of `AI`, `FALLBACK` or `DISABLED` (`contracts.py:42`).
- **`component`** is null or a closed object with these keys:
  - `componentId`;
  - `kind`: `NARRATION`, `HINT_OFFER`, `ENCOURAGEMENT` or `AMBIENT_CUE`;
  - `npcId`, or null;
  - `cue`: `sparkle`, `gentle-chime`, `soft-glow`, `wave`, `nod` or `point`;
  - `lines`: 1 to 3 non-empty lines of at most 320 characters (`contracts.py:28`, `:29`).
- **What it cannot carry:** a decision has no field that could hold points, rewards, unlocks,
  progress or physics.
- **Validator:** `validate_decision` (`contracts.py:166`).

### 3.3 Decision version 2 (approved, flag off, no consumer)

Drafts LAI-AI-26 (#354) and LAI-AI-27 (#365) add a version 2 decision beside version 1. The owner
approved the contract change, including deterministic pacing and the term "support in place", in
OD-11 on 2026-12-12 (`docs/engineering/owner-decisions-2026-12-12-four-engine.md`, commit
`75fe1209`, not yet on `main`).
It is not on `main` until those PRs merge, and nothing consumes it. The full Dynamic Adventure
Director is not a prerequisite for the first release.

- **What it adds to v1:**
  - `pacing`: `STEADY`, `GENTLER`, `SUPPORT_IN_PLACE` or null;
  - `hintOffer`: `{componentId}` of an eligible authored `HINT_OFFER` component, or null.
- **Validators and vectors:** `game/src/contracts/adventureDirectorV2.ts` and
  `lai/apps/ai/adventure/contracts_v2.py`, checked against the shared vectors
  `tests/contracts/adventure-director-v2.json`.
- **What each pacing value means:**
  - `STEADY`: the authored pace.
  - `GENTLER`: slower presentation, with more space between optional lines.
  - `SUPPORT_IN_PLACE`: slow the activity down and offer calm support where the child already
    is, such as the hint offer.

  There is no faster value.
- **No pacing value may end, pause, time-limit or suggest leaving play** (ADR-053; CLAUDE.md
  section 11, item 11). A host must never map any value to a "take a break" prompt, a stop, a
  countdown, a session end or a navigation away. The child stays in the activity and decides
  when to go. OD-11 restates the full rule: pacing never ends a session, adds a time limit or
  countdown, pressures the child to stop, forces navigation, manipulates engagement or rewards,
  or makes gameplay depend on AI.
- **Tests that pin this:** both contract suites check that no value names stopping, a break,
  time or leaving, and that the contract text states this rule. The vectors reject `PAUSE`,
  `STOP`, `TAKE_A_BREAK` and `END_SESSION`.
- **Name:** the value was called `PAUSE` until 2026-12-12. It was renamed so the name cannot
  invite a break prompt.
- **Where the value comes from:** a deterministic server rule (`adventure/pacing.py`, #365). It
  reads server-graded evidence only, makes no model call, and returns nothing while the engine
  flags are off.
- **Feature flag (OD-11):** `LAI_AI_ADVENTURE_PACING_ENABLED`, default False (section 5). Off,
  `pacing_fields` returns None and makes no database query, and the director response is
  unchanged. `test_director_pacing.py::TestPacingFlagOD11` pins this. The flag stays off until
  pacing is validated and separately approved by the owner.
- **Optional model choice (LAI-AI-06, slice D3):** `services/director_pacing.py` `choose`. D2's
  rule also lists the values a model may pick (`pacing.eligible_pacing`): its own value and, only
  when the evidence shows a miss, a hinted success or a gentler error pattern, the one step
  gentler. Never faster, and one option means no call. With the engine, the realm, the pacing
  flag and `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` all on, the pick goes through `run_turn` (audit
  route `generateAdventureDirector`, input category `ADVENTURE_DIRECTOR_PACING`, persona
  `adventure-director-pacing`), so every global control applies; any failure, or a value outside
  the options, gives D2's value. The model sees the age band, realm, signal type, the options and
  two counts with two server enums, never a name, id, session or text. The hint offer follows the
  chosen pace by D2's rule. **At most one model call per signal:** when the component choice
  already called the model for the signal (`adventure_director.decide_with_call`), `choose`
  is passed `model_call_spent=True` and uses D2's value with no call (`docs/AI_COST_CONTROLS.md`
  section 3). Nothing serves a v2 decision yet; AI-08 is the first consumer.
  Tests: `lai/apps/ai/tests/test_director_model_choice.py`.

### 3.4 Decision version 3: route variants (LAI-AI-06 slice D4, owner decision OD-30)

- **Shape:** a v2 decision plus `routeVariant`: `{questId, objectiveId}` or null, always null
  when `DISABLED`. Validators: `game/src/contracts/adventureDirectorV3.ts` (source of truth) and
  `lai/apps/ai/adventure/contracts_v3.py`, against `tests/contracts/adventure-director-v3.json`.
  Each runs the v2 validator on the v2 subset, and v1 and v2 refuse every v3 decision.
- **Meaning:** an optional objective of the child's current quest stage that a host may offer.
  **A route variant never moves the child**: no navigation, no teleport, no opening a
  destination. It carries no words, destination, reward, unlock or progress; the quest engine
  alone decides completion.
- **Where it comes from:** `lai/apps/game_sessions/route_variants.py`. An objective is eligible
  only when all of these hold:
  - it is optional, not yet complete, and of a kind the server can prove;
  - it is in the current stage of the child's active quest, and that quest is active and for the
    child's band;
  - every Place it names is open by `destination_access`; a hidden Place is treated like a locked
    one, so it is never revealed;
  - any adventure it names is active and for the child's band, and has an open Place (an
    adventure with no Place is skipped, fail closed).

  The choice is deterministic: at `STEADY` (or with no pacing suggestion), the first eligible
  objective in authored order; at `GENTLER` and `SUPPORT_IN_PLACE`, none. There is no model
  choice in this slice.
- **Feature flag:** `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED`, default False (section 5). Off,
  nothing is read. Nothing serves a v3 decision yet; AI-08 is the first consumer.

## 4. How a decision is made

`decide` (`lai/apps/ai/services/adventure_director.py:114`), in order:

1. **Flags.** `flags.engine_enabled_for(realmId)`. Off, or a realm not on the allowlist, gives
   `source: "DISABLED"` and no component. There is no model call and no audit row.
2. **Eligibility.** `components.eligible` (`components.py:203`) keeps components whose realm,
   adventure (or none), area (or none), trigger and age band all match. They are ordered by
   weight, highest first, then by id. At most 8 go forward (`MAX_CANDIDATES`,
   `adventure_director.py:45`).
3. **Default.** `default_component` takes the first of that order. With nothing eligible, the
   result is `source: "FALLBACK"` with no component, and the host keeps its own authored line.
4. **Model choice.** This happens only when there is more than one candidate **and**
   `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` is on.
   - `build_spec` (`:58`) makes a `TurnSpec` for the one shared pipeline, `run_turn`
     (`lai/apps/ai/services/pipeline.py:135`).
   - The model sees only the age band, the realm id, the signal type, and each candidate's id,
     kind and mood tag. `untrusted_context` is empty.
   - `validate_choice` requires the returned id to be eligible.
   - Every pipeline failure path returns the default.
5. **Check.** `_checked` (`:95`) re-validates the decision against v1. If it fails, the default
   is used, and failing that, an empty FALLBACK decision.

`spokenText` sent through the pipeline is the authored lines joined (`turn_for`, `:48`), so the
pipeline's output policy also guards authored copy.

## 5. Flags and global controls

`lai/apps/ai/adventure/flags.py` reads three settings with defaults:

| Setting | Default | Effect |
|---|---|---|
| `LAI_AI_ADVENTURE_ENGINE_ENABLED` | False | The engine answers at all |
| `LAI_AI_ADVENTURE_ENGINE_REALMS` | empty | Realm allowlist, as a list or a comma-separated string |
| `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` | False | A model may choose; off means fully deterministic, with no model call and no cost |
| `LAI_AI_ADVENTURE_PACING_ENABLED` | False | The v2 pacing rule runs (#365, OD-11); off returns nothing and reads nothing |
| `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` | False | A v3 route variant may be named (LAI-AI-06 D4, OD-30); off returns nothing and reads nothing |

All five are declared in `config/settings/base.py` with the defaults above: the first three since
LAI-AI-20 (#304, merged `eddd99f2`), the pacing flag with #365 and the route-variants flag with
LAI-AI-06 slice D4. Each is read from the environment
variable of the same name.

Inside a model call, every global control applies unchanged, and each yields the default:

- the parent's `ChildProfile.ai_enabled`;
- `LAI_AI_PROVIDER=disabled`;
- the `AIServiceControl` kill switch;
- the circuit breaker, usage limits and token budgets;
- the Guardrail and output policy.

## 6. Components and storage

- **Catalog.** `lai/apps/ai/adventure/components.json` is the seed and, until a reviewed revision
  model exists, the only source. The client keeps no catalog.
- **What is served.** `catalog()` serves only entries that pass `component_problems`
  (`components.py:104`), which also checks copy (section 6.1).
- **Body keys:** `id`, `kind`, `realmId`, `adventureId`, `areaId`, `triggers`, `bands`, `weight`
  (1 to 10), `npcId`, `cue`, `tag` (`calm`, `curious`, `warm`, `playful` or `brave`), and
  `lines` per band.
- **Which kind may answer which moment** (`KIND_TRIGGERS`, `components.py:49`):
  - `NARRATION`: `area.entered`, `quest.step.started`;
  - `AMBIENT_CUE`: `area.entered`;
  - `HINT_OFFER`: `help.requested`, `challenge.retried`;
  - `ENCOURAGEMENT`: `challenge.retried`, `quest.step.completed`.
- **Seed on `main`:** 7 components for `treasure-rush` and 1 for `firepeak`.
- **Future:** a Django Admin revision workflow (the castle's ADR-065 pattern) would call the same
  validator on save and on publish.

### 6.1 Copy rules

Authored lines must meet at least the bar a model's line must:

- the AI output rules;
- no URLs and no requests for personal information;
- no boundary violations;
- no mastery or reward claims;
- no pressure language: "come back", "streak", "hurry", "reward", "unlock" and the like
  (`_PRESSURE`, `components.py:74`);
- no em dashes.

## 7. What it writes

Only what `run_turn` writes, and only when a model was asked:

- one metadata-only `AIInteractionAudit` row (route `generateAdventureDirector`, input category
  `ADVENTURE_DIRECTOR`);
- a safety event when one applies;
- usage counters.

It never writes progress, scores, rewards, unlocks, mastery, quest state, world changes or
physics.

## 8. Tests

| Area | Path |
|---|---|
| Contract (Python, shared vectors) | `lai/apps/ai/tests/test_adventure_contracts.py` |
| Contract (TypeScript) | `game/src/contracts/adventureDirector.test.ts` |
| Catalog validation and eligibility | `lai/apps/ai/tests/test_adventure_components.py` |
| Route: auth, tenancy, flags, fallbacks, model choice | `lai/apps/game_sessions/tests/test_adventure_director_api.py` |
| Provider outage (integration, LAI-AI-24, draft #349) | `lai/apps/game_sessions/tests/test_ai_outage_integration.py` |

## 9. Related

- `docs/ai/AI_RUNTIME_AUDIT.md`: gap plan and section 6, "What LAI-AI-02 builds on".
- `docs/engineering/ai-director-readiness.md` (draft #348): the AI-06 slices that extend this
  engine.
- `docs/ai/ADAPTIVE_SELECTORS.md` (draft #309): D-AI-2.
