# BR-FIX backend progression: the harbour bridge, server side (BR19/BR20)

- Ticket: P0 harbour bridge defect, Trello KEcFgIgI (primary), 5Gmu2H8t (bridge progression),
  66qzX8EF (harbour blocker). LAI-09 standing in for LAI-06 (archived), for the LAI 01-08 manager.
- Branch: `test/BR-FIX-backend-progression`, worktree `lai-09-br-fix`
- Baseline: `86865e2f` (main)
- Gate reached: Development Complete (tests only). Not Owner Accepted; not merged. No code change:
  no server defect was found.

## 1. Each band's harbour bridge adventure (from the content export at `86865e2f`)

| Band | Adventure slug | Place slug | World changes it records (step) | Ends on |
|---|---|---|---|---|
| SPROUT | `three-planks-for-the-bridge` | `pirate-builder-bay` | `BRIDGE_REPAIRED` (`bridge-mended`) | unauthored `complete` |
| PATHFINDER | `repair-the-moonlight-bridge` | `pirate-builder-bay` | `BRIDGE_REPAIRED` (`bridge-repaired`) | authored COMPLETE step `complete` |
| EXPLORER | `the-tide-gate-calculation` | `pirate-builder-bay` | `BRIDGE_REPAIRED` (`bridge-mended`), then `TIDE_GATE_SET` (`tide-gate-set`) | unauthored `complete` |

- **Source id format:** `game_sessions.services._apply_world_change_step` calls
  `progression.services.record_world_change(..., source_session=session)`. That stores
  `source_session_id = str(session.pk)`: the session's UUID in canonical lower-case hyphenated
  form, for example `3f2b...-...`.
- **Other writers use labels instead:** `quest:<slug>`, `discovery:<id>`, `story:<pk>`, and
  castle rooms. A legacy row has a blank `""` source.
- **The owner's database is consistent with a completed Explorer play.** It holds
  `BRIDGE_REPAIRED` and `TIDE_GATE_SET`. The Explorer's slug, `the-tide-gate-calculation`,
  contains no "bridge", so `adventure__slug__icontains='bridge'` finds 0 sessions. The filter is
  wrong, not the data.

### Read-only query for the owner (Django shell; reads only, writes nothing)

Replace `<child uuid>` with the child profile's id. The query prints slugs, statuses, step ids,
timestamps and keys only. It prints no name or free text.

```python
from apps.game_sessions.models import AdventureSession
from apps.progression.models import WorldChange

CHILD = "<child uuid>"
sessions = {
    str(s["id"]): s
    for s in AdventureSession.objects.filter(child_id=CHILD)
    .order_by("started_at")
    .values(
        "id", "kind", "adventure__slug", "status", "current_step_id", "started_at", "completed_at"
    )
}
for s in sessions.values():  # every session, unfiltered
    print(
        s["id"],
        s["kind"],
        s["adventure__slug"],
        s["status"],
        s["current_step_id"],
        s["completed_at"],
    )
for wc in (
    WorldChange.objects.filter(child_id=CHILD)
    .order_by("created_at")
    .values("location_slug", "change_key", "source_session_id", "created_at", "payload")
):
    src = sessions.get(wc["source_session_id"])  # joined on source_session_id
    print(
        wc["change_key"],
        wc["location_slug"],
        wc["source_session_id"] or "-",
        src["adventure__slug"] if src else None,
        src["status"] if src else None,
        (wc["payload"] or {}).get("backfill"),
        wc["created_at"],
    )
```

The expected result for this owner's child, if they played the Explorer bridge:
- a `the-tide-gate-calculation` session that is COMPLETED, with `current_step_id = "complete"`;
- `BRIDGE_REPAIRED` and `TIDE_GATE_SET` at `pirate-builder-bay`, both with that session's id as
  their source.

## 2. Is ending on an unauthored `complete` step valid?

**Yes, by design.** Nothing needs to change in the loader or the content.

- `game_sessions/models.py` defines `COMPLETE_STEP_ID = "complete"`, with the comment "An authored
  transition may end an adventure without a step of this name (docs/DATA_MODEL.md)".
- `_ends_adventure` completes the session on `next_step_id == "complete"`, and `_record_attempt`
  accepts that id without an authored step. Five adventures use this: these two bridge adventures
  and three cove adventures.
- **GET `sessions/<id>/step/` on a COMPLETED session returns 200** with `session.status`
  COMPLETED. The step is `null` when `complete` is unauthored, and the authored COMPLETE step when
  there is one (the Pathfinder bridge). `read_current_step` shows a closing step only if it is an
  authored `complete` presentation; otherwise it returns `step: null` on purpose. So the BR19
  message ("We could not open this adventure right now.") came from the client treating
  `step: null` as an error. That is LAI-10's #480, not the server.
