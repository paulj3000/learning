## LAI 16: automated asset validation tests (2026-12-12, `feature/LAI-16-asset-validation-tests`)

**Status: Development Complete (tests only). Not owner acceptance.**

- Baseline `main` `8c888709`. Queue item 2 after the adoption report (PR #347,
  `docs/assets/ASSET-ADOPTION-REPORT.md`).
- New tests (no production code changed):
  - `lai/apps/regions/tests/test_scene_asset_registry.py`: every asset id that a served realm's
    scene or placement snapshot names must be declared in at least one of these:
    - the bundled export (`content/exported/assets.json`);
    - a model pack;
    - a realm stand-in table.

    The check covers the 7 JSON snapshots and the 4 Python scene builders, and counts the implicit
    default ground. An empty `asset_id` must carry placeholder sizes. Each exported id must name a
    shipped file.
  - `lai/apps/npcs/tests/test_animation_maps_name_clips.py`: every seeded NPC animation map must
    use runtime states, and each clip it names must be declared by the model. The NPCs covered
    are Pip, Quill, Orion, Ember, the Pip pirate variant, Firepeak and the 10 North Pole NPCs.
    Where the model file is in the repository, each declared clip must exist in it.
  - `react/src/features/island-map/three/assets/manifestClipFiles.test.ts`: each bundled
    catalogue clip must be authored in its .gltf or .glb file. Quill's scripted castle gestures
    must all be declared clips.
  - `game/src/assetUrls.test.ts`: no bundled asset path, asset file name or storage host may
    appear in `game/src`, which the React guard does not scan.
- Each guard was checked against a deliberately broken input:
  - a renamed North Pole id;
  - Orion's map asking for Talk;
  - a `Talk` clip declared on a model without one.

  Each one failed as expected, then the source was restored.
- Broken paths found: none. Every placed id already resolves, so there was nothing to fix. The
  missing binaries and audio files are ownership and owner-decision items in the report, not
  broken references.
- Checks run:
  - `POSTGRES_DB=lai_lai16 pytest` on the 2 new files: 64 passed;
  - Vitest by path: 12 passed (react, with the existing manifest and URL guards) and 7 passed
    (game, with `boundary.test.ts`);
  - `npm run typecheck` and `game` `tsc --noEmit`: both pass;
  - `ruff check` and `ruff format --check`, and `prettier --check`, on the new files only.
- Deferred to merge readiness: full lint and format, the full suites, build and browser checks.
