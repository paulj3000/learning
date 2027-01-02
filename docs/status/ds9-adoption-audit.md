# DS9 adoption audit: what is mounted in which realm

Owner: LAI-10. Baseline: `main` 2e096f48. Production Readiness package 1 (Trello #589). Feeds LAI-14's
Production Readiness matrix. Status words are kept separate and are never upgraded here: this
document says what code is **mounted** (a production call path exists), not that anything is
Integration Complete, Owner QA Passed or Production Ready.

Method: every row was checked against code (file and line given); the claims in
`docs/status/2026-12-17-ds9-00-acceptance-matrix.md` and `docs/lwe/realm-migration-matrix.md` were
read first and re-verified, not copied. Test counts are `def test` counts (nothing was run for this
audit). "Mounted" means a production route, hook, signal or command calls it.

**Update 2026-12-31 (PR state read from the GitHub API).** This audit is a point-in-time reading of
`main` 2e096f48. Since then #633 (ADR package), #639 (independence guard and runbook) and #644 (LWE day
cycle in Pirate Builder Bay, `VITE_LAI_LWE_ENABLED`, off by default) are merged, as are #641, #643, #609
and #631. Where a row below says LWE is mounted nowhere, read it as true at 2e096f48; since #644 the
bay manifest binds one extension behind that flag. The current table is
`docs/status/ds9-engine-adoption-table-2026-12-30.md` (#663).

## 1. Headline

- **No DS9 engine has its own on/off flag.** `lai/config/settings/base.py` has no QPE, NBDE, LWE,
  OIE, LAE or CAPE setting. What gates each engine is shown per engine below. The only engine
  flags are NGE or CAE: `LAI_WSE_ENABLED`, `LAI_SCORING_ENABLED`, `LAI_CAE_ENABLED`,
  `LAI_AI_ADVENTURE_*` (all default off), and `LAI_EML_ENABLED`, `LAI_ALE_ENABLED`,
  `LAI_DAD_ENABLED` which are read with `getattr(settings, ..., False)`.
- **Mounted in production, realm-agnostic:** LAE analytics (parent dashboard). The QPE journal
  **API** exists on the server, but no mounted client reads it (corrected 2026-12-30; see the
  QPE section).
- **Mounted per realm:** NBDE (served NPC runtime) in Treasure Rush, North Pole, Firepeak and
  Storykeeper Castle only. OIE registry only in Treasure Cove.
- **Not mounted anywhere:** LWE (no consumer), OIE prompt UI (playground only), the AI Adventure
  Engine client, CAPE for realm content.
- **The 2026-12-17 acceptance matrix over-claims in four places** (section 4).

## 2. Engine by realm

Legend: **M** mounted (production call path); **L** legacy path still in use; **-** not mounted;
**n/a** not applicable. "Gate" is what turns it on.

| Realm | QPE | NBDE | LWE | OIE | LAE | CAPE |
|---|---|---|---|---|---|---|
| Welcome Harbor | - (no registry entry) | L (`islandNpcs.ts`, `NpcConversation`) | - | - | M (dashboard, realm-agnostic) | - |
| Pirate Builder Bay | - | L | - | - | M | - |
| Wonderwild Forest and Hive | - | L | - | - | M | - |
| Storykeeper Castle and Writing Room | - | M (Quill, Orion, Ember via `useCastleNpcs`) plus L (`castleNpcProgress`) | - | - | M | - |
| Bolt's Workshop | - | L | - | - | M | - |
| Clockwork Harbor | placeholder stub only | L | - | - | M | - |
| Dragon's Sanctuary | placeholder stub only | L | - | - | M | - |
| Fossil Ridge Camp | - | L | - | - | M | - |
| Treasure Rush (Cove, Crocodile Creek, Pirate's Leap) | prerequisites registered (`realm_integration.py:105-122`) | M (`RegionPlayCompanion`, Pip) | - | registry installed in Treasure Cove only (`treasureCoveAdventure.json:11`); no prompt UI | M | - |
| North Pole | prerequisites registered (np-q01 to np-q09) | M | - | - | M | - |
| Firepeak and Heart | prerequisites registered | M | - | - | M | - |

Realm-agnostic mounts: the LAE analytics routes under `children/<id>/analytics/`. (The
`/island/:childId/quests` route (`AppRoutes.tsx:419-422`) renders the **legacy** `routes/QuestJournal.tsx`,
not the QPE client; corrected 2026-12-30.)

## 3. Engine summaries

### QPE (ADR-091)
- **Caller:** `QuestJournalView.get` (`lai/apps/quests/views.py:235`) to `QuestProgressionEngine`;
  React `features/quest-journal/questJournalApi.ts`, **which nothing outside its own folder imports**
  (corrected 2026-12-30: the live `/quests` route is the legacy journal). `CompleteObjectiveView.post` (`views.py:204`)
  exists with **no React caller**. Realm gameplay progression does not use the QPE class: it uses
  `apps.quests.services` and `engine` (`game_sessions/play.py:46-47`, `discovery.py:36-38`).
- **Gate:** none (read-only journal and availability, always on). QPE adapters to WSE, ALE, EML and
  DAD (`qpe_service.py:544-604`) are Protocol stubs.
- **Tests:** `apps/quests/tests/test_qpe_*.py` (about 60) plus `test_engine.py`,
  `test_quest_state_api.py`; React tests under `features/quest-journal`.
- **Gaps:** QPE-06 to 09 and 13 deferred; six realms have no registry entry; `complete_objective`
  unused.

### NBDE (ADR-092)
- **Caller:** `useNpcSceneHost` from `RegionPlayCompanion.tsx:536` (Treasure Rush, North Pole,
  Firepeak) and `castleTale/useCastleNpcs.tsx:86` (Castle).
- **Gate:** a published NPC release. No release means an empty scene (`npcApi.ts:28`), so the
  realm shows its legacy NPCs. `LAI_CAE_ENABLED` gates only the appearance path.
- **Legacy still live** in Welcome Harbor, Pirate Builder Bay, Wonderwild, Dragon's Sanctuary,
  Fossil Ridge, Bolt's, Clockwork Harbor (`WorldActionPanel`, `NpcConversation`,
  `features/npc/content`). Welcome Harbor Pip is a manifest NPC with no NPC Manager row.
- **Adapters** `lwe_adapter.py`, `qpe_adapter.py`, `nge_adapters.py` import only `typing`; nothing
  outside `apps/npcs/tests` imports them. "NBDE x LWE integrated" means Protocol contracts plus tests.
- **Tests:** `apps/npcs/tests` (422 `def test`; the earlier matrix says 560 passing, not re-run
  here); React `features/npc-manager/**`.

### LWE (ADR-093)
- **Mounted: nowhere.** `livingWorldCapability` (`game/src/environment/livingWorld.ts:106`) is in
  no registry; `react/src/features/living-world/*` has zero importers; `useLivingWorldProfile`
  fetches `/api/v1/living-world/profiles/<realm>/` but nothing calls it.
- **Gate:** a published `RealmEnvironmentProfile` row. No seed or migration creates one, so every
  route answers 204 (and clients do not call it).
- **Tests:** `game/src/environment/*.test.ts`, `apps/living_world/tests/test_models.py` (12). No
  API test, no React test.
- **Gaps:** see section 5.

### OIE (ADR-094)
- **Engine:** `interactableRegistryCapability` is in the standard registry
  (`registerGameplayComponents.ts:33,51`); a realm gets it only if its engine definition lists
  `oie.interactableRegistry`. Only Treasure Cove does.
- **UI:** `useInteractAction` and `InteractionPromptOverlay` are used only by the dev playground
  (`/dev/game-engine`). No realm route uses them.
- **Django:** nothing (the only reference is `apps/cape/contracts.py:218`).
- **Gate:** the per-realm capability list. **Tests:** `game/src/interaction/*.test.ts`, React
  `features/game-engine/interaction/*`.

### LAE (ADR-095)
- **Analytics:** mounted. Routes `children/<id>/analytics/*` (`config/urls.py:43`); `post_save` on
  `SkillEvidence` updates history (`analytics/signals.py`); consumed by the parent dashboard
  (`LearningAnalyticsPanel`). Gate: none. Tests: `apps/analytics/tests`.
- **AI Adventure Engine** (separate): server route `children/<id>/adventure/director/`; gated by
  `LAI_AI_ADVENTURE_ENGINE_ENABLED` and `LAI_AI_ADVENTURE_ENGINE_REALMS` (defaults off and empty),
  authored components only for Treasure Rush and Firepeak. **No React caller**
  (`features/director/adventureEngine.ts` has no non-test importer).

### CAPE (ADR-096)
- **Callers:** `apps.py` registry bootstrap, admin, two management commands, and CAE publishing
  (`characters/publishing.py:156`). **No URLs, no React, no realm publish path** uses it
  (`regions/*_publish.py` do not import it).
- **Gate:** none. **Tests:** `apps/cape/tests` (ten files). Hooks `validation_hook` and
  `dependency_hook` deferred; CAPE-08 blocked on LAI-0805.

## 4. Corrections to the 2026-12-17 acceptance matrix

1. "Built-in profiles in `envProfile.ts`": false. `envProfile.ts` exports only
   `DEFAULT_ENVIRONMENT_PROFILE`, `DEFAULT_AUDIO_PROFILE` and validators. `REALM_PROFILES` exists
   only in `game/src/environment/livingWorld.test.ts:24`.
2. `living_world/views.py` with `ChildScopedAPIView`: does not exist. The app uses `api.py`
   function views with `IsAuthenticated`, not child-scoped, and returns 204 today.
3. "OIE Django service registry tested": no such code. OIE has no Django side.
4. "NBDE, QPE, LWE adapters integrated": Protocol stubs with no production importer.

## 5. Living World Engine: where to integrate (package 2)

Per-realm environment code today (all drawn by `createLocationEngine.ts`): Welcome Harbor and
Pirate Builder Bay set only `environment.backgroundColor`; Wonderwild, Bolt's, Fossil Ridge,
Clockwork and Dragon's Sanctuary have curated lighting (Clockwork and Dragon's also lighting
variants); the Castle and Writing Room have indoor lighting and motes; North Pole and Firepeak
already run engine weather or particles through the bridge (`northPoleWeatherParity.test.ts` pins
snow counts).

