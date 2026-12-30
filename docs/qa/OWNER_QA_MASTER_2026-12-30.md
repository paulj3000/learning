# Owner QA master checklist and reconciliation (2026-12-30)

- **Status:** Draft for the manager and LAI-13 to review. **Nothing here is an acceptance.** Only the
  owner passes a step. Written by LAI-14 from the repository and from read-only Trello comments.
- **Supersedes nothing.** It orders and reconciles `OWNER_QA_CONSOLIDATED.md` (2026-12-20),
  `TREASURE_RUSH_ENGINE_MIGRATION_QA.md`, the TR17 status file, `CAE-OWNER-QA-CONSOLIDATED.md` (#576)
  and LAI-13's NGE baseline (not yet written when this was drafted; see section 5).
- **Trello:** read-only for me. The manager updates cards from section 2.

## 1. Which SHA, and how to set up

- **Tested SHA.** `main` was `1473b818` when this was updated. It contains the TR17 fix (#594, merge
  `d527a245`), NGE (#549), DS9 (#596), CAE with its flag off (#597), `seed_all` (#598), the CAE seed step
  (#599), the rig contract (#602), the Sprouts tap wording (#605), the avatar customisation backend (#608),
  the bay's 3D entry for Sprouts (#604) and the avatar customisation UI (#610). **Not yet in main, so not
  testable from main:** the picker preview fix (#593). Use the `main` SHA the manager names when you
  start, and write
  it on every result. No earlier owner pass records a tested SHA, which is why section 2 cannot say
  which build each pass ran on.
- **Your own checkout and database only.** Agents never use them.
- **One setup for sessions A to C** (own local database, `config.settings.local`):
  1. `python manage.py seed_all` (refuses DEBUG off, a non-loopback database, S3 storage).
  2. `python manage.py seed_all --publish` for all the NPC releases (Pip's TR17 dialogue among them). If the
     output says the release also ships staff edits, those go live too.
  3. A parent with one Sprout, one Pathfinder and one Explorer child, and a second family.
- **Flags.** NGE, CAE and scoring stay off in sessions A to C. Sessions D and E say what to turn on.

## 2. Reconciliation: already passed, do not repeat

Source: Trello comments, read 2026-12-30. The comments are posted from the shared account and read
as the owner's reported results; I could not tell authorship from the account. **No comment gives the
SHA the owner tested.** Baselines named are the fix or baseline SHA only.

| Area | Passed (do not repeat) | When | Card |
|---|---|---|---|
| Crocodile Creek | CC01 to CC20; CC21 to CC33 (quiz opens neutral, deliberate choice registers, next and replay open clean; backward collision; stone sequence, recovery, airborne, decoys, wrong order; no-jump route, age bands, hints; mobile and gamepad). 33 of 33 | 2026-12-18, 2026-12-26 | #288, #284, #568 |
| T139 camera | TR01 to TR09: forward, backward, sideways, diagonal and run collision; camera returns smoothly; View toggle, jump, preference persistence. The P0 rise on backing into a solid is fixed (PR #574) | 2026-12-26 (failed 12-20) | #139 |
| Treasure Cove | TR01 to TR16: movement and camera, Pip's Missing Treasure complete, the bridge appears, crossed to Lookout Point and used the spyglass. **TC11 is closed**: not reproducible after the required progress, which matches the gate | 2026-12-26 (TC11 failed 12-17) | #221, #567 |
| Child sign-in | AU02 to AU07 and AU09 to AU15 (13 of 15); earlier F01 to F06, U01 to U08, L01 to L13, R01 to R06, P01 to P08, S01 to S10, direct-entry protection | 2026-12-25 and 2026-12-14 | #379, #104 |

**Do not repeat these as acceptance.** Re-running one only as a quick sanity look after a new build is
fine and does not change its record. If a later PR touches camera or Crocodile Creek, say so and the
affected rows reopen.

**Failed or open, and why they are in section 3:**

| Item | State | Card |
|---|---|---|
| TR17 Pip offers Pirate's Leap | FAILED 2026-12-26. Fix #594 merged 2026-12-28. **No retest recorded** | #111, #222 |
| TR18 to TR29, TR30 to TR34 (exit, re-entry, replay, device and sound), scoring-off check | Blocked behind TR17; not run | #111, #221, #222 |
| Pirate's Leap sounds and tuning, platform parity, checkpoints | No owner result: lift and ferry sounds, Admin tuning, barrel look, no respawn on moving platforms, fall into each pool | #237, #236, #110 |
| Child sign-in AU08 | FAILED 2026-12-25: signing out one session shows "That did not work. Nothing was changed." The retest with two active sessions is open | #379, #104 |
| Child sign-in AU01, AU07, AU09, AU13 | The card comments list these as outstanding while the pass list above names AU07, AU09 and AU13 as passed. **The manager should settle which is right before the owner relies on either** | #379 |
| Assessment, dashboard and accessibility evidence | Blocked by the economy decisions | #292 |
| CAE | No owner QA done | #584, #571 |
| NGE | No owner QA done; the owner chose a new baseline on 2026-12-30 | #477 |

## 3. Sessions, in an order that shares setup

Record per row: PASS, FAIL or N/A, the SHA, and a note for any FAIL. A FAIL is not fixed in the
session; it becomes a defect ticket.

### Session A. Parent area and child sign-in (about 30 min)

Sign-in is for local use only; production child sign-in stays OFF until the privacy and legal reviews
(`docs/platform/COPPA_PRIVACY_REQUIREMENTS.md`). The consent version defaults to `local-development`
locally.

1. [ ] **AU08 retest.** Sign the child in on two browsers. Sign out one session from "Signed-in
   devices". Expected: that session ends, the other stays, a clear confirmation shows. **A fix for
   AU08 is not recorded in the card comments; if the manager has no fix SHA, expect FAIL and stop.**
2. [ ] AU01, AU07, AU09, AU13 once the manager settles section 2.
3. [ ] Spot check the passed flow: set up username and password, tick the (unchecked) consent, sign
   in as the child, same profile and progress, pause and resume. One quick look is enough.

### Session B. Treasure Cove and Pirate's Leap (about 60 min), Pathfinder or Explorer child, one Sprout for step 9

Uses `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md` items 1 to 18 and the TR17 status file.

1. [ ] **TR17.** Finish Pip's Missing Treasure, leave and come back, press E at Pip. Expected in
   order: not started "Pip lost four treasures around the cove. Find them all and bring them back to
   Pip! Will you help me?"; hunt under way "The treasure is waiting for you."; hunt complete: "You
   found the treasure! Thank you, friend." then the Pirate's Leap offer with "Yes, let us leap!" and
   "Maybe later" ("Maybe later" starts nothing); under way: "Your Pirate's Leap is under way..."; done:
   "You leaped all the way to the secret treasure! Want to run the course again?" Nothing rewarded
   twice. Needs the `seed_all --publish` setup.
2. [ ] **TR18 to TR29.** The item text for these rows is the owner's own list on #111 and #222, which
   I could not read in full. **The manager must paste it here or point to it before the session.**
   Until then use `TREASURE_RUSH_ENGINE_MIGRATION_QA.md` items 8 to 14.
3. [ ] **Sprout without jumping** (item 9): walk round each pool, climb the stone stairs, open the
   chest, the quest completes; the lift and ferry are optional.
4. [ ] **Falls and checkpoints** (items 10, 11; #110): fall into a pool at each section; you return to
   the last checkpoint with the place name in the toast; standing on a barrel or log never counts as a fall.
5. [ ] **Look and sound** (items 12, 14; #236, #237): barrels look like barrels and keep their colour;
   lift and ferry make start, move and stop sounds; the drum bounce; the riddle raises the plank bridge.
6. [ ] **One Admin tuning edit** visible in play (Django Admin, then the course).
7. [ ] **Exit, re-entry, replay** (item 13, TR30 to TR34): leave and return; opened chests stay open;
   nothing celebrated twice; replay is just for fun.
8. [ ] **Scoring off** (item 15): nothing new appears.
9. [ ] Touch (items 16, 17) on a tablet or phone: the hint bubble and Jump do not overlap; the camera
   never goes inside a platform.

### Session C. Crocodile Creek and camera: sanity only (10 min)

Already passed (section 2). One look after the new build: open a quiz (it opens neutral), back into a
wall (the camera keeps its angle), walk the stones. Only the unchecked rows matter: assessment and
dashboard evidence #292 stays blocked.

### Session D. NGE (flags off, then on): see section 5

### Session E. CAE (about 2 hours, flags on)

Follow `docs/status/cae/CAE-OWNER-QA-CONSOLIDATED.md` (draft #576; **this file is not on `main` until #576 merges**, so read it from that branch) scenarios S1 to S6 and its setup. In
brief: S1 flag off changes nothing (do this first, with the flag off); then `LAI_CAE_ENABLED` and
`VITE_LAI_CAE_ENABLED` on; S2 characters in the four realms; S3 Admin rigs, appearances, publishing;
S4 the picker (the parent can always choose, preview and reset a child's look; for the
**child's own picker** the owner must first turn on the per-child switch "Let my child choose their own
look" in the parent area, which is **off by default**, and until it is on the child sees nothing and
the server refuses a child session; the switch label comes from #610, now in main); S5 existing content; S6 Finn only if the real model exists. Ada and Bo
stay **unconfirmed**: do not click "Confirm licence". The CAE seed step (#599), the backend (#608) and the picker UI (#610) are in
main; the picker preview fix (#593) is not yet. Real-GPU and tablet disposal is the open item the
#593 e2e cannot prove.

### Session F. Scoring and rewards (about 1.5 hours; local or owner-controlled non-production only)

Folded in from LAI-12's `docs/qa/SCORING_OWNER_QA_SECTION.md` (branch `docs/owner-qa-scoring-section`,
commit `a800cae0`). It replaces Q06-02 in `OWNER_QA_CONSOLIDATED.md`. **Nothing here enables scoring in a
deployed environment.** Production activation and production backfill are separate explicit owner
approvals after this QA (owner decision D10, ADR-099).

- **Setup.** Local build with `LAI_SCORING_ENABLED` and `LAI_SCORING_ALLOW_UNAPPROVED` on (local and test
  settings only; production settings refuse the second). Then
  `python manage.py scoring_load_restricted_policy --activate`, which refuses unless the unapproved flag
  is on, never approves the policy and never turns the engine on. One parent and three children (a
  Sprout, a Pathfinder, an Explorer). Write the tested SHA on every result.
- **Which code is needed.** The command and the restricted policy (#615) and the age-band presentation
  (#616) are not in main when this was written. Steps marked [D6] need the erase-versus-rebuild code,
  which is not built until the owner approves #613.

#### Q06-02a Scoring and rewards by age band
- **Realm / interface:** Treasure Cove and one more realm; child view on tablet and phone
- **Owner actions:** As each child, answer a chest correctly, find items, finish an area goal.
- **Today (until the "My stars" panel PR is merged):** the only child-facing scoring surface wired
  into a route is the star toast on the location page. The star row ("2 of 3" for Pathfinders,
  pictures for Sprouts) and the keepsake and trophy shelf for Explorers exist as components and
  are covered by unit tests, but no screen shows them yet, so judge them as not yet verifiable by
  a person. Check the toast by band only: Sprout "You found a new star!" with no digit,
  Pathfinder the same, Explorer "+1 star".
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
- **Owner actions:** Open the parent dashboard for each child.
- **Expected result:** One "Learning progress" panel: Learning Points, stars, mastery by subject,
  adventures and the learning insights together. The text says Learning Points are a record of
  practice, not a measure of mastery. No XP, level or coin figure. No transcripts or child free
  text. Layout holds at desktop, tablet and phone.
- **Trello tickets:** #211
- **Evidence required:** Screenshots, and the exact Learning Points sentence
- **Status:** Not run (Pass / Fail / Blocked)

#### Q06-02c2 Provisional notice
- **Owner actions:** Open the parent panel with the restricted policy active but not approved,
  then (a local database copy only) with a policy that carries an approval stamp.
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

#### Q06-02e Erasure and reconciliation [D6, after the owner approves #613]
- **Owner actions:** As the parent, erase a child's scoring record; play on; run the reconcile
  command; repeat the erase after more play; delete the child.
- **Expected result:** The confirmation text says adventures already played will not earn again;
  nothing erased returns after reconcile or after more play; new adventures earn normally; a
  second erase keeps earlier erasures; the backpack, achievements, mastery and world are
  unchanged by the erase; a child session cannot erase; deleting the child removes everything.
- **Trello tickets:** #212, #201
- **Evidence required:** Notes and the command output (counts only)
- **Status:** Blocked until D6 is approved and built

#### Q06-02f Backfill dry run [#212, after D6]
- **Owner actions:** Run the backfill dry run on a copy of local data only.
- **Expected result:** The report counts what would be awarded per child, writes nothing, honours
  erased sources, and a second run changes nothing. The production backfill is a separate
  explicit approval and is not part of this step.
- **Trello tickets:** #212
- **Evidence required:** Report output
- **Status:** Blocked until D6 is approved and built

## 4. Order and time

A (sign-in, 30 min), then B (Cove, 60 min), then C (10 min), then D and E on a separate server run
with flags on. F (scoring, 1.5 hours) needs its own scoring-on run and the #615 and #616 code. A to C share one database and one seed. Expect about 1.5 hours for A to C and 2 or
more for E. D depends on section 5.

## 5. NGE (Session D): waiting for LAI-13

The manager assigned a new NGE Owner QA baseline to LAI-13 (card #477; no assumption that earlier
gameplay QA is NGE acceptance). That document did not exist on main when I wrote this. When it
exists, Session D is that document, run at its exact SHA, and this section should only link it.
Facts I can state now: NGE is merged (#549) with every flag off; only `LAI_WSE_ENABLED` is defined in
settings and the other four are read with a False default (pinned by #595); with AI disabled 65 tests
fail for known, classified reasons (50 pre-existing, 15 new) and none is a production regression.

## 6. What this does not do

It records no acceptance and moves no card. Where I could not read a source (the TR18 to TR29 text,
the authorship of a comment, the AU discrepancy) the table says so and names who can settle it.
