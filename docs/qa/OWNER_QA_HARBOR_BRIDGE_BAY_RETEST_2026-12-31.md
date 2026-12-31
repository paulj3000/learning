# Owner QA: Welcome Harbor, bridge and Pirate Builder Bay, what still needs the owner (2026-12-31)

- **Status:** Draft for the owner. **Nothing here is an acceptance.** Only the owner passes a step.
  Written by LAI-14 for the Production Readiness initiative (Trello #589). It lists **only** what
  needs a retest because code changed or because no pass is recorded. Nothing that was passed and
  is untouched is repeated.
- **Fits into:** Sessions B and D of the consolidated Owner QA document (in preparation); this list
  stands alone so it can be handed over now.
- **Written from code, not browser-tested.** Nobody has run these steps in a browser; where a step
  depends on position or timing it says so.
- **Labels quoted from code at `main` `2e096f48`.** A wording mismatch is a note, not necessarily a defect.

## 1. What is already on record (nothing to repeat)

Sources reached: the Trello histories of #264, #371, the LAI-10 and LAI-12 shards in
`docs/status/oqa-shards/`, and `main`. **The owner's original submissions are not stored in the
repository or in any Trello comment I could read**; the shards record them second-hand. Each row
below is therefore "owner-reported, per the shards", and the last column is the one-line
confirmation I need, not a retest.

| Record | Date and pin as recorded | Source | What I need from the owner |
|---|---|---|---|
| H01 to H15, E01 to E03, E05 to E12, P01 to P08, S01 to S10, BR01 to BR18 PASS; BR19 and BR20 FAIL (later fixed by #480 and #483) | 2026-12-14, `fae774bd` | LAI-10 shard | None unless you disagree. |
| **WH01 to WH08 PASS** (direct 3D harbor, Treasure Cove return, bridge both ways, persistence, no duplicate reward) | checklist 2026-12-16, reported 2026-12-17, pin `f0b9f4a5` ("not independently confirmed") | LAI-10 and LAI-12 shards. **Trello #264 says "no Owner QA pass recorded"** because its own comments never received it. | **One line: "WH01 to WH08 passed on `f0b9f4a5`" (or the right SHA).** |
| PB03 to PB07, PB09, PB10 PASS; TC12 PASS | same report | shards | None unless you disagree. |
| PB01, PB02, PB08 FAIL | same report | shards | Retested below (HBR-04 to HBR-06). |

So the two records conflict only in where they were written: both can be true. Trello #264 stays at
"Rework Required" until you confirm the WH line above.

## 2. Setup (once, for every step below)

Everything is local. No AWS call, no deploy.

1. **Your own checkout and database.** Check out the SHA you will test in **a separate worktree of
   your own** (never the Owner QA checkout `f0b9f4a5` or its database). Write the SHA you checked
   out on every result: `git rev-parse HEAD`.
2. In `lai/` with `config.settings.local` and your own `POSTGRES_DB`:
   `python manage.py seed_all`, then `python manage.py seed_all --publish`. A second `seed_all`
   should report every step `unchanged`.
3. Start Django and the React app as you do for Owner QA. Flags stay at their defaults (NGE, CAE and
   scoring off).
4. Create the children through the app: one **Sprout**, one **Pathfinder**, one **Explorer**, under
   one parent. The Explorer needs the Treasure Cove hunt not at all for these steps.
5. **Devices:** desktop Chrome for every step. Steps marked **(tablet)** also on a real tablet.

## 3. Steps

Record each as PASS, FAIL or N/A with the SHA. A FAIL becomes a defect ticket; it is not fixed in
the session.

### HBR-01 Harbor smoke on the final SHA (Pathfinder or Explorer), 5 minutes
- **Why retest:** the pin `f0b9f4a5` is 50 merges old, and the shared 3D runtime
  (`ThreeLocationWorldView`) changed since: #604 (Sprouts into the bay), #605 and the Sprout tap
  line, #610 (avatar UI), #596 and #597 (DS9, CAE with flags off), #537 and #535 (start over, adaptive).
  This is one short regression pass, not a repeat of WH01 to WH08.
- **Navigation:** sign in as the parent, choose the child, open the island home. The page heading
  is "Welcome Harbor". Choose "Walk the harbor and fix the bridge".
- **Steps:** walk to the broken bridge, play the bridge adventure to the end, cross the repaired
  bridge both ways, leave and come back.
- **Expected:** the harbor loads and the child can walk; the bridge is repaired and stays repaired
  after leaving and returning; the bridge reward appears once; no error page.
- **Pass:** all four hold. **Fail:** any error page, a bridge that reverts, or a second reward.
- **Device:** desktop Chrome. **Tested SHA:** ______

### HBR-02 The 12 harbor interactions
- **Why:** never explicitly owner-checked (LAI-12 shard: "the 12-interaction sweep"). The twelve are
  the ones `welcomeHarborHub.test.ts` carries over from the Phaser harbor.
- **Navigation:** in the 3D harbor of HBR-01.
- **Steps:** use each in turn. Title as the child sees it, then the interaction id:
  1. "The broken bridge to Pirate Builder Bay" (`broken-bridge`, walk in at the west bank), then
     "The repaired bridge to Pirate Builder Bay" (`moonlight-bridge-crossing`) once it is mended;
  2. "The path into Wonderwild Forest" (`forest-entrance`);
  3. "The path to Storykeeper Castle" (`castle-entrance`);
  4. "Chatty the Parrot" (`talk-to-chatty`), "A wooden sign" (`dock-sign`), "A palm tree"
     (`palm-tree`), "The harbor keeper's door" (`harbor-door`);
  5. "A tide pool behind the rocks" (`harbor-tide-pool`, walk in; see HBR-03 for where it is);
  6. the three story-gated paths: "A hidden path up the mountain" (`mountain-path`), "A trail marked
     with fresh footprints" (`fossil-ridge-path`) and "A little door marked \"Bolt's Workshop\""
     (`bolts-workshop-path`).
  Pip is a thirteenth, separate NPC and is not part of the twelve.
- **Expected:** each does what its label says; the three story-gated paths in item 6 have **no interaction and show no message** until their story
  is complete (mountain: Dragon of Ember Mountain; fossil ridge: Dinosaur Expedition; workshop: Robot
  Rescue), so there is nothing to tap or walk into; none sends the child to an unrelated place.
- **Pass:** all 12 respond correctly. **Fail:** any dead interaction or wrong destination (name it).
- **Device:** desktop Chrome. **Tested SHA:** ______

### HBR-03 The two harbor discoveries
- **Why:** never explicitly owner-checked. Source: `islandDiscoveries.ts`.
- **Steps:**
  1. **Tide pool** ("A tide pool behind the rocks", `harbor-tide-pool`, no requirement). It is a
     walk-in zone, not a prop, and has no sign: from the manifest it sits at about x 6 to 8, z 2 to
     3.8, on the west bank just south of the bridge approach, in the quiet south-east corner of the beach
     (the manifest's own words), near the water. (Coordinates from the code, not browser-checked.) Walk in to claim it. A pale, round shell is kept and
     the optional quest "The Quiet Places" starts.
  2. **The harbor keeper's door** (`harbor-keepers-door`) needs the driftwood key, found at the tide
     tunnel in Pirate Builder Bay (`bay-tide-tunnel`). First try the door **without** the key: a calm
     locked message ("You knock, but nobody is home..."). Then **repair the harbor bridge first**: the bay's
     "A low tunnel under the cliff" (`bay-tide-tunnel`) only exists once `BRIDGE_REPAIRED` is set, so
     cross the repaired bridge, take the key from the tunnel, return and open the door. A shell that shows every color is inside and the door stays open
     (`HARBOR_KEEPERS_DOOR_OPENED`).
- **Expected:** each can be claimed once; a second attempt gives nothing new and no second reward.
- **Pass:** both claim once and never twice. **Fail:** a duplicate reward, or a discovery that cannot
  be claimed. **Device:** desktop Chrome. **Tested SHA:** ______

### HBR-04 Sprout enters the 3D Pirate Builder Bay directly (was PB01)
- **Why retest:** PB01 failed because "Visit Pirate Bay" opened a 2D bridge builder. #604 changed
  the entry: every band, Sprouts included, enters the 3D bay.
- **Navigation:** sign in, choose the **Sprout** child, open the island home, choose the Pirate
  Builder Bay card.
- **Expected:** the 3D bay opens directly; no page of "Start: Three Planks for the Bridge" and
  "Explore Treasure Cove" first; the title and introduction name the Pirate Builder Bay.
- **Pass:** one click reaches the playable 3D bay. **Fail:** the 2D builder or an unrelated page.
- **Device:** desktop Chrome and **(tablet)**. **Tested SHA:** ______

### HBR-05 No "See the bay from above" (was PB02)
- **Why retest:** the owner asked to remove it; #604 removed the route ("one route, no view from above").
- **Steps:** as the Sprout, then as the Pathfinder, open the Pirate Builder Bay page and look for
  the words "See the bay from above" or any second way into a flat 2D bay.
- **Expected:** neither child sees it. The Sprouts' picture adventure "Three Planks for the Bridge"
  is offered inside the bay as an optional way to play.
- **Pass:** the link is gone for both. **Fail:** it appears, or the optional adventure is missing.
- **Device:** desktop Chrome. **Tested SHA:** ______

### HBR-06 Replay goes through Play Again or Go Back (was PB08)
- **Why retest:** PB08 failed (replay might skip the shared gate). No code changed the gate;
  draft PR #627 (not yet merged; open and reviewed, not on `main`) adds a test that a finished bay
  adventure meets "Play again" and "Go back" with nothing started. Your device retest is still outstanding.
- **Steps:** finish the bay's bridge adventure with any child. Return to the bay page and choose
  the "Play ... again" link.
- **Expected:** the child is asked Play again or Go back first; nothing starts until Play again is
  chosen; a replay grants no second reward.
- **Pass:** the question appears every time. **Fail:** the replay starts without asking.
- **Device:** desktop Chrome. **Tested SHA:** ______

### HBR-07 Sprout tap line in the 3D scenes
- **Why retest:** #605 changed the Sprouts' line to "Tap the ground to walk. Tap the big button near
  things." (11 words) and removed the keys-and-mouse wording for Sprouts.
- **Steps:** as the Sprout, open the 3D harbor and the 3D bay.
- **Expected:** the tap line shows (it can be read aloud), no mention of keys or mouse, and tapping
  the ground walks the avatar. **Pass/Fail:** as stated. **Device:** **(tablet)** and desktop.
- **Tested SHA:** ______

## 4. Not in this list, on purpose

- Anything passed and untouched (section 1).
- The avatar picker and CAE (Session B), Treasure Cove (Session C), scoring (Session F).
