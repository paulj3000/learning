# MLI D6: the quest clear removes the island selection (call site)

- **Status:** Development in progress (draft, local only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-12 (the function `remove_unqualified_selections` is LAI-10's, PR #686)
- **Decision:** D6, owner 2026-12-31. Branch `feature/MLI-D6-quest-clear-hook`, stacked on #686; to be merged together with #686 into `integration/my-living-island`. Never main.

## What changed

`DELETE /api/v1/children/<id>/quests/` (`QuestListView.delete`) now deletes the child's `QuestProgress` rows and calls `remove_unqualified_selections(child)` inside the same `transaction.atomic()`, for the child being cleared only, **not flag-gated**. Nothing is swallowed: if the island cannot judge a stored rule (`IslandConfigurationError`) the transaction rolls back (quest rows stay) and the caller gets a safe 503, code `island_configuration_error`, message "Your changes were not made. Please try again later.", with the `X-Request-ID` header and nothing about slots or rules. The code and message are added to `core.exceptions._CODED`. No migration, route, flag or dependency change.

## Checks actually run

See the test list in `apps/personal_island/tests/test_quest_clear_hook.py` (real Postgres, real content export, real records; only the rollback test stubs the island function): clear removes only that child's selection (sibling and another family keep theirs); flag off still removes it and turning the flag on again does not bring it back; earning it again shows `ready`, not the old choice, with one world change; `DELETE /scoring/` leaves quest, world change and choice; an ordinary replay changes nothing; a cosmetic reset keeps the row (look back to default) and the quest and world change; child deletion leaves no island rows; a clear for a child with no choice changes nothing else; another family gets 404 and nothing changes; the island function raising, or a malformed stored rule, gives the safe 503 and leaves `QuestProgress`, the world change and the selection intact.

Mutants (each fails the tests): hook removed; hook before the delete; exception swallowed; hook outside the atomic block; hook deleting every child's selection; hook gated by the flag.

## Open

Also run: `pytest apps/personal_island apps/quests apps/core/tests` 980 passed, 1 failed (`test_seed_all`: `seed_my_island` is in neither STEPS nor EXCLUDED; it comes from #686 and is not touched here). Not run: full backend suite, frontend, browser, CI. LAI-13 reviews the deletion path; LAI-14 does the combined integration review with #686.
