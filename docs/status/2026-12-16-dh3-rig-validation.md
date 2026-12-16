## D-H3 automated humanoid rig validation and the Finn designer specification (2026-12-16, `feature/LAI-DH3-rig-validation`, base main `5d1653fa`), NOT merged

Status: draft PR, Development Complete pending peer review (LAI-14). It was taken over from
LAI-14 for QA-STAB-01 (owner-authorized 2026-12-16), and builds on the humanoid pipeline review
(`docs/assets/humanoid-npc-pipeline-review.md` §6 and §8, draft PR #492). Nothing was purchased,
commissioned or deployed. No third-party model was committed.

- **Rig validation** (`lai/apps/assets/rig_validation.py`, called from `validate_model`).
  - Pure Python, standard library only, no new dependency.
  - Runs on every Asset Library upload that has a definition, after the structural checks pass,
    like the advisory budgets. The background processor and the parity corpus are unchanged.
  - **Blocking errors**, for any model with a skin or animation: the nine `skin_*` and
    `clip_target_missing` codes, covering skin joints, skeleton, inverse bind matrices,
    JOINTS/WEIGHTS types and counts, joint indices in range, negative or non-finite weights, and
    tracks for missing nodes.
  - **Warnings**, report-only per D21 section 6 and OD-1, chosen by kind. A `character` gets:
    no skin, more than 60 joints, more than 4 influences, unnormalized weights, the 17 semantic
    joints unresolved, joint names colliding after three.js sanitising, root motion, loop seams,
    and the role minimum clip set missing. A `character` or `prop` gets a texture side over
    2048 px. That value is a proposal for the owner.
  - **Bounded decoding.** Past the limit, a check is skipped with `rig_check_skipped`. Findings
    never echo joint or mesh names.
  - **Category selection.** An unrigged prop gets no rig finding. An unrigged character gets a
    `rig_missing` warning, never an error.
  - **Profiles.** `d21-test-rig` matches `RIGGED_TEST_CHARACTER_JOINT_MAP`, and a test keeps the
    two in step. `mixamo` is the profile D21 section 2.2 asked for first.
  - Codes and severities: `docs/processing/GLB_VALIDATION.md` section 8. The character standard
    section 6 is updated to "implemented in part".
- **Finn designer specification** (`docs/FINN_DESIGNER_SPECIFICATION.md`): Status Proposed, for
  the owner. Nothing is purchased or commissioned, and no Finn-specific code is needed. It covers:
  - deliverables and editable sources;
  - the rig and the 17 joint names;
  - clips and the NPC state map;
  - scale, orientation and origin;
  - materials, budgets and Three.js notes;
  - rights and OD-7 provenance;
  - Blender export, delivery, and an acceptance checklist that maps each requirement to a D-H3
    or existing code, or to manual review.

  Values the repo does not set (texture size, materials, clip lengths, revision rounds) are
  marked "owner to agree".

Tests (targeted, by path, own database):
- `apps/assets/tests/test_rig_validation.py`: 39 passed. It uses synthetic rigs built in the test
  with `tests/processing/glb_builder.py`.
- Regression: `test_validation`, `test_model_budgets`, `test_glb_processing_parity`,
  `test_admin_validation`, `test_real_bundled_models`, `test_model_validation_canonical`,
  `test_model_validation_results`, `test_geometry_conventions`, `test_async_upload`,
  `test_import`, and `apps/npcs`: 873 passed.
- Mutation: with the `_check_rig` call removed, 29 of 39 fail. The 10 that pass are the "no
  warning" cases and the pure helpers.
- `ruff check` and `ruff format` are clean, and `make docs-check` passed.

Deferred to merge readiness: full Python suite, full lint, CI.

Open, for the owner:
- the texture budget value;
- the root-motion and seam tolerances;
- whether the warnings ever block (OD-1);
- an asset "humanoid" flag, so a non-humanoid character is not told about semantic joints;
- storing a recorded joint map (review G2);
- the stale `npc-standard.md` states (`fall`, `land`).

Manual review stays for deformation, look, clipping, facing +Z and height.
