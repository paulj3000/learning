## NGE-WSE: World State and Checkpoint Engine, `wse.v0` (2026-12-16, `feature/world-state-engine`, base main `6772c5f3`), NOT merged

Status: in progress on a draft PR (LAI-10, NGE-WSE epic ZIWCNcs0, parent NGE-00). The server side
of Phase 2 steps 1 and 2 is done. The client wiring of G1 and G2 is not started (see "Remaining").
Behind `LAI_WSE_ENABLED`, off by default. Nothing is merged or deployed. Owner QA (`f0b9f4a5`) is
unchanged. ADR-087 is Proposed, not accepted.

### 1. WSE self-audit (confirms or corrects nge.v0 section 3.2, for LAI-14)

I checked every citation in section 3.2 on `6772c5f3`. None of the cited files changed between
`f0b9f4a5` and `6772c5f3`.

**Confirmed as written:**
- the line numbers in `progression/models.py`: `WorldChange` :27, `WorldState` :59,
  `last_checkpoint_id` :64, `StoryProgress` :71, `NpcRelationship` :86;
- `record_world_change` and `world_change_keys`, and the files `protected_changes.py` and
  `client_changes.py`;
- that `lifecycle.py` covers `SessionKind.ADVENTURE` only (`_attempts`, :116-119);
- `save_checkpoint` at `lifecycle.py:344`, and the place checkpoint write at
  `progression/views.py:155`;
- `QuestProgress` at `quests/models.py:21`;
- the client paths `features/discovery/checkpoints.ts`, `game/src/navigation/arrival.ts` and
  `game/src/services/saveRestore.ts` (fake only);
- the never-erases tests from #505 and #507;
- the directive 6 mapping: Restart means Start Over or Play Again (N8);
- "no versioned state schemas";
- the regression scenarios: the bridge (BR19, BR20) and Firepeak (NV4).

**Corrections:**

| # | Section 3.2 says | On `6772c5f3` | Effect on `wse.v0` |
|---|---|---|---|
| W1 | `world_state` returns `placeCheckpoints` "by place" | `WorldState` is one row per child (`world_state_one_per_child`) with one `last_checkpoint_id`: the last place saved, not one per place | `placeCheckpoints` has at most one entry from `WorldState`, plus one per open published-region visit (W3) |
| W2 | Region sessions have "no Continue, Restart or Go Back choice" | Continue exists in effect: `start_or_resume_region_session` resumes an open visit, and `sessions/{id}/{pause,resume,complete,abandon}/` exist (`play.change_session_status`). What is missing is Start Over, plus a checkpoint to continue from | WSE adds region Start Over and the checkpoint. Go Back stays client-only |
| W3 | G2: published regions "save no place checkpoint" | True, but they do have authored checkpoints (`regions.SpawnPoint`; Treasure Cove has `cove-landing`). `AdventureSession.checkpoint_id` (migration 0011) exists on every session kind, REGION included. Saving into `WorldState.last_checkpoint_id` would overwrite the island's place checkpoint | G2 needs no migration. The region visit stores its own checkpoint, through `play.py` |
| W4 | Two checkpoint stores | Three readers: `WorldState.last_checkpoint_id`, the attempt's `checkpoint_id`, and (new here) the region visit's `checkpoint_id`. The last two are the same column, on different session kinds | One port reads all three (`checkpoint_for`) |
| W5 | (not listed) | `game_sessions/destination_access.py` (NAV-ENGINE-02a) is already the one server rule for what is open | `unlocks` reuses it; no second unlock rule |
| W6 | Migration table: `progression` NGE owner LAI-10 | Correct, but WSE v0 needs no migration in `progression` or `game_sessions` | No slot used. NGE-00 was told |
| W7 | G19 is listed as missing | Fixed separately: #537, merged to `main` as `5f871cec` and merged into this branch | `adventure_state` offers Start Over only when `mayStartNew` is true |