- **The final answer's verdict carries the completion.** `session.status` is COMPLETED and
  `completion` is non-null. Each verdict's `worldChangeKeys` names the key its own step recorded:
  - Explorer: `BRIDGE_REPAIRED` on `bridge-mended` (the third answer), then `TIDE_GATE_SET` on
    the last answer;
  - Sprout and Pathfinder: `BRIDGE_REPAIRED` on the answer that completes the session (Sprout) or
    the one before it (Pathfinder).

  The tests pin all of this.
- **A replayed answer returns no completion.** An answer replayed with the same `requestId`
  returns `replayed: true` with empty `worldChangeKeys` and no `completion`, as documented on
  `Completion` ("Empty on a replay"). If a client retries the final answer after a lost response,
  it must refetch the session or world changes rather than rely on the replay's verdict. This is
  a client note, not a server defect.

## 3. Tests (`lai/apps/game_sessions/tests/test_br_fix_bridge_progression.py`, 36 tests)

The real export is played through HTTP for all three bands.

| ID | Test | Result |
|---|---|---|
| Band access | `test_each_band_starts_only_its_own_bridge_adventure`: each band starts its own adventure and gets 404 on the other two | 3 passed |
| BR-FIX-06 and Q2 | `test_a_valid_completion_records_the_keys_with_the_session_as_source`: rows at `pirate-builder-bay` whose source is the session's UUID; verdict keys and completion; GET step 200 COMPLETED with step null or authored | 3 passed |
| BR-FIX-03 | `test_wrong_answers_never_record_the_bridge`: every wrong answer reports `worldChangeKeys: []` and writes no row, through to the bridge's own step | 3 passed |
| BR-FIX-13 | `test_a_siblings_progress_stays_separate`: the sibling has no row, cannot borrow the session as proof, and cannot read it (404) | 3 passed |
| BR-FIX-14 and BR-FIX-20 | `test_the_change_and_rewards_happen_once_on_a_retry_and_a_replay`: a same-`requestId` retry is replayed; the row, award ledger, granted rules and inventory are unchanged by a full replay | 3 passed |
| BR-FIX-20 | `test_an_already_repaired_child_is_unchanged_by_a_replay`: a legacy blank-source row is kept exactly | 3 passed |
| BR-FIX-15 | `test_a_client_post_cannot_forge_a_protected_key`: `BRIDGE_REPAIRED`, `TIDE_GATE_SET`, `CLOCKWORK_LIGHTHOUSE_FIXED` and `GREAT_STORYBOOK_RESTORED`, each with no source, two label sources and a non-existent UUID; plus `test_an_unfinished_bridge_session_cannot_prove_the_bridge` | 17 passed |
| Q4 | `test_every_world_change_field_the_client_reads_is_a_string` | 1 passed |

**On BR-FIX-03.** A wrong answer retries the step. After the hint ladder is exhausted, the engine
advances as a guided completion (`engine.decide_submission`). That is by design: there are no exit
gates. Even then the key is recorded only when the child continues past the bridge's own
world-change step. The test asserts both.

**Results** (`POSTGRES_DB=lai_lai09`):
- The new file: **36 passed**.
- With the neighbouring bridge and world-change suites (`test_tide_gate_bridge`,
  `test_bridge_keys`, `test_runner_world_changes`, `test_protected_world_changes`,
  `test_adventure_launch`): **118 passed**.
- `ruff check` and `ruff format`: clean.

**Vacuity check.** Each mutant was applied to main's code, run, and reverted:

| Mutant | Failures |
|---|---|
| A: bridge keys removed from `PROTECTED_ADVENTURE_KEYS` | 7: the 6 forgery cases for the bridge and gate keys, and the unfinished-session test |
| B: `record_world_change` stores a blank source | 3: the source assertion, one per band |
| C: the `requestId` replay short-circuit disabled | 3: the retry and replay test, one per band |
| D: the adventure band filter dropped from `content_reads` | 3: the band-access test, one per band |

## 4. F2: can a world-change row make the client's strict `readWorldChange` throw?

**No.** GET `world-changes/` builds each row with `progression.views.world_change_body`:
- `str(pk)`;
- `location_slug`, `change_type`, `change_key` and `source_session_id`, all `CharField`s that are
  NOT NULL since `0001_initial`;
- `created_at.isoformat()`, where the column is NOT NULL.

Every writer stores strings through `record_world_change` (`get_or_create`): the runner, the client
POST, quests, discoveries, stories, castle rooms and `bridge_backfill.py`. The backfill passes
`source_session=session`, so its source is the session's UUID string. A legacy row has `""`, which
is still a string. There is no `WorldChange` importer in `lai/` that could write a null. The Q4
test pins all six fields as strings for:
- a blank-location legacy row;
- a labelled back-filled row;
- a played row.

`payload` is not in the GET body.

**One limit worth knowing (low risk).** GET returns the newest `MAX_WORLD_CHANGES` (1000) rows by
`created_at`. A child with more than 1000 rows would lose the oldest from the client's view. The
client POST already stops at 1000, so only server-written rows could exceed it. It is not
plausible today.

## Deploy path

None. This adds tests and this status file only. Nothing touched a deployed database or any
child's progress, and no AWS call was made.
