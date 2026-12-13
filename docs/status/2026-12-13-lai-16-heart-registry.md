## LAI 16: Heart of Firepeak character models declared once (2026-12-13, `feature/LAI-16-heart-registry`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `271da50d`, which includes #383. This is queue item 4 (registry adoption, one realm per PR). Heart of Firepeak is the last realm in the queue.
- **Problem:** two seeds defined the five character models (`firepeak-flint`, `-kindle`, `-professor-basalt`, `-cinder` and `-ignis`), and the definitions disagreed:
  - `firepeak_heart_layout.ASSET_DEFS`, used by the layout seed: display name "Flint", a description, no clips.
  - `seed_npc_firepeak._model_asset`: display name "Flint (Firepeak)", the stand-in's clips, no description.
  - The first seed to run wrote the row. If the Heart seed ran first, the models had no clips, so the NPC seed's `animation_map_for` kept the whole map. That is the same order dependence #383 fixed for the volcano and the pedestal.
- **Change:**
  - `apps.npcs.firepeak_content.model_asset_rows()` is now the one definition. It has the display name "Flint (Firepeak)", the Heart description, the tag `firepeak-heart` and the clips `CLIPS`.
  - `seed_npc_firepeak` creates its rows from it.
  - `firepeak_heart_seed.seed_asset_rows()` takes them from it too, as it takes Firepeak's own rows. `ASSET_DEFS` no longer lists the five characters; it now holds only the Heart's own 22 models.
  - The snapshot is unchanged: the same 29 ids, in the same order, with the same kinds.
- **Existing databases** keep whatever rows they already have. Nothing is migrated.
  - **Affected:** a database where the Heart seed ran first has the five character rows with no clips and the short names. Today this is harmless, because `animation_map_for` keeps the whole map when a model declares no clips (LAI-13 review).
  - **Read-only check:**
    ```
    python manage.py shell -c "from apps.catalog.models import ContentAsset as A; from apps.npcs import firepeak_content as fp; print(list(A.objects.filter(asset_id__in=fp.model_asset_rows(), clips=[]).values_list('asset_id', 'display_name')))"
    ```
    An empty list means nothing needs fixing.
  - **Fix, only with owner authorisation for that database:** in Django Admin > Content assets, set each listed row's clips to `Idle, Walk, Talk, Wave, Point, Celebrate, ReactHappy, ReactConcerned` and its display name to "<Name> (Firepeak)". No seed or migration changes deployed rows.
- **Tests:**
  - `test_firepeak_heart_seed.py`:
    - each character model takes the NPC content's row, with its clips;
    - no Heart model restates a character model;
    - the database test expects the Heart's models plus the five characters to carry the Heart tag;
    - after a Heart-only seed, each character keeps the shared display name and clips.
  - `test_firepeak_heart_layout.py`: placements resolve against the Heart's own models, Firepeak's models and the character models.
  - `test_scene_asset_registry.py`: the character models count as declared stand-ins.
  - Putting `firepeak-flint` back in `ASSET_DEFS` makes both new unit tests fail, as it should.
- **Checks run:**
  - `POSTGRES_DB=lai_lai16 pytest` by path: 255 passed. Files: `test_firepeak_heart_seed.py`, `test_firepeak_heart_layout.py`, `test_scene_asset_registry.py`, `test_firepeak.py`, `test_firepeak_heart_play.py`, `npcs/tests/test_firepeak_npcs_seed.py` and `npcs/tests/test_animation_maps_name_clips.py`.
  - `ruff check` and `ruff format` on the changed files.
- **Deferred to merge readiness:** full lint and format, the full suites, the build and browser checks.
