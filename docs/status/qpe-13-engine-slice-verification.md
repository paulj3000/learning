# QPE-13 engine slice: verification against its acceptance criteria

Owner: LAI-10 (verifies); LAI-14 reviews. Production Readiness package 7. Baseline `main` 2e096f48.
Trello: [QPE-13] Cross-realm progression (card #500, Development Complete list). Owner decision on
that card (2026-12-30): accept the engine slice independently if its acceptance criteria are met;
track the unfinished cross-realm demonstration separately. **This does not mark Owner QA passed**,
and this document does not accept anything: it records whether the criteria are met so the owner
can.

## Acceptance criteria used

Section 8 of `docs/status/2026-12-17-QPE-00-owner-qa-checklist.md` (the only written criteria for
QPE-13):

| # | Criterion |
|---|---|
| 8.1 | `get_cross_realm_quest_state` returns a consolidated state with `child_id`, `quest_availabilities`, `active_chain_ids` |
| 8.2 | the North Pole chain is in `active_chain_ids` while it is in progress |
| 8.3 | `next_suggested_quest_slug` is an ACTIVE quest if one exists |
| 8.4 | and an AVAILABLE quest when none is active |

## Result: the engine slice meets 8.1 to 8.4

Evidence, all against a real PostgreSQL database with real catalog and progress rows
(`lai/apps/quests/tests/test_qpe_cross_realm_db.py`, 7 tests, passing):

- 8.1: the state carries the four fields for the asking child.
- 8.4: with nothing started, `np-q01-welcome` is AVAILABLE, `np-q02-toy-workshop` is LOCKED until
  it is complete, and the suggestion is `np-q01-welcome`.
- 8.2 and 8.3: with `np-q01-welcome` ACTIVE, `north-pole-main` is in `active_chain_ids` and the
  suggestion is the ACTIVE quest.
- Beyond the checklist: completing a quest unlocks the next and moves the suggestion on; a fully
  completed chain is no longer active; one child's progress never changes a sibling's or another
  family's state.
- The registry the criteria depend on is registered when the app starts
  (`apps/quests/apps.py` calls `_register_known_realms`), so the chain exists in production, not
  only in tests (a 2026-12-31 Trello comment said no realm registers prerequisites outside tests;
  that is not the case for the registry, though see the limits below).

The earlier tests of this method (`test_qpe_api.py`, `test_qpe_isolation.py`) use mocks only and
check structure; they would not have caught a wrong suggestion or chain.

## What is not delivered (the demonstration), and why it is separate

- **No caller.** `get_cross_realm_quest_state` has no production caller: no view, hook or client
  uses it (grep over `lai/apps` and `react/src`, tests excluded). Its docstring says the Dynamic
  Adventure Director and the Quest Journal use it; neither does. The Quest Journal uses
  `get_quest_journal`.
- **No realm gameplay uses the registry.** Realm progression runs through `apps.quests.services`
  and `engine` (`game_sessions/play.py`, `discovery.py`). The registry's prerequisites affect only
  availability as the QPE reports it (the journal).
- **Registry coverage.** Prerequisites are registered for Treasure Rush, North Pole and Firepeak;
  Welcome Harbor, Pirate Builder Bay, Wonderwild, the Castle, Bolt's and Fossil Ridge have none,
  and Clockwork Harbor, Dragon's Sanctuary and Explorer Cove are placeholder stubs.
- A child moving through several realms with the journal and a "next" suggestion shown is the
  demonstration. It needs QPE-09 (realm migration and runtime adoption, Trello card #496) and an
  owner choice of surface. It is tracked on its own card, not by this verification.

## Defect found and fixed while verifying (tests only)

`lai/apps/quests/tests/test_qpe_db_regression.py` (11 database tests: unique and check
constraints, idempotent completion, child isolation, journal shape, adapter, 404 and 403) **never
ran**: it skipped unless `DATABASE_URL` was set, which the test settings ignore and the test CI job
does not set, and its fixtures had gone stale (`create_user`, `display_name`, a catalog `Quest`
without its release). The "11 DB regression tests" and "341 DB-dependent skipped" in the QPE-00
reports are consistent with that. This change removes the skip and repairs the fixtures; all 11 now
run and pass, so the engine logic they cover is sound. A grep for module-level skips (`allow_module_level=True`) across `lai/` found no other file with
the same pattern.

## Recommended status (for the owner and LAI-14 to confirm)

- QPE-13 engine slice: Development Complete is defensible and verified here. Not Integration
  Complete (no caller). Not Owner QA passed.
- Cross-realm demonstration: not delivered; track separately (QPE-09 dependency).
