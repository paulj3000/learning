# Owner QA: scoring section for the master checklist (ADR-099)

- **Status:** Proposed text for LAI-14 to fold into `OWNER_QA_CONSOLIDATED.md` (it replaces Q06-02).
  Written by LAI-12, 2026-12-30. Nothing here is an acceptance, and nothing here enables
  scoring in a deployed environment.
- **Scope of every step:** a LOCAL build or an owner-controlled NON-PRODUCTION build only, with
  `LAI_SCORING_ENABLED` on and `LAI_SCORING_ALLOW_UNAPPROVED` on (local and test settings only).
  Production activation and production backfill are not part of this QA and need separate
  explicit owner approvals after it.
- **Prerequisites for all:** the restricted policy (#615) created and activated locally with `manage.py scoring_load_restricted_policy --activate` (refuses unless `LAI_SCORING_ALLOW_UNAPPROVED` is on; never approves and never turns the engine on), one parent, three
  children (a Sprout, a Pathfinder, an Explorer), note the SHA tested. Steps marked [D6] need the
  erase-versus-rebuild code, which is not built until the owner approves the D6 proposal (#613).

### Q06-02a Scoring and rewards by age band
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

### Q06-02b Persistence and replay
- **Owner actions:** Earn stars, sign out, sign in on another device, replay the same adventure,
  replay it again after closing the app mid-play.
- **Expected result:** Stars are still there on the other device; replay stays enjoyable and
  playable and earns nothing a second time; closing mid-play does not lose or double anything;
  nothing is unlocked or locked by points or stars (content, adventures and hints stay open).
- **Trello tickets:** #211, #205
- **Evidence required:** Before and after notes with the parent totals
- **Status:** Not run (Pass / Fail / Blocked)

### Q06-02c Parent reporting
- **Owner actions:** Open the parent dashboard for each child.
- **Expected result:** One "Learning progress" panel: Learning Points, stars, mastery by subject,
  adventures and the learning insights together. The text says Learning Points are a record of
  practice, not a measure of mastery. No XP, level or coin figure. No transcripts or child free
  text. Layout holds at desktop, tablet and phone.
- **Trello tickets:** #211
- **Evidence required:** Screenshots, and the exact Learning Points sentence
- **Status:** Not run (Pass / Fail / Blocked)

### Q06-02c2 Provisional notice
- **Owner actions:** Open the parent panel with the restricted policy active but not approved,
  then (a local database copy only) with a policy that carries an approval stamp.
- **Expected result:** "Provisional development values" appears only while the active policy is
  unapproved or a development fixture (the server sets `provisional` when
  `economy_approved_at` is empty or the policy is a fixture). It never appears for an approved
  policy. Nothing in this QA approves a policy for a deployed environment.
- **Trello tickets:** #211
- **Evidence required:** Screenshots of both states
- **Status:** Not run (Pass / Fail / Blocked)

### Q06-02d Disabled states (XP, levels, coins)
- **Owner actions:** With the restricted policy on, play several realms including pickups,
  puzzles and quests; open the parent area and the child views.
- **Expected result:** No XP, level or coin awards appear anywhere; with `LAI_SCORING_ENABLED`
  off, nothing is awarded and the panel is absent.
- **Trello tickets:** #208, #210
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)

### Q06-02e Erasure and reconciliation [D6, after the owner approves #613]
- **Owner actions:** As the parent, erase a child's scoring record; play on; run the reconcile
  command; repeat the erase after more play; delete the child.
- **Expected result:** The confirmation text says adventures already played will not earn again;
  nothing erased returns after reconcile or after more play; new adventures earn normally; a
  second erase keeps earlier erasures; the backpack, achievements, mastery and world are
  unchanged by the erase; a child session cannot erase; deleting the child removes everything.
- **Trello tickets:** #212, #201
- **Evidence required:** Notes and the command output (counts only)
- **Status:** Blocked until D6 is approved and built

### Q06-02f Backfill dry run [#212, after D6]
- **Owner actions:** Run the backfill dry run on a copy of local data only.
- **Expected result:** The report counts what would be awarded per child, writes nothing, honours
  erased sources, and a second run changes nothing. The production backfill is a separate
  explicit approval and is not part of this step.
- **Trello tickets:** #212
- **Evidence required:** Report output
- **Status:** Blocked until D6 is approved and built
