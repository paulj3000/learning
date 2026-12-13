# ASSET-QUAR-01: a quarantined asset is never published, delivered or shipped

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `feature/ASSET-QUAR-01-quarantine-invariants`,
  `../lai-13-quarantine-invariants`
- **Baseline:** `main` `66d91987`
- **Asked by:** the Engine Completion Directive (2026-12-13), Wave 1 item 4: prove with tests that
  quarantined assets cannot be published, delivered or referenced by any shipped manifest.

## What the tests found on `main`

Publishing was already refused for every quarantined asset (D-LIC-2). Delivery was not:

1. **`resolver.resolve`**, the only place a client gets a file URL, never checked the
   quarantine. A version published *before* an asset was quarantined still resolved, with a
   signed URL. The ledger records the ten Quaternius nature models as published locally, and
   ASSET-LIC-07 (#417) quarantines them, so this was the live case.
2. **`play_state._deliverable`** was true for any asset with a default version or a bundled
   file, quarantined or not.
3. **The Pirate's Leap seed** (`link_feather_model`) pointed the Parrot Feather placement at the
   quarantined `feather` model as soon as a `feather` row existed.

With the three guards removed, five of the new or changed tests fail; with them, all pass.

## Changes

- `lai/apps/assets/resolver.py`: a quarantined asset resolves `unavailable`, with no URL, for
  both default and pinned references. `unavailable` is an existing status that every client
  already falls back on, so the API contract is unchanged.
- `lai/apps/game_sessions/play_state.py`: `_deliverable` is False for a quarantined asset.
- `lai/apps/regions/pirates_leap_seed.py`: `link_feather_model` links nothing while `feather` is
  quarantined. The linking stays, for the owner's CC0 replacement (D-LIC-1).
- `lai/apps/assets/licences.py`: the docstring states the delivery rule.
- New `lai/apps/assets/tests/test_quarantine_invariants.py`. Every test is parametrised over
  `licences.QUARANTINED` as it stands, so #417's ten nature models are covered when it merges,
  with no edit:
  - **published:** with confirmed CC0 provenance, `publish_refusal` and `publish_version` refuse,
    and the asset gets no default version;
  - **delivered:** a version published before the quarantine resolves `unavailable` (default
    and pinned), with no URL, version id, hash or cache key, and is not deliverable; a bundled
    file does not make it deliverable; a control asset still resolves;
  - **referenced:** no exact id in `content/exported/`, no entry in the React `ASSET_MANIFEST`,
    no file in `react/public/`, and no quoted id in `lai/apps`, `react/src` or `scripts`
    outside tests, migrations and a six-file allow-list, each with its reason.
- `lai/apps/game_sessions/tests/test_pirates_leap.py`: the feather test now asserts that nothing
  links while the feather is quarantined, then lifts the quarantine to prove the linking.

## Tests run

- `apps/assets/tests/test_quarantine_invariants.py`, `test_feather_quarantine.py`,
  `test_asset_licence_gate.py`, `apps/npcs/tests/test_pip_pirate_quarantine.py`,
  `apps/game_sessions/tests/test_pirates_leap.py`: 80 passed.
- Without the guards: 5 failed, 28 passed (the check that the tests catch the defect).
- `apps/assets/tests`, `apps/game_sessions/tests`, `apps/regions/tests`: see the PR.
- Ruff format and lint on the changed files: clean.

## Merge notes

- Independent of the other asset PRs. With #417 on top, the tests cover 12 quarantined ids.
- `ALLOWED_TO_NAME` lists `lai/apps/assets/budgets.py`, which #381 adds. Once #381 is on `main`,
  remove it from `NOT_YET_ON_MAIN`.
- `lai/apps/regions/` and `game_sessions` are shared: the manager is told of the change.