Ranking (lowest risk first):
1. **Pirate Builder Bay** (recommended). Least existing environment code, so nothing to conflict
   with; manifest realm with parity tests (`pirateBuilderBay.engine.test.ts`,
   `pirateBuilderBayParity.test.tsx`); no NPC Manager or server-published coupling. A legacy 2D
   route exists, so the flag applies to the explore route only.
2. Welcome Harbor: equally bare, but the hub with the most traffic and the
   `harbor.bridge.repaired` dependency; keep for after a first realm.
3. Fossil Ridge Camp or Wonderwild Forest: outdoor, but curated lighting must be preserved.
4. Treasure Rush: server-published, needs a flag in the scene.
5. North Pole, Firepeak: risk of doubling snow or ash. 6. Avoid: Castle, Writing Room, Bolt's,
   Clockwork, Dragon's Sanctuary.

## 6. NGE independence (package 5 input)

- Flags in `base.py` default off. `apps/game_sessions/tests/test_nge_flag_off_defaults.py` (5
  tests) asserts the WSE, ALE, EML, DAD and DAD-AI-selection defaults; `#639` (merged) closed the
  gap this section once noted by adding `LAI_SCORING_ENABLED`, `LAI_CAE_ENABLED` and
  `LAI_AI_ADVENTURE_*` to `apps/core/tests/test_ds9_production_independence.py`'s own defaults
  check.
