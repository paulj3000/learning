# Next-generation engines: audit, shared contract v0 and dependency map

- **Status:** Accepted as contract `nge.v0` (owner decisions N1 to N9 approved 2026-12-16, relayed by
  the manager on NGE-00; N10 approved the same day). The four engines are on `main` (PR #549, merge
  `8a27c1fd`, 2026-12-30, flags off). This page lands on `main` through #532 after review. Sections 8,
  11 and 12 are the historical record of the build and are marked as such; see "State on main" below.
  Contract version `nge.v0`: the four development agents build against it; any change to a section
  marked **contract** needs LAI-14's review and a note on NGE-00.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-16
- **Baseline:** `main` `f0b9f4a5`, the owner QA baseline (owner decision 2026-12-16). Every path,
  import and flag below was read on that commit. Open pull requests are named only as work in
  flight.
- **Directive:** "Next-Generation Engine Development" (owner, 2026-12-16), recorded verbatim at
  `docs/engineering/NGE-00-owner-directive-2026-12-16.md` on branch `claude/happy-hopper-nfj7c3`
  (`b50e1aa0`). Section numbers below (§) are the directive's.
- **Related ADRs:** ADR-012, ADR-033, ADR-047, ADR-053, ADR-082 (Accepted); ADR-083, ADR-084,
  ADR-085 (Proposed); ADR-086 to ADR-090 (Reserved by this page, section 9)
- **Related cards:** NGE-00 (NPrs5uVP); ENG-V1-00 (m0zje5c0); ENG-QA-01 (Z4jzDxOL); EML epic #332
- **Parent page:** [cross-engine-contracts.md](cross-engine-contracts.md) (the four foundational
  engines). This page adds the four new systems and does not repeat that page's rows; it cites
  them by id (GD3, LC1, AI2 and so on).

## State on main (2026-12-30, refreshed by LAI-14 against `main` `e2aa8595`)

Read from `main`, not from this page's earlier text:

- **Engines.** ALE (`apps.education.ale`), WSE (`apps.game_sessions.wse`), EML (`apps.regions.mechanics`)
  and DAD (`apps.quests.dad`) are merged with PR #549 (integration head `975fb560` = `b253b7bd` plus
  `main` `d527a245`). Every function named in section 5 exists under that name. DAD is in
  `apps.quests.dad`, not `apps.ai.adventure`.
