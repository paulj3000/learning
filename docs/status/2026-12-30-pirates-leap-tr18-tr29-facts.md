# Pirate's Leap: facts sheet for TR18 to TR29 (for LAI-14's owner procedures)

- **Author:** LAI-11. **Date:** 2026-12-30. **Main read:** `2e096f48`.
- **Status:** facts for writing procedures. Development evidence only. **No owner QA is passed, nothing
  here is Complete.** No browser, Playwright, device or live AWS run was done for this sheet.
- **Cards:** #111 (canonical), #222 (GE-071, Owner QA).

## 0. Read this first: the TR18 to TR29 numbering

The owner's own item text for TR18 to TR29 is **not in the repository and not in any Trello comment I
could read** (#111, #222, #589). The only things on record are: TR01 to TR16 passed (2026-12-26), TR17
failed then was fixed by #594, and "TR-21" in the #111 comment of 2026-11-19 names the riddle bridge
refresh. So the table in section 3 is keyed by **behaviour**, taken from the two checklists the owner was
pointed at: `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md` items 8 to 18 ("Q" below) and
`docs/P1_PLATFORMING_QA.md` ("P1"). I did not guess which TR number is which row. **The owner (or the
manager) should say which of their TR numbers maps to which row**, or LAI-14 can number the rows
in the order below.

## 1. Setup (own local database, own checkout, `config.settings.local`)

Run from `lai/`. None of these touches deployed data; `seed_all` refuses DEBUG off, a non-loopback
database and S3 storage.

1. `python manage.py migrate`
2. `python manage.py seed_all` then `python manage.py seed_all --publish`. This includes the cove and
   Pirate's Leap course (`seed_treasure_rush`, course version 4) and the NPC releases.
3. On a database that already ran an older seed, the TR17 upgrade is the one command
   `python manage.py seed_npc_pip --publish`. It prints `created 3` then `NPC release N is ACTIVE`; a
   rerun prints `unchanged`. It also publishes any staff edits made to Pip's content since the last
   release (it says so), and it skips the three lines if the quest `pirates-leap` is not imported
   (`python manage.py load_content`).
4. For the cove itself on an older database: `seed_treasure_rush` and `publish_treasure_rush` (local
   development only) refresh the course and keep staff `platformTuning`.
5. Run the server and Vite as usual; sign in as a parent. Children: one Sprout, one Pathfinder, one
   Explorer. Flags: NGE, CAE and scoring OFF.
6. Navigation: child, Island, Pirate Builder Bay, Treasure Cove. From Pirate Landing walk south-west past
   Palm Tree Grove to the signpost "Pirate's Leap: training course" at about (-14.8, -16.8).

**Precondition for every step below:** the child has finished Pip's Missing Treasure (TR01 to TR16), which
is what makes the quest `pirates-leap` AVAILABLE and what makes Pip offer it (TR17).

## 2. What the system guarantees (so a procedure can state "expected")

- One quest, `pirates-leap`. It completes only when the secret treasure chest opens.
- Rewards are one-time per child: Pirate's Leap Medal (chest), Sea Star (riddle), Sparkly Shell, Parrot
  Feather. Replay never grants any twice. An opened chest stays open.
- There is no quest restart on the server. "Start the course again" in Pip's line means walk it again.
- No timers, lives or game over. A fall costs nothing collected.
- Every required step has a non-jump route (a Django test enforces it). The lift, ferry, sinking barrel,
  drum and riddle bridge are optional. Stairs, ledge and nest are required.
- Scoring is off: nothing new appears. Jump and walk routes emit the same claim.
- Course checkpoints are per visit and not saved. A returning child starts at the cove spawn.

## 3. Steps: what each exercises, expected result, where it is tested

| # | Step (behaviour) | Exercises | Expected | Existing automated guard | Source |
|---|---|---|---|---|---|
| A | Pip offers the leap (TR17) | managed Pip dialogue, `OFFER_QUEST` | Hunt complete: "You found the treasure! Thank you, friend." then the offer with "Yes, let us leap!" and "Maybe later" (starts nothing). Under way: "Your Pirate's Leap is under way..." Done: "...Want to run the course again? It is just for fun." | `test_pip_offers_leap.py`, `test_pip_leap_upgrade.py`, Playwright `treasure-rush.spec.ts` (TR17 block, desktop) | `docs/status/2026-12-27-tr17-pip-offers-pirates-leap.md` |
| B | Accept and walk to the course | quest accept is the child's own tap; signpost | Quest becomes active; the signpost is at the entrance | `test_pirates_leap.py` | `PIRATES_LEAP.md` |
| C | Section narration | Pip zone messages (authored text) | Each section's message appears on arrival, as before | `piratesLeap.engine.test.ts` | Q8 |
| D | Sprout, no jump | walking routes, stone stairs to the ledge | Walk round each pool (including between the log pool and the dock pool), climb the stairs, open the chest, quest completes; lift and ferry are optional | `piratesLeap.walkingRoutes.engine.test.ts`; Django no-jump test | Q9 |
| E | Fall into a pool | checkpoints, water recovery | Back at the last checkpoint with "Splash! Back to <place>. Have another go!"; "Safe spot: <place>" toast at a checkpoint | `piratesLeap.engine.test.ts` | Q10, P1 |
| F | Standing on a barrel or log over water | fall detection | Never counts as a fall | `piratesLeap.engine.test.ts` | Q11 |
| G | Look and sound of platforms | barrel model, colours, ferry/lift sounds | Barrels look like barrels, colours kept; start, move, stop sounds on the lift and ferry; failed model load shows a coloured box | audio parity test in `piratesLeap.engine.test.ts` | Q12, #236, #237 |
| H | Bounce drum | optional shortcut to the ledge | Drum throws you up; you can steer onto the ledge | engine test | P1 |
| I | Riddle drum and plank bridge (TR-21) | age-banded counting challenge via Django; platform signal `world:PIRATES_LEAP_RIDDLE_SOLVED` | Solve it: Sea Star once; the plank bridge over the barrel pool rises at once without leaving the cove; skipping it is fine | `RegionPlayCompanion.test.tsx` (mid-visit refresh regression), `piratesLeap.claims.engine.test.ts` | Q12, #111 comment 2026-11-19 |
| J | Secret treasure | counting challenge with retries, hints, no penalty | Medal and quest completion once; shell and feather each picked up once | `test_pirates_leap.py` | P1 |
| K | Pip afterwards | managed Pip states | After the course: in-progress line, then done line; no duplicate reward on replay | `test_pip_offers_leap.py` | #111 comment 2026-12-28 |
| L | Exit, re-entry, replay | persistence | Leave and return: chests stay open, items stay collected, quest stays complete, nothing celebrated twice; replay grants nothing | `useRegionPlay.test.tsx`, `test_pirates_leap.py` | Q13 |
| M | Touch layout | hint bubble vs Jump button | Phone portrait and landscape: bubble and Jump do not overlap; Backpack and Hint clear of Jump | `touchJumpLayout.test.ts` | Q16 |
| N | Third-person camera | camera vs platforms | Camera never goes inside a platform on the lift or past the barrels and stairs | `treasureCoveThirdPerson.engine.test.ts` | Q17 |
| O | Finale sound (integrated build) | returning to Pip with the treasure | Plays once | region-play audio tests | Q18 |
| P | Staff tuning in Admin | `platformTuning` | Regions, 3D Areas, Treasure Cove, Edit content: e.g. `{"leap-moving-dock": {"speed": 0.8, "pauseSeconds": 4}, "leap-sinking-barrel": {"enabled": false}}` shows in play; a bad value is refused | Django tuning validation tests | `PIRATES_LEAP.md` |
| Q | Scoring off | claims only | Nothing new appears | claims tests | Q15 |

## 4. Defect search on main `2e096f48` (what I did and did not do)

Run by path, my own database, no browser:

- `apps/game_sessions/tests/test_pirates_leap.py`, `test_pip_offers_leap.py`,
  `apps/npcs/tests/test_pip_leap_upgrade.py`: **28 passed**.
- `piratesLeap*` engine tests, `treasureCoveAdventure.test.ts`, `touchJumpLayout.test.ts`: **5 files, 31
  passed**.

I found **no reproducible defect** in TR18 to TR29's code paths from these. That is not evidence the
owner's retest will pass: the course has never been seen in a browser by an agent in this session, and
rows E, G, H, I, M, N, O are behaviours that only a browser or device can confirm. Known limits from
the repository: the TR17 offer was browser-run on desktop only (not tablet, not phone); two Playwright
failures `npc-3:172` and `npc-2:345` fail identically on clean main and are pre-existing; recovery
below ground uses the controller's last safe ground, not a checkpoint (never reachable in the flat cove).

## 5. What I need from the owner or the manager

1. Which owner TR number maps to which row in section 3 (or approval for LAI-14 to number them in order).
2. A tested SHA to write on every result (`main` at the time of the session).
