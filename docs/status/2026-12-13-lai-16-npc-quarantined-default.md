## LAI 16: a quarantined default NPC variant refuses the release by name (2026-12-13, `feature/LAI-16-npc-quarantined-default`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `0c1bc0f6`. A follow-up to LAI-14's review of #439, at the LAI 09 to 16
  manager's direction. NPC compatibility is LAI-16's area.
- **Who is affected on main:** no NPC through a seed.
  - `npc-pip-pirate` is the only quarantined NPC model (`licences.QUARANTINED`).
  - `seed_npc_pip` makes the classic `npc-pip` the default. `add_pip_pirate_variant` refuses
    while the pirate is quarantined, and even before the quarantine it never made the pirate the
    default.
  - A database is affected only if staff made the pirate Pip's default before D-LIC-2 and
    published. Its active release still names `pirate`, so players see the generic placeholder.
- **Measured on main before the change:** a new publish was already refused, but only with
  "pirate-pip has no default model variant", which says neither why nor how to fix it. The
  quarantined default is left out by `shippable()`, so the builder saw no default.
- **Change (`publishing/snapshot.py`):**
  - When a character's default variant has a quarantined model, the build reports one problem
    naming the variant, the model and the quarantine reason, and the two fixes. The problem is
    reported where the builder already reports asset problems (a retired asset, an unpublished
    version), because the release never carries the variant to a later check.
  - Nothing is substituted: the build names no default, and the publish is refused.
  - Fixing it with an Admin edit (another default, or a shippable model) and publishing again
    replaces the active release.
- **Tests (`test_pip_pirate_quarantine.py`):**
  - A pirate default published before the quarantine: the release is refused with that one
    message, no default is picked, and the earlier release stays active.
  - After the Admin edit, the release publishes with the classic default and no pirate.
  - No seeded NPC on main has a quarantined default, and the Pip seed publishes with no
    problem.
  - With the change reverted, the refusal test fails.
- Checks run:
  - pytest (`POSTGRES_DB=lai_lai16`): `test_pip_pirate_quarantine.py`, `test_admin_releases.py`,
    the asset, behaviour, dialogue and voice validation tests, `test_pip_pirate_variant.py`,
    `test_treasure_pip_seed.py` and `test_animation_maps_name_clips.py`: 125 passed.
  - `ruff check` and `ruff format` on the changed files; `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build.