- **Flags.** Five are read: `LAI_ALE_ENABLED`, `LAI_WSE_ENABLED`, `LAI_EML_ENABLED`, `LAI_DAD_ENABLED` and
  `LAI_DAD_AI_SELECTION_ENABLED` (DAD's model choice; it also needs ALE adaptive play on for the child). Only `LAI_WSE_ENABLED` is
  defined in `lai/config/settings/base.py`; the others are read with `getattr(settings, NAME, False)`
  and are undefined by default. Their defaults are pinned by a test (#595,
  `test_nge_flag_off_defaults.py`). All are off on `main`.
- **ADR registry.** The rows are on `main`: ADR-086 to 088 are `Proposed`, ADR-089 and 090 are still
  `Reserved` (DAD and this contract have no decision text yet; an owner and registry follow-up).
  #532 therefore no longer changes `DECISIONS.md`.
- **Modes.** M3 (AI provider disabled) cannot be set by the environment alone in tests, because
  `config/settings/test.py` pins the provider to `fake`; use a settings module that sets
  `LAI_AI_PROVIDER = "disabled"`. With it, 65 tests fail in the ALE, DAD and NPC suites: 50 of them
  fail identically before NGE (they assume the fake provider and assert audit rows or `source == "AI"`)
  and 15 are new `test_dad_ai.py` tests that assert the model path ran. None is a production regression.
- **Not done by this page.** Owner QA of the NGE items (section 12.5) and any production enablement of
  a flag remain owner decisions.

## 1. Summary

None of the four systems starts from nothing. Each already has a working core on `main`, and each
has duplicates to consolidate rather than rebuild (§1).

| System | Owner | What is real on `main` | Maturity | Biggest gap |
|---|---|---|---|---|
| ALE | LAI-09 | Server mastery (`education/mastery.py`), evidence, decay, parent profile, three recommenders | Core real; no single interface | Five separate status mappings over `SkillProgress`; no ALE port; no repeated-mistake signal |
| WSE | LAI-10 | World changes, place state, attempt lifecycle (ADR-085), safe spawn, checkpoint saver | Core real; split storage | Two checkpoint stores; the attempt checkpoint never reaches spawn (G1); published regions save no checkpoint (G2) |
| EML | LAI-11 | `PuzzleRules` registry with 10 server-graded kinds and descriptors (ADR-082, EML-02) | Registry real; one of three graders | Three graders for one concept; no registration interface; no outcome record |
| DAD | LAI-12 | Director v1 served (flag off); v2 pacing and v3 route variants built but not called; AI-07 plan validator | Contracts real; runtime mostly unwired | Plan validator gaps (unsolvable plans, keys, assets, difficulty, reachability) |

The self-audits of all four owners are merged into section 3: LAI-09 (ALE), LAI-10 (WSE, corrections
W1 to W7 from `docs/status/2026-12-16-nge-wse-world-state-engine.md` on #538), LAI-11 (EML) and
LAI-12 (DAD).

## 2. Owner decisions that bind this work

| Decision | Effect on the four systems |
|---|---|
| Owner QA baseline `f0b9f4a5` (2026-12-16) | Every NGE branch starts from it and stays isolated from it |
| Jumping is a standardized capability, not mandatory (2026-12-16; PR #529) | EML supports jump-based and non-jump alternatives; an educational objective is never gated on movement skill; all jumping goes through the Game Engine; DAD refuses a plan whose objective is reachable only by a jump |
| D-AI-2: both adaptive selectors stay for the initial release | ALE wraps them; it does not replace or refactor `react/src/features/adaptive/selection.ts` or `education/director.py` before release |
| #497: the Learning Journey is informational only | No cross-band lock and no change to mastery rules |
| #498: Home priority Continue, Featured, Return, Start | DAD does not reorder the dashboard |
| ADR-053: no time limits | No timers, countdowns or time pressure in any system |
| ADR-012: the server grades; client claims never award | EML grades only on the server; the engine never validates answers |
| ADR-033: one Django backbone | No second catalog, progress model or loader |
| ADR-085 (Proposed): one open attempt per child and adventure | WSE's Restart is Start Over or Play Again; permanent progress is never reset |
| G9 stays open | No new child data category without the consent design |
| ENG-V1-00's 2026-12-11 pause on EML expansion | **Superseded** by the 2026-12-16 directive |
| EML Phase 1 plan (epic #332, owner 2026-12-08: "yes to all recommendations in EML-00 section 8 (D1 to D19)"; D11 narrowed the same day) | Approved scope. EML-03 (#343) and EML-04 (#344) are approved, unfinished work on an old base |

## 3. Verified audit by system

Paths are under `lai/apps/` unless they start with `react/` or `game/`.

### 3.1 ALE: Adaptive Learning Engine (§5)

| Area | Existing implementation | Notes |
|---|---|---|
| Mastery authority | `education/mastery.py` (`apply_evidence`, read-time review decay at 21 days, statuses LOCKED to MASTERED with prerequisites, error patterns STALLED, NEEDS_SUPPORT, INCONSISTENT); golden-vector parity with `react/src/features/mastery/` | Server-graded only; the AI reads it and never writes it |
| Evidence | `education/models.py` `SkillEvidence` :112, `SkillProgress` :167; `education/services.py` `record_attempt_evidence`, `record_step_evidence`, `record_puzzle_evidence` | Written by the play orchestrator (section 4.2), not by ALE callers |
| Learning preferences | `LearningPreferences.adaptive_enabled` (`education/models.py:251`, default True) | Honoured by `learning_profile.py`, `ai/services/learner.py:108`, `ai/adventure/pacing.py:196` |
| Profiles and gaps | `education/learning_profile.py` (parent profile, `current_level`); `education/journey.py` (#497); `ai/services/learner.py` (tutor snapshot); React `learning-profile/profile.ts` (a second, client-side level model) | No `LearningProfile` model: profiles are computed |
| Recommenders | `education/director.py` (next learning activity, a port of `react/src/features/director/*`); `react/src/features/adaptive/selection.ts` (variant by domain level 1 to 5); `question_studio/adaptive.py` (chest question pick, EASY, MEDIUM, HARD) | D-AI-2 keeps the first two; `question_studio` is a separate consumer |
| Hints | `adventures/engine.py` `next_hint_level` (per step, deterministic); `ai/adventure/pacing.py` `hintOffer` (flag off) | No per-child starting hint level |
| Parent data | `learning-profile/`, `learning-insights/`, `learning-journey/`, `skill-progress/` routes | By skill, never transcripts; denied to child sessions |
| Score separation | `scoring/*` reads `SkillProgress`; nothing in `education` reads `scoring` | Mastery and game score are already separate in that direction |

**Duplicates.** At least five status or level mappings over the same `SkillProgress` rows:
`ai/services/learner.py` `_level`, `question_studio` `target_for`, `education/director.py`
`resolve_skill_statuses`, `learning_profile.current_level`, `journey.skill_status`. The React
per-domain level has no decay and no prerequisites (`docs/ai/ADAPTIVE_SELECTORS.md` section 4).

**Missing.** One versioned ALE interface (every consumer reads `SkillProgress` itself); a
repeated-mistake signal (`SkillEvidence` has no error tag, and `error_pattern` counts are cumulative);
an understanding signal beyond status; a per-child starting hint level; one deterministic-fallback
contract; an ALE flag.

**Finding A1 (parent control, for the owner).** `adaptive_enabled` is not read by
`question_studio/adaptive.py`, `education/director.py` or `react/src/features/adaptive/selection.ts`
(grep on `f0b9f4a5`: no reference). A parent who turns adaptation off still gets an adaptive chest
question pick and adaptive variant selection. Section 10, decision N3.

### 3.2 WSE: World State and Checkpoint Engine (§6)

LAI-14's reading, corrected by LAI-10's self-audit (W1 to W7 below; #538, verified against the code
by LAI-14).

| Area | Existing implementation | Notes |
|---|---|---|
| Permanent world state | `progression/models.py` `WorldChange` :27, `WorldState` :59 (`last_checkpoint_id` :64), `StoryProgress` :71, `NpcRelationship` :86; `progression/services.py` `record_world_change`, `world_change_keys`; `protected_changes.py`, `client_changes.py` | Per child; S1 in the parent page |
| Attempt lifecycle | `game_sessions/lifecycle.py`, `lifecycle_views.py`; `AdventureSession` lifecycle fields (migration `0011`) | LC1 to LC6; ADR-085; covers `SessionKind.ADVENTURE` only (`lifecycle.py:116-119`) |
| Region sessions | `game_sessions/play.py` `start_or_resume_region_session`; `play_state.py` | GD8. Continue exists in effect: an open visit resumes, and `sessions/{id}/{pause,resume,complete,abandon}/` exist (W2). Missing: Start Over and a checkpoint to continue from |
| Checkpoints | Place: `WorldState.last_checkpoint_id` (`progression/views.py:155`). Attempt: `AdventureSession.checkpoint_id` (`lifecycle.py:344` `save_checkpoint`) | Three readers over two columns (W4): the place's `WorldState.last_checkpoint_id` (one row per child, so the last place saved, not one per place, W1), the attempt's `checkpoint_id`, and a region visit's `checkpoint_id` (the same column on a REGION session). Authored region checkpoints exist (`regions.SpawnPoint`; Treasure Cove has `cove-landing`, W3). CP1 to CP3; G1 to G3 in the parent page |
| Open destinations | `game_sessions/destination_access.py` (NAV-ENGINE-02a) | The one server rule for what is open (W5); WSE `unlocks` reuses it |
| Quests | `quests/models.py` `QuestProgress` :21 | Read by WSE consumers and DAD |
| Client | `react/src/features/adventures/lifecycle/` (entry gate), `react/src/features/discovery/checkpoints.ts`; `game/src/navigation/arrival.ts`; `game/src/services/saveRestore.ts` (fake only) | LC3, LC4, NV8, S2 |
| Never-erases guarantee | Tests from #505 and #507 (QA-STAB-01) | Start Over and Play Again never reset world changes or mastery |

**Directive §6 mapping.** Never started: Start. In progress: Continue, Restart (= Start Over) and Go
Back. Completed: Restart (= Play Again) and Go Back. Go Back changes nothing. Both restarts keep
permanent world changes, mastery and achievements (ADR-085). The child-facing labels are a copy
decision (section 10, N8).

**Missing.** One WSE read interface over the three checkpoint readers; Start Over for region
sessions; a place checkpoint for published regions (G2: needs **no migration**, because a visit
stores its own authored checkpoint in `AdventureSession.checkpoint_id` from migration 0011, and
writing `WorldState.last_checkpoint_id` instead would overwrite the island's place checkpoint, W3 and
W6); versioned state schemas (none today: the entry contract is v1, but `WorldState` and
`WorldChange` have no schema version). G19 is fixed separately (#537, merged as `5f871cec`, W7). Regression scenarios from §6: Welcome Harbor bridge state, Firepeak progression (NV4,
`FIREPEAK_VOLCANO_AWAKENED`).

### 3.3 EML: Educational Mechanics Library (§7)

| Area | Existing implementation | Notes |
|---|---|---|
| Registry | `regions/puzzles.py` `PuzzleRules` :702, `RULES` ~:755, `describe` :900, `describe_all` :927; `regions/models.py` `PuzzleKind` :554 (10 kinds), `AreaPuzzle` :570 | ADR-082 Accepted (OD-31): EML is this registry |
| Descriptor | EML-02 (#342, merged): `docs/eml/mechanic-descriptor.md`, `descriptorVersion` 1.0.0 | Read by authoring and by `quests/plan_validator.py:502` |
| Graders | 10 kinds graded on the server; `SORT_ITEMS`, `SHARE_ITEMS`, `NAVIGATE_ROUTE` have no client and no seeded content (#112) | 7 of 10 kinds record skill evidence (`EVIDENCE_KINDS`) |
| Attempts | `game_sessions/models.py` `PuzzleAttempt` :564; solve route GD3 | The attempt record lives in `game_sessions` |
| Client | `react/src/features/region-play/areaPuzzles.ts`, `areaPuzzleUi.ts`; `AreaPuzzleLayer.tsx` | |
| Events | `game/src/contracts/gameplayEvents.ts` (`lai.gameplay-event` v1: `puzzle.completed`, `learning.answer.submitted`) | No `mechanic.*` events (ADR-083 Proposed) |

**Duplicates: three graders for educational mechanics.** `regions/puzzles.py` `PuzzleRules`;
`adventures/engine.py` `validate_step_answer` (step kinds number-input, choice, ordering, matching,
short-response, creative-choice; Moonlight Bridge runs here); `education/challenges.py`
`grade_answer` (`MathChallenge`, fed by the Question Studio). `ORDER_SEQUENCE` overlaps the step
kind "ordering", and `CHOOSE_ANSWER` overlaps "choice" and the chest choice.

**Missing.** A flag; a documented registration interface (adding a kind means editing `RULES`); a
client registry; a typed outcome record; enforcement of `secretFields`; populated `assetSlots`;
counting and matching as registered kinds (they exist only as step kinds); the §7 definition fields
(subject, objective, difficulty levels, required assets and interactions, completion, hint and
accessibility, outcome reporting). In flight: draft #530 (`regions/mechanics.py`, ids
`<family>:<kind>`, `MechanicOutcome`), which implements section 5.3.

### 3.4 DAD: Dynamic Adventure Director (§8)

| Area | Existing implementation | Notes |
|---|---|---|
| Director v1 | `ai/services/adventure_director.py` `decide`; route `adventure/director/` (`game_sessions/adventure_ai_views.py:39`) | AI2; flag `LAI_AI_ADVENTURE_ENGINE_ENABLED` off; on the child-session allowlist (#506) |
| Director v2 (pacing) and v3 (route variants) | `ai/adventure/contracts_v2.py`, `contracts_v3.py`, `pacing.py`, `services/director_pacing.py`, `game_sessions/route_variants.py`; TypeScript `game/src/contracts/adventureDirectorV2.ts`, `V3.ts`; vectors `tests/contracts/adventure-director-v{1,2,3}.json` | Built, flags off (OD-11, OD-30), **no non-test caller** (AI7, AI10) |
| Client | `react/src/features/director/adventureEngine.ts` `sendAdventureSignal` | No non-test caller (AI3) |
| Deterministic ranking | `react/src/features/director/{select,needs,reachability,explain}.ts`; its Django port `education/director.py` | Ranks, never gates; not AI |
| Quest plans (AI-07) | `quests/assembly.py`, `quests/plan_validator.py` (Q1, 11 closed codes) | Assembles DRAFT quest revisions that staff publish; never writes progress |
| Castle director | `ai/services/castle_director.py`; route `castle/director/` | |

**Missing (Q1 gaps, LAI-12).** (1) Unsolvable plans: Q1 checks only that some reachable stage is
final, so a reachable stage that cannot reach a final stage passes and leaves the child stuck.
(2) `WORLD_CHANGE` and `ITEM_OWNED` conditions are not checked against authored keys and items.
(3) No asset check. (4) Age band is checked as membership only, not difficulty. (5) Destinations
are checked as open (`ChildAccess`), not route-reachable (NV2). Plus: the jump-only objective check
(section 2).

### 3.5 Stale or contradicted documents (found during the audit)

| Document | Claim | On `f0b9f4a5` |
|---|---|---|
| `docs/platform/EVENTS_ADAPTIVE_LEARNING_AND_PARENT_APIS.md` | Adaptive learning is the `getNextLearningActivity` Lambda | Django `education/director.py` at `next-learning-activity/`; Amplify retired |
| `docs/eml/mechanic-descriptor.md` | Only the authoring entity check reads the descriptor | `quests/plan_validator.py:502` also reads it |
| `docs/eml/EML-19-engine-audit.md` | Nine kinds are graded | Ten |
| `docs/engineering/ai-director-readiness.md` (G4) | The signal vocabulary has no pacing | v2 and v3 exist, unwired |
| `docs/ai/ADAPTIVE_SELECTORS.md` :30 | AI-04 "(not on main)" | Merged (the same page's refresh note says so) |
| Status files for LAI-ADV-LIFECYCLE-01a, 01b and QA-STAB lifecycle-never-erases | "Not merged" or "pending" | Merged in #490, #489 and #505 |

Each owner corrects the documents of their own system in their Phase 2 branch.

## 4. Architecture and dependency direction (contract)

### 4.1 Layers

```text
L3  DAD  (orchestrates; reads every lower layer through its v0 port)
L2  ALE  (reads EML descriptors and WSE read port; writes only evidence through existing services)
L1  EML  WSE  (independent of each other and of every NGE system above them)
L0  Game, Navigation, Asset, AI engines; Django backbone (users, catalog, scoring, quests)
```

Plus one existing composer that is not a new system: the **play orchestrator**
(`game_sessions/play.py`, `game_sessions/services.py`, the GD3 routes). It already calls the EML
grader, records ALE evidence and writes WSE world changes in one authorized request. It stays the
single write path for gameplay.

Rules:

1. An edge only points down: a system imports only the v0 ports (section 5) of the layers below it,
   never their internals. EML and WSE do not import each other.
2. No NGE system imports DAD. ALE never calls DAD; EML never calls ALE.
3. DAD writes nothing directly. It returns plans and selections; mutations go through existing
   authorized routes and services (GD3, LC2, quest assembly drafts), with tenancy and child scoping
   (DJ2).
4. The Game Engine never validates answers or awards progress (CLAUDE.md section 19; AI8). EML's
   client side presents mechanics and emits claims; the server grades.
5. **Vocabulary modules** are the one exception to rule 1. A module that holds only constants and
   pure functions and imports nothing from the project (for example `apps.education.ale_levels`,
   ALE's single status table, and the neutral `Correctness` module of decision N6) may be imported
   from any layer. It must stay import-free; a test pins that.
6. The AI Engine is reached only through its public surface (`run_turn` and the entry points in the
   parent page, section 4). No NGE system adds a provider integration (§5).

### 4.2 Corrections to the manager's proposed direction

| Proposal | Verified on `f0b9f4a5` | Contract |
|---|---|---|
| WSE depends on none of the other three | `lifecycle.py` and `progression/*` import none of them. But `game_sessions/models.py:25-26` imports `education.challenges`, and `game_sessions/play.py` imports EML and ALE: that is the play orchestrator, not WSE | WSE's port lives in modules with no NGE imports. The orchestrator is a separate composer |
| ALE depends on none of the other three | `education/services.py:170` reads EML (`EVIDENCE_KINDS`, lazily); `education/journey.py:36-38` reads WSE (`AdventureSession`, `world_change_keys`, `QuestProgress`) | ALE may read EML and WSE through their ports (downward). It never imports DAD |
| EML emits outcome events and does not call ALE | `regions/puzzles.py` imports no NGE system; EML is a sink today | Confirmed. EML builds the outcome record (5.3) in the orchestrator's slots and delivers it after commit to in-process subscribers (`mechanics.subscribe`); ALE subscribes. EML never imports ALE |
| DAD reads ALE, WSE and the EML registry and writes only through existing endpoints | `education/director.py` and `ai/adventure/pacing.py` read `education` models directly | Confirmed, through the ports. `education/director.py` is classified as **ALE** (a recommender, §5 "adaptive challenge recommendations"), so DAD consumes it and does not copy it |

### 4.3 Existing cycles (debt, no new edges)

| # | Cycle | Where | Plan |
|---|---|---|---|
| C1 | `education` and `game_sessions` import each other's models | `education/models.py:21` imports `game_sessions.models.Correctness`; `game_sessions/models.py:25-26` imports `education.challenges` | Move the `Correctness` evidence vocabulary to a neutral ALE-owned module (no schema change). Coordinated change, LAI-09 with LAI-10; not required for Phase 2 |
| C2 | ALE and WSE services | `education/services.py:15` and `game_sessions/services.py:33` | Resolves with C1 and the orchestrator rule (4.1) |
| C3 | DAD code inside the WSE app | `game_sessions/adventure_ai_views.py`, `route_variants.py` | Co-location only. New DAD code goes in `apps.ai.adventure` or `apps.quests`, never in `game_sessions` |

A new import that adds an edge against section 4.1 fails review. A structural test that enforces it
is Phase 3 work (LAI-14).

## 5. Versioned public interfaces v0 (contract)

Every port is an in-process Python module: the four systems are Django code in one process (ADR-033),
so no new HTTP endpoint is needed for one system to call another. New child-facing routes are added
only where a client needs them, through `ChildScopedAPIView` (DJ2), and are listed in the parent page.

Common rules for every port:

- Each response carries `contract` (for example `"ale.v0"`) and `source`: `"ENGINE"` when the system
  answered, `"FALLBACK"` when its flag is off, the parent's setting is off or it failed.
- Inputs take a `ChildProfile` the caller already scoped (DJ2). Outputs carry codes and ids, never a
  child's name, free text, audio or answers.
- Read ports never write. Fallback is deterministic and authored in code.
- A breaking change is a new major version; additive fields are a minor change and need no consumer
  change.

### 5.1 ALE: `apps.education.ale` (contract `ale.v0`, owner LAI-09)

| Function | Returns |
|---|---|
| `learner_state(child) -> LearnerState` | Per skill code: `status` (after decay), `errorPattern`, `recentSupport`, `repeatedMistake` (bool), `understanding` (`EMERGING`, `DEVELOPING`, `SECURE`); `gaps` (skill codes); `adaptiveEnabled` |
| `recommend(child, request) -> Recommendation` | `request`: candidate objective codes and EML mechanic ids. Returns `objective` (a skill code), `difficulty` (`EASY`, `MEDIUM`, `HARD`, through the existing `target_for`), `startingHintLevel` (`0` or `1` in v0, below), `reasons` (codes) |
| `adaptive_enabled(child) -> True \| False \| None` (v0 minor addition, #531 `067a52a1`) | Equals `learner_state(child)["adaptiveEnabled"]` but reads only the gate (the flag and the parent's switch, at most one query, no evidence). None: ALE cannot say. Callers treat only True as on. `FakeAle` has it; the vectors are unchanged |

**Additive fields (v0.1, LAI-09, #531).** Per skill, `curriculum` (`bands`, `realms`, `inBand`: where
active authored adventures practise the objective, content only) and `progression` (`ready`, false
while `LOCKED`; `next`, the objectives in the response that build on this one); top level, `realms`
(read-only progress per realm; `[]` in the fallback). All three are **information only**: no consumer,
DAD included, uses `ready`, `inBand` or `realms` to lock, hide or refuse an adventure, a realm or a
band. Access stays with the existing unlock rules (NV3, NV4), and the Learning Journey stays
informational (#497).

**Evidence writes.** The `ale.v0` port writes nothing. Evidence is written by the play orchestrator,
inside the grading transaction, through `education/services.py` (as on `main`). ALE's outcome
consumer (`education/outcome_evidence.py`, #531, behind `LAI_ALE_ENABLED`) receives each
`lai.mechanic-outcome` record after commit and writes, through `services.write_outcome_evidence`,
only a row the attempt is missing; keyed by `attemptRef` under the attempt's row lock, it never
writes a second row. LAI-14 verified this end to end on `integration/nge-phase3` (12.2 row 8).

**Status table.** `apps.education.ale_levels` is ALE's one mapping from mastery status to "known",
need weight, difficulty target, tutor level, milestones and parent order. Mastery, the director,
Question Studio, the AI tutor, the learning profile and scoring read it, with values identical to
`f0b9f4a5` (behaviour unchanged, so it needs no flag). It closes the "five status mappings"
duplication in 3.1.

**Skill vocabulary.** Every skill code in every v0 contract is a catalog `LearningObjective.code`
(`apps.catalog`, loaded from `adventures.json` `learningObjectives`): the value
`SkillProgress.learning_objective_code` stores and the only codes the evidence writers accept
(`education/services.py` skips any other). On `f0b9f4a5` that is 33 codes; `curriculum.json`'s 11
skills are a subset, so a list built only from `curriculum.json` misses codes with real evidence (for
example `sequencing`). Families, domains and subjects are never used as skill codes. A code outside
the catalog is reported (`MECHANICS_UNRESOLVED`), never mapped by guesswork.

**Starting hint level.** `0` means no hint is offered first; `1` means the first hint is offered at
once (after a repeated mistake or a stall). v0 returns only `0` or `1`; `2` and `3` are reserved, so
a child always gets unaided attempts and independent evidence stays possible.

Rules: recommends objectives and difficulty only; never controls navigation, rendering or adventure
execution (§5). With `adaptiveEnabled` false it returns the authored default (`source`
`"FALLBACK"`). Learning evidence never depends on movement skill (the jumping decision). The two
D-AI-2 selectors keep their behaviour; ALE wraps them.

### 5.2 WSE: contract `wse.v0` (owner LAI-10; module chosen by LAI-10, in a module with no NGE imports)

| Function | Returns |
|---|---|
| `world_state(child) -> WorldStateView` | `changeKeys` (set), `placeCheckpoints` (at most one entry from `WorldState`, plus one per open published-region visit, W1), `unlocks` (from `destination_access`, W5) |
| `adventure_state(child, adventure) -> AdventureStateView` | The entry contract v1 shape (LC1: state, open attempt, `mayStartNew`, actions) |
| `checkpoint_for(child, scene, *, decision, adventure) -> CheckpointView` | The checkpoint to resume from, with precedence (the attempt's on Continue, then the place's or region visit's, then the entry, `null`) as `chooseStartCheckpoint` defines (CP3). Served read-only at `scenes/<scene>/checkpoint/`; FALLBACK (today's saved place checkpoint) with the flag off |
| `region_state(child, region_id) -> RegionStateView` (v0 minor addition, agreed 2026-12-17; LAI-10 for DAD) | `regionId`, `chests` (`[{entityId, open, lockReason: null \| PROGRESS \| ITEM \| PUZZLE}]`, from `play.chest_is_open` and `chest_lock`; a REPLAY activity is never open) and `puzzles` (`[{puzzleId, solved, locked}]`, published puzzles in authored order, from `play.puzzle_is_solved` and `puzzle_is_locked`; ids and booleans only, no answers or parameters). Both lists come from the play orchestrator's own rules (#546). Read-only. No answers, challenge parameters or child data. Flag off: FALLBACK with the same values. An unknown region, or one the child may not see, gives an empty list, never an error, so the answer does not reveal that a region exists. Information only: DAD uses it to choose, never to open, unlock or write. Vectors and `FakeWse` change in the same pull request |

Writes stay on the existing routes: `world-changes/`, the entry actions (LC2), `entry/checkpoint/`
(LC6), `world-state/` (S1), plus two region-visit actions on the existing
`sessions/<id>/<action>/` route, served only with `LAI_WSE_ENABLED` on: `checkpoint` (an authored
`SpawnPoint` of that region, G2) and `start-over` (refused with `start_over_not_allowed` when no new
visit may open, G19). Both go through the play orchestrator (`play.py`), the single write path.
With the flag on, two existing bodies gain fields (route additions, not port changes; `FakeWse` and
the vectors are unchanged): the region bootstrap gains `checkpoints` (every authored `SpawnPoint`),
and a region session body gains `checkpointId` and, while open, `actions` (`CONTINUE`, `START_OVER`
only when a new visit may open, `GO_BACK`). Off, both bodies are as on `main`. New state schemas carry a `schemaVersion`; old records read as version 1.
Restart never touches `WorldChange`, `SkillProgress` or awards (ADR-085, §6).

### 5.3 EML: `apps.regions.mechanics` (contract `eml.v0`, owner LAI-11; draft #530)

| Function | Returns |
|---|---|
| `registry() -> list[MechanicDefinition]` | Every registered mechanic |
| `definition(mechanic_id) -> MechanicDefinition` | One definition, or a typed not-found error |
| `register(definition, grader)` | The registration interface (§7): adds a mechanic without editing unrelated engine code; refuses a duplicate id or an invalid definition |
| `check_answer(mechanic_id, config, submission) -> MechanicOutcome` | Server only. `outcome`: `correct`, `incorrect`, `partial`, `not_applicable`. No answer and no child data in the result |

`MechanicDefinition` holds the §7 fields: `mechanicId` (`<family>:<kind>`), `mechanicVersion`
(semver), `ageBands`, `subject`, `objective`, `skillCodes` (curriculum objective codes, 5.1), `difficultyLevels`, `configSchema`,
`requiredAssets`, `requiredInteractions` (each jump interaction names its `nonJumpEquivalent`),
`completion`, `scoring`, `hints`, `accessibility`, `outcomeReporting`. It is a separate object
built from the ADR-082 descriptor (`puzzles.describe`), which stays unchanged at
`descriptorVersion` 1.0.0, so its existing readers (authoring, `quests/plan_validator.py`) are
unaffected.

**Coverage.** Every kind the server already grades is registered (step and chest kinds by decision N10,
approved 2026-12-16), with no new grader: the ten
`PuzzleKind` values, the graded step kinds and the `education.challenges` operations. A kind that
records no skill evidence (`COLLECT_OBJECT`, `OBSERVE_FEATURES`, `RETURN_TO_NPC`) is registered with
empty `skillCodes`. DAD's `validate_plan` refuses a plan that uses a kind missing from the registry.

**Outcome record `lai.mechanic-outcome` v0.** Built by the play orchestrator after the server grades;
handed in process to ALE's evidence services:

```json
{
  "contract": "lai.mechanic-outcome",
  "version": 0,
  "mechanicId": "puzzle:ORDER_SEQUENCE",
  "mechanicVersion": "1.1.0",
  "outcome": "correct",
  "skillCodes": ["math.sequence"],
  "supportLevel": 0,
  "attemptRef": "<server attempt id>",
  "occurredAt": "2026-12-16T12:00:00Z"
}
```

It holds no child id (the attempt is already child-scoped), no answer and no free text. It is a
**server** record, not a client claim: it does not extend `lai.gameplay-event` v1, so it does not
depend on ADR-083's `mechanic.*` client events. The three graders (3.3) are wrapped as registered
mechanics; no new grader, no content migration.

### 5.4 DAD: contract `dad.v0` (owner LAI-12; in `apps.quests.dad`, never `game_sessions`)

| Function | Returns |
|---|---|
| `select_next(child, context) -> Selection` | The next adventure, objective and mechanic, with `source` `"DETERMINISTIC"` or `"AI"` and `reasons` |
| `validate_plan(plan) -> list[PlanFinding]` | Closed finding codes: extends AI-07 Q1 with unsolvable or circular plans, unknown condition keys and items, missing or unapproved assets, difficulty outside the band, unreachable destinations, objective reachable only by a jump |

Rules (§8): the deterministic path is ALE's recommender (`education/director.py`) plus the
registered mechanics; it works with every flag off and with the AI provider disabled. An AI choice is
an id from a server-computed eligible set (the existing D3 pattern); an unknown id falls back. AI
output passes the existing safety controls (AI11). DAD never adds a selector (D-AI-2), never
bypasses an unlock (NV3, NV4), never adds time pressure (ADR-053) and never reorders Home (#498).

### 5.5 Mocks DAD can use (contract)

Each owner publishes, with its port:

| Owner | Fake | Vectors |
|---|---|---|
| LAI-09 | `apps.education.ale_testing.FakeAle` | `tests/contracts/ale-v0.json` |
| LAI-10 | `wse_testing.FakeWse` beside the WSE module | `tests/contracts/wse-v0.json` |
| LAI-11 | `apps.regions.mechanics_testing.FakeRegistry` | `tests/contracts/eml-v0.json` |

A fake implements exactly the v0 functions, is deterministic, and is checked against the same vector
file as the real port, so a fake cannot drift from the real engine. DAD develops against the fakes
until Phase 3 (§8).

## 6. Feature flags and production independence (contract)

| Flag | Default | Owner | Off means |
|---|---|---|---|
| `LAI_ALE_ENABLED` | `False` | LAI-09 | `ale.v0` answers with the authored fallback; no consumer changes behaviour |
| `LAI_WSE_ENABLED` | `False` | LAI-10 | The existing lifecycle, checkpoint and world-change paths run unchanged |
| `LAI_EML_ENABLED` | `False` | LAI-11 | The existing graders and routes run unchanged; no outcome record is built |
| `LAI_DAD_ENABLED` | `False` | LAI-12 | No DAD selection is served; existing director flags (`LAI_AI_ADVENTURE_*`) keep their own meaning |
| `LAI_DAD_AI_SELECTION_ENABLED` | `False` | LAI-12 | DAD never asks a model to choose; it also needs `LAI_DAD_ENABLED` and ALE (added after v0 was written) |

- Read with `getattr(settings, NAME, False)` until each owner adds its one line to a
  "Next-generation engines" block in `lai/config/settings/base.py`. That block is a shared file:
  each owner adds only its own line.
- **Production independence (§16).** With all four flags off, every existing route answers exactly
  as on `f0b9f4a5`. Each system's pull request includes a test that proves it for the routes it
  touches. The production release candidate never needs a flag on. No migration may be required by
  the release path: NGE migrations are additive and nullable, so the release works whether or not
  they ran.
- No React feature flag is added unless a client change needs one; the server decides.

## 7. Migration ownership (contract)

One migration owner per app during NGE work. Before writing a migration, the author records the app
and the next number on NGE-00. Migrations are additive and keep every existing record (§6); a data
migration of child progress needs owner approval.

| App | Latest on `f0b9f4a5` | NGE migration owner | Notes |
|---|---|---|---|
| `education` | `0010_learning_preferences` | LAI-09 | ALE |
| `progression` | `0002_worldchange_world_change_key_set` | LAI-10 | WSE |
| `game_sessions` | `0011_adventure_attempt_lifecycle` | LAI-10 | `PuzzleAttempt` changes (EML) are requested from LAI-10, who sequences them |
| `regions` | `0012_featured_destination` | LAI-11 | Featured, launch points and layouts are not NGE scope |
| `quests` | `0001_initial` | LAI-12 | Plan validation needs no migration (inferred) |
| `ai` | `0008_cost_controls` | AI Engine owner (LAI-09) | DAD code in `ai/adventure` gets no migration without LAI-09 |
| `catalog`, `scoring`, `question_studio`, `users`, `assets` | unchanged | None in Phase 2 | Needs LAI-14 and the app's engine owner |

## 8. Dependency map, priorities and Phase 4 reference adventure

### 8.1 Build order

| Step | Work | Unblocks |
|---|---|---|
| 1 | EML `eml.v0` (registry, definitions with §7 fields, outcome record, fake and vectors); WSE `wse.v0` read port over the existing stores, fake and vectors | ALE, DAD |
| 2 | ALE `ale.v0` (learner state, recommend, fallback, fake and vectors); WSE G1 and G2 (the attempt checkpoint reaches spawn; published regions save a place checkpoint) | DAD, Phase 4 |
| 3 | DAD `dad.v0` against the fakes: Q1 gaps 1 and 2 first (they protect children from stuck plans), then 3 to 5 and the jump check | Phase 3 |
| 4 | Phase 3 integration: real ports replace the fakes behind the flags; LAI-14 adds the layer test (4.1) | Phase 4 |

Each step is independent of the production release (section 6).

### 8.2 Phase 4 reference adventure: Treasure Cove (recommended)

`treasure-rush-cove` is the only region that already joins all four systems:

- **WSE:** launch points `signpost-treasure-cove-{sprout,pathfinder,explorer}` open lifecycle-gated
  step adventures (`regions/treasure_rush_seed.py:141-167`; NV9; LC1 to LC4).
- **EML:** Area puzzles from `treasure_cove_stages` (`CHOOSE_ANSWER`, `ORDER_SEQUENCE`,
  `COLLECT_OBJECT`).
- **ALE:** puzzle evidence (`record_puzzle_evidence`) and the adaptive chest question pick.
- **DAD:** 7 of the 8 director v1 components are for the `treasure-rush` realm
  (`ai/adventure/components.json`).
- It is already featured on Home by default (#498) and is the cross-engine reference of ENG-V1-00
  Wave 3.

Gaps to close for the ten §12 Phase 4 steps: region sessions have no lifecycle (`SessionKind.REGION`)
and save no place checkpoint (G2), so step 10 ("leave, return and continue") needs WSE step 2; the
lifecycle-gated Cove adventures use the step grader, so step 3 needs EML's wrapper of
`validate_step_answer`. Alternatives considered: Crocodile Creek, Firepeak Heart and North Pole have
puzzles and evidence but no lifecycle launch point; the island step adventures (Pirate Builder Bay
and others) have the lifecycle but no Area puzzles.

## 9. ADR numbers

Registry checked on `origin/main` `f0b9f4a5` and every remote branch (`git grep "^## ADR-"`) on
2026-12-16: the highest number in use is ADR-085, and no branch uses 086 or above. This pull request
adds five `Reserved` rows to `docs/DECISIONS.md`:

| ADR | Decision (title to be finalised by its owner) | Owner |
|---|---|---|
| ADR-086 | ALE service boundary (`ale.v0`) and the consolidation of status mappings | LAI-09 |
| ADR-087 | WSE consolidation: one read port over the two checkpoint stores, state schema versions, region-session lifecycle | LAI-10 |
| ADR-088 | EML registration interface and the `lai.mechanic-outcome` server record (extends ADR-082) | LAI-11 |
| ADR-089 | DAD orchestration and plan validation (`dad.v0`) | LAI-12 |
| ADR-090 | Next-generation layering, flags and production independence (this page) | LAI-14 |

**Update 2026-12-30:** the rows are on `main` (ADR-086 to 088 `Proposed`, ADR-089 and 090 `Reserved`),
so this page no longer carries a `DECISIONS.md` change. The text below is the original plan.

The procedure (`docs/engineering/multi-agent-workflow.md`, "ADR number reservation") needs the
`Reserved` rows on `main` through a registry-only change the owner merges. Committing to `main` is
not authorized, so the rows are in this pull request for the owner to take as a registry-only merge
or cherry-pick (section 10, N2). Until then each branch writes `ADR-NNN`.

## 10. Owner decisions needed

| # | Decision | Recommendation |
|---|---|---|
| N1 (**approved**) | Accept contract `nge.v0`: the layers (4.1), ports (5), flags (6) and migration owners (7) | Accept; changes go through LAI-14 |
| N2 (**approved**) | Register ADR-086 to ADR-090 as `Reserved` on `main` (registry-only merge from this pull request) | Approve |
| N3 (**approved**) | Parent control: `adaptive_enabled` is not honoured by the chest question pick, the next-activity director or the React variant selector (finding A1). Should "adaptation off" cover them? | Yes, in ALE behind `LAI_ALE_ENABLED`; D-AI-2 keeps the selectors, and only their input changes. **Owner (2026-12-16):** the preference is also respected in the production baseline, as a separate targeted defect fix with no flag: draft #535 (LAI-09; LAI-14 review APPROVE at `579b9190`; merge is the owner's call) |
| N4 (**approved**) | `lai.mechanic-outcome` as a server record separate from ADR-083's client `mechanic.*` events | Accept (ADR-088); ADR-083 stays Proposed |
| N5 (**approved**) | Phase 4 reference: Treasure Cove, with lifecycle and a place checkpoint for its region session (8.2) | Approve |
| N6 (**approved**) | Break cycle C1 by moving the `Correctness` vocabulary (no schema change) | Allow in Phase 3, coordinated by LAI-14 |
| N7 (**answered: No**, 2026-12-16, relayed by the manager) | G19: Start Over is offered when `mayStartNew` is false (parent page) | Owner: Start Over is hidden when `mayStartNew` is false and the server refuses it. Fixed by LAI-10 in #537 (LAI-14 APPROVE at `b120eac3`), merged to `main` as `5f871cec`; region visits follow the same rule in #538 |
| N8 (**approved**) | Child-facing labels: the directive says Restart; the product says Start Over and Play Again | Keep the current labels; both mean the directive's Restart |
| N9 (**approved**) | Cards LAI-AI-06 (r3I0iK5q) and LAI-AI-07 (jGSNwmiy) move from LAI-10 to LAI-12 for DAD | **Confirmed** by the manager 2026-12-16; cards updated |
| N10 (**approved**, 2026-12-16, relayed by the manager) | Registering the step grader (`adventures/engine.py`) and the chest challenge grader (`education/challenges.py`) in the EML registry (5.3) amends ADR-082 decision 7, which keeps them adjacent systems until "its own decision" (owner D1) | Approve through ADR-088: the registry only describes and calls the existing graders, unchanged, behind `LAI_EML_ENABLED`; no grading, content or route changes. Owner approved as recommended: recorded in ADR-088 (#530); the graders stay unchanged and behind `LAI_EML_ENABLED` |

## 11. Phase 3 integration plan (contract)

Owner continuation directive, 2026-12-17: the goal is integrated Owner QA readiness through Phase 3 integration
and Phase 4 Treasure Cove. LAI-14 is architecture coordinator, independent reviewer and integration
validator.

### 11.1 File ownership

One owner per file. Anyone else edits it only in a slot the owner agrees to, recorded on the pull
request before the edit. For a file not listed, the owner is the engine whose app it is (section 7).
If in doubt, ask LAI-14 before editing.

| Files | Owner | Others |
|---|---|---|
| `game_sessions/play.py`, `game_sessions/services.py` (the play orchestrator, the single gameplay write path) | LAI-10 | LAI-11 adds the `lai.mechanic-outcome` hook only in slots LAI-10 agrees to: one per grading path, after the server grade, next to `record_puzzle_evidence` (`solve_puzzle`), `record_attempt_evidence` (chest answer) and `record_step_evidence` (`submit_answer`) |
| `game_sessions/lifecycle*.py`, `wse*.py`, `destination_access.py`, `progression/*` | LAI-10 | None |
| `education/ale*.py`, `education/services.py` (evidence writers), `education/learning_profile.py`, `question_studio/adaptive.py` | LAI-09 | None |
| `education/director.py` (`ranked_candidates`, the one ranking) | LAI-09 | LAI-12 consumes it. A change to its signature or ordering needs LAI-12's acknowledgement |
| `regions/mechanics*.py`, `regions/puzzles.py` (graders) | LAI-11 | Grading semantics do not change in Phase 3 (ADR-012) |
| `adventures/engine.py` (step grader), `education/challenges.py` (chest grader) | Unchanged in Phase 3 | EML wraps them (N10); a change needs its own review |
| `quests/dad/*`, `quests/plan_validator.py`, `quests/assembly.py` | LAI-12 | None |
| `apps/ai/*` (AI Engine: prompts, providers, routes, audit, contracts, migrations) | LAI-09 | LAI-12 may add, in its own pull request and additive only, a DAD selection persona in `ai/prompts` and a fake-provider branch beside `pacingOptions`. LAI-09 acknowledges on the pull request. No new `RouteName` and no `ai` migration. DAD's schema, validator and service live in `quests/dad/ai.py` |
| `users/child_session.py` (child-session route classification) | Each route's owner adds its own line | LAI-14 reviews every change (security) |
| `lai/config/settings/base.py`, "Next-generation engines" block | Each owner adds only its own flag line | None |
| Client: `island-map/three/runtime/{ThreeLocationWorldView.tsx,checkpointSaver.ts,safeSpawn.ts,sceneHandoff.ts}`, `discovery/checkpoints.ts`, `adventures/lifecycle/*`, `island-map/three/extensions/regionPlay/regionPlayViewExtension.tsx` | LAI-10 (G1, G2 and Start Over wiring) | LAI-11 and LAI-12 acknowledge on the pull request before LAI-10 edits a file they also use |
| Client: `region-play/areaPuzzle*.ts`, `regionPlay/AreaPuzzleLayer.tsx`, `regionPlay/ui/AreaPuzzlePanels.tsx` | LAI-11 | None |
| Client: `features/director/*` | LAI-12 | None |
| Client: `features/{adaptive,learning-profile,mastery}/*` | LAI-09 | D-AI-2 still applies |
| `tests/contracts/<engine>-v0.json` and `<engine>_testing.py` fakes | The engine's owner | None |
| `docs/DECISIONS.md` | Each agent edits only its own ADR row and text: ADR-086 LAI-09, ADR-087 LAI-10, ADR-088 and the ADR-082 "amended by N10" pointer LAI-11, ADR-089 LAI-12, ADR-090 LAI-14 | None |
| `docs/engineering/integration/next-generation-engines.md`, `cross-engine-contracts.md`, and the Phase 3 integration test module | LAI-14 | None |

### 11.2 Integration branch

- **Creation:** LAI-14 creates `integration/nge-phase3` from `main`.
- **Engine heads:** LAI-14 merges each engine's feature branch in only at the SHA that LAI-14 approved, as a merge commit (no squash, no force push). A later head is merged again only after a delta review.
- **Wiring changes:** cross-engine wiring pull requests target `integration/nge-phase3`, one per wiring item, each in its owner's files (11.1). LAI-14 reviews them and merges them into the integration branch.
- **Keeping up with main:** when `main` moves, LAI-14 merges it into the integration branch, never by rebase. Feature branches keep merging `main`, never the integration branch.
- **Reaching main:** nothing from the integration branch reaches `main` without the owner. The owner decides whether it lands as one integration pull request or as the four engine pull requests.

**LAI-14 merge review checklist** (every pull request into the integration branch, before the merge):

1. Owner of every changed file (11.1); `DECISIONS.md` changes only inside the author's own ADR.
2. Targeted tests by path in M0 and M1 (a `--ds` settings override with every NGE flag on), plus at
   least one mutant of the change's key guard.
3. `makemigrations --check --dry-run`, and `scripts/check-adrs.ts` when `DECISIONS.md` changed.
4. Formatting as CI checks it: `prettier --check` on every changed file Prettier covers, JSON
   vectors in `tests/contracts/` included (CI `format:check`). Added after CI on `bf56db4d`.
5. Collection under xdist as CI runs it: a real `pytest -n 2 -q <changed test paths>` run, with
   no `-k` filter (`--collect-only` and `-k` both hide the mismatch), must not report "Different
   tests were collected": no `uuid4()`, time or random values in parametrize ids or other
   import-time test data. Added after CI on `bf56db4d`.

**Heads on `integration/nge-phase3`** (from `main` `5f871cec`, tip `da9a5a19`, with W-1 #540 `f3480a77`; LAI-14 updates this
table on every merge). Verified there, by path: 1255 server tests across the four engines and their
neighbours, the gameplay suites with every NGE flag on and with every flag off, 1073 client tests, and
`tsc`.

| Engine | Pull request | Head merged | Next |
|---|---|---|---|
| ALE | #531, #543 (Phase 4) | `067a52a1`, `0c07f282` | |
| EML | #530 | `205213b6` | Standby (new graders approved, deferred) |
| DAD | #533, #539, #541, #542, #545 (Phase 4), #547, #548 | `85ef2d72`, `ac04b1fe`, `61286d22`, `c5291f64`, `ac55c392`, `57bdfe84`, `423f7cb5` | |
| WSE | #538, #544 (Phase 4), #546 (`region_state`) | `fab7ad55`, `2009c246`, `ec8f3dec` | G1 client: deferred by trigger (W-5) |

**Final state.** The ledger above is the build record. The branch reached `main` as PR #549 (tip
`b253b7bd`, merged forward with `main` `d527a245` to `975fb560`; merge `8a27c1fd`, 2026-12-30). It
is closed as a working branch.

### 11.3 Wiring order

| # | Wiring | Owner, with reviewers | Done when |
|---|---|---|---|
| W-1 | Break cycle C1 (N6): move `Correctness` into a neutral vocabulary module, `education/evidence_vocabulary.py`, which holds only `TextChoices` with identical names and values and imports only `django.db.models` (section 4.1 rule 5). `game_sessions.models.Correctness` stays as a re-export | LAI-09, with LAI-10 (the one-line re-export in its file) and LAI-14. In progress: `fix/W-1-correctness-vocabulary`. **Done** (#540 `f3480a77`). | `education/models.py` and `education/services.py` no longer import `game_sessions` (C1 and C2). One-way reads of session models by `director`, `journey`, `views` and `outcome_evidence` stay: they are downward reads, not a cycle, and moving them would need a session read port (out of scope). `makemigrations --check` is clean, and a boundary test pins both the two modules' imports and the vocabulary module's own imports |
| W-2 | WSE port into DAD: `wse.v0` replaces the interim `EntryGateWorldState` (and its views import) | LAI-12, with LAI-10. **Done** (#539). | DAD imports only `game_sessions.wse` |
| W-3 | Real ALE port into DAD, replacing `FakeAle` at runtime | LAI-12, with LAI-09. **Done** (#539 `ac04b1fe`). | `select_next` reads `ale.recommend` |
| W-4 | Outcome hook: after each server grade and its existing evidence write, the orchestrator calls EML (`report_puzzle_attempt`, `report_chest_attempt`, `report_step_action`), which builds `lai.mechanic-outcome` in a savepoint and delivers it after commit; ALE's consumer fills only a missing evidence row. With `LAI_EML_ENABLED` off, nothing is built | LAI-11 in LAI-10's slots, with LAI-09. **Done** in #530 `205213b6` and #531 `138d0113` | Exactly one `SkillEvidence` row per graded attempt, flag on or off: verified by LAI-14 on the integration branch |
| W-5 | Client wiring for G1, G2 and region Start Over | LAI-10, with LAI-11 and LAI-12 acknowledging. G2 and region Start Over **done** (#538 `fab7ad55`). **G1 client deferred by trigger** (LAI-10's W8): no 3D scene renders under an adventure entry grant today (only the 2D step runner and the Castle tale use `AdventureEntryGate`), so the bug cannot occur. The server side is done (`checkpoint_for` with `decision=continue`, ATTEMPT then PLACE). The epic that first puts a 3D scene under a grant tells LAI-10, who then changes the scene host: ask `scenes/{scene}/checkpoint/`, use the id only when `source` is ENGINE, save through `entry/checkpoint/` | G2: Treasure Cove resumes at its saved `SpawnPoint`. G1: when triggered, the attempt checkpoint reaches spawn |
| W-6 | DAD selection served on a child route behind `LAI_DAD_ENABLED`, classified in `child_session.py` | LAI-12. **Done** (#541 `61286d22`). | The route is listed, and the isolation sweep passes |
| W-7 | Bounded AI selection (AI-06 and AI-07, D3 pattern: one id from the server-computed eligible set, falling back to the deterministic choice on an unknown id) | LAI-12, with LAI-09. **Built** (#533; off by default). | 12.2 row 4 holds with AI unavailable |

## 12. Phase 3 integration acceptance criteria (contract)

LAI-14 runs these on `integration/nge-phase3`, as one integration test module that LAI-14 owns, plus
each engine's own tests, by path, each agent on its own database. A criterion holds only when it holds
in every mode of 12.1.

### 12.1 Modes

| Mode | Flags | Child | AI |
|---|---|---|---|
| M1 | `LAI_{ALE,WSE,EML,DAD}_ENABLED` on | `adaptive_enabled` on | Fake provider |
| M2 | As M1 | `adaptive_enabled` off | Fake provider |
| M3 | As M1 | `adaptive_enabled` on | Unavailable (`LAI_AI_PROVIDER=disabled`, or a provider that raises) |
| M0 | All four off | Either | Either: every touched route answers as on `main`, compared with recorded responses |

### 12.2 The ten-step lifecycle (Treasure Cove, N5)

| # | Step | Criterion (every mode) | M2 (adaptive off) | M3 (AI unavailable) |
|---|---|---|---|---|
| 1 | Start or resume | The entry contract v1 for a Treasure Cove adventure and the `treasure-rush-cove` region visit give the right state and actions. When `mayStartNew` is false there is no `START_OVER`, and the request is refused with no state change (G19) | Same | Same |
| 2 | WSE restore | `checkpoint_for` gives the attempt's checkpoint on Continue, then the region visit's, then the place's, then the entry (`null`). An unknown or stale checkpoint falls back to the entry (`chooseSafeSpawn`) and never crashes | Same | Same |
| 3 | ALE needs | `recommend` gives `source` `ENGINE`, an objective and a difficulty, and `startingHintLevel` 0 or 1 | `FALLBACK` with `ADAPTIVE_OFF`, fixed difficulty, and no evidence read | Same as every mode (ALE calls no model) |
| 4 | DAD select | `select_next` names an adventure from the eligible set (`mayStartNew` true and destination open, NV3 and NV4), with reasons | The director's fixed ranking (`ranked_candidates` with no need weights) | `DETERMINISTIC`. An AI answer outside the eligible set is never used |
| 5 | EML mechanic | The chosen mechanic is registered. Its `requiredInteractions` include PANEL, and every jump route names a non-jump equivalent | Same | Same |
| 6 | Game Engine | The client presents it through the existing panels. A jump commit and a PANEL commit build the same submission. `game/` validates no answers (boundary test) | Same | Same |
| 7 | Server-validated outcome | The server grades. The `lai.mechanic-outcome` v0 record has no answer, child id or free text. A repeated submission is idempotent | Same | Same |
| 8 | ALE evidence | Exactly one `SkillEvidence` row per graded attempt; `not_applicable` writes none. Evidence is recorded as on `main` | Evidence is still recorded, and only its use is switched off (N3) | Same |
| 9 | WSE checkpoint and world changes | Only an authored `SpawnPoint` is saved. A world change (`PUZZLE_SOLVED` and similar) is recorded once. Start Over and Play Again keep world changes, items, quests, mastery and scoring (never erase) | Same | Same |
| 10 | DAD next | After a completion, the next selection applies the completed and recent penalties and respects unlocks (NV3, NV4; for example Firepeak behind `FIREPEAK_VOLCANO_AWAKENED`) | Fixed ranking | `DETERMINISTIC` |

### 12.3 Across every step

- **Isolation:** another family's child gets a 404 on every NGE route. A sibling's setting never crosses over. `test_child_session_isolation_sweep.py` and `test_every_child_scoped_route_is_either_allowed_or_explicitly_denied` pass.
- **Logs:** no child name, free text, answer or identifier in any log line (`caplog` assertions on the integration path).
- **Migrations:** none beyond those approved in section 7; `makemigrations --check` is clean.
- **Cycles:** no new import cycle. Layering (4.1) is pinned by a test that LAI-14 adds.

### 12.4 Cross-platform contract checks

- **Versioned contracts.** Every cross-engine payload names its contract and version: `ale.v0`, `wse.v0` with entry v1, `eml.v0` with `lai.mechanic-outcome` v0, and `dad.v0`. Each has a vector file in `tests/contracts/`, checked against the real port and its fake. Where a client consumes a contract, the TypeScript parser reads the same vectors. A breaking change gets a new major version, with its vectors updated in the same pull request.
- **No browser-specific dependencies in server contracts.** No DOM or Three.js types, pixel or screen coordinates, CSS units, user-agent strings or storage keys.
- **Platform-independent checkpoint records.** A checkpoint is an authored id of the form `<scene>:<spot>`, never a coordinate or a camera pose.
- **Platform-independent mechanic records.** These name commit kinds (`PANEL`, `LAND`, `BOUNCE`, `BUMP`), never input devices (keyboard, touch, gamepad).
- **Data types.** Times are ISO 8601 UTC with a `Z` suffix. Ids are strings, and enums are the documented strings. Everything is plain JSON, with no Python- or JavaScript-specific types.
- **Native client.** A native client (LAI-ANDROID-API-001) can use every NGE route with the same contracts. Runtime routes keep `GameRuntimeAccessMixin`.

### 12.5 Phase 4 Treasure Cove items and the Owner QA checklist (draft)

The owner's 13 Phase 4 items (continuation directive 2026-12-17, section 8), each demonstrated on
Treasure Cove (`treasure-rush-cove` and its signpost adventures), plus two extra checks from 12.1.
Owners as agreed with the manager: LAI-10 for lifecycle, checkpoints, world changes and navigation;
LAI-12 for selection and mechanic execution; LAI-09 for evidence and parental adaptive play. LAI-14
verifies item 13 and runs the consolidated M0 to M3 run once the items have landed.

The owner runs these checks on a QA build of `integration/nge-phase3`, never on the Owner QA
baseline or its database: first with every NGE flag off (M0), then with the flags on (M1).

| # | Item | Owner | What the owner sees | §12 |
|---|---|---|---|---|
| 1 | Starting an adventure | LAI-10 | From Home or a Cove signpost, a new adventure starts | 12.2 row 1 |
| 2 | Continuing an unfinished adventure | LAI-10 | Leaving mid-way and coming back offers Continue, at the same step | rows 1, 2 |
| 3 | Restarting an adventure | LAI-10 | Start Over opens a fresh attempt; chests, items, quests and stars are kept. It is not offered, and is refused, when the child may not start it now (G19) | rows 1, 9 |
| 4 | Replaying a completed adventure | LAI-10 | Play Again opens a new attempt; earlier completions and rewards stay | rows 1, 9 |
| 5 | Restoring a checkpoint | LAI-10 | After reaching a second Cove checkpoint, leaving and returning, the child is there, not at the entry | row 2 |
| 6 | Persisting permanent world changes | LAI-10 | Opened chests and solved puzzles stay solved after leaving, Start Over and Play Again | row 9 |
| 7 | Selecting an educational challenge | LAI-12 | The suggested next adventure and its challenge suit the child's band and skills | rows 3, 4 |
| 8 | Completing an educational mechanic | LAI-12 | Chest and puzzle challenges play as today; the jump way and the panel way count the same; no timer | rows 5 to 7 |
| 9 | Updating learning evidence | LAI-09 | The parent learning profile shows the practised skills moved once per answer; no transcripts | row 8 |
| 10 | Selecting the next appropriate challenge | LAI-12 | After finishing, the next suggestion is one the child can start; never locked or from another band | row 10 |
| 11 | Respecting parental controls | LAI-09 | With adaptive play off, suggestions and chest questions follow the fixed order, and evidence is still kept; with AI off, everything plays with authored text | M2, M3 |
| 12 | Preserving progress across sessions and clients | LAI-10 | Progress is the same after signing out and in, and from another device or the child sign-in session | rows 2, 9; 12.4 |
| 13 | Correct behaviour with the flags disabled | Shared; LAI-14 verifies | With every NGE flag off, Treasure Cove and Home behave exactly as on the baseline | M0 |
| M2 | Adaptive off for one child, not the sibling | LAI-09 | Only that child gets the fixed order | M2, 12.3 |
| M3 | AI unavailable | LAI-12 | Nothing breaks; selection is deterministic | M3 |
| S | Another family's child links | LAI-14 | Not found, everywhere | 12.3 |

**Content note for the owner checklist.** Pip's stage puzzles in Treasure Cove are authored as
DRAFT. Until a content designer publishes them in Django Admin on the QA database (the owner's or
LAI-13's decision; never a development agent's), the seeded Cove lists no puzzles and DAD names
only chests there. Items 7 and 8 can be shown with chests alone; publishing the puzzles shows them
with puzzles too.

### 12.6 Consolidated run, 2026-12-17 (LAI-14)

Frozen tip `bf56db4d` (`integration/nge-phase3`), by path, each mode on its own database. Server:
`game_sessions`, `education`, `quests`, `regions`, `users`, `ai`, `progression`, `scoring`, `catalog`,
`question_studio` and the core unique-routes test. M1 is a `--ds` settings module with all four
NGE flags on and the fake AI provider; M3 is M1 with `LAI_AI_PROVIDER = "disabled"`; M2 is M1 with
every child's adaptive play off (the `LearningPreferences.adaptive_enabled` default set to False
for the run, exactly as a parent's switch). Not run: Playwright, browser or WebGL, live AWS
(merge-readiness gates that need owner authorization).

| Mode | Passed | Failed | Skipped | Failures |
|---|---|---|---|---|
| M0 | 6477 | 1 | 4 | F1 |
| M1 | 6475 | 3 | 4 | F1, F2, F3 |
| M2 | 6371 | 107 | 4 | E2: expected |
| M3 | 6112 | 366 | 4 | E3: expected |
| Client (vitest, region-play, lifecycle, play API, portal, discovery, runtime) | 2998 | 0 | 0 | |
| `tsc` (app) | clean | | | |

- **F1** `ai/tests/test_speech_integration.py::test_a_validated_turn_carries_a_speech_reference_the_child_can_play`:
  pre-existing and order dependent, not an integration regression (neither the test nor
  `apps/speech` changed since `main` `5f871cec`). `get_polly_client()` keeps one module-level
  `FakePollyClient` whose `calls` accumulate across a multi-app run, so `calls[0]` is an earlier
  test's. It passes alone (19) and with all of `apps/ai` (1592). Fix: reset the client per test or
  read `calls[-1]` (LAI-09, `apps/ai`).
- **F2** `education/tests/test_ale.py::test_without_the_eml_port_offered_mechanics_resolve_to_nothing`
  and **F3** `regions/tests/test_mechanics_library.py::test_the_library_is_off_by_default`: test
  only. Each relies on a flag's default while M1 forces the flags on; pin the flag (as #547 did).
  LAI-09 and LAI-11.
- **E2 and E3** (expected, no product defect): every M2 failure, and all but six M3 failures, are
  raised in test code by tests that assert the default configuration (adaptive play on, or the
  fake AI provider answering): for example an `AIInteractionAudit` the test expects but that a
  disabled provider or an adaptive-off child rightly never writes. The six M3 failures raised in
  application code are correct behaviour with AI disabled: `ai_live_check` reports "Live AI check
  failed" (4), and Question Studio refuses to cancel a batch that already finished (2). One M2
  failure (`test_no_migration_is_needed`) is an artefact of the run changing a field default.
  In both modes every gameplay test in `game_sessions` passed except the AI routes', and the
  section 12.2 mode tests written for M2 and M3 (`test_ale_treasure_cove`, `test_dad_route`,
  `test_ale`) pass under their own settings.

**Status at the final tip `da9a5a19`: M0 and M1 clean.** Every M0 and M1 failure of the frozen run
(F1, F2, F3) is fixed and passes in M0, M1 and under `pytest -n 2`, and every change since `bf56db4d`
(#550 to #553) is test-only or formatting-only. The full ten-app M0 and M1 run was not repeated on
`da9a5a19`; GitHub CI (#549) runs the whole suite there. M2 and M3 stay as classified (E2, E3).

**Resolved on the integration branch (tip `da9a5a19`):** F3 by #552 (LAI-11; flipping `enabled()`'s
default is caught) and F1 and F2 by #553 (LAI-09). The F1 polluter is
`regions/tests/test_bolts_workshop_gate.py` (its fake Polly call, "Ahoy there, friend!"): with it run
first, the old speech test fails and the fixed one passes. Each fix passes in M0, in M1 and under
`pytest -n 2`.

After the CI fixes #550 and #551 (tip `59782b31`, only `test_outcome_evidence.py` and the
formatting of `dad-v0.json` changed), the touched tests were rerun: 30 passed in each of M0, M1, M2
and M3; 30 passed under `pytest -n 2`; `prettier --check tests/contracts/` clean.

## 13. Keeping this page current

- A pull request that changes a v0 port, flag, layer or migration owner updates this page in the same
  branch and notes it on NGE-00.
- Cite only what is on `main`. Mark anything read from code but not pinned by a test as
  **(inferred)**.
- When a system merges, its rows move from "missing" to the parent page's tables.
