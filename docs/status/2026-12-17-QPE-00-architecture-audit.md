## QPE-01 Quest and Progression Engine — Architecture Audit (QPE-00, 2026-12-17, `feature/QPE-00-quest-progression-engine`, `main` `5f871cec`)

Status: **Development Complete.** QPE-01 audit is done. QPE-02 ADR is Proposed. Core service, admin, journal API and tests are in place (QPE-03, QPE-04, QPE-05 partial, QPE-11, QPE-12).

---

## Audit findings (spec section 4, nine categories)

### 1. Functionality already centralized

The quest engine (`apps.quests`) is well-built and substantially centralized:

- **`apps/quests/engine.py`** — Pure functional engine: `objective_complete`, `condition_holds`,
  `advance_quest`, `start_state`, `objective_subject`. Covers BUILD, FIND, CRAFT, COLLECT, SOLVE,
  TALK_TO, DISCOVER objectives and ALWAYS, QUEST_COMPLETED, WORLD_CHANGE, ITEM_OWNED,
  OBJECTIVE_COMPLETED conditions.
- **`apps/quests/services.py`** — `start_quest` (idempotent, age-band + prerequisite gated),
  `refresh_quest` (server-side advancement with locking), `save_quest_state` (validated write,
  only-grows invariant), `claim_is_proven` (server-side proof), `grant_quest_completion_rewards`
  (once-per-child reward grants), `build_context` (assembles QuestContext from child state),
  `refresh_active_quests`.
- **`apps/quests/models.py`** — `QuestProgress` (ACTIVE / COMPLETED, ArrayField stage/objective
  tracking, unique per child-quest, completed_at iff completed constraint).
- **`apps/quests/plan_validator.py`** — Plan validator Q1 for AI-assembled quests.
- **`apps/quests/assembly.py`** — AI-07 quest assembly via staff path.
- **`react/src/routes/QuestJournal.tsx`** — Existing React journal (client-side, using local
  quest definitions + Django progress API).

### 2. Functionality partially centralized

- **Prerequisite evaluation**: conditions_hold in engine.py evaluates QUEST_COMPLETED, WORLD_CHANGE,
  ITEM_OWNED, OBJECTIVE_COMPLETED, ALWAYS. Used in `start_quest`. Not used by realm code — realm
  unlock conditions are in region seed files and TypeScript manifests (ADR-032).
- **Reward issuance**: `grant_quest_completion_rewards` fires QUEST_COMPLETED reward rules.
  Other reward types (inventory items, keepsakes, badges) go through `apps.inventory.services`.
  Scoring XP/levels go through `apps.scoring.ledger`.
- **World changes**: `apps.progression.services.record_world_change` is the single write point,
  called from quest views and from `refresh_quest`. Centralized.

### 3. Duplicated quest or progression logic

- **Client-side quest engine** in `react/src/features/quests/` mirrors the server engine.
  This is intentional (optimistic local advancement) but means two implementations of the same
  objective/condition logic. The server engine is authoritative; the client is a projection.
- **Region-specific unlock conditions** exist as Python dictionaries in seed files
  (`treasure_rush_seed.py`, `north_pole_seed.py`, etc.) and TypeScript manifests. These are not
  unified through the quest prerequisite system.

### 4. Hardcoded realm-specific conditions

- North Pole, Treasure Rush, Firepeak, Crocodile Creek, Storykeeper Castle, Bolt's Workshop all
  have realm-specific progression logic in their seed/publish files.
- Region unlock (which locations a child can visit) is controlled by `apps.regions.dependencies`
  and TypeScript navigation manifests, not by the quest prerequisite system.
- The Great Storybook `apps/quests/tests/test_great_storybook*.py` has its own integration tests
  suggesting adventure-quest coupling outside the core engine.

### 5. Client-side decisions that should be server-authoritative

- `EXPLORE`, `HELP_NPC`, `DELIVER`, relationship and skill objective kinds evaluate as not-yet-
  complete on the server (documented in `services.py`). Client claims for these objective types
  are accepted without server proof. This is a known, documented residual risk in
  `docs/security/WORLD_CHANGE_INTEGRITY.md`.
- Quest availability display is computed client-side from local definitions; the new
  `quest-journal` endpoint (QPE-12) makes it server-authoritative.

### 6. Existing data and functionality requiring migration

- No data migration is needed for QPE's additive service layer.
- Realm-specific progression (unlock conditions in seed files) could migrate to authored
  prerequisites over time, but this is not required for the initial QPE.
- The `QuestProgress.completed_stage_ids` / `completed_objective_ids` ArrayFields are sufficient
  for current use; a richer `ObjectiveProgress` model would only be needed for per-objective
  metadata (timestamps, attempt counts).

### 7. Dependencies on the next-generation engines

- **ALE (ADR-086)**: Skill objective prerequisites ("demonstrate skill X") are not yet
  server-evaluable. When ALE lands, `engine.objective_complete` gains a LEARN case and
  `build_context` gains skill mastery data.
