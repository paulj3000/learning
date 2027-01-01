# MLI-04: island eligibility from verified server state

- **Status:** Development in progress (draft, flag off, local only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-12 (co-owner with LAI-10; LAI-14 reviews each exact head)
- **Ticket:** Trello MLI-04. Branch `feature/MLI-04-eligibility`, stacked on `feature/MLI-02-definitions` (PR #679, merged at a7725c39) until it lands; base `integration/my-living-island`.

## What changed

`lai/apps/personal_island/eligibility.py`: `evaluate(child, eligibility) -> bool`, a pure read of server state. It checks the stored rule (CONTRACTS.md section 3) and repeats no id or key: `world_change` needs the exact (location, key) pair in `progression.services.world_change_pairs`; `quest_completed` needs a COMPLETED `QuestProgress` for the quest slug. All conditions are required. An empty rule (a definition-only slot), an unknown kind, a malformed condition or a missing field is "not eligible" and never raises. It writes nothing and stores nothing; eligibility is read each time (D9), so there is no backfill and a replay changes nothing. The Treasure Cove pair (D1) stays in `seed.COVE_ELIGIBILITY`, the one copy. The snapshot (MLI-03, LAI-10) will call it through an injected evaluator.

`tests/test_eligibility.py`: 37 tests counting parameters (the cases below). No migration, no route, no settings change, no new model or dependency.

## Checks actually run

- `POSTGRES_DB=lai_ge102 LAI_REQUIRE_POSTGRES=1 pytest apps/personal_island`: 65 passed after merging `feature/MLI-02-definitions` at a7725c39 (35 in `test_eligibility.py`, counting parameters, plus LAI-10's 30); `makemigrations --check` reports no changes. `ruff check` and `ruff format --check` clean on `apps/personal_island`.
- Five mutants of `eligibility.py` each fail the tests and were restored: matching the key at any location; dropping the quest requirement; ignoring the quest status; treating an unknown kind as met; treating an empty rule as eligible.
- Cases covered: both conditions required; unfinished quest; the key at another location; each of the three age bands; a sibling and another family do not inherit; reading writes nothing and repeats the same; replay adds no row; a child who finished before the island qualifies without a backfill; 18 malformed rules fail closed; an unknown quest; exactly two queries; and the forged-key tests: a client POST of `TREASURE_COVE_QUEST_COMPLETE` at the bay or elsewhere is refused with 400 `protected_change_key`, writes no row and leaves the child ineligible, and the registry lists it as server-only at `pirate-builder-bay` with producer `quest:pips-missing-treasure`.
- Not run: the full backend suite, the frontend, Playwright, a browser, CI.

## Open

D5 (asset), D6 (erasure; nothing here touches deletion), D10 (no ADR number used). MLI-07 (the vertical slice) is not started.

## LAI-14 review fix (acb4fe94)

Survivor found: removing `.for_child(child)` from the `QuestProgress` read left every test green, because the child-scoped world-change pair masked it, so a quest-only rule would have granted every child the improvement once any child finished. Added `test_a_quest_only_rule_does_not_leak_from_a_sibling_or_another_family` and the world-change-only twin; with `.for_child(child)` removed the quest-only test fails, and the file is restored. The docstring now says plainly that there is no age-band check in the evaluator (the server's quest start refuses a child outside the quest's bands; a child who later moves band keeps what they earned).

## Snapshot hookup (stacked on #681)

`snapshot.default_evaluator()` now returns a per-request wrapper around `eligibility.evaluate` that answers each stored rule once, so a slot's source records are read once per request (LAI-13), not once per variant. Nothing is carried between requests. `tests/test_snapshot_evaluator.py` (5 tests, real content export and seeded definitions, no evaluator monkeypatch): a child who finished the quest sees the lighthouse `ready` with three options, a sibling and a stranger see it `undeveloped`, the other four slots stay `undeveloped`, one check per slot per request (a second request asks again), a change shows on the next request, and reading writes no `WorldChange` or `QuestProgress`. Mutants: removing the wrapper's memo and returning `never_eligible` each fail these tests.