| W8 | G1 is listed as a live defect | Latent: no 3D scene renders under an entry grant today (only `AdventurePage`'s 2D runner and the Castle tale use `AdventureEntryGate`). The server side is fixed (`checkpoint_for` with `continue` reads the attempt), and the shared scene host is deliberately left unchanged until a 3D scene runs under a grant | `test_g1_*` through `scenes/{scene}/checkpoint/` |

**Stale document, found while checking:** the `EndedReason` docstring says "Why an adventure
attempt was ABANDONED". It now also covers a region visit's Start Over. I corrected it in this
branch.

### 2. What this branch adds (server, behind `LAI_WSE_ENABLED`)

- **Port** `lai/apps/game_sessions/wse.py` (`wse.v0`): `world_state`, `adventure_state`,
  `checkpoint_for`, and the pure precedence rule `choose_checkpoint` (CP3 on the server).
  - It is read only and imports no NGE module.
  - Each view carries `contract`, `source` and `schemaVersion`.
  - Off: `source` is FALLBACK, with today's behaviour exactly (the saved place checkpoint, whatever
    the entry decision).
- **Fake** `wse_testing.FakeWse` and **vectors** `tests/contracts/wse-v0.json`: 14 cases and 3
  invalid ones, run against both the fake and the real port.
- **Writes in the play orchestrator** (`play.py`):
  - `save_region_checkpoint` (G2): an authored `SpawnPoint` of that region only, into the open
    visit's `checkpoint_id`;
  - `start_over_region_session`: the visit is ABANDONED with `ended_reason` START_OVER and kept, a
    new visit opens at the entry, it is idempotent by `requestId`, and a stale visit gets
    `stale_session`. It is refused with `start_over_not_allowed`, and nothing changes, when a new
    visit may not open (G19 = NO, N7).
- **Routes** (all child-scoped and deny by default):
  - `POST sessions/{id}/checkpoint/` and `POST sessions/{id}/start-over/`, served by the existing
    `SessionActionView` only when the flag is on;
  - `GET scenes/{scene}/checkpoint/` (`wse_views.py`; FALLBACK when off);
  - with the flag on, the region session body adds `checkpointId` and, for an open visit,
    `actions` (CONTINUE, START_OVER only when a new visit may open now, GO_BACK; N8, G19/N7). The
    region bootstrap adds `checkpoints` (every authored `SpawnPoint`), and its `session` is that
    same body;
  - `GET scenes/{scene}/checkpoint/` is `_READ` for a child sign-in (`users/child_session.py`;
    LAI-14 review B1).
- **Shared rules (LAI-14 review):** one predicate for a region visit, `play.may_visit_region`,
  used by `start_or_resume_region_session` and `may_start_new_region_session`. `in_play`,
  `may_start` and `may_start_new` move to `lifecycle.py` from the views.
- **Other changes:**
  - three error codes in `core/exceptions.py`: `unknown_checkpoint`, `stale_session` and
    `start_over_not_allowed`;
  - the flag line in a new "Next-generation engines" block of `config/settings/base.py`;
  - ADR-087 text, and its registry row moved from Reserved to Proposed.
- **No migration, no data change, no new dependency.**

### 2a. What this branch adds (client, effective only when the server sends the engine's fields)

- `api/play`: optional `checkpointId` and `actions` on `PlaySession`, optional `checkpoints` on
  the bootstrap, plus `saveRegionCheckpoint` and `startOverRegionSession`. Absent fields are
  read exactly as before.
- `region-play`: every authored checkpoint becomes a manifest checkpoint, with the default
  spawn kept first as the entry. `useRegionPlay` gains `saveCheckpoint` (quiet, and a no-op
  without `checkpointId`) and `startOver` (sent only when START_OVER is offered; the region is
  re-read after).
- `extensions/regionPlay/useRegionVisit.tsx` (new, rendered by `RegionPlayCompanion`):
  - an Area checkpoint zone the child enters is saved into the visit (G2);
  - a returning child gets the shared `AdventureEntryDialog` (N8 labels):
    - Continue places them at the visit's saved checkpoint, from the server, so it works across
      devices;
    - Start Over is confirmed first, then opens a new visit at the entry;
    - Go Back leaves through the island exit;
  - a refused Start Over asks again with the changed notice.
- `regionPlayScene.placePlayerAt`: the engine's checked teleport.
- **Not changed:** the shared scene host `ThreeLocationWorldView.tsx` (see W8).
- Quests, mastery, rewards, items and world changes belong to the child, not the visit. Start Over
  never touches them (server tests).

`main` `5f871cec` (G19) is merged into this branch (a merge commit, no rebase of pushed work).

### 3. Tests run (by path, development cadence, own database `POSTGRES_DB=lai_lai10`)