- Non-NGE production code that references NGE modules, as found by the tripwire test in #639 (absolute
  imports and dotted-path strings): `quests/dad/ports.py` reaches `apps.game_sessions.wse`,
  `apps.education.ale` and `apps.regions.mechanics` by lazy dotted-path string (DAD routes 404 while
  `LAI_DAD_ENABLED` is off); `education/ale.py`, `education/outcome_evidence.py`,
  `game_sessions/play.py` and `game_sessions/services.py` use `apps.regions.mechanics` (EML, off);
  `core/seed_registry.py` imports `apps.scoring.models`. `play.py` and `play_views.py` also hold
  `wse_enabled()` branches in live region-session routes (relative imports, same app). `apps.scoring`
  is installed, routes included and signals connected, but they schedule nothing when off.
  (An earlier draft of this audit listed `education/apps.py` and `dad/cove.py` as importers; the test
  showed they are not.)
- **Client claim POSTs** (`gameplayClaimSink.ts`) are facts for Django, not scoring calls, and are
  not gated by `LAI_SCORING_ENABLED`; scoring reads the stored records downstream, and its signals
  schedule nothing while the flag is off (`apps/scoring/signals.py`).

## 7. World-state persistence map (package 3 input)

Server: `progression.WorldChange` (append-only; `children/<id>/world-changes/`),
`progression.WorldState` (`children/<id>/world-state/`, GET and PATCH, `last_checkpoint_id`),
`game_sessions.AdventureSession` (`checkpoint_id`, REGION sessions can pause and resume),
`quests.QuestProgress`. WSE region state is a read view in `game_sessions/wse.py`, not a model.

Client: `ThreeLocationWorldView.loadWorldSnapshot` (`Promise.allSettled`, keeps last known keys on a
failed read, shows "We could not load your island progress just now." rather than building a scene
that depends on unknown world changes); `checkpointSaver.ts` (one saver per child, coalesce, retry,
flush); `safeSpawn.ts` (visit checkpoint, then portal arrival, then saved checkpoint). Nothing is
stored in localStorage. Re-login refetches.

Known test gap: no dedicated test that switching child resets the world snapshot (the URL carries
the child id and `checkpointSaverFor(childId)` isolates savers).

## 8. Not verified

- Per-realm NPC content for Pirate Builder Bay, Wonderwild, Dragon's Sanctuary, Fossil Ridge and
  Bolt's: no NPC Manager seeds found, not traced further.
- The numeric totals in the acceptance matrix (9222, 8456, 1282): not re-run.
