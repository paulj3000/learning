# Realm engine adoption, Phase 1: DAD, NBDE, QPE, CAPE and content, EML, ALE (LAI-12 section)

Status: Draft. Read-only audit, docs only, no code. Audited at `main` SHA `f234a26a` (base of
`integration/realm-engine-adoption-firepeak-treasure-cove`). Realms: Treasure Cove, Firepeak, North
Pole. Flags stay off. North Pole shipped behaviour does not change; North Pole 2.0 content is out of
scope. This is the LAI-12 companion to LAI-10's WSE and persistence section
(`docs/status/2026-12-31-realm-adoption-lai10-wse-persistence.md`, PR #697). WSE, checkpoints and
rollback are not repeated here.

## How this was produced (read versus run)

- **Read only.** Every fact below was read from the files at `f234a26a` by path. Three read-only
  search subagents (one per realm) gathered the first pass. I re-opened and confirmed the lines I
  cite for flags, registration, seeding and the DAD route myself. Items marked *inferred* were not
  verified.
- **Not run.** No test, server, migration, seed command, browser or network call was run, so no
  test result is claimed. Test files are named by path, not by outcome.
- **Not read.** `lai/.env.example` (denied by the environment rules) and the deployed settings.
  Whether any flag is on in any deployed environment cannot be verified from the repository.

Status vocabulary: **adopted and wired** (production code calls the engine for this realm),
**available but not applicable** (the engine exists and is generic, but the realm has no use case
for it yet), **blocked** (needs something that does not exist), **deferred** (a later phase or an
owner decision). "Wired" never means "switched on": every engine flag below defaults off.

## 1. Flags and defaults (all three realms)

| Flag | Default | Defined at | Effect off |
|---|---|---|---|
| `LAI_DAD_ENABLED` | off | read by `getattr(settings, ..., False)`, `lai/apps/quests/dad/flags.py:12`; not in `base.py` | `GET children/<id>/dad/next/` answers 404 |
| `LAI_DAD_AI_SELECTION_ENABLED` | off | `flags.py:19` (also needs DAD on) | choice is deterministic |
| `LAI_EML_ENABLED` | off | `lai/apps/regions/mechanics.py:42`, read at `:398-399` | mechanics registry raises `MechanicsDisabled`; no outcome records |
| `LAI_ALE_ENABLED` | off | `lai/apps/education/ale.py:58`, read at `:92-93` | ALE answers `FALLBACK` (`DISABLED`), reads nothing about the child |
| `LAI_WSE_ENABLED` | off | `lai/config/settings/base.py:510` (LAI-10's section) | see LAI-10 |
| `LAI_AI_ADVENTURE_ENGINE_ENABLED`, `..._REALMS` (allowlist) | off, empty | `base.py:467-468` | the AI adventure director serves nothing; `firepeak` would need to be listed explicitly |
| `LAI_SCORING_ENABLED` | off | `base.py:749` | scoring stays dark (owner decision, unchanged) |

- DAD, EML and ALE are not declared in `base.py` at all. They read as off with no setting and no
  environment variable. Pinned by `lai/apps/game_sessions/tests/test_nge_flag_off_defaults.py`
  (`FLAGS`, `test_helpers_read_off_with_no_setting_and_no_env`).
- No flag is specific to one realm (except the AI adventure realm allowlist). So "turning an
  engine on" changes all three realms at once. The activation runbook
  (`docs/engineering/ds9-flag-activation-runbook.md`, "Draft for owner review") says any flag
  activation needs the owner's recorded approval. This document turns nothing on.
- NBDE, QPE and CAPE have no engine flag. NBDE and QPE run in production paths today (sections 3
  and 4); CAPE is an authoring tool (section 5).

## 2. DAD (Dynamic Adventure Director, `dad.v0`)

Code: `lai/apps/quests/dad/` (`cove.py`, `select.py`, `validate.py`, `ports.py`, `ai.py`,
`flags.py`, `views.py`). Route `lai/apps/quests/urls.py:12`, view `dad/views.py:32`
(`DadNextView`); listed as a child read route at `lai/apps/users/child_session.py:107`.

What it does: `select_challenge(child, region_id)` (`cove.py:120`) names the next chest or puzzle
in a 3D Area and nothing else; `select_next(child, context)` (`select.py`) names the next
adventure. The view calls `select_challenge` when `?region=<id>` is given (`views.py:42-43`), else
`select_next`. It never opens a session, grades, scores or writes.

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Adopted and wired on the server, client not wired, flag off.** The Phase 4 reference (N5) | `cove.py` docstring (lines 1-50); tests `quests/tests/test_dad_treasure_cove.py`, `test_dad.py`, `test_dad_route.py`, `test_dad_ale.py`, `test_dad_integration.py`, `test_dad_contract.py`; status `docs/status/2026-12-17-lai-12-dad-phase4-treasure-cove.md` | No client calls `dad/next` (grep of `react/src` and `game/src` finds no caller). Needs WSE `region_state`; without it the answer is `REGION_STATE_UNAVAILABLE` |
| Firepeak | **Available but not applicable (generic code, no realm use, no test)** | `select_challenge` takes any `region_id` and handles `AreaPuzzle` (`cove.py:235`), so it could name a Firepeak puzzle. The DAD validator accepts Firepeak puzzle kinds (`quests/tests/test_quest_plan_validator.py:32-43`, `test_dad_integration.py:124`) | No Firepeak test of `select_challenge`. Firepeak has puzzles and no chests (`game_sessions/discovery.py:121`), so only the puzzle branch applies. Whether it picks correctly is *inferred*, not shown |
| North Pole | **Available but not applicable** (same generic path; no test, no selector) | `region_id` for the 3D Area is `north-pole-village` (`regions/north_pole_seed.py:83`); the Realm and chain id is `north-pole` (`:84`). No "north" string in `quests/dad/*` | Needs published `AreaPuzzle` rows with band parameters, WSE `region_state`, and registered mechanics that serve the band and need no jump. North Pole has `PLACE_PLATFORMS` and `COLLECT_OBJECT` puzzles (`regions/north_pole_puzzles.py:3349`, `:3412`); those may be excluded as jump-dependent (*inferred*, not verified). `publish_north_pole` is dev-only (`core/seed_registry.py:286-289`), so the published state in a deployed environment is unknown |

What a non-Cove adoption needs, in order: (1) the owner turns WSE and DAD on for that realm
(no per-realm flag exists today; decision below); (2) the realm's puzzles are published and have
band parameters; (3) a flag-off and flag-on test that copies `test_dad_treasure_cove.py`;
(4) a client reader for `dad/next` (none exists for any realm). None of this is code in this phase.

The AI adventure director (`apps/ai/services/*director*.py`, `apps/ai/adventure/`) is a different,
older mechanism. Its only Firepeak component is `fp-step-start-warm`
(`apps/ai/adventure/components.json:146`), live only when the engine flag is on and `firepeak` is
in the allowlist (`apps/ai/adventure/flags.py:45-46`).

## 3. NBDE (NPC Behavior and Dialogue Engine, `nbde.v1`)

Code: `lai/apps/npcs/` (`dialogue.py`, `runtime.py`, `behaviors.py`, `published.py`, admin,
`*_content.py`, `management/commands/seed_npc_*.py`). Client: `react/src/features/npc-manager/`
(`api/npcApi.ts:71` fetches `regions/<area>/npcs/`; `dialogue/npcDialogueApi.ts:48`;
`host/useNpcSceneHost.tsx:266`); talk route `react/src/api/play/playApi.ts:209`
(`sessions/<id>/npcs/<entity>/talk/`), server `game_sessions/play.py:556` (`talk_to_npc`, which
only completes TALK_TO quest objectives).

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Adopted and wired** (NPC Manager release, server data consumed by the client) | `pirate-pip`, `npcs/pip_content.py`, seeded by `seed_npc_pip` (requires `load_content`, `seed_treasure_rush`), in the seed registry and `docs/SEED_ALL.md:109` (#27); `seed-npc-cae-looks` at `:120`; tests `npcs/tests/test_treasure_pip_seed.py`, `test_runtime_api.py` | TypeScript still carries `pirate-pip` ids and decor (`react/src/features/island-map/pirateBuilderBayDecor.ts:17`, `three/worldObjects.ts:376`). Whether any of it is dialogue text was not checked |
| Firepeak | **Adopted and wired for the Heart only; partial** | `flint`, `kindle`, `professor-basalt`, `cinder`, `ignis` in `npcs/firepeak_content.py` (region `firepeak-heart`, line 28); `seed_npc_firepeak` in `core/seed_registry.py:365-368` and `SEED_ALL.md:113` (#31); test `npcs/tests/test_firepeak_npcs_seed.py` | The volcano region's Professor Ember is a catalog NPC from the TypeScript export (`react/src/features/content-export/firepeakContent.ts`); no Django NBDE content for the volcano was found (*inferred*). Some Firepeak NPC text is still client TypeScript (`react/src/features/npc/content/islandNpcs.ts:482` mentions `rekindle-the-forge`); whether it is played instead of server dialogue is *inferred*. `npcs/ember_content.py` is the Storykeeper's Castle visitor, not Firepeak |
| North Pole | **Adopted and wired** | Ten NPCs in `npcs/north_pole_content.py` (`santa-claus:173`, `mrs-claus:230`, `jingle:272`, `tinker:354`, `peppermint:410`, `frosty:466`, `noel:524`, `ginger:583`, `polaris:640`, `snowball:703`); quest ids `:34-44`; `seed_npc_north_pole` in `core/seed_registry.py:373-376` and `SEED_ALL.md:114` (#32); test `npcs/tests/test_north_pole_npcs_seed.py` | The seed is create-only (`--publish` and `--promote` are separate steps). No hard-coded North Pole dialogue found in `react/src/features` (grep for Santa, tests excluded; not exhaustive) |

**Engine adapters (all realms): available, not wired.** `npcs/nge_adapters.py` (ALE, WSE, EML, DAD
stubs), `qpe_adapter.py` and `lwe_adapter.py` have no importer outside their own tests (grep of
`lai/` excluding tests). `nge_adapters.py:1-13` says they are safe-default stubs until each engine
is wired. So NPC dialogue today does not read ALE, WSE, EML or DAD for any realm. Tests exist only
for the stubs: `npcs/tests/test_nge_adapters.py`, `test_qpe_adapter.py`, `test_lwe_adapter.py`.
Wiring them to production callers is the unstarted "package 1". It is a code change and needs
the manager's go.

Comparison, North Pole versus Firepeak: North Pole is one region and one NPC release with ten NPCs
covering a nine-quest chain. Firepeak is two regions; only the Heart has Django NPC content, and the
volcano's NPC sits in the TypeScript catalog export. Both seed NPCs the same way (create-only,
then a separate publish).

## 4. QPE (Quest and Progression Engine, `qpe.v0`)

Code: `lai/apps/quests/qpe_service.py` (registry reads at `:169`, `:212`, `:392`),
`realm_integration.py` (registry), registered once from `QuestsConfig.ready` (`quests/apps.py:10-12`
calls `_register_known_realms`). Production callers: `quests/views.py:229-236` and
`quests/signals.py`. `assembly.py` is admin-only AI quest assembly and names no realm.

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Adopted and wired** | `treasure-rush-cove` (legacy, data preservation) `realm_integration.py:103-110`; `pips-missing-treasure` `:111-118`; both with empty prerequisites. Legacy retirement: `docs/TREASURE_RUSH_LEGACY_QUEST_RETIREMENT.md:32`. Tests `quests/tests/test_qpe_service.py` and the other `test_qpe_*.py` | No `register_chain` entry for the Cove (only North Pole and Firepeak have chains). Prerequisites are empty, so QPE reports the Cove quests as available from the start |
| Firepeak | **Adopted and wired** | `the-volcano-awakens` (`:129`, no prerequisite) and `the-heart-of-firepeak` (`:140-146`, requires `the-volcano-awakens`); chain `firepeak-main` (`:188-194`). Scoring maps both (`scoring/realms.py:77-85`). The Heart's unlock also rides the world change `FIREPEAK_VOLCANO_AWAKENED` (`game_sessions/discovery.py:399-403`) | No QPE test names Firepeak (grep of `test_qpe_*.py`). Two sources of truth for the gate (quest prerequisite and world change); nothing here shows they agree under every path |
| North Pole | **Adopted and wired** | Nine quests, each requiring the previous (`:161-175`); chain `north-pole-main` (`:178-185`); test `quests/tests/test_qpe_cross_realm_db.py:82` | Quest rows come from `load_content` (`react/src/features/content-export/northPoleContent.ts`), not from a seed module (`regions/north_pole_seed.py:14`) |

Comparison: North Pole is a nine-step linear chain in one region; Firepeak is a two-step chain
across two regions. The Cove has two unchained quests. The registry is in-process and never
persisted (`realm_integration.py` docstring), so a prerequisite change needs a code change and a
release, not an admin edit. Whether that is wanted is an owner question (section 9).

## 5. CAPE and content authoring (`cape`, ADR-096)

Code: `lai/apps/cape/` (`contracts.py`, `services/registry.py`, `publication.py`, `versioning.py`,
`validation.py`, `review_workflow.py`, management commands `cape_refresh_registry` and
`cape_validate_drafts`). Contracts declare engines and kinds such as quest, `area-puzzle`,
`area-copy`, `npc` (`cape/contracts.py:89-108`, `:156-160`).

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Available but not applicable** (content reaches the database by seed and import, not through CAPE) | `load_content` (quests, NPC catalog), `seed_treasure_rush` (DRAFT rows, code-authored layout and stages in `regions/treasure_cove_layout.py`, `treasure_cove_stages.py`), `pips_treasure_seed.py`, `seed_npc_pip --publish`, `publish_treasure_rush` (dev-only). Nothing under `lai/apps/cape` names the Cove (whole-word grep for treasure, cove and treasure_rush finds no match) | No CAPE test for Cove content. Spatial layouts are not Django-administered by design (CLAUDE.md section 20) |
| Firepeak | **Available but not applicable** | `seed_firepeak` (`regions/firepeak_seed.py:394`) and `seed_firepeak_heart` (`regions/firepeak_heart_seed.py:135`) create DRAFT rows, create-only; `publish_firepeak*` dev-only (`regions/management/commands/publish_firepeak.py:10`); first revision written with origin SEED (`regions/seeding.py:21-56`); registry `core/seed_registry.py:241-263`. CAPE registers the `regions` engine kinds `area-copy`, `area-puzzle`, `castle-event` (`cape/contracts.py:100-108`) | Nothing in `cape/` names Firepeak. Whether Firepeak rows appear in the CAPE registry depends on `cape_refresh_registry` after a revision publish (*inferred*, not run) |
| North Pole | **Available but not applicable** | `load_content`, `seed_north_pole` (DRAFT, `regions/north_pole_seed.py:14-15`), `seed_npc_north_pole`, `publish_north_pole` (dev-only, `seed_registry.py:286-289`), `seed_north_pole_sound`. Layout versioning uses `scene["northPoleVersion"]` against `layout.LAYOUT_VERSION` (`north_pole_seed.py:47-75`). Tests `regions/tests/test_north_pole_seed.py`, `test_north_pole_layout.py`, `test_north_pole_puzzles.py`, `test_north_pole_assets.py` | Nothing in `cape/` names North Pole. North Pole's `upgrade_north_pole` rewrites spatial scene keys only (LAI-10 section 3) |

Comparison: the same three-step path for both (`load_content`, create-only DRAFT seed, dev-only
publish). The difference is size: North Pole has 27 puzzles and 5 chests; Firepeak has puzzles only,
in two regions. Neither is CAPE-managed. Adopting CAPE for puzzle parameters, NPC releases or
quests is additive and authoring-side only, and it does not change a child's play. It is a
content-team decision (section 9), not a blocker.

## 6. EML (Educational Mechanics Library, `eml.v0`)

Code: `lai/apps/regions/mechanics.py` (flag `:42`, `enabled()` `:398`, `PUZZLE_LIBRARY`
registrations `:808-817`, `report_puzzle_attempt` `:1081`, `report_chest_attempt` `:1086`),
`regions/puzzles.py`. Grading in production is legacy: `game_sessions/play.py:434` (chest,
`grade_answer`) and `:910`, `:920` (puzzles, `puzzles.grade`). EML only observes after grading
(`play.py:443`, `:950`); each report does nothing while the flag is off. Learning evidence is
written regardless (`record_puzzle_evidence`, `play.py:948-949`). No production caller of EML
`check_answer` exists other than a wrapper at `mechanics.py:901`.

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Available but not applicable** (definitions registered; graded by legacy code; observation only when on) | Puzzle kinds `COLLECT_OBJECT`, `CHOOSE_ANSWER`, `ORDER_SEQUENCE` (`regions/treasure_cove_stages.py:1053-1075`); chests grade through `grade_answer`. Tests `regions/tests/test_mechanics_library.py`, `test_mechanics_outcomes.py`, `test_treasure_cove_stages_content.py` | No test that Cove grading is identical with EML on and off beyond the generic ones |
| Firepeak | **Available but not applicable** | Volcano: `OBSERVE_FEATURES`, `PLACE_PLATFORMS`, `VALVE_SEQUENCE`, `COLLECT_OBJECT`, `RETURN_TO_NPC` (`regions/firepeak_seed.py:612-685`); Heart: `OBSERVE_FEATURES`, `CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `COLLECT_OBJECT`, `RETURN_TO_NPC` (`firepeak_heart_content.py:20-24`). Tests `regions/tests/test_puzzle_kinds.py`, `education/tests/test_puzzle_evidence.py` | No Firepeak test of grading unchanged with EML on versus off (*inferred* from file names). Some kinds (`PLACE_PLATFORMS`) may be jump-dependent and excluded by DAD |
| North Pole | **Available but not applicable** | 27 puzzles in `_TABLE` (`regions/north_pole_puzzles.py:3175`, counted by regex) using `CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `OBSERVE_FEATURES`, `RETURN_TO_NPC`, `PLACE_PLATFORMS`, `COLLECT_OBJECT`; five chests (`north_pole_seed.py:104`): `np-workshop-gift-chest`, `np-mountain-lever-1`, `np-mountain-lever-2`, `np-replay-workshop-sums`, `np-replay-lake-count` | No North Pole EML test. The generic EML tests do not name the realm |

Comparison: the three realms share the same kinds, so EML coverage is a registry question, not a
per-realm one. A per-realm difference: only the Cove and North Pole have chests; Firepeak has none.

## 7. ALE (Adaptive Learning Engine, `ale.v0`)

Code: `lai/apps/education/ale.py` (flag `:58`, gate `:568-573`, `adaptive_enabled` `:576`),
`director.py`, `outcome_evidence.py` (subscribed from `education/apps.py:9-18`), `ale_levels.py`
(shared constants, not flag-dependent, used by `ai/services/learner.py:25`, `scoring/*`,
`analytics/services.py:40`). The gate is the flag plus the parent's adaptive switch
(`learning_profile.adaptive_enabled`); off returns a deterministic `FALLBACK`.

| Realm | Status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove | **Adopted and wired through DAD only (flag off, client not wired)** | `cove._hint` (`cove.py:279`) and `dad/ports.py:77` (`default_learning_engine`); test `education/tests/test_ale_treasure_cove.py`, `quests/tests/test_dad_ale.py` | The only production consumer of the ALE public API is DAD. Everything else uses `ale_levels` constants |
| Firepeak | **Available but not applicable** | Same generic path. Learning evidence for Heart puzzles is recorded independent of ALE | No Firepeak ALE test. The volcano puzzles carry no skill tags (no "skill" hits in `firepeak_seed.py`), so ALE has nothing to recommend for them |
| North Pole | **Available but not applicable** | Same generic path; tests `education/tests/test_ale*.py`, `test_outcome_evidence.py`, `test_director.py` none specific to North Pole | No North Pole ALE test |

`outcome_evidence` (the consumer of EML outcomes) does nothing while `LAI_ALE_ENABLED` is off, and
EML outcomes are only emitted while `LAI_EML_ENABLED` is on. So the EML-to-ALE evidence chain is
doubly dark.

## 8. Learning content and age bands (as seeded)

| Realm | Bands seeded | Skills tagged | Evidence |
|---|---|---|---|
| Treasure Cove | SPROUT, PATHFINDER, EXPLORER (all three) | `counting-sets`, `addition-within-ten`, `subtraction-within-ten` | `regions/pips_treasure_seed.py:72-118`, `regions/treasure_rush_seed.py:144-170`. Every Cove challenge has all three bands. The bridge adventure launches once per band |
| Firepeak | **PATHFINDER and EXPLORER only; no Sprouts** (FP-D2) | Volcano: none tagged. Heart: per-band `SKILLS` table (`firepeak_heart_content.py:1271-1341`, applied by `_with_skills` `:1344`), for example `patterns`, `multiplication-facts`, `addition-within-ten`, `addition-within-100`, `shapes-and-geometry`, `earth-science`, `simple-circuits`, `sequencing`, `reading-comprehension` | `regions/firepeak_seed.py:432`, `firepeak_heart_seed.py:173`; reasons `docs/firepeak/CURRICULUM_AUDIT.md` |
| North Pole | SPROUT, PATHFINDER, EXPLORER in one region | 23 quiz entries with three band objectives each, plus chest skills (`counting-sets`, `addition-within-ten`, `subtraction-within-ten`) | `regions/north_pole_puzzles.py:25`, `:156-159`; `north_pole_seed.py:100-117`; `docs/north-pole/CURRICULUM_AUDIT.md` |

Band names map to ages as SPROUT 3-4, PATHFINDER 5-6, EXPLORER 7-8 (`users/models.py:39-41`).
Firepeak's missing Sprouts band is a documented owner decision (FP2-O4, open), not a defect of
this audit. This means a Sprout child has nothing to do in Firepeak, and DAD has nothing to pick
there.

## 9. Gaps and owner decisions (consolidated)

Nothing here is a defect found in shipped behaviour. The gaps are where an engine would need more
before it could be used for the realm. None is fixed in this phase.

Gaps:
1. **No client reads `dad/next`** for any realm, so DAD cannot influence a child yet, even with the
   flag on.
2. **`nge_adapters`, `qpe_adapter`, `lwe_adapter` have no production caller**, so NPC dialogue is
   independent of ALE, WSE, EML and DAD for every realm.
3. **Grading bypasses EML** for all realms; EML observes only. Moving grading into EML would be a
   behaviour change and needs the owner.
4. **No Firepeak or North Pole test** for DAD, ALE or EML with a flag on; the Cove is the only
   reference (`test_dad_treasure_cove.py`, `test_ale_treasure_cove.py`, `test_wse_treasure_cove.py`).
5. **No realm is CAPE-managed.** Seeds create DRAFT rows directly.
6. **No QPE chain for the Cove**; the QPE registry is code-only, so a prerequisite change is a
   release.
7. **Firepeak volcano NPC and some Firepeak NPC text live in TypeScript**; whether a client path
   shows them instead of the server's dialogue is *inferred*, not verified.
8. **The published state is unknown.** `publish_*` commands are dev-only, so what is published in a
   deployed environment cannot be read from the repository.

Owner decisions (recommendations are mine; none is taken):
- **(A) Per-realm activation.** DAD, EML and ALE have no per-realm flag. Activating any of them
  affects all three realms. Recommendation: keep all off; decide a realm-scoped switch, or
  accept all-realms, before anything is turned on. Runbook: `docs/engineering/ds9-flag-activation-runbook.md`.
- **(B) Firepeak Sprouts (FP2-O4).** Open in `docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md:90-104`,
  with FP2-O1, O6, O7 and O8 (keep or retire the shipped Firepeak). Not decided here.
- **(C) North Pole backfill (FPV-D10).** `docs/north-pole/CURRICULUM_AUDIT.md:202`: backfilling
  earlier solves is an owner decision. Not proposed.
- **(D) North Pole 2.0.** `docs/NORTH_POLE_2_GAME_DESIGN.md` (approved in part 2026-12-01) is out
  of scope; its open decisions are in `docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md`.
- **(E) Adapter wiring and EML-owned grading** (gaps 2 and 3) are code changes with a behaviour
  risk. Each needs a manager go and, for grading, the owner.
- **(F) ADR status.** ADR-086, 088, 089, 091, 092 and 096 are Proposed or Reserved in
  `docs/DECISIONS.md` (registry lines 111-121) although their code is on `main`. This is an
  owner and ADR item, not a defect.

## 10. Related facts for the integration branch

- Flag-off identity for DAD, ALE and EML is pinned by `test_nge_flag_off_defaults.py` and
  `core/tests/test_ds9_production_independence.py`. Nothing found leaks with the flags off.
- North Pole's known product gaps (no star-fragment progress line, `/quests` page lacks North Pole
  quests, cosmetics not equippable) are in `docs/north-pole/NORTH_POLE_OWNER_QA.md` section 4 and
  are not engine adoption items.
- `docs/engineering/integration/cross-engine-contracts.md:239` (G2) and
  `docs/engineering/integration/next-generation-engines.md:466-474` record that North Pole has
  puzzles and evidence but no lifecycle launch point. This overlaps LAI-10's checkpoint question.

No security, child-privacy, data-deletion or production-readiness defect was found. No child data,
names or secrets appear in this document.