- **WSE (ADR-087)**: Checkpoint-based adventure continuation is in `apps.game_sessions`; QPE
  defers to it for adventure lifecycle.
- **EML (ADR-082/083/088)**: MECHANIC-type objectives will be evaluated through the EML grader.
  QPE will consume mechanic completion evidence from EML when it lands.
- **DAD (ADR-089)**: The director will query QPE for `get_all_quest_availabilities` to recommend
  next activities.

### 8. Existing defects and architectural risks

- **Unproven objective kinds**: EXPLORE, HELP_NPC, DELIVER objectives accept client claims
  without server proof. Documented risk; resolution requires the Navigation Engine port.
- **No circular dependency validation**: the catalog has no runtime check that quests don't form
  prerequisite cycles. QPE adds `validate_prerequisite_graph` to address this.
- **No Django Admin for QuestProgress**: staff cannot inspect quest state without direct DB
  access. QPE adds read-only Admin.
- **Journal is client-dependent**: React journal requires local quest definitions. QPE adds a
  server-side journal endpoint.

### 9. Existing functionality that should remain owned by another engine

- **Scoring**: `apps.scoring` owns XP, levels, award ledger. QPE does not touch it.
- **World state**: `apps.progression` owns WorldChange, WorldState, NpcRelationship, StoryProgress.
- **Navigation**: destination resolution stays in `apps.regions` and `game/navigation`.
- **Asset resolution**: `apps.assets` and the AssetEngine.
- **Adventure attempts**: `apps.game_sessions` owns AdventureSession lifecycle (ADR-085).

---

## Migration matrix (existing realms)

| Realm | Quest system? | QPE migration needed | Status |
|---|---|---|---|
| Welcome Harbor | Harbor bridge quest (world-change gated) | Consumes QPE availability | Deferred to QPE-09 |
| Treasure Rush | Multi-stage quests, doubloon objectives | Server-side COLLECT eval exists | Deferred to QPE-09 |
| Storykeeper's Castle | Story quests via StoryProgress | DISCOVER objectives | Deferred to QPE-09 |
| Firepeak | Zone unlock quests | WORLD_CHANGE prerequisites | Deferred to QPE-09 |
| North Pole | 9 quests, world-change gated (ADR-080) | QUEST_COMPLETED chain | Deferred to QPE-09 |
| Creature Care Cove | Quest accepted from journal | QPE journal start button | Partially complete |
| Pirate Builder Bay | Bridge-repair quest | WORLD_CHANGE eval exists | Partial |
| Clockwork Harbor | Bolt's Workshop | Seed file unlock | Deferred to QPE-09 |
| Dragon's Sanctuary | ADR (LAI-2205) | — | Deferred to QPE-09 |
| Explorer Cove | — | — | Deferred to QPE-09 |
| Crocodile Creek | TR2-02 slice | COLLECT eval | Deferred to QPE-09 |

---

## Effort estimate (remaining QPE phases)

| Ticket | Description | Effort | Status |
|---|---|---|---|
| QPE-01 | Architecture audit | Done | Development Complete |
| QPE-02 | ADR-091 | Done (Proposed) | Development Complete |
| QPE-03 | Quest lifecycle (QuestProgressionEngine) | Done | Development Complete |
| QPE-04 | Objective registry and evaluation | Partial (wraps engine) | Development Complete |
| QPE-05 | Prerequisites and dependency graph | Done | Development Complete |
| QPE-06 | Rewards and scoring integration | Deferred | Blocked on NGE finalization |
| QPE-07 | Foundational engine integration | Deferred | Blocked on engine contracts |
| QPE-08 | NGE integration | Blocked | Blocked on NGE merge |
| QPE-09 | Realm migration matrix | Deferred | Medium effort (2-3 weeks) |
| QPE-10 | Player data preservation | Additive (no existing data at risk) | Low risk |
| QPE-11 | Django Admin | Done | Development Complete |
| QPE-12 | Quest Journal API | Done | Development Complete |
| QPE-13 | Cross-realm progression demo | Deferred | Needs QPE-09 |
| QPE-14 | Security and testing | Partial | In Development |
| QPE-15 | Documentation | Partial | In Development |
| QPE-16 | Owner QA checklist | Not started | Pending |

---

## Eight-engine integration status

| Engine | Integration | Status |
|---|---|---|
| Game Engine | QPE listens for gameplay events, supplies quest state | Deferred — engine contracts (ADR-083) pending |
| AI Engine | QPE supplies quest/objective context for companion hints | Minimal; build_context already supplies this |
| Navigation Engine | QPE supplies locked-destination eligibility | Deferred — NavigationEngine contracts pending |
| Asset Engine | Quest icons reference catalog assets | No action needed; asset system is stable |
| ALE | QPE consumes skill mastery for LEARN objectives | Blocked on ADR-086 |
| EML | QPE maps MECHANIC outcomes to objectives | Blocked on ADR-088 |
| DAD | DAD queries QPE for eligible quests | Blocked on ADR-089 |
| WSE | QPE coordinates with WSE for checkpoint/adventure state | Blocked on ADR-087 |
