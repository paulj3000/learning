## NGE Phase 4, WSE: Treasure Cove reference (2026-12-17, `feature/wse-treasure-cove-reference`, base `integration/nge-phase3` `b5e67505`), NOT merged

- Owner: LAI-10, on the NGE-WSE epic (Trello ZIWCNcs0). Plan: nge.v0 §11–§12 (#532); directive N5.
- The pull request targets `integration/nge-phase3`. LAI-14 reviews and merges it there. Nothing
  reaches `main` without the owner.
- Tests only, apart from a fix to one existing test. **No production code change, no migration,
  no new dependency, no new layout or asset.**

### 1. What this adds

`lai/apps/game_sessions/tests/test_wse_treasure_cove.py` covers the manager's Treasure Cove items
on the real content export and the existing seed (`treasure_rush_seed.py`). Every scenario runs in
two modes:
- **M1:** `LAI_{ALE,WSE,EML,DAD}_ENABLED` all on. It asserts the WSE behaviour.
- **M0:** all four off. It proves the routes answer as on `main`: no WSE field in any body, the
  WSE actions refused with the same 400 as before, and the scene checkpoint answering FALLBACK
  (the island's saved place).

| Item | Test | M1 asserts |
|---|---|---|
| Start | `test_start_the_cove_and_its_adventure` | The visit opens with `actions`; the bootstrap lists both authored checkpoints; the signpost validates and the entry gate starts the bridge adventure; a new attempt starts at its entry |
| Continue an unfinished adventure | `test_continue_an_unfinished_adventure_resumes_its_step_and_checkpoint` | Continue returns the same attempt at its next step; the scene checkpoint answers the attempt's checkpoint (ATTEMPT, G1 server) |
| Start Over | `test_adventure_start_over_keeps_progress_and_the_old_attempt`, `test_region_start_over_keeps_progress_and_reopens_at_the_entry` | The old attempt or visit is kept as ABANDONED with START_OVER; a new one opens at the entry; world changes, rules, items, ledger, evidence and quests are unchanged |
| Start Over refused (G19) | `test_g19_no_start_over_and_a_refusal_changes_nothing_when_nothing_new_may_open` | With the Bay locked: no START_OVER is offered, both Start Overs are refused with `start_over_not_allowed`, nothing changes, and resume and Continue still work |
| Replay a completed adventure | `test_replay_a_completed_adventure_pays_nothing_twice` | Play Again after completion: `BRIDGE_REPAIRED` is recorded once, nothing is paid twice, and the first completion is kept |
| Checkpoint restore on leave and return | `test_checkpoint_restore_on_leave_and_return`, `test_only_an_authored_checkpoint_of_the_cove_is_saved` | A save at `cove-lookout`, a pause (leave) and a return: the same visit, at `cove-lookout`, in the session, the bootstrap and the scene route. The island's place checkpoint never moves. Only the cove's authored ids are accepted |
| Permanent world changes persist | `test_world_changes_persist_through_start_over_replay_and_a_new_visit` | `BRIDGE_REPAIRED` survives Play Again, a region Start Over and a new visit; the cove's bootstrap and `world_state` still show it |
| Navigation transitions | `test_navigation_cove_to_bay_adventure_and_back`, `test_a_locked_cove_is_neither_listed_nor_opened_for_a_new_visit` | Destinations list the cove (open, in the Bay) and the port's unlocks agree; cove, then the signpost into the Bay's adventure, then back to the same visit at its checkpoint; a locked cove is neither listed nor opened (409 `content_unavailable`) |
| Progress across sessions and clients | `test_progress_follows_the_child_to_another_device` | A second client with no local state gets the same attempt and step, the same visit and its checkpoint, and the same attempt checkpoint, all from the server. Another family's client gets 404 on each route |

Test-only content: one extra authored `SpawnPoint` (`cove-lookout`) created by a fixture, so a
restore is visibly not the entry. The seed is unchanged: Treasure Cove ships with `cove-landing`
only, so in production G2 restores to the landing until more spawn points are authored (a content
step, recorded in the WSE status file).

**Client:** `regionManifest.test.ts` adds one test. The real cove scene with both checkpoints
builds a manifest that the engine's own validator accepts, with the landing still the entry.

### 2. Integration finding, fixed here

`test_adventure_launch.py::test_the_existing_bootstrap_contract_is_unchanged_apart_from_the_new_key`
pinned the exact set of bootstrap keys, so it failed in M1. #538 (ADR-087) adds `checkpoints` with
the flag on. The test now expects exactly that key when `LAI_WSE_ENABLED` is on and the old set
when it is off. It is just as strict, and now right in every mode.

### 3. Tests run (by path, own database `POSTGRES_DB=lai_lai10`)

- `test_wse_treasure_cove.py`: **24 passed** (12 scenarios in M1 and M0).
- Neighbours, in M1 (scratch settings turned all four flags on, then were deleted) and in M0:
  - Files: `test_wse.py`, `test_wse_contract.py`, `test_br_fix_bridge_progression.py`
    (BR19/BR20), `test_heart_of_firepeak_security.py`, `test_destination_access.py`,
    `test_play_api.py`, the five lifecycle files, `test_featured_area.py`,
    `test_featured_adventure.py`, `test_adventure_launch.py`, `test_pirates_leap.py`,
    `test_treasure_cove_layout_upgrade.py`, `test_child_session_routes.py` and
    `test_child_session_isolation_sweep.py`.
  - **M0: 348 passed.**
  - **M1: 347 passed, 1 failed** before the fix in section 2. After the fix,
    `test_adventure_launch.py` gives 28 passed in M1 and 28 passed in M0.
- `makemigrations --check`: no changes. ruff on the changed files: clean.
- Vitest by path: `features/region-play`, `extensions/regionPlay` and `api/play`, **87 files,
  1025 tests passed**. The run used a temporary, untracked Vite config that allowed this
  worktree's symlinked `node_modules`, then deleted it.
- **Not run here:** M2 (adaptive off) and M3 (AI unavailable) separately, because WSE reads
  neither. LAI-14 runs all four modes in the §12 integration module. The full suites, the build,
  and Playwright/WebGL are deferred to merge readiness.

### 4. Remaining and risks

- G1 on the client stays deferred by trigger (#532 §11.3 W-5, LAI-10's W8).
- The browser walk-through of the visit dialog in the real cove (Playwright and WebGL) runs at
  merge readiness.
