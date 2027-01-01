# Owner QA: consolidated checklist for the release candidate (sessions A to F)

- **Status:** Draft for the owner. **Nothing here is an acceptance.** Only the owner passes a step, and
  only the owner moves an Owner QA card. Written by LAI-14 for the Production Readiness package
  (Trello #589; milestone cards #592, #593, #591, #590). Drafted on `main` `a0e311e4`.
- **Supersedes** `OWNER_QA_MASTER_2026-12-30.md` and the CAE acceptance draft (PR #576, which should be
  closed as superseded when this merges). It carries the steps of three stand-alone drafts so there is
  one list: the Pirate's Leap procedures (PR #654), the Harbor, bridge and bay retest (PR #637) and the
  CAE GPU and tablet procedure (PR #640). `OWNER_QA_CONSOLIDATED.md` (2026-12-20) stays as the older
  record and is not edited here.
- **Written from code and from Trello and shard records, not from a browser.** Nobody has run the
  steps below in a browser or on a device. Wording quoted from code is at `main` `a0e311e4`; a wording
  mismatch is a note, not necessarily a defect.
- **Do not repeat passes.** Section 2 lists what the owner already passed. Where the only record is
  second-hand or conflicts, the last column asks for **one line of confirmation**, not a retest.

## 1. How to use this list

1. Pick the **SHA** to test (the manager names it; it must contain every change a session needs, see
   each session's "needs"). Write `git rev-parse HEAD` on every result. **No earlier owner pass records a
   tested SHA.**
2. Use **your own** worktree and your own `POSTGRES_DB`. Never an agent's checkout or database, never a
   deployed one, no AWS call, no deploy.
3. Shared setup (sessions A to E): in `lai/` with `config.settings.local`: `python manage.py migrate`,
   `python manage.py seed_all`, `python manage.py seed_all --publish` (a second `seed_all` reports every
   step `unchanged`). Start Django and the React app. **Flags stay at their defaults** (NGE, CAE and
   scoring off) except where a session says otherwise.
4. Children, under one parent: a **Sprout**, a **Pathfinder**, an **Explorer**; plus a second family.
5. **Record per test:** PASS, FAIL or N/A, device, the SHA, and a note for any FAIL. A FAIL is not fixed in
   the session: it becomes a defect ticket.
6. **QA ids.** Existing ids (CC, TR01 to TR16, AU, H, E, P, S, BR, WH, PB, TC) are kept. New ids:
   TR17 to TR29 are **assigned by LAI-14 and LAI-11 in play order; owner to confirm** (the owner's
   original TR18 to TR29 text is not stored anywhere I could read; the #111 comment of 2026-11-19
   names "TR-21" as the riddle bridge refresh, which is kept). HBR-01 to HBR-07, B-S1 to B-S6, B-G1 to
   B-G5 and Q06-02a to f are new. If your numbers differ, say so and the rows are renumbered, not rewritten.
7. **Each test carries:** QA id, Trello tickets, prerequisites, navigation, steps, expected result,
   pass and fail criteria, device, tested SHA and known limits. Where a session header gives a field for
   every test in it, the test rows do not repeat it.

## 2. Reconciliation: what is already passed, and what is open

### 2a. Passed, per Trello, do not repeat (unverified by me)

Source: Trello comments, read 2026-12-30. The comments are posted from the shared account and read as
the owner's reported results; authorship could not be told from the account. **No comment gives the SHA
the owner tested** (no pin is supplied for AU12 to AU14 either). The shard files in `docs/status/oqa-shards/`
record no owner pass, and the Crocodile Creek CC01 to CC20 results come from the card #288 comment of
2026-12-18, not from the brief files, which only repeat them second-hand.

| Area | Passed (do not repeat) | When | Card |
|---|---|---|---|
| Crocodile Creek | CC01 to CC33 (CC01 to CC20; then CC21 to CC33: quiz opens neutral, deliberate choice registers, next and replay open clean, backward collision, stone sequence, recovery, airborne, decoys, wrong order, no-jump route, age bands, hints, mobile and gamepad). 33 of 33 | 2026-12-18, 2026-12-26 | #288, #284, #568 |
| T139 camera | TR01 to TR09: forward, backward, sideways, diagonal and run collision; camera returns smoothly; View toggle, jump, preference persistence. The P0 rise on backing into a solid is fixed (PR #574) | 2026-12-26 (failed 12-20) | #139 |
| Treasure Cove | TR01 to TR16: movement and camera, Pip's Missing Treasure complete, the bridge appears, crossed to Lookout Point and used the spyglass. **TC11 is closed**: not reproducible after the required progress, which matches the gate | 2026-12-26 (TC11 failed 12-17) | #221, #567 |
| Child sign-in | AU02 to AU07 and AU09 to AU15 (13 of 15); earlier F01 to F06, U01 to U08, L01 to L13, R01 to R06, P01 to P08, S01 to S10, direct-entry protection | 2026-12-25 and 2026-12-14 | #379, #104 |

**Do not repeat these as acceptance.** Re-running one only as a quick sanity look after a new build is
fine and does not change its record. If a later PR touches camera or Crocodile Creek, say so and the
affected rows reopen.

### 2b. Welcome Harbor, bridge and Pirate Builder Bay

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

### 2c. One-line owner confirmations (not retests)

These are the only things this document asks you to confirm without playing:

1. **WH01 to WH08** (Welcome Harbor): were these passed as reported on 2026-12-17 at baseline
   `f0b9f4a5`? The shards say yes; Trello #264 says no pass is recorded.
   Card side, read 2026-12-31: the comments on #264 record owner QA 01 FAILED on 2026-12-06 and no owner
   comment records the 2026-12-17 pass. Until you answer, that pass stays UNVERIFIED on the card.
2. **AU01** (child sign-in): no result is recorded anywhere I could read. Did you pass it? (AU07, AU09
   and AU13 are recorded as PASS on 2026-12-26; the owner's comment of that day asks only for an AU08 retest. The
   idea of a post-fix retest of AU07, AU09 and AU13 comes from the 2026-12-30 reconciliation comment, which
   calls it "a post-fix retest, not a failure"; it is not the owner's own wording. The AU08 fix is not on main yet,
   so there is nothing new to retest for them until it is.)
3. **The TR18 to TR29 numbering** in Session C: does it match your own list?

### 2d. Failed or open, with the honest state

| Item | State | Card |
|---|---|---|
| **AU08** child sign-in, signing out one of two sessions | FAILED 2026-12-25. **Not reproduced by an agent; cause unknown.** One lead only: a throttled (429) request on the parent's management page shows the same wording ("That did not work. Nothing was changed.", `signInManagementApi.ts:251`; the `child_account` throttle is 30/min, `base.py:166`; I did not trace which throttle scope the session sign-out request uses), and a sign-out race in the browser session code is a separate, test-side finding. A capture procedure is owed by LAI-13. | #379, #104 |
| TR17 Pip offers Pirate's Leap | FAILED 2026-12-26, fixed by #594 (merged 2026-12-28). **Retest below (Session C).** | #111, #222 |
| TR18 to TR29, scoring-off check | Not run; procedures in Session C | #111, #221, #222 |
| PB01, PB02, PB08 | FAILED earlier (owner QA reported 2026-12-17, recorded on card #270 on 2026-12-18); retests HBR-04 to HBR-06 (Session D) | #270 |
| Pirate's Leap sounds, tuning, platform parity, checkpoints | No owner result; in TR20, TR23 and the staff check | #237, #236, #110 |
| Assessment, dashboard and accessibility evidence | Blocked by the economy decisions | #292 |
| CAE | No owner QA done (Session B) | #584, #571 |
| NGE | No owner QA done; Session E points to the 2026-12-30 baseline | #477 |
| Scoring | Not run; local or owner-controlled non-production only (Session F) | #211, #212 |

**Not testable at all (no pass or fail test is written):** voice-first narration inside the 3D bay
for the youngest children is **not built; owner decision pending**. Do not test for it.

### 2e. Cards in Development Complete with no row yet (proposal, not approved)

Source: the Development Complete reconciliation of 2026-12-31 (read-only; main `722e48f1`). These
cards are merged but no step in Sessions A to F tests them. **Nothing below is added to a session
until you approve it.** Until then each card stays in Development Complete and no one asks you to test
it. One test per row; where one row can cover several cards it does.

| Proposed row | Session | Cards it would cover | Why a row is needed |
|---|---|---|---|
| Continue and Start Over after leaving an adventure; the Play Again / Go Back dialog | D (next to HBR-06) | #472 (LAI-ADV-LIFECYCLE-01b, entry dialog), #473 (01c, checkpoints and safe spawn), #474 (01d, regression). The owner-QA card for this work is #475 (Backlog) | Only HBR-06 (Play Again) exists. Continue, Start Over and the entry dialog have no step. Card wording for the open items: "Play Again at Clockwork Harbor", the Writing Room dialog, and the start backstop flag. |
| Firepeak and North Pole direct entry and realm onboarding | C or D | #374 (LAI-NAV-03) and #256 (Firepeak / Volcano, child cannot enter) | Firepeak is mentioned only in B-S1-1. Owner QA on #256 (comment 2026-12-14, pin `fae774bd`): S07 and S08 passed (both Firepeak destinations unavailable to a Sprout); the Explorer E07 visibility issue (Heart card missing before unlock) was open. Fixes #493 (`dc9d2a62`) and #495 (`bff50984`) merged 2026-12-16; the card asks for a retest of the locked card, the direct-entry refusal and the unlock on the next QA baseline. Earlier results (2026-12-03) were not re-read by me. |
| Destination identity and bridge visual guidance (sign copy) | D | #378 (LAI-NAV-07) | No step names the destination signs. Browser and WebGL checks are unverified. |
| Protected bridge and tide-gate world changes | D | #393 (LAI-NAV-09) | The repair backfill is local only; the open item is decision D-NAV-5, not a test. |
| The next-activity hint in a 3D region | C or D | #340 (FP-P0-D) | No step. Issue #221 is still open. |
| Adaptive challenges and context-aware NPC hints in the browser | B or E | #345 (LAI-AI-04), #346 and #370 (LAI-AI-05 and 05b; #370 continues #346, so one test covers both) | Browser QA is open on the cards; no voice (speech is null). The React chest-hint card, #398 (LAI-AI-22), is in Ready for Development, not here. |
| Storykeeper Castle: the primary Realms entry, and the fullscreen Keeper Quill panel | D or B | #570 (LAI-NAV-02d) and #569 (SC-R11-04) | Fixed in #566 (3ad87984); the layout has not been seen in a real browser (jsdom only). No castle row exists. Optional, not a requirement. |
| Treasure collection ("Your treasures"), the featured adventure on child Home, and the child copy audit | F or C | #76 (AP-07), #126 (AP-05 featured), #362 (TR2-02) | Merged (#260, #498, #251); no owner QA recorded. Optional owner tests. #362: environments that already hold the Cove, Creek and Pirate's Leap seed keep the old wording (create-only seeding, ADR-047). |
| Environment image licence audit command (runbook step) | owner-controlled local only | #364 | Operational, not a child-facing test; D-5 is an open decision. |
| Live Bedrock drill, prices and Cost Explorer check | owner-only | #67 | Needs live AWS and spend; not run by agents. |

Already covered and **not** to be added: parent insights #78 (Session F, "Learning progress" panel),
the platform library "Bounce, Moving and Sinking Platform Library" (card #112, LAI-JMP-04) and the
collider card "One collider truth" (card #450, GE-PHYS-01) (Session C, TR20 and TR23, and B-S2-3), and
the seed command #586 (setup of Session C).

## 3. Order and time

A (sign-in, about 30 min), then C (Pirate's Leap, about 60 min), then D (Harbor, bridge, bay, about 45
min) share one database and seed. E (NGE, and a 10 minute Crocodile Creek look) and B (CAE, about 2
hours, flags on) each need their own server run. F (scoring, about 1.5 hours) needs its own
scoring-on run. Session letters differ from the 2026-12-30 master: master D is now E, master E is now B,
master B is now C.

## Session A. Parent area and child sign-in

- **Tickets:** #379, #104. **Needs:** setup in section 1. Child sign-in is for local use only; production
  child sign-in stays **OFF** until the privacy, security, consent and legal requirements are met
  (`docs/platform/COPPA_PRIVACY_REQUIREMENTS.md`). The consent version defaults to `local-development`.
- **Devices:** desktop Chrome; **(tablet)** where marked.

### AU08 retest (FAILED 2026-12-25, cause unknown)
- **Steps:** sign the child in on two browsers. Sign out one session from "Signed-in devices".
- **Expected:** that session ends, the other stays, a clear confirmation shows.
- **Pass:** as expected. **Fail:** any other message. If you see "That did not work. Nothing was
  changed.", write down the **time to the second**, which browser, how many sign-ins and sign-outs you
  made in the previous minute, and whether the page then shows the signed-in device list. Do not clear
  cookies before writing it down.
- **Known limits:** no agent has reproduced this. A fix is not recorded. **If LAI-13 has not delivered
  the capture procedure, run it as above and expect that a FAIL may be unexplained.** Many quick
  sign-ins in a minute can trip the parent page's request limit (30 a minute), which shows this same
  wording; count your actions.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

### AU01, and the AU07, AU09 and AU13 post-fix retest (only after section 2c item 2 is answered and an AU08 fix is on main)
- **Steps and expected:** as in the child sign-in checklist on card #379. **Tested SHA:** ______

### Quick spot check of the passed flow (optional, one look)
- **Steps:** set up a username and password, tick the (unchecked) consent, sign in as the child, same
  profile and progress, pause and resume. A look does not change the record. **Tested SHA:** ______

## Session B. CAE: characters, admin, picker and real-GPU checks

- **Tickets:** #584, #571. **CAE Integration Complete is not reached**; this session is the owner's
  look, not the engineering gate. Known gaps are in `docs/status/cae/CAE-INTEGRATION-GAPS.md` (PR #648).
- **Needs:** CAE merged with its flag off (it is), the NPC CAE looks (#609, merged; local only, seeded by `seed_npc_cae_looks`),
  the avatar picker (#610) and the picker preview fix (#593), both merged. Only Pirate Pip, Keeper Quill
  and Professor Orion get a look; the other NPCs stay on the legacy path.
- **Setup:** your own local database only. `LAI_CAE_ENABLED=true` and `VITE_LAI_CAE_ENABLED=true` for
  S2 to S5 and for the GPU rows; both default off. Seed locally: `python manage.py seed_all --with
  cae-reference` from `lai/` (opt-in, refuses when the ADR-098 setting is off, DEBUG off, S3 storage or a
  remote database). Two staff accounts (an asset editor and a publisher), a parent with two children, and
  a second family's parent.
- **Ada and Bo are local reference humanoids (ADR-098): limited use for development, integration testing
  and Owner QA only, local only, licence unconfirmed.** **Do not click "Confirm licence (owner)"**:
  confirming records a rights decision you have not made. If the models report `awaiting_owner_licence`
  after the seed, report it as a defect; do not clear it by confirming. Hosted, remote QA and S3-backed
  environments are not covered. **No production-safe humanoid exists (Finn is undelivered), so CAE stays
  OFF in any hosted environment.**
- **Devices:** desktop (D) and a real touch tablet (T); the picker also at a narrow phone width. Record D
  and T separately. Record the device model, OS, browser and the GPU line from `chrome://gpu`.

### B-S1 Flag off changes nothing (flag OFF)

| QA id | Do | Expected | D | T | SHA |
|---|---|---|---|---|---|
| B-S1-1 | Play Welcome Harbor, Treasure Rush, the Castle and Firepeak as an existing child | Avatars and NPCs look and behave as in the QA baseline; no console errors | | | |
| B-S1-2 | Open `/admin/` Characters; call the options and selection routes | Pages exist for staff only; the routes answer 404 | | | |
| B-S1-3 | Leave and re-enter each realm three times | Nothing doubles or goes missing; no stutter | | | |

### B-S2 Characters in the four realms (flag ON)

| QA id | Do | Expected | D | T | SHA |
|---|---|---|---|---|---|
| B-S2-1 | Walk each realm, talk to every NPC | Each NPC loads, idles, faces you, Talk opens its dialogue; none uses a legacy path | | | |
| B-S2-2 | Watch two different NPCs on the same rig | Different looks, one shared animation library, each plays its own state | | | |
| B-S2-3 | Walk, run, jump, land as the player; use platforms and a collider | Movement, collision and jump feel unchanged from flag off | | | |
| B-S2-4 | Move between realms five times; reload | No leftover characters, no growth in memory, no console errors | | | |
| B-S2-5 | Turn on reduced motion | Characters hold still apart from authored clips; no required motion | | | |
| B-S2-6 | Watch the browser console during rows 1 to 5 | No errors or warnings from the character runtime | | | |

### B-S3 Admin: rigs, appearances, publishing (flag ON)

| QA id | Do | Expected | SHA |
|---|---|---|---|
| B-S3-1 | Open a rig version | Live check, the report from approval, "spec matches its hash"; approved versions are read-only | |
| B-S3-2 | Editor tries Approve; publisher approves | The editor is refused in plain words; the publisher succeeds and the version freezes | |
| B-S3-3 | Submit a part with no model and no rig | Refused with the reason; nothing changes | |
| B-S3-4 | Submit, approve, publish a ready part; roll it back | Each step needs the publish permission; a rolled-back item stops reaching children at once; the CAPE link shows the same status | |
| B-S3-5 | Open an approved or published part | Every field read-only; "Reopen as a draft" is the only edit path | |
| B-S3-6 | Open the status event list | Who, from, to, the content hash; nothing can be added, changed or deleted; no child data | |
| B-S3-7 | Open a part with a model and an appearance | A link opens the Asset Library preview; a colour part shows its colour; fitting rig versions are listed | |
| B-S3-8 | Assign an appearance to an NPC variant and to a player avatar; play | Empty keeps the whole model; a draft appearance is flagged "only once PUBLISHED"; once published the realm shows it | |
| B-S3-9 | Retire the asset of a published part | Refused with a message naming the part | |
| B-S3-10 | Swap back to the previous approved item (the "Swap back" action, **draft PR #630; until it merges use Roll back, then Publish**) | Children get the previous look at once; two events in the status log | |
| B-S3-11 | Staff without the publish permission tries Approve or Publish | Refused; submit and withdraw only | |

### B-S4 Parent picker (flag ON)

The parent can always choose, preview and reset a child's look. For the **child's own picker**, first
turn on the per-child switch "Let my child choose their own look" in the parent area (**off by
default**); until it is on the child sees nothing and the server refuses a child session.

| QA id | Do | Expected | D | T | SHA |
|---|---|---|---|---|---|
| B-S4-1 | Parent opens "Make your avatar" for a child | Only published, unlocked options for that child's rig; preview first; nothing saved until "Use this look" | | | |
| B-S4-2 | Change a choice: "Back to how it was"; save, then "Start again" | Undo restores the saved look; reset restores the default and says so | | | |
| B-S4-3 | Save a look; enter all four realms | Same look in each; no change to score, movement, difficulty or hints | | | |
| B-S4-4 | A locked option; a Dragon child | A part the child has not unlocked is **not offered at all**; a non-humanoid identity shows no picker and keeps its whole model | | | |
| B-S4-5 | A second family's parent tries the first family's child | 404; one child's look never appears for another | | | |
| B-S4-6 | Child session, switch on, then off | On: the child can choose among offered options. Off: the child sees nothing at all (no heading, no error) | | | |
| B-S4-7 | Phone width, tablet, desktop; keyboard only; a screen reader | Large targets, visible focus, labels read aloud, no colour-only cues | | | |
| B-S4-8 | A seasonal part out of season | N/A today: the picker only offers parts with no season (`selection.py`), so a seasonal part is never offered, in season or out. Do not test | | | |

### B-S5 Reuse and existing content

| QA id | Check | Expected | SHA |
|---|---|---|---|
| B-S5-1 | An existing NPC with no appearance | Renders exactly as before, with no conversion | |
| B-S5-2 | Retire an asset a published part uses | Refused with the CAE message | |
| B-S5-3 | Publish through CAPE's registry view | The row matches the item's status; no second workflow | |

### B-S6 Finn
Not testable: the real model does not exist. **Nothing is accepted before the asset exists.** Not
required for the rest of CAE.

### B-G1 to B-G5 Real GPU and tablet (owner's machine, own local database only)

Every render number so far was measured on SwiftShader (software GL); frame times there are CPU time,
not GPU frame rates. Do this only on a machine where `chrome://gpu` says WebGL is **"Hardware
accelerated"**; if it says software or SwiftShader, stop: the run does not count.

| QA id | Question | Steps (flag ON unless G5) | Expected | Device and GPU | SHA | Result |
|---|---|---|---|---|---|---|
| B-G1 | Do characters render and animate on a real GPU? | Open Treasure Cove, the Castle, one platforming realm. Find every NPC that has a CAE look. Walk, run, jump and land. | Each appears, idles, faces you, Talk opens dialogue; no stretched limbs, detached head, floating hat or T pose; the matching animation each time, no pop | | | |
| B-G2 | Is a busy scene smooth? | In the busiest scene count visible characters (record the count; do not claim 8 unless 8). Record 10 seconds of DevTools Performance while walking. | No sustained drop and no hitch longer than about 100 ms. These are measurements to record, not a pass bar | | | |
| B-G3 | Does the avatar preview release its WebGL context? | Console open; leave and return to the page that shows the picker 20 times, changing the option a few times per visit; also follow a part's Preview link in the admin and return 20 times. Repeat on the tablet. | Still draws on the 20th visit; no "Too many active WebGL contexts" or "Context Lost". Record the count at which anything fails | | | |
| B-G4 | Are the picker and parent controls usable on a tablet? | Both orientations. Parent: the switch is off by default; on and reload stays on; off and reload stays off; the parent can always choose and reset. Child (switch on): large targets, a choice survives refresh, no locked option shown. Child (switch off): sees nothing | As stated; no text box, no upload, no change to score, difficulty or movement | | | |
| B-G5 | With the flag off, is anything different? | Restart both servers with the flags unset; repeat B-G1 steps 1 to 5 | Legacy models, no picker, CAE routes absent | | | |

**Rules for the GPU rows:** "not run" is written as not run; a pass needs the whole expected line; no
row may be filled from the SwiftShader numbers; attach screenshots of any fail, the console text, the
`chrome://gpu` line and the device record, with no child names (use the seeded local child only).

## Session C. Pirate's Leap (Treasure Cove), TR17 to TR29

- **Tickets:** #111 (canonical), #222. **Needs:** `main` with the TR17 fix (#594, merged), the facts
  sheet (#626, merged).
- **Not repeated:** TR01 to TR16 (passed 2026-12-26; TC11 closed).
- **Numbering:** TR17 to TR29 are in play order and **assigned by LAI-14 and LAI-11, owner to confirm**;
  TR21 is kept as the riddle bridge named in the #111 comment of 2026-11-19.
- **Written from code, not browser-tested.** Where a step depends on position or timing it says so.

### C-setup (once, for every step in Session C)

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
   (the middle of the cove) head west to the signpost "Pirate's Leap: training course" at about x -14.8,
   z -16.8, at the east edge of Palm Tree Grove (the west region, x -36 to -12). The compass direction
   is not checked against the 3D scene: use the coordinates if you get lost.
9. **Devices:** desktop Chrome for every step. Steps marked **(tablet)** also on a real tablet.

### C-guarantees (so "expected" is stated)

- One quest, `pirates-leap`; it completes only when the secret treasure chest opens.
- Rewards are one-time per child: Pirate's Leap Medal (chest), Sea Star (riddle), Sparkly Shell, Parrot
  Feather. Replay never grants any twice. An opened chest stays open.
- No timers, lives or game over. A fall costs nothing collected. There is no quest restart on the
  server: Pip's in-progress line offers "Start the course again", which does **not** restart the quest;
  it means walk the course again.
- Every required step has a non-jump route (a Django test enforces it). The lift, ferry, sinking barrel,
  bounce drum and riddle bridge are optional. Stairs, ledge and nest are required.
- Course checkpoints are per visit and not saved; a returning child starts at the cove spawn.

### C-steps

Record each as PASS, FAIL or N/A with the SHA. A FAIL becomes a defect ticket; it is not fixed in the session.

#### TR17 Pip offers the leap (retest: failed, fixed by #594)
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

#### TR18 Accept, walk to the course, section messages
- **Steps:** after accepting, walk to the signpost and through the course.
- **Expected:** the quest is active; the signpost is at the entrance; each section's message from Pip
  appears on arrival.
- **Pass:** all hold. **Fail:** quest not active, no signpost, or a missing message (name the section).
- **Device:** desktop Chrome. **Tested SHA:** ______

#### TR19 Sprout, no jump
- **Steps:** as the Sprout, never use Jump. Walk round each pool (including between the log pool and
  the dock pool), climb the stone stairs to the ledge, open the secret chest.
- **Expected:** every required step is reachable on foot; the quest completes. The lift and ferry are optional.
- **Pass:** completed without jumping. **Fail:** a required step needs a jump.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

#### TR20 Falling and standing on water platforms
- **Steps:** (a) walk into a pool. (b) Stand on a barrel or log that floats over water.
- **Expected:** (a) back at the last checkpoint with a message of the form "<lead> Back to <place>.
  Have another go!" (the lead varies per hazard and is "Splash!" for the pools; the **place name** is
  the check, not the word "Splash!"); a checkpoint shows "Safe spot: <place>. If you slip, you will come
  back here."; nothing collected is lost. (b) standing on a barrel or log is
  never counted as a fall.
- **Pass:** both hold. **Fail:** a fall costs items, or standing on a platform counts as a fall.
- **Known limits:** recovery below ground uses the controller's last safe ground, not a checkpoint; not reachable in the flat cove.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### TR21 Riddle drum and the plank bridge (the #111 "TR-21")
- **Steps:** play the riddle drum as the Explorer; solve the counting challenge. Do not leave the cove.
  Repeat once skipping it.
- **Expected:** a correct answer gives the Sea Star once; the plank bridge over the barrel pool rises at
  once without leaving the cove. Skipping the riddle is fine. The challenge is age-banded.
- **Pass:** the bridge rises without a reload, one Sea Star. **Fail:** it needs a refresh, or a second Sea Star.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### TR22 Bounce drum (optional shortcut)
- **Steps:** step on the bounce drum; steer onto the ledge.
- **Expected:** the drum throws you up and you can steer onto the ledge. Skipping it is fine.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

#### TR23 Look and sound of the platforms
- **Steps:** look at the barrels, ride the lift and the ferry with sound on.
- **Expected:** barrels look like barrels and keep their colours; start, move and stop sounds play on the
  lift and ferry. If a model fails to load, a coloured box shows instead.
- **Pass:** looks and sounds right. **Fail:** wrong look or missing sound (name which).
- **Known limits:** sound and look are only confirmable by ear and eye; no agent has seen the course.
- **Device:** desktop Chrome, **(tablet)**. **Tested SHA:** ______

#### TR24 Secret treasure and the shell and feather
- **Steps:** solve the secret chest's counting challenge (try a wrong answer first, use a hint). Pick up
  the Sparkly Shell and the Parrot Feather.
- **Expected:** retries and hints cost nothing. The chest gives the Medal and completes the quest once;
  the shell and the feather are each picked up once.
- **Pass:** all hold. **Fail:** any item twice, any penalty, or no completion.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### TR25 Pip afterwards
- **Steps:** talk to Pip mid-course, then after finishing.
- **Expected:** in progress: "Your Pirate's Leap is under way..." (its "Start the course again" choice
  does **not** restart the quest); done: a line offering to run the course
  again "just for fun". No second reward on replay.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

#### TR26 Exit, re-entry and replay
- **Steps:** finish the course, leave the cove, return. Walk it again.
- **Expected:** chests stay open, items stay collected, the quest stays complete, nothing is celebrated
  twice; a replay grants nothing. A returning child starts at the cove spawn.
- **Pass:** all hold. **Fail:** anything reset, repeated or re-awarded.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### TR27 Touch layout
- **Steps:** on a phone and a tablet, portrait and landscape, open the cove with the hint bubble showing.
- **Expected:** the hint bubble and the Jump button do not overlap; Backpack and Hint stay clear of Jump.
- **Pass:** no overlap in either orientation. **Fail:** any overlap (say which device and orientation).
- **Device:** **(tablet)** and a phone. **Tested SHA:** ______

#### TR28 Third-person camera
- **Steps:** ride the lift, walk past the barrels and the stairs.
- **Expected:** the camera never goes inside a platform.
- **Pass/Fail:** as stated. **Device:** desktop Chrome. **Tested SHA:** ______

#### TR29 Finale sound and nothing new from scoring
- **Steps:** return to Pip with the treasure on the final SHA (an integrated build); watch for any new
  score, coin or banner.
- **Expected:** the finale sound plays once. Scoring is off, so nothing new appears; jump and walk routes make the same result.
- **Pass:** one finale sound, no new reward UI. **Fail:** repeated sound or any score display.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### C-staff Staff check (optional, not a TR number)

**Staff tuning in Admin.** Regions, 3D Areas, Treasure Cove, Edit content: e.g. `{"leap-moving-dock":
{"speed": 0.8, "pauseSeconds": 4}, "leap-sinking-barrel": {"enabled": false}}` shows in play; a bad
value is refused. **Tested SHA:** ______

**Known limits for Session C:** no browser, device or live run backs any row. Two Playwright failures
(`npc-3` line 172 and `npc-2` line 345) fail identically on clean `main`, are pre-existing and are not
part of this list. A defect search by test path found no reproducible defect; that is not evidence your
retest will pass. Not in this session: Welcome Harbor, the bridge and the bay (Session D), the avatar
picker and CAE (Session B), scoring (Session F).

## Session D. Welcome Harbor, bridge and Pirate Builder Bay

- **Tickets:** #264, #371. **Needs:** `main` with the Sprouts tap wording (#605), the bay's 3D entry for
  Sprouts (#604) and the replay gate regression test (#627).
- **Not repeated:** every record in section 2b except as listed here.
- **Written from code, not browser-tested.**

### D-setup (once, for every step in Session D)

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

### D-steps

Record each as PASS, FAIL or N/A with the SHA. A FAIL becomes a defect ticket; it is not fixed in
the session.

#### HBR-01 Harbor smoke on the final SHA (Pathfinder or Explorer), 5 minutes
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

#### HBR-02 The 12 harbor interactions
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

#### HBR-03 The two harbor discoveries
- **Why:** never explicitly owner-checked. Source: `islandDiscoveries.ts`.
- **Steps:**
  1. **Tide pool** ("A tide pool behind the rocks", `harbor-tide-pool`, no requirement). It is a
     walk-in zone, not a prop, and has no sign: from the manifest it sits at about x 6 to 8, z 2 to
     3.8, on the west bank just south of the bridge approach, in the quiet south-east corner of the beach
     (the manifest's own words), near the water. (Coordinates from the code, not browser-checked.) Walk in to claim it. A pale, round shell is kept and
     the optional quest "The Quiet Places" starts.
  2. **The harbor keeper's door** (`harbor-keepers-door`; the `harbor-door` prop from HBR-02, at about
     x -10.5, z -4.5) needs the driftwood key, found at the tide
     tunnel in Pirate Builder Bay (`bay-tide-tunnel`). First try the door **without** the key: a calm
     locked message ("You knock, but nobody is home..."). Then **repair the harbor bridge first**: the bay's
     "A low tunnel under the cliff" (`bay-tide-tunnel`) only exists once `BRIDGE_REPAIRED` is set, so
     cross the repaired bridge, take the key from the tunnel, return and open the door. A shell that shows every color is inside and the door stays open
     (`HARBOR_KEEPERS_DOOR_OPENED`).
- **Expected:** each can be claimed once; a second attempt gives nothing new and no second reward.
- **Pass:** both claim once and never twice. **Fail:** a duplicate reward, or a discovery that cannot
  be claimed. **Device:** desktop Chrome. **Tested SHA:** ______

#### HBR-04 Sprout enters the 3D Pirate Builder Bay directly (was PB01)
- **Why retest:** PB01 failed because "Visit Pirate Bay" opened a 2D bridge builder. #604 changed
  the entry: every band, Sprouts included, enters the 3D bay.
- **Navigation:** sign in, choose the **Sprout** child, open the island home, choose the Pirate
  Builder Bay card.
- **Expected:** the 3D bay opens directly; no page of "Start: Three Planks for the Bridge" and
  "Explore Treasure Cove" first; the title and introduction name the Pirate Builder Bay.
- **Pass:** one click reaches the playable 3D bay. **Fail:** the 2D builder or an unrelated page.
- **Device:** desktop Chrome and **(tablet)**. **Tested SHA:** ______

#### HBR-05 No "See the bay from above" (was PB02)
- **Why retest:** the owner asked to remove it; #604 removed the route ("one route, no view from above").
- **Steps:** as the Sprout, then as the Pathfinder, open the Pirate Builder Bay page and look for
  the words "See the bay from above" or any second way into a flat 2D bay.
- **Expected:** neither child sees it. The Sprouts' picture adventure "Three Planks for the Bridge"
  is offered inside the bay as an optional way to play.
- **Pass:** the link is gone for both. **Fail:** it appears, or the optional adventure is missing.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### HBR-06 Replay goes through Play Again or Go Back (was PB08)
- **Why retest:** PB08 failed (replay might skip the shared gate). No code changed the gate;
  PR #627 (merged, `a0e311e4`) added a test that a finished bay
  adventure meets "Play again" and "Go back" with nothing started. Your device retest is still outstanding.
- **Steps:** finish the bay's bridge adventure with any child. Return to the bay page and choose
  the "Play ... again" link.
- **Expected:** the child is asked Play again or Go back first; nothing starts until Play again is
  chosen; a replay grants no second reward.
- **Pass:** the question appears every time. **Fail:** the replay starts without asking.
- **Device:** desktop Chrome. **Tested SHA:** ______

#### HBR-07 Sprout tap line in the 3D scenes
- **Why retest:** #605 changed the Sprouts' line to "Tap the ground to walk. Tap the big button near
  things." (11 words) and removed the keys-and-mouse wording for Sprouts.
- **Steps:** as the Sprout, open the 3D harbor and the 3D bay.
- **Expected:** the tap line shows (it can be read aloud), no mention of keys or mouse, and tapping
  the ground walks the avatar. **Pass/Fail:** as stated. **Device:** **(tablet)** and desktop.
- **Tested SHA:** ______

**Not testable here:** voice-first narration in the 3D bay is **not built; owner decision pending**. No
pass or fail test is written for it.

## Session E. NGE and a Crocodile Creek sanity look

- **Tickets:** #477 (NGE). **NGE flags stay off in production.** The owner chose a new baseline on
  2026-12-30; that document is the session:
  `docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md` (on `main`): Pass A (every NGE flag off), Pass B (ALE,
  WSE, EML and DAD on, fake AI), Pass C (parental setting, AI off, isolation), run at **its** exact SHA.
  Section 8 of it lists known non-NGE regressions; read that first. The client never calls the DAD route, so DAD is server-side evidence only. Nothing earlier counts as NGE
  acceptance.
- **Crocodile Creek and the camera (T139): sanity only, 10 minutes.** Both are already passed
  (CC01 to CC33, TR01 to TR09 of T139). One look after the new build: open a quiz (it opens neutral),
  back into a wall (the camera keeps its angle), walk the stones. Do not repeat as acceptance. If a
  later PR touches camera or Crocodile Creek, those rows reopen. Assessment and dashboard evidence
  (#292) stays blocked by the economy decisions.
- **Tested SHA:** ______

## Session F. Scoring and rewards (about 1.5 hours; local or owner-controlled non-production only)

**Economy decision D1, option C, is on record (this is not the erase option): children see stars; parents see Learning Points and mastery; XP,
levels and coins are built but not activated. Production activation and production backfill are NOT
authorized**; they are separate explicit owner approvals after this QA.

Folded in from LAI-12's `docs/qa/SCORING_OWNER_QA_SECTION.md` (branch `docs/owner-qa-scoring-section`,
commit `18982b18`). It replaces Q06-02 in `OWNER_QA_CONSOLIDATED.md`. **Nothing here enables scoring in a
deployed environment.** Production activation and production backfill are separate explicit owner
approvals after this QA (owner decision D10, ADR-099).

- **Setup.** Local build with `LAI_SCORING_ENABLED` and `LAI_SCORING_ALLOW_UNAPPROVED` on (local and test
  settings only; production settings refuse the second). Then
  `python manage.py scoring_load_restricted_policy --activate`, which refuses unless the unapproved flag
  is on, never approves the policy and never turns the engine on. One parent and three children (a
  Sprout, a Pathfinder, an Explorer). Write the tested SHA on every result.
- **Which code is needed.** The restricted policy command (#615), the age-band presentation (#616) and
  the "My stars" panel (#620) are merged. Steps marked [D6] (erasure, Option A tombstone, approved by
  the owner for development and non-production testing) are **not runnable yet**: the backend tombstone
  is merged (PR #631, main `a3a34269`, backend only), the dry run is draft PR #659 (approved, not merged),
  and the parent erase control is not built. The
  privacy and legal question about the retained hashed set is still open.

#### Q06-02a Scoring and rewards by age band
- **Realm / interface:** Treasure Cove and one more realm; child view on tablet and phone
- **Owner actions:** As each child, answer a chest correctly, find items, finish an area goal.
- **Where:** a "My stars" button low on the location page (PR #620). It opens only when the child
  presses it, shows the stars for the area being played by age band, and also shows the star
  toast when a star is found. 
- **Expected result:** Sprout: star pictures only, no digit anywhere, screen reader says "You found
  some stars!". Pathfinder: "2 of 3" shown and read aloud. Explorer: stars plus keepsakes and
  trophies. No band ever shows XP, a level, coins, Learning Points, a total, a rank, a personal
  best, a progress bar or a timer. Star toast is announced politely and fades; with OS reduced
  motion there is no animation.
- **Trello tickets:** #211, #205
- **Evidence required:** Screenshots per band at desktop, tablet and phone; screen-reader note
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02b Persistence and replay
- **Owner actions:** Earn stars, sign out, sign in on another device, replay the same adventure,
  replay it again after closing the app mid-play.
- **Expected result:** Stars are still there on the other device; replay stays enjoyable and
  playable and earns nothing a second time; closing mid-play does not lose or double anything;
  nothing is unlocked or locked by points or stars (content, adventures and hints stay open).
- **Trello tickets:** #211, #205
- **Evidence required:** Before and after notes with the parent totals
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02c Parent reporting
- **Owner actions:** Open the parent dashboard for each child (`/home/children/<childId>/dashboard`; the Learning progress panel is on that page).
- **Expected result:** One "Learning progress" panel: Learning Points, stars, mastery by subject,
  adventures and the learning insights together. The text says Learning Points are a record of
  practice, not a measure of mastery. No XP, level or coin figure. No transcripts or child free
  text. Layout holds at desktop, tablet and phone.
- **Trello tickets:** #211
- **Evidence required:** Screenshots, and the exact Learning Points sentence
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02c2 Provisional notice
- **Owner actions:** Open the parent panel with the restricted policy active but not approved,
  then (a local database copy only) after approving the restricted policy on that copy (only the restricted policy can be approved).
- **Expected result:** "Provisional development values" appears only while the active policy is
  unapproved or a development fixture (the server sets `provisional` when
  `economy_approved_at` is empty or the policy is a fixture). It never appears for an approved
  policy. Nothing in this QA approves a policy for a deployed environment.
- **Trello tickets:** #211
- **Evidence required:** Screenshots of both states
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02d Disabled states (XP, levels, coins)
- **Owner actions:** With the restricted policy on, play several realms including pickups,
  puzzles and quests; open the parent area and the child views.
- **Expected result:** No XP, level or coin awards appear anywhere; with `LAI_SCORING_ENABLED`
  off, nothing is awarded and the panel is absent.
- **Trello tickets:** #208, #210
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02e Erasure and reconciliation [D6: not runnable yet]
- **Owner actions:** As the parent, erase a child's scoring record; play on; run the reconcile
  command; repeat the erase after more play; delete the child.
- **Expected result:** The confirmation text says adventures already played will not earn again;
  nothing erased returns after reconcile or after more play; new adventures earn normally; a
  second erase keeps earlier erasures; the backpack, achievements, mastery and world are
  unchanged by the erase; a child session cannot erase; deleting the child removes everything.
- **Trello tickets:** #212, #201
- **Evidence required:** Notes and the command output (counts only)
- **Status:** **Not runnable yet.** A parent cannot erase today: only the backend from #631 (merged) exists,
  and the parent control is not built. The parent confirmation wording
  still awaits owner confirmation.

#### Q06-02f Backfill dry run [#212: not runnable yet]
- **Owner actions:** Run the backfill dry run on a copy of local data only.
- **Expected result:** The report prints totals (children, facts, skipped erased sources and awards it
  would record), not a per-child breakdown. It writes nothing, honours erased sources, and a second run
  changes nothing. The production backfill is a separate
  explicit approval and is not part of this step.
- **Trello tickets:** #212
- **Evidence required:** Report output
- **Status:** **Not runnable yet** (the dry run is draft PR #659, approved but not merged; run it only on a SHA that contains it).

## 6. Result sheet

Copy one row per test as you go. The owner alone records Owner QA acceptance; this sheet is evidence.

| QA id | Device | Tested SHA | PASS, FAIL or N/A | Note (for a FAIL: what you saw, which child, the time) |
|---|---|---|---|---|

## 7. What this document does not do

- It records no acceptance and moves no card.
- It does not authorize turning on any flag, scoring, child sign-in or CAE in a deployed environment, a
  deploy, or a live AWS call. Production Readiness is tracked in `docs/status/PRODUCTION_READINESS.md`.
- It cannot say which build earlier owner passes ran on: no record gives one.
- Rows that depend on an unmerged PR say so (#630 and #659; Q06-02e and f are not runnable yet). Test them only on a SHA that contains that change.
