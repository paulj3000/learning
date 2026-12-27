# Status: TR17, Pip offers Pirate's Leap after Pip's Missing Treasure

- **Tickets:** #111 (canonical, rework), #222 (Owner QA, dependent on #111). **Agent:** LAI-12.
  **Reviewer:** LAI-14.
- **Branch / worktree:** `fix/TR17-pip-offers-pirates-leap`, `lai-12-tr17`, baseline `main`
  `244b8089`.
- **State:** Development Complete once reviewed. **Owner QA NOT passed** (TR17 to TR29 need a
  retest). Not merged, not deployed.

## Cause (verified)

The managed Pip is served from the ACTIVE NPC release. Its `treasure-complete` dialogue
(priority 30, `pips-missing-treasure` COMPLETED) was a single terminal line, and no dialogue
mentioned `pirates-leap`. The server had the quest AVAILABLE all along
(`test_pip_offers_pirates_leap_alongside_his_treasure_quest`), but nothing in the managed Pip's
content offered it. The legacy `PipDialog` was not affected (it shows an AVAILABLE quest).
Reproduced first: `test_tr17_after_the_treasure_quest_pip_offers_pirates_leap` failed with
`treasure-complete` where `leap-offer` was expected.

## Fix

Three authored dialogues (priority 40, only after the hunt is COMPLETED) in
`lai/apps/npcs/pip_content.py`, each with an `OFFER_QUEST pirates-leap` choice:
`leap-offer` (not started), `leap-active` (continue or start again), `leap-complete` (again, for
fun). The hunt keeps priority. No engine change, no adventure-specific code, NPC Manager kept.

## The published release (upgrade, no reseed)

`manage.py seed_npc_pip --publish` is the upgrade. It is create-only (adds the three keys, never
edits an existing row, so staff edits survive), validates, and publishes a **new** release; the old
release stays as it was (superseded, and `rollback` still works). A rerun is `unchanged`. It names
any other staff content the new release would also ship. It skips the lines when the quest
`pirates-leap` is not imported. Proven on a database that holds the old release:
`apps/npcs/tests/test_pip_leap_upgrade.py`.

## Tests

See the pull request and the Trello comments for the commands and results actually run.
