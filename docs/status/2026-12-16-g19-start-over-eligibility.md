## G19: Start Over obeys server eligibility (2026-12-16, `fix/G19-start-over-eligibility`, base main `6772c5f3`), NOT merged

Status: Development Complete on a draft PR. This is a targeted defect fix under NGE-00 (LAI-10).
It has no feature flag. It is not merged and not deployed. Owner QA (pinned to `f0b9f4a5`) is
unchanged.

- **Decision applied:** owner decision G19 = NO (2026-12-16), with N7 and N8. When the server says
  `mayStartNew` is false, the UI does not offer Start Over and the backend refuses it. Start Over
  never bypasses server eligibility: band, unlocks, publication and parental controls (all of
  these are in `lifecycle_views.may_start_new`). Continue is never refused for eligibility, so a
  saved attempt is never lost. The labels Continue, Start Over, Play Again and Go Back are
  unchanged.
- **Defect:** an adventure in progress offered and performed Start Over when `mayStartNew` was
  false (for example after a band change or a lost unlock), which opened a new attempt out of
  band. First found in #490. Recorded as G19 in
  `docs/engineering/integration/cross-engine-contracts.md` and in the QA-STAB-01 LAI-12 sweep.
- **Backend** (`lai/apps/game_sessions/lifecycle.py`, `lifecycle_views.py`):
  - `entry_state` offers `START`, `START_OVER` and `PLAY_AGAIN` only when `may_start_new` is
    true (`NEW_ATTEMPT_ACTIONS`).
  - `start_over` now takes a required `may_start_new` argument. When it is false, the call raises
    the typed `StartOverNotAllowed`: HTTP 409 `{"code": "start_over_not_allowed", "entry": ...}`.
    The refusal comes before any write, inside the child-locked transaction, so nothing changes:
    no attempt is abandoned and none is opened.
  - A repeat of an already granted request id is still answered as a replay, as before. A replay
    changes nothing.
  - Tenant isolation is unchanged. Another family still gets 404 before eligibility is checked.
- **UI** (`react/src/features/adventures/lifecycle/`):
  - `parseEntry` drops `START_OVER` (with `START` and `PLAY_AGAIN`) when `mayStartNew` is false,
    so the client fails closed even if a server offered it.
  - `AdventureEntryDialog` has a new `canStartOver` prop. `AdventureEntryGate` sets it from the
    offered actions and defaults to false when no entry is known.
  - A 409 refusal goes through the existing conflict path: the gate reads the entry again and asks
    again ("changed in another place"), now without Start Over.
- **Docs:** comments only, in the `FeaturedDestination` docstring (`lai/apps/regions/models.py`;
  no migration) and the lifecycle module docstring. The G19 row in
  `cross-engine-contracts.md` belongs to LAI-14 and is left for LAI-14 to close.
- **Tests run (by path, development cadence):**
  - pytest, own database `POSTGRES_DB=lai_lai10`, on `test_adventure_lifecycle.py`,
    `test_adv_lifecycle_integration.py`, `test_adv_lifecycle_gaps.py`,
    `test_adv_lifecycle_protection.py`, `test_adv_lifecycle_never_erases.py` and
    `test_featured_adventure.py`: 72 passed. Five tests are new:
    - refused with no state change, and Continue still works;
    - a retried refused request is refused again;
    - an unfinished replay is refused;
    - when eligible, Start Over is still offered and works;
    - parent and child isolation: another family gets 404, a sibling's eligibility is
      independent, and naming another child's attempt is `stale_session`.

    One existing assertion changed. It had pinned the defect, offering Start Over when
    `mayStartNew` was false.
  - Vitest (`--maxWorkers=2`) on `react/src/features/adventures/lifecycle`: 49 passed in 3 files.
    Four tests are new:
    - Start Over is hidden for an adventure in progress;
    - Start Over is hidden for an unfinished replay;
    - after a server refusal, the gate asks again without Start Over;
    - the parser drops `START_OVER` when `mayStartNew` is false.
  - `npm run typecheck`: 0 errors.
- **Deferred to merge readiness:** the full pytest and Vitest suites, lint and format, the build,
  Playwright, browser and E2E checks, and the EC2 unit-test gate.
- **Risks:**
  - A client older than this fix still shows Start Over when `mayStartNew` is false. Tapping it now
    gets the 409, and that client already handles a 409 by reading the entry again. It does not
    crash, and it makes no write.
  - The featured card already hid such attempts, so it is unchanged.
