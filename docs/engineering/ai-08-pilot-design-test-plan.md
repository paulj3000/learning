# AI-08 Treasure Rush AI pilot: design and test plan

- **Status:** Planning document, not a decision. Draft for review; not owner accepted.
- **Last reviewed:** 2026-12-14, traced against `main` `4fa1fcf0`; revised for LAI-09's #468 review (null v3 fields, the session seed, spots proved on both sides).
- Agent: LAI-10. Card: LAI-AI-08 (`wdpMbxTK`). Reviewer: LAI-09.
- **Authority:** owner decision OD-36 (recorded at `d6acb6b7` on `claude/happy-hopper-nfj7c3`):
  LAI-10 may write this plan as documentation only. **OD-5 stands: no AI-08 pilot code** until its
  blockers are cleared (T295 and Crocodile Creek acceptance, AI-17 close-out, AI-18 sign-off,
  AI-07 acceptance) or the owner lifts OD-5. Nothing in this plan starts work.
- Builds on the AI-06 and AI-07 plan ([ai-06-07-design-test-plan.md](ai-06-07-design-test-plan.md)),
  whose fixed rules (section 1) apply here unchanged, and on the AI-08 gate items in
  [ai-engine-completion-evidence.md](ai-engine-completion-evidence.md) section 0.2.

## 1. Scope from the card

The card's scope and acceptance are unchanged (OD-5: no scope reduction):

1. Adaptive math in platforming.
2. Variable approved treasure locations.
3. Contextual Pip hints.
4. Alternate routes.
5. Distinct learning profiles and replay variations, verified.
6. No blocking overlays, and Pip does not follow the child.
7. Provider failure and child isolation tested (owner direction, ENG-V1-00).
8. Owner acceptance of the Crocodile Creek integrated gameplay candidate before any AI pilot
   rollout.

Out of scope: any new model route, a second AI service or catalog, a model naming a location,
coordinate, reward or unlock, open chat, and turning any flag on (an owner decision).

## 2. What `main` already has (traced at `4fa1fcf0`)

