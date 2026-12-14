# integration/bridge-fix-rc: BR19/BR20 fixes combined (DO NOT MERGE)

- P0, owner directive 2026-12-14 (Trello KEcFgIgI and m0zje5c0). Built by LAI-15 for full GitHub
  CI over every fix together. This is a draft that is never merged: each fix PR merges on its own,
  with the owner's approval.
- Base: main `86865e2f`.

## Composition

| PR | Branch | Head | Owner agent |
|---|---|---|---|
| #480 | `fix/BR19-adventure-completion-state` | `704f32eb` | LAI-10 |
| #481 | `fix/BR20-bridge-traversal` | `4008f284` | LAI-11 |
| #482 | `test/BR-FIX-backend-progression` | `b414a98f` (was `2fc740f8`, Ruff format fix) | LAI-09 |
| #483 | `fix/BR20-world-snapshot-resilience` | `057635d2` | LAI-12 |
| #485 | `test/BR-FIX-e2e-bridge` | `db44a0d1` | LAI-15 |

All five merge cleanly onto `86865e2f`, with no conflict.

## Results

| RC commit | CI run | Result |
|---|---|---|
| `fd3c348a` (#482 at `2fc740f8`) | 49330086299 | failure. The Python job failed at the Ruff format check on #482's status file, so pytest did not run. React: 710 files, 8120 passed. Game: 93 files, 1197 passed. e2e: 7 passed, 11 skipped. |
| `d8fa8983` (#482 at `b414a98f`) | 49331381217 | **success**. Python: 12495 passed, 65 skipped. React: 710 files, 8120 passed, 0 expected fail. Game: 93 files, 1197 passed. e2e: 7 passed, 11 skipped. |

The browser regression (#485) is not in GitHub CI, because the acceptance suite is not. Run locally on
the RC (`fd3c348a`, the same app code as `d8fa8983`), it gave 12 passed, 0 failed (9 desktop, 3 tablet).
