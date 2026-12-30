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

## Tests actually run

| Check | Result |
|---|---|
| TR17 regression `test_tr17_after_the_treasure_quest_pip_offers_pirates_leap` | failed before the fix (`treasure-complete`), passes after |
| `apps/game_sessions/tests/test_pip_offers_leap.py`: hunt, offer, decline, accept, resume, complete, replay; Sprout, Pathfinder, Explorer | 4 passed; rewards, quests, world changes and relationship identical after replay |
| `apps/npcs/tests/test_pip_leap_upgrade.py`: DB holding the old release | 5 passed (new release 2, release 1 superseded and unchanged, staff edit kept, rerun unchanged, no quest means no lines) |
| `apps/npcs apps/game_sessions apps/regions apps/quests` | 2903 passed |
| Full backend, `pytest -n 4` from `lai/` on its own DB | 9047 passed, 3 skipped |
| Full vitest | 735 files, 8460 passed (managed Pip: 3 bands; ACTIVE and COMPLETED are never re-accepted; legacy `PipDialog` offers the leap) |
| Typecheck, prettier, ruff check and format, `makemigrations --check` | pass |
| Playwright desktop `treasure-rush.spec.ts` (full quest, then TR17: thanks, offer, "Maybe later" starts nothing, accept, active line, start again, nothing reset) | 8 passed, 1 skipped |
| Playwright desktop `npc-2`, `npc-3`, `npc-4` | 16 passed, 2 failed, 2 did not run. `npc-3:172` and `npc-2:345` fail identically on clean `main` `244b8089` (pre-existing) |
| Playwright tablet (touch, iPad landscape) `npc-2` and `treasure-rush` `@tablet` | 4 passed. The TR17 offer itself was browser-run on desktop only |

Not run: live AWS or Cognito; the TR17 flow in the tablet project (it needs the finished quest);
a phone-sized viewport.

## Owner retest (TR17 to TR29)

1. Pull branch `fix/TR17-pip-offers-pirates-leap` (the PR head SHA the manager names).
2. On the owner's database run once: `python manage.py seed_npc_pip --publish` (needs no reseed
   of the cove, progress or rewards). It prints `created 3`, then `NPC release N is ACTIVE`. A
   second run prints `unchanged`. If it prints `this release also ships staff content: ...`,
   those are edits made in Django Admin since the last release; they go live too.
3. Finish Pip's Missing Treasure, leave and come back to the cove, press E at Pip. Expected, in
   order:
   - not started: "Pip lost four treasures around the cove. Find them all and bring them back to
     Pip! Will you help me?" (unchanged);
   - hunt under way: "The treasure is waiting for you." (unchanged);
   - hunt complete, Pirate's Leap not started: "You found the treasure! Thank you, friend." then
     "I hid one more treasure past the old pirate course. It is the Pirate's Leap! You can jump or
     you can walk. Want to try?" with "Yes, let us leap!" and "Maybe later";
   - Pirate's Leap under way: "Your Pirate's Leap is under way. The secret treasure is waiting past
     the old pirate course. Keep going, or start the course again!";
   - Pirate's Leap done: "You leaped all the way to the secret treasure! Want to run the course
     again? It is just for fun.". Nothing is rewarded twice.
