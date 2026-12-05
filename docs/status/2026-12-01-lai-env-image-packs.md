## LAI-07 LAI-ENV: environment image packs and the pilot image set (2026-12-01, `feature/LAI-ENV-image-packs`, `main` `d17b530f`)

Status: Development. NOT merged. The set is published in local development only, and is not for realm content until the owner decides the art direction.

- **Image packs:**
  - Code: `apps/assets/image_packs.py` and `manage.py import_image_pack`.
  - Each file is pinned by SHA-256 and stored through `upload_version` with confirmed provenance.
  - Its declared `ImageProfile` is checked against the stored version before it is saved as the default.
  - Materials are authored through `catalog.authoring` (`--staff`).
  - Publishing is local only; nothing goes to S3 without `--allow-shared-storage`.
- **`env-pilot-images`:** 17 files and one material, agreed with LAI 04 on 2026-12-01 (#279, plus the Creek's primitives):
  - 11 CC0 files: 10 ambientCG textures (9 surfaces and one normal map) and one Poly Haven sky;
  - 6 original sprites from a deterministic Pillow script kept with the sources;
  - the material `tr-wooden-dock`: baseColor plus an OpenGL normal.
  - The prepared files total 3.1 MB.
- **Local evidence:**
  - 17 published, 17 profiles, the material published, 0 unresolved.
  - The resolver returns `env-assets/1` `render` blocks (SURFACE, DECAL, SPRITE, BACKDROP, PARTICLE, SKY) and the material with an sRGB colour map and a linear OpenGL normal.
- **Tests:** `test_image_packs` and `test_environment_assets` on PostgreSQL 18: 103 passed.
- **Not done:**
  - The runtime is LAI-ENV-04 (#276, LAI 04, not scheduled).
  - The art direction is an owner decision.
  - Shell sprites and cloud cards are not made.
  - Shared publication needs the owner.