- `apps/game_sessions/tests/test_wse_contract.py` and `test_wse.py`: 67 passed after the merge of
  `5f871cec` (66 before it; the new one checks that `adventure_state` reports the G19 rule). They cover:
  - with the flag off, the region session body, the two action paths (400 and 409
    `invalid_transition`, nothing changed) and the scene route (FALLBACK) answer as before;
  - G2: a save, resuming at it, a retry, only authored checkpoints, ids never coordinates, a
    closed visit refused, and the island checkpoint untouched;
  - region Start Over: kept and reopened at the entry, permanent progress unchanged, a replay, a
    stale visit, the G19 refusal with nothing changed while resume still works, and refusal for an
    adventure attempt;
  - G1 through the route: ATTEMPT with the flag on, PLACE with it off;
  - bad input to the scene route;
  - the port: it never writes, carries no child data, and drops a misplaced protected key;
  - the bridge and Firepeak regression scenarios;
  - another family gets 404 everywhere, and a sibling cannot reach the child's visit.
- After the merge of `5f871cec`: 176 passed (the WSE files, the five lifecycle files,
  `test_featured_adventure.py` and `test_play_api.py`).
- Regression before the merge, by path: 545 passed. Files: `test_play_api.py`, `test_sessions.py`, the five
  lifecycle files, `test_destination_access.py`, `test_featured_adventure.py`,
  `test_featured_area.py`, `test_concurrency.py`, `test_native_api.py`, `apps/core` (route
  uniqueness, API conventions, privacy logging, settings) and `apps/progression`.
- After the LAI-14 review and the visit choices (head after `abf7e2e8`):
  - `test_wse.py`: 38 passed (`test_wse_contract.py` runs in the 314);
  - 314 passed across the WSE files, the five lifecycle files, featured adventure and area, the
    play API, destination access, adventure launch, classic adventure, navigation unlock gates,
    child-session routes and isolation sweep, and unique routes;
  - the BR19/BR20 bridge and Firepeak regressions in full, after the client work: 59 passed
    (`test_destination_access.py`, `test_br_fix_bridge_progression.py`,
    `test_heart_of_firepeak_security.py`).
- Client (Vitest by path):
  - 101 files and 1299 tests passed: `extensions/regionPlay`, `features/region-play`,
    `test/crossRealm`, `adventures/lifecycle`, `api/play` and `features/discovery`;
  - this includes the new `useRegionVisit.test.tsx` and the new cases in `playApi.test.ts`,
    `useRegionPlay.test.tsx` and `regionManifest.test.ts`;
  - the run used a temporary, untracked Vite config that allowed this worktree's symlinked
    `node_modules`, then deleted it;
  - `npm run typecheck`: 0 errors. prettier is applied. oxlint on the changed files: one warning,
    at `RegionPlayCompanion.tsx:952`, which predates this change.
- `manage.py check`: no issues. `makemigrations --check`: no changes. `npm run adr:check`: passed.
  ruff (check and format) on the changed files: clean.
- **Deferred to merge readiness:** the full pytest and Vitest suites, lint and format gates, the
  build, Playwright and E2E, and the EC2 gate.

### 4. Remaining (not done in this branch yet)

- **G1 client in the scene host:** waits for the first 3D scene that runs under an entry grant
  (W8). Then `ThreeLocationWorldView.tsx` asks `scenes/{scene}/checkpoint/` with the grant's
  decision and saves the attempt's checkpoint through `entry/checkpoint/`.
- **Browser check of the visit dialog** in a real scene (Playwright and WebGL) runs at merge
  readiness.
- **Phase 3:** DAD (#533) and EML's `lai.mechanic-outcome` wiring (#530) read through `wse.v0`.
  LAI-14 adds the layer test.

### 5. Risks

- Treasure Cove has one authored checkpoint (`cove-landing`), so G2 only helps once more
  `SpawnPoint`s are authored. That is a content step.
- The region Start Over error codes are new strings in the shared error-code table
  (`core/exceptions.py`).
- With the flag on, the region session body gains `checkpointId` and `actions`, and the bootstrap
  gains `checkpoints`. These are additive fields; an old client ignores them.
- On Continue the child is first spawned where the host spawns today, then moved to the visit's
  checkpoint through the engine's checked teleport. This is one short move, made while the dialog
  is open.
