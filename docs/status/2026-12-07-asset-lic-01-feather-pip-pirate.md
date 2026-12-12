## ASSET-LIC-01: CC0 feather replacement and npc-pip-pirate quarantine (2026-12-07)

**Status:** partly implemented, awaiting integration review (LAI-14, branch
`feature/lai-14-asset-management`, on top of `5c53ef9a`, uncommitted). Not merged, deployed or
uploaded. No AWS, no purchase.
- The pirate part (D-LIC-2) is **implemented**.
- The feather part (D-LIC-1) is **blocked**: the session had no web access, so no CC0 candidate
  could be page-checked.

### npc-pip-pirate (D-LIC-2): implemented

- **Provenance search, recorded in `docs/ASSET_LICENCES.md`** ("npc-pip-pirate provenance").
  - One commit added the file (`25c18173`), and it records no source or licence.
  - The file has no `asset.copyright`.
  - Its mesh node is `tripo_node_<uuid>` on a `mixamorig` skeleton. The mesh is probably Tripo AI
    output, which is not confirmed.
  - The licence is not established.
- **Quarantine.** `lai/apps/assets/licences.py` adds `QUARANTINED` and `quarantine_reason`.
  - `publish_refusal` refuses any version of a quarantined asset (`provenance_required`). This
    covers the Admin, commands and imports.
  - `npcs/publishing/snapshot.py` leaves quarantined variants out of a release, and their
    placements take the default variant (Pip: `classic`, `npc-pip`).
  - `npcs/publishing/__init__.py` refuses a rollback to a release that used the pirate.
  - `add_pip_pirate_variant` refuses before it uploads anything.
  - Nothing was deleted: the binary stays in `content/models/`.
- **Tests.**
  - New `lai/apps/npcs/tests/test_pip_pirate_quarantine.py` (6 tests) proves that:
    - the command refuses and changes nothing;
    - the Asset Library cannot publish a version;
    - `seed_npc_pip --publish` ships only `npc-pip`;
    - a pirate placed before the quarantine falls back to `npc-pip` in the next release;
    - a rollback to that earlier release is refused;
    - no file in `lai/`, `content/exported`, `content/schema`, `react/src`, `react/public`,
      `scripts/export-content.ts`, `scripts/release`, `deploy`, `infra` or the `Makefile` names
      it.
  - `test_pip_pirate_variant.py` now runs with the quarantine lifted, so it keeps the command's
    behaviour for when provenance is confirmed.
- **Docs.** Updated the ledger row and section, `ASSET_REALM_MANIFESTS.md` row 25 and the NPC
  note, and `ASSET_LICENSING_REPORT.md` (summary row and L1).

### Feather (D-LIC-1): blocked

- No web access in the session (`curl` refused), so no source page could be opened. No candidate
  was listed from memory: an unchecked URL or licence would be a false ledger entry.
- Recorded instead in `ASSET_LICENCES.md` ("Feather replacement"):
  - the unconfirmed Pixor lead from the owner's 2026-11-15 brief;
  - the search plan (Poly Pizza CC0 only, Kenney, OpenGameArt CC0, the D20 rule for Quaternius);
  - an empty candidate table to fill in.
- `ASSET_REALM_MANIFESTS.md` row 24 and licensing report L2 updated to match.
- Still needed:
  - two page-checked CC0 candidates, and the recommended one;
  - its `model_packs.py` pack with a SHA-256 pin, and its ledger and manifest rows;
  - an upload through Django after the dev environment is deployed.

### Notes for integration

- `scripts/processing/completion_demo.py` and `scripts/processing/bench/optimization_bench.py`
  still read `content/models/npc-pip-pirate.glb` as a local test model. They do not publish it,
  and they are outside this ticket's paths. If the owner wants no use of it at all, switch them to
  another GLB.
- An environment where someone already ran `add_pip_pirate_variant --publish` keeps serving its
  current ACTIVE release until the next NPC publish. The next publish drops the pirate
  automatically.

### Refresh 2026-12-12 (LAI 13)

- LAI 13 (Asset Engine Core Lead) took over PR #307 on `feature/ASSET-LIC-01-pip-quarantine` at
  `781bff3b` on the manager's assignment. No worktree had the branch checked out.
- Merged `origin/main` `8c888709` with no conflicts.
- Checks run by path: `pytest -q apps/npcs/tests apps/assets/tests/test_environment_assets.py`
  (568 passed) and `make docs-check` (passed).
- The feather part (D-LIC-1) is still blocked as above; nothing new was sourced.
