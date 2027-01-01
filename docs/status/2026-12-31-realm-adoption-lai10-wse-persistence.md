# Realm engine adoption, Phase 1: WSE, persistence, checkpoints, world state and rollback (LAI-10 section)

Status: Draft. Read-only audit, docs only, no code. Audited at `main` SHA `f234a26a` (branch
`integration/realm-engine-adoption-firepeak-treasure-cove`). Realms: Treasure Cove, Firepeak, North
Pole. Flags stay off, CAE is out of scope. North Pole shipped behaviour does not change; North Pole
2.0 content is out of scope. Facts below were read from the code by path. Nothing was run for this
audit, so no test results are claimed.

This section covers the WSE (World State and Checkpoint Engine, `wse.v0`, ADR-087) and the
persistence, checkpoint, world-state and rollback questions. The other nine engines (ALE, EML, DAD,
QPE, NBDE, LWE, OIE, LAE, CAPE) belong to the other agents' sections and are not judged here.

## 1. The engine, its flag and its storage

- Read port: `lai/apps/game_sessions/wse.py`. Read only ("no second progress model, no new table").
  Child route: `wse_views.py`, `GET children/<id>/scenes/<scene>/checkpoint/`.
- Writes exist only in `lai/apps/game_sessions/play.py`: `save_region_checkpoint` (~725) and
  `start_over_region_session` (~759). Both call `_require_wse()` and raise `WseDisabled` (404) if reached with the flag off, but the view only reaches them when the flag is on (below).
  Routes: `play_views.py` (`WSE_ACTIONS = ("checkpoint", "start-over")`). Client:
  `react/src/api/play/playApi.ts` `saveRegionCheckpoint`, used by
  `react/src/features/region-play/useRegionPlay.ts`.
- Flag: `LAI_WSE_ENABLED = env_bool("LAI_WSE_ENABLED", False)`, `lai/config/settings/base.py:510`.
  Default OFF. Pinned by `game_sessions/tests/test_nge_flag_off_defaults.py` and
  `core/tests/test_ds9_production_independence.py`.
- Flag off: checkpoint reads answer `source="FALLBACK"` with today's values, the `checkpoint` and `start-over` actions are not WSE routes (`play_views.py:174` takes the WSE branch only when the flag is on), so they fall through to the old lifecycle action route: 400 with a body, 409 `invalid_transition` with an empty body, nothing changed (pinned by `test_wse.py:143`), and
  the region session body carries no `checkpointId`, `actions` or `checkpoints`.
- Storage, no WSE migration (ADR-087): `AdventureSession.checkpoint_id` (`game_sessions/models.py`,
  migration `0011_adventure_attempt_lifecycle`), `progression.WorldState.last_checkpoint_id`, and
  append-only `progression.WorldChange` (unique per child, location, key).
- Accepted checkpoints: only `SpawnPoint` rows (`play.region_checkpoint_ids`, `play.py:717`),
  stored as `<region>:<spot>`.

## 2. Status matrix for the WSE

| Realm | WSE status | Evidence | Gap |
|---|---|---|---|
| Treasure Cove (`treasure-rush-cove`) | Adopted and wired (generic), inert while the flag is off | No region-specific call; generic region play path. Reference tests run with the flag on and off: `game_sessions/tests/test_wse_treasure_cove.py`. Design: `docs/status/2026-12-17-nge-wse-treasure-cove-reference.md` | One authored checkpoint, `cove-landing` (`regions/treasure_rush_seed.py`), so a restore always lands at the entry until more spawn points are authored |
| Firepeak (`firepeak-volcano`, `firepeak-heart`) | Available, generic, not realm-applied | One spawn point each: `base-camp` (`regions/firepeak_seed.py:436`) and the heart's `SPAWN_ID` (`firepeak_heart_seed.py:179`). Only WSE test: `test_wse.py:446` (Heart unlocks only after `FIREPEAK_VOLCANO_AWAKENED`) | No Firepeak test for checkpoint or Start Over with the flag on |
| North Pole | Available, generic, not realm-applied | One spawn point, `np-cp-landing` (`regions/north_pole_layout.py:54`, seeded `north_pole_seed.py:265`). `wse.py` docstring lists it as a published region | The 11 engine checkpoints are client-side and are not `SpawnPoint` rows (list below), so saving one through WSE would be rejected as `unknown_checkpoint`. No North Pole test with the flag on |

The 11 engine checkpoints come from `checkpoint_list()` (`north_pole_layout.py:2106`): nine zone
checkpoints from `_zone_checkpoints()` (`:1919`), `np-cp-landing` (`:1921`), `np-cp-workshop`
(`:1923`), `np-cp-forest` (`:1931`), `np-cp-lake` (`:1939`), `np-cp-stables` (`:1947`),
`np-cp-gingerbread` (`:1955`), `np-cp-mountain` (`:1963`), `np-cp-observatory` (`:1971`) and
`np-cp-finale` (`:1979`), plus two lake banks from `LAKE_BANKS` (`:2072`), `np-course-cp-lake-east`
and `np-course-cp-lake-island`. Only `np-cp-landing` is also a `SpawnPoint`.

Does the client try to save them? Reviewed by LAI-14: `useRegionVisit.tsx:58-61`
(`react/src/features/island-map/three/extensions/regionPlay/`) saves only `PlayerEnteredZone`
zone ids that start with `<regionId>:`, and a refused save is dropped quietly. North Pole ids have
no region prefix (`np-cp-*`), so the client most likely never attempts them. Which zone ids North
Pole emits is not verified.