| Need | On `main` | Gap for the pilot |
|---|---|---|
| Realm and regions | Director realm id `treasure-rush` (`apps/ai/adventure/components.json`, 7 components: 2 narration, 1 ambient cue, 2 hint offers, 2 encouragements). Regions `treasure-rush-cove` (`regions/treasure_rush_seed.py`) and `crocodile-creek` (`regions/crocodile_creek_layout.py`) | None for ids |
| Adaptive questions at chests (AI-04) | `ChestChallengeView` → `game_sessions/play.py` `issue_chest_challenge` → `question_studio/selection.py` `pick_bank_challenge` (`adaptive.skill_statuses`, `target_for`, `choose`), hints from `selection.bank_hints`. Called by `region-play/useRegionPlay.ts`. With no pool, the chest serves its authored `ChallengeSpec` | No published `QuestionPool` for the cove or the creek was found, so chests serve authored challenges today |
| Pip hints (AI-05) | `npcs/views_ai.py` `InteractionHintView` (asks `HINT`, `NEXT_STEP`, `ABOUT_HERE`), reached from `RegionPlayCompanion.tsx` through `useNpcSceneHost` | None; Pip already stays put |
| Director | `adventure_director.decide_with_call` (component choice), `director_pacing.choose(..., model_call_spent)` (required, #461), `game_sessions/route_variants.py` `route_variant` (contract v3, OD-30) | **No production composer.** `AdventureDirectorView` (`POST children/<id>/adventure/director/`) calls `decide()` and serves v1 only. Nothing serves v2 or v3 |
| Director client | `react/src/features/director/adventureEngine.ts` `sendAdventureSignal`, `requestAdventureDecision` (v1) | No non-test caller; no region-play code imports `features/director` |
| Flags | `LAI_AI_ADVENTURE_ENGINE_ENABLED`, `_ENGINE_REALMS` (empty), `_ENGINE_MODEL_CHOICE`, `_PACING_ENABLED`, `_ROUTE_VARIANTS_ENABLED`, all off | `treasure-rush` is not allowlisted (owner decision) |
| Evidence and mastery | `submit_chest_answer` → `education/services.record_attempt_evidence`; `education/mastery.py`; `pacing.pacing_inputs` reads `SkillEvidence`, gated by `learning_profile.adaptive_enabled` | None |
| Treasure locations | Fixed `SPOTS` in `regions/treasure_cove_layout.py` (`LAYOUT_VERSION = 12`); creek `CHEST_SPOT` in `crocodile_creek_layout.py` | **No set of approved alternative locations exists** (section 3.4) |
| Isolation and outage tests | Cross-family 404 on the director (`test_adventure_director_api.py`), chest and play (`test_play_api.py`, `test_chest_play.py`), NPC hint (`test_ai_hint_api.py`); `test_ai_outage_integration.py::test_treasure_rush_is_fully_playable_with_the_provider_down`; `npcs/tests/test_ai_outage_npc.py` | Must be extended to every new path |

## 3. Design

### 3.1 Rules every slice keeps

These are section 1 of the AI-06 and AI-07 plan (server authority, closed choice, deterministic
fallback, reproducible, no time pressure, one backbone, flags off), plus the AI-08 gate items:

- **G1. At most one model call per signal** (evidence record §0.2, item 1;
  `docs/AI_COST_CONTROLS.md` section 3). Per signal, the composer makes the component-choice call
  or the pacing-choice call, never both. Caps and budgets need no change.
- **G2. The flag is passed, never defaulted** (item 2, #461). The composer passes
  `decide_with_call`'s `called` to `director_pacing.choose(model_call_spent=...)`; the argument
  has no default, so forgetting it raises.
- **G3. Flags off** (item 3). Engine, realm allowlist, model choice, pacing (OD-11) and route
  variants (OD-30) stay off. Turning any of them on for the pilot is the owner's.
- **G4. A model never names a place.** Locations, routes, quests and rewards are chosen by code
  from server-approved sets; a model may only pick an id from a closed set code built.
- **G5. Nothing blocks play.** A director suggestion is shown in a non-modal surface (Pip's line,
  a HUD cue), never an overlay that stops input, and play goes on with no answer to it.

### 3.2 P1: the director composer (server)

One server function and one view, the only new AI path. With every flag off it returns exactly
what `decide()` returns today.

- `compose(child, signal) -> decision v3`:
  1. `decision, called = adventure_director.decide_with_call(child, signal)`;
  2. `pace = director_pacing.choose(child, signal, skill_id=..., eligible_components=...,
     model_call_spent=called)` (G1, G2);
  3. `variant = route_variants.route_variant(child, realm_id=..., quest_id=...,
     pacing=pace.pacing if pace else None)`;
  4. assemble v3 (`contracts_v3`) and validate it with `validate_decision_v3`. On any failure,
     fall back to the v1 decision with `pacing`, `hintOffer` and `routeVariant` **present and
     null**. The v2 and v3 validators require those keys (`_strict_keys` gives "is required"),
     and a `DISABLED` decision carries them as null anyway (LAI-09 on #468).
- **View:** a new path, `POST children/<id>/adventure/director/v3/`, on `ChildScopedAPIView`
  (cross-family is 404). The v1 path and its clients are unchanged. A new path is preferred to
  negotiating on one URL, so that a v1 client can never receive v3 fields.
- **Audit and cost:** each `run_turn` writes its one `AIInteractionAudit` row; no new audit,
  route or budget.

### 3.3 P2: adaptive math at chests

The AI-04 path already serves an adaptive bank question at a chest, with hints that never give the
answer away and an authored fallback. The pilot adds **content, not code**:

- a published `QuestionPool` for the cove's and the creek's math skills, authored in Question
  Studio and published by an administrator (ADR-055, ADR-047). Until it exists, chests serve their
  authored `ChallengeSpec`, as today;
- "in platforming" means the chests and puzzle stations along the platforming route. The jump
  controller is unchanged, and each such chest keeps its accessible non-jump route (CLAUDE.md,
  jumping standard). Physics and timing never depend on an answer.

Open for the owner: question C in section 6.

### 3.4 P3: variable approved treasure locations

No approved-location set exists, and spatial layouts are not Django-administered until LAI-0805's
ADR (CLAUDE.md section 20): the cove's layout stays in `treasure_cove_layout.py`, and the creek's
in `crocodile_creek_layout.py`. The design that fits both rules:

- **Authored alternatives in the layout manifest.** Per chest, a short list of alternative spots
  written beside `SPOTS`, each proven by a layout test to be in bounds, reachable on the non-jump
  route, clear of other objects, and on the same stage. A bump of `LAYOUT_VERSION`.
- **Chosen by code from a seed.** The spot is a deterministic function of a session seed and
  the chest id, so a replay varies and the same seed reproduces it. No model is involved (G4),
  and the choice never depends on ability, so a child who needs support is never sent further.
- **The seed must be added; there is none today** (traced at `4fa1fcf0`). `AdventureSession`
  has no seed field. The only seed is `ChallengeAttempt.seed`, chosen by the server per chest
  challenge (`game_sessions/play.py` `issue_chest_challenge`, "never by the client"). P3 adds a
  server-chosen session seed: written once when the region session starts, never accepted from
  the client, never reshuffled on resume. It is an additive migration, so it needs review like
  any schema change.
- **Proved on both sides.** The server writes the layout into the region's `scene.layout`
  (`regions/treasure_rush_seed.py` `upgrade_cove_layout`, from `treasure_cove_layout.py`), and
  the client reads that (`region-play/regionLayout.ts`). The JSON snapshot
  `treasure_cove_layout.json` is what client tests and fixtures use. Each alternative spot is
  proved against the seeded server rows (the `TreasureChest` placements `treasure_rush_seed.py`
  writes) and against the client's parsed layout, so the two cannot disagree. The creek is the
  same, through `crocodile_creek_seed.py` and `crocodile_creek_layout.py`.
- **Off by flag.** With the flag off, every chest is at its current spot.

This needs owner question A (section 6) before any design detail is fixed, because it changes a
shipped layout.

### 3.5 P4: contextual Pip hints

Already on `main`. The pilot connects the director to it:

- when the composer's decision offers a `HINT_OFFER` component (`tr-help-pip-look-closer`,
  `tr-help-companion-breathe`), the host shows Pip's offer as a line and a button. Accepting calls
  the existing `InteractionHintView` with the matching ask;
- Pip stays at its placement. The host never moves Pip toward the child (card: no following Pip);
- with AI off, a failure or a declined offer, the authored line is shown, or nothing is.

### 3.6 P5: alternate routes

D4 route variants (OD-30) are the alternate routes: an optional objective of the current stage
that the server proves open and finishable. The host offers it as a suggestion (G5). At `GENTLER`
or `SUPPORT_IN_PLACE` none is offered, so a child who needs support gets no detour. The quest
engine alone decides completion.

### 3.7 P6: the region-play host (client)

- `features/director/adventureEngine.ts` gains a v3 request to the new path. `region-play` sends a
  signal at the existing moments (arrival, step done, retry, help) and renders the decision
  through existing surfaces only: Pip's line, the HUD cue, the objective guide. No new modal.
- The engine package (`game/`) is unchanged: it emits events and never calls the director
  (CLAUDE.md section 19).
- A request failure or timeout shows nothing new. Play never waits on the director.

### 3.8 Learning profiles and replay variations

- **Profiles.** Two seeded test children of the same band: one with strong evidence on the cove's
  math skill, one with weak evidence. Expected: different bank question targets (AI-04), different
  pacing (D2), and a route variant for the strong profile only.
- **Replays.** Two sessions of one child with different seeds: different treasure spots (P3) and
  candidate order; the same seed reproduces everything.

## 4. Test plan (T8)

All by path, against local PostgreSQL and the fake provider. Browser QA is at merge readiness, by
the owner (CLAUDE.md testing rules).

| Id | Test | Proves |
|---|---|---|
| T8-1 | With every flag off, for a matrix of signals: `compose`'s v1 fields equal `decide()`, its `pacing`, `hintOffer` and `routeVariant` are null, it passes `validate_decision_v3`, and the v1 view is byte-identical | Flags off changes nothing (G3) |
| T8-2 | `run_turn` counted over flags × candidates × evidence × first-call outcome: at most one per signal (the #461 matrix, through `compose`) | G1 |
| T8-3 | A composer that omits `model_call_spent` fails (signature test kept) | G2 |
| T8-4 | Every failure (kill switch, budget, breaker open, timeout, malformed output, Guardrail, provider error) gives a valid decision with authored components and play continues | Deterministic fallback |
| T8-5 | Another family's child, another child's session and an unknown child are the same 404 on the v3 path, the chest, the NPC hint and the location seed | Child isolation |
| T8-6 | The model request carries no child id, nickname, free text or history; the privacy review runs | Privacy |
| T8-7 | A model reply naming a component, variant or spot outside the closed set is refused and the default is used | G4 |
| T8-8 | Two profiles differ in question target, pacing and variant offer as in section 3.8 | Distinct profiles |
| T8-9 | Two seeds give different spots, each passing the layout proof; the same seed reproduces them | Replay variation |
| T8-10 | Layout proof for every alternative spot, on the seeded server rows (`treasure_rush_seed.py`, `crocodile_creek_seed.py`) and on the client's parsed layout (`regionLayout.ts`, from the snapshot): in bounds, reachable on the non-jump route, no overlap, same stage, and both sides agree | Accessible route |
| T8-10a | The session seed is chosen by the server, a client-posted seed is ignored, and resuming a session keeps it | Seed integrity |
| T8-11 | `GENTLER` and `SUPPORT_IN_PLACE` never offer a variant or a further spot | No detour for support |
| T8-12 | No decision field is a duration, countdown or stop; the host test shows no modal and no input lock | No time pressure, G5 |
| T8-13 | Pip's placement is unchanged after any decision or hint | No following Pip |
| T8-14 | `test_treasure_rush_is_fully_playable_with_the_provider_down` extended to the v3 path and the chest | Provider failure |
| T8-15 | Vitest: the host renders a decision in existing surfaces, ignores a failed request, and never blocks input | Client behaviour |
| T8-16 | Owner browser QA, AI on and off, both profiles, cove and creek, touch and gamepad | Owner, merge readiness |

## 5. Gates before any code (OD-5)

| Blocker | State on 2026-12-14 | Who clears it |
|---|---|---|
| LAI-CORE-T295 and Crocodile Creek acceptance (`qavcPzwT`) | Owner QA, not accepted | Owner |
| AI-17 close-out (`RWof2XRo`) | Every code item merged; owner steps in `ai-pilot-safety-readiness.md` section 6 | Owner (target 12-18) |
| AI-18 sign-off (`pXCvAn86`) | Owner steps in the same section 6 | Owner (target 12-19) |
| AI-07 acceptance (`jGSNwmiy`) | Merged (#455, #458), not owner accepted | Owner |
| AI-06 | Merged behind flags, not owner accepted; #461 (G2) pending merge | Owner |

When they clear, the slices land in this order, each its own draft PR reviewed by LAI-09: P1
(composer), P6 (host), P4 and P5 (wiring), P2 (content, by an administrator), then P3 only after
the owner's answer to question A.

## 6. Questions for the owner

- **A. Variable treasure locations.** Is an authored list of alternative spots in the layout
  manifest, chosen by session seed and proven reachable, acceptable before LAI-0805's ADR? Or do
  locations wait for that ADR? LAI-09's reading (#468 review): alternatives kept in the code
  layouts do not strictly need that ADR, because Django does not administer them. It is still
  the owner's call, and it includes the additive session-seed field (section 3.4).
- **B. Pilot flags.** Which of model choice, pacing and route variants to turn on for the pilot,
  and in which environment. The realm allowlist would be `treasure-rush` only.
- **C. Question pools.** Who authors the cove's and creek's math pools in Question Studio, and
  which skills and bands they cover.
- **D. Creek scope.** Whether the pilot covers the cove only first, or the cove and the creek
  together.

## 7. Not claimed

This plan changes no code, flag, content or gate. It is not owner acceptance of AI-06, AI-07 or
AI-08, and it does not start AI-08.
