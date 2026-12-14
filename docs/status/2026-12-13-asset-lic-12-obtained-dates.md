# ASSET-LIC-12: acquisition dates and archived evidence recorded for every declared asset

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `feature/ASSET-LIC-12-obtained-dates`, `../lai-13-obtained-dates`
- **Baseline:** stacked on #414 (`8f1b9de7`), which adds the fields. Merge #414 first.
- **Ruling:** the LAI 09–16 manager, 2026-12-13, under OD-20 (no owner decision needed).
  `obtainedOn` stays a true acquisition date. Use the ledger's download date, or its
  licence-check date marked approximate. Record the 2026-12-13 re-verification separately, and
  never as `obtainedOn`.

## Changes

- New `lai/apps/assets/acquisition.py`: the rules, the `obtainedOnSource` values
  (`ledger-download`, `ledger-check`), and the archive path helpers.
- `ModelPack` and `SoundPack` gain `obtained_on_source` and `evidence_archived_on`. A poly.pizza
  model pack takes each model's own page capture (`evidence_is_page_capture`). A sound takes its
  own Freesound capture, and can override its pack's date: the creek pack's P0 batch was checked
  a day before the rest.
- The declarations now carry the values for all 52 assets with evidence: 19 models and 33 sounds
  (the table is in the evidence README). The 10 nature models, `feather` and `npc-pip-pirate`
  have no evidence and stay empty.
- `asset_licence_audit --declared --release-evidence` now lists 12 rows, not 64: only those.
- Ledger "Adding a third-party file" and the evidence README record the rule.

## Tests

- New `apps/assets/tests/test_acquisition_dates.py`. For every record:
  - the date is earlier than the archive date, never the re-verification, and at or before the
    licence check when approximate;
  - the archive exists, and its capture matches the asset's own page and its hash, or it
    is a README-hashed CC0 licence text.
  - One check per ledger statement.
- `test_release_evidence.py`, updated: only the quarantined or replaced assets lack evidence (12);
  the unset-field tests use the nature pack.
- `test_acquisition_dates`, `test_release_evidence`, `test_asset_licence_gate`,
  `test_source_page_captures`, `test_pack_licence_evidence`, `test_gameplay_prop_packs` and
  `test_sound_packs`: 217 passed. `apps/assets/tests`: see the PR.

## Merge notes

- After #414. With #417, the nature models are quarantined too; the expected set is unchanged.