No engine is forced where there is no use case. North Pole's in-scene checkpoints work today without
the server. Making them resumable through WSE means authoring `SpawnPoint` rows or a new decision
(Phase 2, owner approval), not a code change in this phase.

## 3. World state (WorldChange keys per realm)

- Treasure Cove: `TREASURE_RUSH_COVE_CHEST_OPENED`, `BRIDGE_REPAIRED`, pickups via
  `placement.pickup_change_key`, puzzles via `worldChangeKey` (`game_sessions/play.py` around 457,
  520, 960).
- Firepeak: `FIREPEAK_FEATURES_OBSERVED`, `FIREPEAK_CROSSING_REPAIRED`, `FIREPEAK_STEAM_REDIRECTED`,
  `FIREPEAK_HEART_CRYSTAL_FOUND`, `FIREPEAK_REPORTED_TO_EMBER`, `FIREPEAK_VOLCANO_AWAKENED`
  (`regions/firepeak_seed.py:53`). Heart puzzle keys come from `PUZZLES` in
  `firepeak_heart_content.py`; they were not enumerated here.
- North Pole: `NORTH_POLE_ADVENTURE_COMPLETE` (also the seasonal completion key), chest keys
  `NORTH_POLE_WORKSHOP_GIFTS_CHECKED`, `NORTH_POLE_MOUNTAIN_BRIDGE_ONE`, `_TWO`,
  `NORTH_POLE_REPLAY_WORKSHOP`, `NORTH_POLE_REPLAY_LAKE`, prerequisites and 27 puzzle keys
  (`regions/north_pole_seed.py:96-157`, `north_pole_puzzles.py`). Replay chests never open.
- Layout upgrades (`upgrade_north_pole`, `north_pole_seed.py:46`) rewrite only spatial scene keys,
  so world changes, quests and items survive them.

## 4. Persistence, rollback and erasure

- Start Over is non-destructive by design (ADR-085/087): it abandons the open visit and never
  touches world changes, items, quests, mastery or scoring (`play.py` ~676-800). Abandoned visits
  are kept and hold only a checkpoint code, no coordinates or free text.
- There is no delete route for `WorldChange`. `DELETE world-state/`
  (`progression/views.py:164`) clears only `WorldState.last_checkpoint_id`, not a region visit's
  `checkpoint_id` or any world change. There is no per-child "reset the world" route.
- Child deletion cascades (`core/models.py` `ChildOwnedModel`, `users/deletion.py`), which removes
  sessions, world changes and world state.
- The MLI D6 rule (island selection removal when quest progress is erased) does not touch any of
  this. It reads `WorldChange` and never writes it.

## 5. Tests that exist

- WSE: `game_sessions/tests/test_wse.py`, `test_wse_contract.py` (`tests/contracts/wse-v0.json`,
  `wse_testing.py`), `test_wse_treasure_cove.py`, `test_nge_flag_off_defaults.py`,
  `test_adv_lifecycle_never_erases.py`.
- Treasure Cove: `regions/tests/test_treasure_cove_*`, `education/tests/test_ale_treasure_cove.py`,
  `quests/tests/test_dad_treasure_cove.py`.
- Firepeak: `regions/tests/test_firepeak.py`, `test_firepeak_heart_layout.py`,
  `test_firepeak_heart_play.py` (includes a v2 save upgrade test), `test_firepeak_heart_seed.py`,
  `game_sessions/tests/test_heart_of_firepeak_security.py`.
- North Pole: `regions/tests/test_north_pole_seed.py`, `test_north_pole_layout.py`,
  `test_north_pole_puzzles.py`, `game_sessions/tests/test_region_catalog_completeness.py`. Not
  found: any North Pole WSE test, and any `test_north_pole_play`.

## 6. Gaps and findings for the matrix

1. Flag-off identity is pinned for all three realms (tests above). Nothing found that leaks with the
   flag off.
2. Firepeak and North Pole have no WSE-on tests. A Phase 2 step would copy the
   `test_wse_treasure_cove.py` pattern (flag off and on).
3. Only one authored checkpoint per realm. Meaningful resume needs authored `SpawnPoint` rows (content),
   and for North Pole a decision on whether the 11 client checkpoints become server checkpoints.
4. No child erasure path for world state other than account-level cascade. Whether a "reset world"
   is wanted is an owner decision (it would touch the append-only `WorldChange` rule and the WSE
   G19 refusal); this audit proposes nothing.
5. Carry-over from Firepeak to North Pole: the generic WSE applies unchanged; the Firepeak Heart
   pattern (layout, content, play test, save-compat test) is the model for a North Pole play test.
   Differences: Firepeak has two regions with a progression gate; North Pole is one region for all
   three age bands with no cross-region gate found.
6. `docs/NORTH_POLE_2_ENGINE_REQUIREMENTS.md` (Proposed, 2026-11-30) has no WSE, persistence or
   rollback content, so North Pole's persistence is described here from code only.
7. ADR-087 is still "Proposed" in `docs/DECISIONS.md` (registry line 112, text at line 5502) although
   the WSE code is on `main`, and the status file `docs/status/2026-12-16-nge-wse-world-state-engine.md`
   still says "NOT merged". This is an owner and ADR item, not a defect of this document.

No security, child-privacy, data-deletion or production-readiness defect was found. Items 3 and 4
are owner decisions, not defects: (A) North Pole's in-scene checkpoints stay client-side, or are
authored as server `SpawnPoint` rows (the same question in smaller form for Firepeak and Treasure
Cove); (B) a world reset path, recommended out of scope.
