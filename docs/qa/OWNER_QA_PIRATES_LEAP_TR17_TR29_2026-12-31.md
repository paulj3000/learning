# Owner QA: Pirate's Leap, TR17 to TR29 procedures (2026-12-31)

- **Status:** Draft for the owner. **Nothing here is an acceptance.** Only the owner passes a step.
  Written by LAI-11 for the Production Readiness initiative (Trello #589); LAI-14 reviews it and folds
  it into Session C of the consolidated Owner QA document. It stands alone so it can be handed over now.
- **Numbering: assigned by LAI-14/LAI-11, owner to confirm.** The owner's original TR18 to TR29 text
  is not stored in the repository or in any Trello comment that could be read (#111, #222, #589).
  On record: TR01 to TR16 passed (2026-12-26); TR17 failed and was fixed by #594; the #111 comment of
  2026-11-19 names "TR-21" as the riddle bridge refresh. Rows below are numbered in play order, with
  TR21 kept as the riddle bridge. If your numbers differ, say so and the rows are renumbered, not rewritten.
- **Written from code, not browser-tested.** Nobody has run these steps in a browser or on a device.
  Where a step depends on position or timing it says so. Facts come from `docs/status/2026-12-30-pirates-leap-tr18-tr29-facts.md` (PR #626), read at `main` `2e096f48`.
- **Cards:** #111 (canonical), #222 (GE-071, Owner QA).
- **Not repeated:** TR01 to TR16 (passed), and anything passed and untouched.

## 1. Setup (once, for every step)

Everything is local. No AWS call, no deploy. Use your own worktree and your own `POSTGRES_DB`, never the
Owner QA checkout or its database. Write `git rev-parse HEAD` on every result.

1. In `lai/` with `config.settings.local`: `python manage.py migrate`.
2. `python manage.py seed_all`, then `python manage.py seed_all --publish`. This includes the cove and
   the Pirate's Leap course (`seed_treasure_rush`, course version 4) and the NPC releases. A second
   `seed_all` should report every step `unchanged`.
3. **On a database that already ran an older seed**, the TR17 upgrade is one command:
   `python manage.py seed_npc_pip --publish`. Expected output: `created 3`, then `NPC release N is
   ACTIVE`; a rerun prints `unchanged`. It also publishes any staff edits to Pip's content since the
   last release (it says so). It skips the three lines if the quest `pirates-leap` is not imported
   (`python manage.py load_content` first).
4. For the cove itself on an older database (local development only): `python manage.py
   seed_treasure_rush` then `python manage.py publish_treasure_rush`. They refresh the course and keep
   staff `platformTuning`.
5. Start Django and the React app as for Owner QA. Flags stay at their defaults (NGE, CAE and scoring off).
6. Children, under one parent: a **Sprout**, a **Pathfinder**, an **Explorer**.
7. **Precondition for every step:** the child has finished Pip's Missing Treasure (TR01 to TR16). That
   makes the quest `pirates-leap` available and makes Pip offer it.
8. **Navigation to the course:** child, Island, Pirate Builder Bay, Treasure Cove. From Pirate Landing
   walk south-west past Palm Tree Grove to the signpost "Pirate's Leap: training course" (about -14.8, -16.8).
9. **Devices:** desktop Chrome for every step. Steps marked **(tablet)** also on a real tablet.

## 2. What the system guarantees (so "expected" is stated)

- One quest, `pirates-leap`; it completes only when the secret treasure chest opens.
- Rewards are one-time per child: Pirate's Leap Medal (chest), Sea Star (riddle), Sparkly Shell, Parrot
  Feather. Replay never grants any twice. An opened chest stays open.
- No timers, lives or game over. A fall costs nothing collected. There is no quest restart on the
  server: "Start the course again" in Pip's line means walk it again.
- Every required step has a non-jump route (a Django test enforces it). The lift, ferry, sinking barrel,
  bounce drum and riddle bridge are optional. Stairs, ledge and nest are required.
- Course checkpoints are per visit and not saved; a returning child starts at the cove spawn.

## 3. Steps

Record each as PASS, FAIL or N/A with the SHA. A FAIL becomes a defect ticket; it is not fixed in the session.

### TR17 Pip offers the leap (retest: failed, fixed by #594)
- **Tickets:** #111, #222. **Prerequisite:** setup 3 on an older database.
- **Navigation:** as the Explorer, talk to Pip in the cove after the hunt.
- **Steps:** talk to Pip. Choose "Maybe later", talk again, then choose "Yes, let us leap!". Talk to Pip
  once more. Repeat as the Sprout.
- **Expected:** with the hunt complete Pip says "You found the treasure! Thank you, friend." and offers
  the leap. "Maybe later" starts nothing. "Yes, let us leap!" starts the quest. Afterwards: "Your
  Pirate's Leap is under way..." (in progress).
- **Pass:** all four hold. **Fail:** no offer, "Maybe later" starts the quest, or the offer shows twice.
- **Known limits:** the offer was browser-run on desktop only, never tablet or phone.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

### TR18 Accept, walk to the course, section messages
- **Steps:** after accepting, walk to the signpost and through the course.
- **Expected:** the quest is active; the signpost is at the entrance; each section's message from Pip
  appears on arrival.
- **Pass:** all hold. **Fail:** quest not active, no signpost, or a missing message (name the section).
- **Device:** desktop Chrome. **Tested SHA:** ______

### TR19 Sprout, no jump
- **Steps:** as the Sprout, never use Jump. Walk round each pool (including between the log pool and
  the dock pool), climb the stone stairs to the ledge, open the secret chest.
- **Expected:** every required step is reachable on foot; the quest completes. The lift and ferry are optional.
- **Pass:** completed without jumping. **Fail:** a required step needs a jump.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

### TR20 Falling and standing on water platforms
- **Steps:** (a) walk into a pool. (b) Stand on a barrel or log that floats over water.
- **Expected:** (a) back at the last checkpoint with "Splash! Back to <place>. Have another go!"; a
  checkpoint shows "Safe spot: <place>"; nothing collected is lost. (b) standing on a barrel or log is
  never counted as a fall.
- **Pass:** both hold. **Fail:** a fall costs items, or standing on a platform counts as a fall.
- **Known limits:** recovery below ground uses the controller's last safe ground, not a checkpoint; not reachable in the flat cove.
- **Device:** desktop Chrome. **Tested SHA:** ______

### TR21 Riddle drum and the plank bridge (the #111 "TR-21")
- **Steps:** play the riddle drum as the Explorer; solve the counting challenge. Do not leave the cove.
  Repeat once skipping it.
- **Expected:** a correct answer gives the Sea Star once; the plank bridge over the barrel pool rises at
  once without leaving the cove. Skipping the riddle is fine. The challenge is age-banded.
- **Pass:** the bridge rises without a reload, one Sea Star. **Fail:** it needs a refresh, or a second Sea Star.
- **Device:** desktop Chrome. **Tested SHA:** ______

### TR22 Bounce drum (optional shortcut)
- **Steps:** step on the bounce drum; steer onto the ledge.
- **Expected:** the drum throws you up and you can steer onto the ledge. Skipping it is fine.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

### TR23 Look and sound of the platforms
- **Steps:** look at the barrels, ride the lift and the ferry with sound on.
- **Expected:** barrels look like barrels and keep their colours; start, move and stop sounds play on the
  lift and ferry. If a model fails to load, a coloured box shows instead.
- **Pass:** looks and sounds right. **Fail:** wrong look or missing sound (name which).
- **Known limits:** sound and look are only confirmable by ear and eye; no agent has seen the course.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

### TR24 Secret treasure and the shell and feather
- **Steps:** solve the secret chest's counting challenge (try a wrong answer first, use a hint). Pick up
  the Sparkly Shell and the Parrot Feather.
- **Expected:** retries and hints cost nothing. The chest gives the Medal and completes the quest once;
  the shell and the feather are each picked up once.
- **Pass:** all hold. **Fail:** any item twice, any penalty, or no completion.
- **Device:** desktop Chrome. **Tested SHA:** ______

### TR25 Pip afterwards
- **Steps:** talk to Pip mid-course, then after finishing.
- **Expected:** in progress: "Your Pirate's Leap is under way..."; done: a line offering to run the course
  again "just for fun". No second reward on replay.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

### TR26 Exit, re-entry and replay
- **Steps:** finish the course, leave the cove, return. Walk it again.
- **Expected:** chests stay open, items stay collected, the quest stays complete, nothing is celebrated
  twice; a replay grants nothing. A returning child starts at the cove spawn.
- **Pass:** all hold. **Fail:** anything reset, repeated or re-awarded.
- **Device:** desktop Chrome. **Tested SHA:** ______

### TR27 Touch layout
- **Steps:** on a phone and a tablet, portrait and landscape, open the cove with the hint bubble showing.
- **Expected:** the hint bubble and the Jump button do not overlap; Backpack and Hint stay clear of Jump.
- **Pass:** no overlap in either orientation. **Fail:** any overlap (say which device and orientation).
- **Device:** **(tablet)** and a phone. **Tested SHA:** ______

### TR28 Third-person camera
- **Steps:** ride the lift, walk past the barrels and the stairs.
- **Expected:** the camera never goes inside a platform.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

### TR29 Finale sound and nothing new from scoring
- **Steps:** return to Pip with the treasure on the final SHA (an integrated build); watch for any new
  score, coin or banner.
- **Expected:** the finale sound plays once. Scoring is off, so nothing new appears; jump and walk routes make the same result.
- **Pass:** one finale sound, no new reward UI. **Fail:** repeated sound or any score display.
- **Device:** desktop Chrome. **Tested SHA:** ______

## 4. Staff check (optional, not a TR number)

**Staff tuning in Admin.** Regions, 3D Areas, Treasure Cove, Edit content: e.g. `{"leap-moving-dock":
{"speed": 0.8, "pauseSeconds": 4}, "leap-sinking-barrel": {"enabled": false}}` shows in play; a bad
value is refused. **Tested SHA:** ______

## 5. Known limitations and what is not covered

- No browser, device or live run backs any row; these procedures come from code and tests only.
- Two Playwright failures (`npc-3:172`, `npc-2:345`) fail identically on clean `main`; they are
  pre-existing and not part of this list.
- Defect search at `main` `2e096f48` (by path, no browser): Pirate's Leap and Pip server tests
  28 passed; `piratesLeap*`, `treasureCoveAdventure` and `touchJumpLayout` 31 passed. No reproducible
  defect found. That is not evidence your retest will pass.
- Not in this list: Welcome Harbor, the bridge and the bay (see the Harbor, Bridge and Bay retest);
  the avatar picker and CAE (Session B); scoring (Session F).
