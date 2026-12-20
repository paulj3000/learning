# Owner QA reconciliation, LAI-12 shard (2026-12-20)

Read-only audit per `docs/status/oqa-shards/BRIEF.md` (branch `claude/happy-hopper-nfj7c3`,
`e40ba2de`). Focus: realm adventures, NPCs, navigation, Storykeeper Castle, Firepeak, North Pole,
Phaser retirement. 20 cards. Verified against GitHub `main` `3ad87984` (#566 merged; LAI-NAV-02d
and SC-R11-04 owner QA not yet passed). No application source, Trello, merge or deploy changes.
Proposals only: LAI-14 verifies closures before any Trello write.

## Method

- Every card read in full (description, criteria, all comments) through the Trello API. PRs and
  merge commits checked with `gh api` REST and `git merge-base --is-ancestor` against `3ad87984`.
- Owner QA evidence from card comments, `docs/qa/*OWNER_QA*.md` and `docs/status/2026-12-1[6-9]*`,
  `2026-12-20*`.
- Tests actually run (Vitest by path, on `3ad87984`; no pytest, no Playwright): `phaserParity`,
  `phaserRetirement`, `fossilRidgeCamp`, `fossilRidgeCampParity`, `engineBridgePlatformParity`,
  `useNpcSceneHost`, `gameplayClaimSink`, `DiscoveryAction.claims`, `game/src/sdk`. LAI-12
  re-ran `phaserParity`, `phaserRetirement`, `fossilRidgeCamp` (3 files, 45 passed) and
  `game/src/sdk` (9 files, 94 passed). Every other test named below was present on main and
  **not run**; counts quoted from cards are marked as reported, not re-verified.
- LAI-12 spot-checked: #566 contents (#564 `58a106fc`, #565 `aab324e7`); #493 merged
  2026-12-16 as `dc9d2a62`; GitHub #229 and #220 open; `destinations.ts:139` (Bay Sprout entry)
  and `IslandLocationPage.tsx:319` ("See the bay from above") on main; no `nextActivity` in
  `firepeak_seed.py`; Engine 1.0 accepted on `60ab15a4` (contains #44); Dinosaur Expedition is
  Pathfinder and Explorer only; `castleScoringSources.test.ts` absent from main.

## Summary

| Class | Count | Cards |
|---|---|---|
| A Already Accepted | 0 | |
| B Technical Verification Only (propose Complete) | 4 | #234 GE-067, #219 GE-050..056, #261 LAI-2301R, #263 R7 |
| C Manual Owner QA Required | 11 | QA-04: #373, #146, #162. QA-03: #200, #337, #338, #339. QA-07: #60. QA-01: #266, #268. QA-02: #236 |
| D Duplicate/Superseded | 0 | (#373's D-NAV-02-A rule superseded by D-NAV-02d; the card stays, scope moved) |
| E Development Incomplete | 0 | |
| F Rework Required | 0 | |
| G Owner Decision Required | 5 | #375 (Bay Sprout entry and Phaser link), #198 (Storybook page, 7th pedestal), #314 NP2-00 D2, #329 FP2-00 D2, #27 (accept audit, fold into #18) |

Sub-decision inside a C card: #268, Sprouts are routed into Fossil Ridge Camp but can never unlock
it (its only unlock is Pathfinder and Explorer).

## One session, many cards

- **QA-04 castle session (one sitting, three bands):** #373, #146, #162, plus LAI-NAV-02d
  (zLGIVwyq) and SC-R11-04 (rb5VvYVs). #146 P-10 equals #162 Q-5.
- **QA-03 Firepeak section 0 walkthrough:** #337, #338, #339, #200, and 9AxxeyUm (#256, other
  shard). The same Heart playthrough also ticks ENGINE_BEHAVIOUR_OWNER_QA s6, FOUR_ENGINE_RC
  MOV-4, FIREPEAK_NORTH_POLE_ENTRY_QA F-E3, MVP_PLAYABILITY D. Take the #198 decisions there.
- **QA-07 North Pole:** #60 with ENGINE_BEHAVIOUR s7 and FOUR_ENGINE MOV-2, AST-6, AST-7.
- **QA-01 navigation add-ons:** #266 (Dragon's Sanctuary lock, egg, exit), #268 (camp), #375
  residue (discoveries, E07).
- **QA-02:** #236 (one Pirate's Leap play plus one Admin tuning edit).
- **Decision sitting:** #314 and #329 together; #375; #198 (with #200); #27 (QA-11 document read).

## Proposed dev tickets (not fixed)

1. GitHub #229, open on main: `RegionPlayCompanion.tsx:458` plays `crystalCollect` on every
   pickup with new items; North Pole maps it to the star-fragment sound. Silent until audio
   lands. Fix branch `fix/229-region-cue-moments` (`afcde483`) unmerged. Activate it (#60).
2. Missing VALVE_SEQUENCE re-render regression test promised for FP-P0-B (#338).
3. Firepeak `playCue('puzzleComplete')` and `playCue('restoration')` never called (reported
   2026-11-24 on #200; not re-checked here). File if not already tracked.
4. Cosmetic: stale test title in `fossilRidgeCamp.test.ts:121/128` (#268).
- Not a new ticket: enabling `guidance.nextActivity` for Heart and Volcano is #340's.

## Documentation conflicts for LAI-14

- `engine-1.0-acceptance.md` says Accepted (owner, 2026-11-22, `60ab15a4`), but
  `implementation-status.md` section 3.1 still marks GE-050..056 and GE-065..069 manual
  acceptance "Pending". The B proposals for #234 and #219 rest on the acceptance doc; update the
  stale rows when closing.
- #162 cites `castleScoringSources.test.ts`, which is not on main under that name.
- Crocodile Creek CC01-CC20 owner PASS is taken from the brief (the CC card is in another shard);
  #236 and #338 lean on it as partial evidence only.

## Cards

### #373 [LAI-NAV-02] Storykeeper's Castle, direct entry and room navigation (VAihgsWo)
- **Classification:** C. The code is on main. The entry rule changed on 2026-12-20 (D-NAV-02d supersedes D-NAV-02-A), and #566 (LAI-NAV-02d plus SC-R11-04, main 3ad87984) has not been owner-retested.
- **Proposed Trello list:** Owner QA (keep).
- **Merge commit / PRs on main:** #288 (e9c892bc); #310 standard exits (d648ab73); #495 QA-STAB-01 lifecycle entry gate (bff50984); #566 (3ad87984), containing #564 LAI-NAV-02d (58a106fc) and #565 SC-R11-04 (aab324e7). All ancestors of main.
- **Automated test evidence:** present on main, not run in this audit: `react/src/routes/RealmExplorerPage.test.tsx`; `react/src/features/portal/destinations/{destinations,placeEntry,standardExits,worldGraph}.test.ts`; `react/src/features/island-map/three/castleStandardExits.test.ts`; `react/src/features/island-map/three/runtime/standardExitsInScenes.test.ts`; e2e `react/e2e/acceptance/p0-navigation.spec.ts` (updated for D-NAV-02d, not run). Reported in status files: LAI-NAV-02d Vitest 63 files, 1004 passed; #564 + #565 combined 52 files, 903 passed; QA-STAB-01 540 and 1378 passed.
- **Prior owner QA evidence:** 2026-12-19 (Trello, zLGIVwyq): "Visit Storykeeper Castle" opened Quill's Picture Story first; the owner asked for direct 3D. No owner PASS recorded for the room paths (Writing Room, Great Storybook, Trophy Room).
- **Outstanding requirements:** owner retest on 3ad87984 of direct 3D entry for all three bands; room paths and exits, return to harbor, refresh, desktop and touch; the unanswered 2026-12-08 owner question on losing an unsaved Writing Room draft on leaving; Sprouts playtest gate (ADR-008, LAI-2303) for the 3D castle as a Sprout's first entry.
- **QA package and manual steps:** QA-04 Storykeeper Castle. Partially verified: no (QA-STAB-01 on 2026-12-16 listed Pathfinder and Explorer entry steps, but no owner results were recorded).
  - Navigation: sign in, choose a child, Realms, "Visit Storykeeper Castle", as a Sprout, a Pathfinder and an Explorer.
  - Actions and expected results:
    1. Each band lands directly in the 3D castle at the entrance; no tale opens by itself.
    2. Walk past the story hall: Quill's line shows; the tale opens only on "Start the story" (SC-R11-04).
    3. The Writing Room door opens the room, and its exit returns to the castle.
    4. The Great Storybook and Trophy Room open in the castle; "Back to Storykeeper Castle" closes them in place.
    5. "Back to Welcome Harbor" goes to the 3D harbor.
    6. Refresh inside the castle: it resumes in the castle.
    7. "More ways to play here" still offers Quill's Picture Story as an optional choice.
  - Evidence: per-band PASS or FAIL, band, main SHA, a screenshot of the castle entry.
- **Dependencies / decisions:** D-NAV-02d (owner, 2026-12-20) supersedes D-NAV-02-A; LAI-2303 Sprouts playtest gate; Writing Room draft-loss question open.
- **Related / duplicate cards:** LAI-NAV-02d (zLGIVwyq) and SC-R11-04 castle fullscreen (rb5VvYVs): one castle session satisfies all three. #375 (shared destination registry). LAI-ADV-LIFECYCLE-01-QA (GnCXrBzG) for castle tale Continue / Start over. Same session as #146 and #162.
- **Defects found:** none new. Watch item: per QA-STAB-01, `LAI_LIFECYCLE_START_BACKSTOP` must stay off until the Writing Room is exempted.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Storykeeper Castle direct entry and room navigation (Writing Room, Great Storybook, Trophy Room, exits, return to harbor). Verified on main 3ad87984. PRs: #288 (e9c892bc), #310 (d648ab73), #495 (bff50984), #566 (3ad87984; #564 LAI-NAV-02d 58a106fc, #565 SC-R11-04 aab324e7). Tests: RealmExplorerPage, portal/destinations, castleStandardExits, standardExitsInScenes present on main, not run in this audit (agent-reported 1004 passed for LAI-NAV-02d). Owner QA evidence: 2026-12-19 owner FAIL (Picture Story shown before 3D); owner decision D-NAV-02d 2026-12-20 supersedes D-NAV-02-A; no owner PASS recorded for room paths. Outstanding: owner retest on 3ad87984 of direct 3D entry for all bands plus room paths, exits, refresh; Writing Room unsaved-draft question; LAI-2303 Sprouts gate. Classification: C. Disposition: stay in Owner QA; one castle session also closes LAI-NAV-02d (zLGIVwyq) and SC-R11-04 (rb5VvYVs). Package: QA-04.
```

### #375 [LAI-NAV-04] Shared destination routing contract and Welcome Harbor hub repair (LfqK8nos)
- **Classification:** G. The harbor half has substantially passed owner QA. The remaining owner FAILs (PB01, PB02, PB08) depend on an undecided Pirate Builder Bay entry rule for Sprouts.
- **Proposed Trello list:** Owner QA until the decision is recorded; then move the PB items to #372 or #270 and complete this card after the small QA-01 residue.
- **Merge commit / PRs on main:** #296 (aabbdaa0); follow-ups #286 (942dcf2f), #292 (e5c79128), #290 (62d2ac00), #480 BR19 (41f991dc), #483 BR20 (fa01c980), #493 E07 Heart card (dc9d2a62), #495 (bff50984). All ancestors of 3ad87984.
- **Automated test evidence:** present on main, not run in this audit: `react/src/features/portal/destinations/*.test.ts` (destinations, placeEntry, accessApi, worldGraph, standardExits, destinationsV1NegativePaths, unpublishedDestinations); `react/src/routes/WelcomeHarbor.test.tsx`, `IslandLocationPage.test.tsx`; `react/src/features/island-map/three/runtime/{harborPaths3d,welcomeHarborDiscoveries}.test.tsx`; `runtime/manifests/welcomeHarborHub.test.ts`; e2e `react/e2e/acceptance/br-fix-harbor-bridge.spec.ts`. Agent-reported: 11 files, 180 passed post-merge on aabbdaa0.
- **Prior owner QA evidence:**
  - 2026-12-14 on fae774bd: E01 to E03 and E05 to E12 PASS (E07 pending); H01 to H15 PASS; P01 to P08, S01 to S10, BR01 to BR18 PASS; BR19 and BR20 FAIL, later fixed by #480 and #483.
  - 2026-12-16 checklist, reported 2026-12-17: WH01 to WH08 PASS (direct 3D harbor, Treasure Cove return, bridge both ways, persistence, no duplicate reward; baseline recorded as f0b9f4a5, not independently confirmed); TC12 PASS; PB03 to PB07, PB09, PB10 PASS; PB01, PB02, PB08 FAIL.
- **Outstanding requirements:**
  - PB01 and PB02: "Visit Pirate Bay" opens the 2D bridge builder, and the owner asked to remove "See the bay from above". On main, `destinations.ts:139` still gives the `pirate-builder-bay` SPROUT band an adventure entry (`three-planks-for-the-bridge`), and `IslandLocationPage.tsx:319` still renders "See the bay from above", kept as the Sprout non-3D route (ADR-008, R6). Confirmed in this audit.
  - PB08: confirm whether the replay link bypasses the shared Play Again / Go Back gate.
  - Not explicitly owner-checked: the 12-interaction sweep and both harbor discoveries; E07 retest after #493.
- **QA package and manual steps:** QA-01 Harbor/Nav/Auth. Partially verified (WH, H, BR, E, P, S series largely passed). Residual:
  1. Explorer: Welcome Harbor, "Walk the harbor and fix the bridge", find both discoveries. Expected: each reveals and persists after refresh.
  2. Realms: the Heart of Firepeak card (E07) shows the correct lock state and explanation.
  3. After the decision below, retest PB01, PB02 and PB08 under #372.
  - Evidence: PASS or FAIL per id, band and SHA.
- **Dependencies / decisions (G):** should Pirate Builder Bay mirror D-NAV-02d, so that "Visit Pirate Builder Bay" enters the 3D bay directly for every band? Should the Phaser "See the bay from above" link be removed from child navigation (kept today as the Sprout accessible non-3D route, ADR-008, R6, owner D2 of 2026-12-08)? If removed, name the replacement accessible non-3D route.
- **Related / duplicate cards:** #372 LAI-NAV-01 (A8XgTg9R, Rework Required) and #270 LAI-2202 (qJve9jj9, Ready for Development) own the PBB fix; #567 (jmzmKfsi) for TC11; #373 shares the registry; harbor bridge items overlap the bridge-repair cards; #27 (the bay Phaser link is a remaining Phaser surface).
- **Defects found:** none new. PB08 unconfirmed until reproduced.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: shared destination routing contract (portal/destinations registry), Welcome Harbor hub title/entry/exits, harbor interactions, bridge, discoveries. Verified on main 3ad87984. PRs: #296 (aabbdaa0); follow-ups #286 (942dcf2f), #292 (e5c79128), #290 (62d2ac00), #480 (41f991dc), #483 (fa01c980), #493 (dc9d2a62), #495 (bff50984). Tests: portal/destinations suite, WelcomeHarbor, IslandLocationPage, harborPaths3d, welcomeHarborDiscoveries, welcomeHarborHub present on main, not run in this audit (agent-reported 180 passed post-merge). Owner QA evidence: 2026-12-14 E/H/P/S/BR01-18 PASS; 2026-12-17 WH01-WH08 PASS, TC12 PASS, PB03-07/09/10 PASS; PB01, PB02, PB08 FAIL. Outstanding: owner decision on Pirate Builder Bay Sprout entry and removal of "See the bay from above" (main still routes Sprouts to Three Planks and renders the Phaser link); PB08 gate check; explicit discovery check; E07 retest after #493. Classification: G. Disposition: record decision; move PB01/PB02/PB08 to #372/#270; complete this card after QA-01 residual (discoveries, E07). Package: QA-01.
```

### #337 [LAI-CORE-T337] FP-P0-A, Heart of Firepeak map overlap, dead clicks, wrong NPC name (fq1zYsG1)
- **Classification:** C. Merged with green CI, but the owner retest is explicitly required (`owner_approval_required: true`) and none is recorded.
- **Proposed Trello list:** Owner QA (keep).
- **Merge commit / PRs on main:** #222 (head 39990c21) merged through #224 (919360d8). GitHub issue #218 closed.
- **Automated test evidence:** present on main, not run in this audit: `react/src/features/island-map/three/extensions/regionPlay/ui/TelescopePanel.test.tsx` (asserts "Tell Flint"), `react/src/features/region-play/areaPuzzleObserve.test.ts`, e2e `react/e2e/acceptance/firepeak.spec.ts`. Agent-reported on branch: Vitest 1952 passed, pytest 543 passed, browser firepeak 5 passed.
- **Prior owner QA evidence:** none since the fix. The 2026-12-03 owner QA on d17b530f stopped at the explorer's map; FIREPEAK_OWNER_QA.md checkboxes unticked.
- **Outstanding requirements:** owner retest, FIREPEAK_OWNER_QA.md section 0, Heart step 3.
- **QA package and manual steps:** QA-03 Firepeak. Partially verified: no.
  - Navigation: Realms, Heart of Firepeak, Start, as a Pathfinder and as an Explorer.
  - Actions: talk to Flint, accept the quest, touch "Explorer's map", tap every circle, press "Tell Flint".
  - Expected: no overlapping or clipped places; each place turns green with a tick; "Found X of Y" counts up; the button reads "Tell Flint"; the forest gate opens.
  - Evidence: PASS or FAIL per band, SHA, a screenshot of the map.
- **Dependencies / decisions:** none.
- **Related / duplicate cards:** #338, #339 and #256 (9AxxeyUm) are covered by the same section 0 walkthrough; #340 FP-P0-D; #200 FPV-24.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Heart of Firepeak explorer's map (no overlap, interactive, "Tell Flint", Found X of Y). Verified on main 3ad87984. PRs: #222 via #224 (919360d8); GitHub #218 closed. Tests: TelescopePanel.test.tsx, areaPuzzleObserve.test.ts, e2e firepeak.spec.ts present on main, not run in this audit. Owner QA evidence: none since the fix (2026-12-03 run on d17b530f stopped at the map). Outstanding: owner retest FIREPEAK_OWNER_QA.md section 0, Heart step 3, Pathfinder and Explorer. Classification: C. Disposition: stay in Owner QA; same session closes #338, #339 and #256. Package: QA-03.
```

### #338 [LAI-CORE-T338] FP-P0-B, 3D Area puzzle panels replay the opening press on re-render (69CeLwDs)
- **Classification:** C. Merged; the owner retest is explicitly required and none is recorded.
- **Proposed Trello list:** Owner QA (keep).
- **Merge commit / PRs on main:** guard via #203 through #223 (b3e178f9); regression test via #222 through #224 (919360d8). GitHub issue #219 closed.
- **Automated test evidence:** present on main, not run in this audit: `react/src/features/island-map/three/extensions/regionPlay/RegionPlayCompanion.area.test.tsx` ("You are carrying: Small stone" survives a re-render); e2e `firepeak.spec.ts` (answerChoice stays pressed). The promised VALVE_SEQUENCE re-render test is NOT on main; `firepeakRegion.test.ts` covers only VALVE_SEQUENCE parameter parsing.
- **Prior owner QA evidence:** none since the fix.
- **Outstanding requirements:** owner retest of Heart steps 4 and 6 and Volcano step 3; the VALVE_SEQUENCE re-render unit test (technical gap, not an owner item).
- **QA package and manual steps:** QA-03 Firepeak. Partially verified: no.
  1. Heart step 4: tap a choice and wait about 2 s; it stays selected and "Check my answer" accepts it.
  2. Heart step 6: same check.
  3. Volcano step 3: pick up the stone; "You are carrying: Small stone" stays until you put it down.
  - Evidence: PASS or FAIL per step and SHA.
- **Dependencies / decisions:** none for owner QA.
- **Related / duplicate cards:** #337, #339 and #256 (same session). The guard is shared with Crocodile Creek: the owner-PASSED CC01 to CC20 run exercises it on the Creek, which partly de-risks the fix but does not replace the Firepeak steps.
- **Defects found:** none. Propose a small dev ticket for the missing VALVE_SEQUENCE re-render regression test (LAI 03 follow-up, never filed or landed).
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Area puzzle panel must not replay the opening press on re-render (answer kept, stone stays carried, valve not re-turned). Verified on main 3ad87984. PRs: guard via #203/#223 (b3e178f9); regression test via #222/#224 (919360d8); GitHub #219 closed. Tests: RegionPlayCompanion.area.test.tsx and e2e firepeak.spec.ts present on main, not run in this audit; VALVE_SEQUENCE re-render test not on main. Owner QA evidence: none since the fix (Crocodile Creek CC01-CC20 owner PASS exercises the same guard, not a substitute). Outstanding: owner retest section 0 Heart steps 4 and 6, Volcano step 3; VALVE_SEQUENCE re-render test (propose dev ticket). Classification: C. Disposition: stay in Owner QA; same session as #337/#339/#256. Package: QA-03.
```

### #339 [LAI-CORE-T339] FP-P0-C, Firepeak Hint names the next activity (znAI9REg)
- **Classification:** C. The Hint fix is merged, but the owner retest is required and not recorded; GitHub #220 is open for owner acceptance (confirmed open).
- **Proposed Trello list:** Owner QA (keep).
- **Merge commit / PRs on main:** #222 via #224 (919360d8). World-space guidance #234 merged (7bb72bde) but is not enabled for Heart or Volcano: no `nextActivity` in `lai/apps/regions/firepeak_seed.py` (confirmed). That follow-up belongs to #340 FP-P0-D.
- **Automated test evidence:** `react/src/features/region-play/areaStepHint.test.ts` present on main, not run in this audit (includes 'the Hint names the puzzle and the thing, never "walk back to Flint"').
- **Prior owner QA evidence:** none since the fix.
- **Outstanding requirements:** owner presses Hint at every step of section 0.
- **QA package and manual steps:** QA-03 Firepeak, during the section 0 walkthrough. Partially verified: no.
  1. Press Hint (bottom right) at each step.
  2. Expected: "Next: <activity>. Look for <thing>..." and never "walk back to Flint"; the map shows "Found X of Y".
  3. Evidence: PASS or FAIL, plus one screenshot.
- **Dependencies / decisions:** none for this card; enabling in-world guidance is #340.
- **Related / duplicate cards:** #337, #338, #256, and #340 (mXpoVQpd, Development Complete, owns enabling the guidance).
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Firepeak Hint names the next unsolved activity and the thing to walk to, never "walk back to Flint". Verified on main 3ad87984. PRs: #222 via #224 (919360d8); world-space guidance #234 merged (7bb72bde) but not enabled for Heart/Volcano (tracked on #340). Tests: areaStepHint.test.ts present on main, not run in this audit. Owner QA evidence: none since the fix; GitHub #220 open for owner acceptance. Outstanding: owner presses Hint at each step of FIREPEAK_OWNER_QA.md section 0. Classification: C. Disposition: stay in Owner QA; same session as #337/#338/#256; close #220 on PASS. Package: QA-03.
```

### #60 SEA-04, North Pole adventure: The Missing Christmas Star (0FD4HLdu)
- **Classification:** C. Engineering is on main. The owner playthrough has never been run, and a known audio defect (GitHub #229) is still unfixed on main.
- **Proposed Trello list:** Owner QA (keep).
- **Merge commit / PRs on main:** #44 (09bf988e), #69 (5c4974c2), #73 (cfb6ba55), #79 (1d097109), #107 (fa6f1ed9), #110 (d812ad71). All ancestors. GitHub #98 closed.
- **Automated test evidence:** present on main, not run in this audit: `react/src/features/region-play/northPoleRegion.test.ts`; Django North Pole layout, seed and puzzle tests and `test_realm_entry.py` as cited by agents. Last agent-reported run 2026-11-27 on d812ad71 (Django 680 passed, Vitest 740 passed); not re-verified on current main.
- **Prior owner QA evidence:** none. NORTH_POLE_OWNER_QA.md items unticked; MVP_PLAYABILITY_OWNER_QA.md B-1 to B-4 unticked.
- **Outstanding requirements:** owner playthrough of NORTH_POLE_OWNER_QA.md R1 to R3, W1 to W8, S1 to S8, P1 to P4, T1 to T3, E1 to E4 in three bands; the #229 fix; production GLBs and audio (owner-gated).
- **QA package and manual steps:** QA-07 North Pole. Partially verified: no.
  - Navigation: Realms, North Pole, Start Exploring (`/island/<childId>/explore/north-pole-village`), as a Sprout, a Pathfinder and an Explorer.
  - Actions: arrive, start np-q01, progress through quests, solve a puzzle and a chest, pick up a star fragment and a snowflake, fall into the lake, leave and re-enter, check the parent dashboard.
  - Expected: per NORTH_POLE_OWNER_QA.md; entry has no "could not find"; lake recovery returns the child to a bank; progress persists; skill evidence shows on the dashboard.
  - Evidence: PASS or FAIL per id, band and SHA.
  - Overlap: ENGINE_BEHAVIOUR_OWNER_QA.md section 7 and FOUR_ENGINE_RC MOV-2, AST-6 and AST-7 cover the same session; run together.
- **Dependencies / decisions:** owner time, the #229 fix, asset approval (LAI 07, #226).
- **Related / duplicate cards:** SEA-00, SEA-01, SEA-02, SEA-03, SEA-07, AP-12. North Pole 2.0 (#313, a separate Area; #314).
- **Defects found (open on main, confirmed):** GitHub #229 (open). `RegionPlayCompanion.tsx:458` plays `crystalCollect` for every pickup with new items, and North Pole maps `crystalCollect` to the star-fragment sound (`regionAudio.ts:221`), so every collectible would play the fragment cue. Silent today because no audio files are assigned. Fix branch `fix/229-region-cue-moments` (afcde483) unmerged. Propose activating the dev ticket for #229.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: North Pole realm "The Missing Christmas Star" (north-pole-village, 9 quests, 27 puzzles, NPCs, seasons app). Verified on main 3ad87984. PRs: #44 (09bf988e), #69 (5c4974c2), #73 (cfb6ba55), #79 (1d097109), #107 (fa6f1ed9), #110 (d812ad71); GitHub #98 closed. Tests: northPoleRegion.test.ts and Django North Pole tests present on main, not run in this audit (last agent run 2026-11-27 on d812ad71). Owner QA evidence: none; NORTH_POLE_OWNER_QA.md and MVP B-1..B-4 unticked. Outstanding: owner playthrough (three bands); GitHub #229 still open on main (crystalCollect fires on every pickup, RegionPlayCompanion.tsx:458; fix branch afcde483 unmerged); production GLBs/audio owner-gated. Classification: C. Disposition: stay in Owner QA; run together with ENGINE_BEHAVIOUR section 7 and FOUR_ENGINE MOV-2/AST-6/AST-7. Package: QA-07.
```

### #27 [LAI-2001 to 2305] Three.js conversion audit (yo1v8rL0)
- **Classification:** G. The audit documents are on main and the deliverable is met. The only open item is the owner's acceptance of the audit and the decision to fold this card into #18.
- **Proposed Trello list:** Complete once the owner accepts; if the owner wants to read it first, keep it in Owner QA under QA-11.
- **Merge commit / PRs on main:** #113 (2f90c699), #202 (d8dbd8b9), #241 (9ffc05c7), #261 (21569647). All ancestors.
- **Automated test evidence:** none apply (docs). Agent-reported `make docs-check` passed; CI green on 21569647.
- **Prior owner QA evidence:** none. LAI 18 audit (2026-12-05): "Owner acceptance evidence: none".
- **Outstanding requirements:** owner review of `docs/engineering/game-engine/phaser-retirement-audit.md` sections 0 and 0.1, and of `engine-initiative-requirements.md` (both present). Phaser removal itself is out of scope; Phaser ^4.2.1 is still in `package.json` and `react/package.json`, as expected.
- **QA package and manual steps:** QA-11 Engineering and Design Acceptance: read the two documents; accept or request changes. Evidence: the owner's accept comment.
- **Dependencies / decisions (G):** accept the audit as delivered and fold #27 into #18 (Three.js subproject), with the removal gates tracked there (LAI 05's 2026-12-04 recommendation).
- **Related / duplicate cards:** #18. Owner-only gates LAI-2303 (Sprouts playtest, #269) and LAI-2304 (removal approval). Bolt's Workshop #267. WF-10 #271. #270 and #375 ("See the bay from above" is a remaining Phaser surface). #266 (Dragon's Sanctuary parity).
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: audit of Phaser eight-world inventory, engine extraction, conversions, parity, performance, Sprouts playtest and removal gate (docs). Verified on main 3ad87984. PRs: #113 (2f90c699), #202 (d8dbd8b9), #241 (9ffc05c7), #261 (21569647). Tests: docs only; agent-reported make docs-check pass, CI green on 21569647; nothing run in this audit. Owner QA evidence: none recorded. Outstanding: owner accepts phaser-retirement-audit.md sections 0/0.1 and engine-initiative-requirements.md; Phaser removal (LAI-2303, LAI-2304, Bolt's Workshop) is out of scope and tracked under #18. Classification: G. Disposition: owner decision to accept the audit and fold this card into #18, then Complete. Package: QA-11.
```

### #146 [SC-JMP-03] The Painted Words: educational jumping (gqhAK3zt)
- **Classification:** C. The pad and HUD code is on main and has unit tests. The owner rows P-8 and P-10 have never been run, and #566 has since changed the Painted Words panel.
- **Proposed Trello list:** stays in Owner QA.
- **Merge commit / PRs on main:** PR #44, merge 09bf988e (2026-11-20). It contains 7afcc039 and f7e57ee2, both ancestors of main 3ad87984. PR #566, merge 3ad87984, changed `CastlePaintedWordsSession.tsx`: the panel wrapper was removed for the SC-R11-04 full-screen dialogue (confirmed in the #566 diff).
- **Automated test evidence:** on main: `react/src/features/adventures/content/thePaintedWords.test.ts`, `react/src/features/island-map/three/castlePlatformAnswers.test.ts`, `castleHudEquivalence.test.tsx`, `runtime/manifests/castlePlatforms.test.ts`. Test files present, not run in this audit. The card's history reports 1717/1724 on f0de1087 (7 load timeouts that pass alone) and PR #242 journey tests at 4 passed; not re-verified.
- **Prior owner QA evidence:** none. LAI 18's 2026-12-05 audit says "Owner acceptance evidence: none". There is no Painted Words record in the Dec 16-20 docs.
- **Outstanding requirements:** `docs/regions/storykeeper_castle_acceptance.md` rows P-8 (The Painted Words, plus replay with set B) and P-10 (pads versus HUD card only, no penalty for a missed jump).
- **QA package and manual steps:** QA-04 Storykeeper Castle.
  - Navigation: sign in, choose a Pathfinder child, go to Realms, then Storykeeper's Castle. The castle now opens straight into 3D (#566). Walk to the Illustration Studio.
  - Actions:
    1. Play The Painted Words (rhyme gallery, beginning sound, syllables, restoration), standing 0.7 s on painted pads, with some wrong answers on purpose.
    2. Replay using only the HUD card.
  - Expected:
    - Grading is the same both ways.
    - Wrong answers loop calmly, with no timer and no penalty for a missed jump.
    - Page `page-painted-words` returns.
    - Replay serves word set B.
    - The panel shows correctly inside the full-screen dialogue (#566 regression check).
  - Evidence: P-8 and P-10 marked pass or fail, plus a screenshot of the panel.
  - Partially verified: no.
- **Dependencies / decisions:** best run in the same session as the LAI-NAV-02d / SC-R11-04 owner QA, which has not passed yet.
- **Related / duplicate cards:** #162. P-10 is the same check as #162's Q-5, so one castle session covers both.
- **Defects found:** none confirmed. Retest risk: #566 removed the Painted Words panel wrapper.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Painted Words letter/sound/rhyme/syllable pads in the Illustration Studio, ground-level HUD equivalent, no penalty for missed jumps, page ID/replay/objectives preserved. Verified on main 3ad87984 (7afcc039, f7e57ee2 are ancestors). PRs: #44 (09bf988e); #566 (3ad87984) later touched CastlePaintedWordsSession.tsx (panel wrapper removed for full-screen dialogue). Tests: thePaintedWords.test.ts, castlePlatformAnswers.test.ts, castleHudEquivalence.test.tsx, castlePlatforms.test.ts present on main, not run in this audit. Owner QA evidence: none. Outstanding: acceptance guide rows P-8 and P-10 (pads vs HUD only, replay set B), plus panel display under #566 full-screen. Classification: C (Manual Owner QA Required). Disposition: stays in Owner QA; run with #162 and the LAI-NAV-02d/SC-R11-04 castle QA in one session. Package: QA-04 Storykeeper Castle.
```

### #162 [SC-JMP-20] Storybook movement integration and acceptance (CXw97vR3)
- **Classification:** C. The unit evidence is on main. The browser and device rows Q-2, Q-5, Q-11, Q-12 and Q-14 are owner-only and have never been run.
- **Proposed Trello list:** stays in Owner QA.
- **Merge commit / PRs on main:**
  - 7a7726e6 and 426bcde7 came in through PR #44, merge 09bf988e.
  - PR #267, merge a9385c9d (2026-12-05), is a status file only.
  - PR #566, merge 3ad87984, changed castle entry and the dialogue (direct 3D entry and full screen). That raises regression risk for room walking and transitions.
- **Automated test evidence:** on main: `react/src/features/island-map/three/runtime/manifests/castleMovementAudit.engine.test.ts`, `castleEngineProfile.test.ts`, `castleMovementTutorial.test.ts`, `react/src/features/great-storybook/castleSaveContract.test.ts`. Test files present, not run in this audit.
  - `castleScoringSources.test.ts`, which a 2026-11-19 comment cites, is **not present on main** under that name (confirmed); not traced whether it was renamed.
  - The card says CI on PR #267 was green on 4a41f3b1 (2026-12-05); not re-verified.
- **Prior owner QA evidence:** none. LAI-17 (2026-12-05) and LAI 18 both state that owner acceptance is not implied.
- **Outstanding requirements:** acceptance guide §4.4 Q-2, Q-5, Q-11, Q-12 and Q-14.
- **QA package and manual steps:** QA-04 Storykeeper Castle, overlapping with QA-05.
  - Navigation: Realms, then Storykeeper's Castle (direct 3D).
  - Actions:
    1. **Q-2:** walk every doorway both ways, Entry Hall to Secret Chamber, in both camera views.
    2. **Q-5:** do each primary adventure once by jumping on pads and once by the HUD card only.
    3. **Q-11:** a full Pathfinder visit by touch only.
    4. **Q-12:** a Sprout on an iPad: walk in, use flat markers, finish the picture story unaided (since #566 the Sprout enters the 3D castle and starts Quill's Picture Story by tapping Start).
    5. **Q-14:** keyboard only, with Tab order exit, prompt, backpack.
    6. Reload mid-visit and check save and replay.
  - Expected: no sealed doorways and no wall clipping; the camera stays indoors; every answer is possible without jumping; progress survives a reload.
  - Evidence: each Q row marked pass or fail, with device and browser noted.
  - Partially verified: no.
- **Dependencies / decisions:** the castle decisions SC-JMP-04, 05 and 06 were reported open on 2026-12-05. Those cards belong to other shards and are not verified here.
- **Related / duplicate cards:** #146 (Q-5 equals P-10). The LAI-NAV-02d / SC-R11-04 castle QA (#566). The Crocodile Creek movement checks that passed do not cover indoor castle rooms.
- **Defects found:** none. Evidence gap: the cited `castleScoringSources.test.ts` is not on main by that name.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: castle movement integration acceptance (every room, collisions, transitions, indoor camera, save/replay, keyboard/touch/gamepad, accessibility), unit tests in dev, browser/device at owner acceptance. Verified on main 3ad87984 (7a7726e6, 426bcde7 via #44). PRs: #44 (09bf988e), #267 status only (a9385c9d); #566 (3ad87984) since changed castle entry and dialogue. Tests: castleMovementAudit.engine.test.ts, castleEngineProfile.test.ts, castleMovementTutorial.test.ts, castleSaveContract.test.ts present on main, not run in this audit; castleScoringSources.test.ts cited 2026-11-19 not found on main by that name. Owner QA evidence: none. Outstanding: acceptance guide 4.4 Q-2, Q-5, Q-11, Q-12, Q-14 (owner browser/devices). Classification: C (Manual Owner QA Required). Disposition: stays in Owner QA; same session as #146 and the castle direct-entry/full-screen QA. Package: QA-04 Storykeeper Castle (overlaps QA-05).
```

### #198 FPV-22 | Heart of Firepeak: Storykeeper's Castle integration (XjhPlMW9)
- **Classification:** G. Firepeak's side (data and docs) is done. Two owner decisions are open, and no castle work can start until they are made.
- **Proposed Trello list:** Owner Decision (or stays in Owner QA as decision-only). Once the decisions are recorded it can move to Complete, and any castle work goes on a separate new ticket.
- **Merge commit / PRs on main:** PR #68, merge cbc4acc8 (2026-11-24), an ancestor of main. `react/src/features/region-play/firepeak/storybookContract.ts` and `docs/firepeak/STORYKEEPER_INTEGRATION.md` are present.
- **Automated test evidence:** `react/src/features/region-play/firepeak/storybookContract.test.ts` present, not run in this audit. The card reports a 486-passed React run on 2026-11-23; not re-verified.
- **Prior owner QA evidence:** none. No decision is recorded in the card, in docs/DECISIONS.md or in the QA docs. `docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md:68` still says "owner decisions pending".
- **Outstanding requirements:** the two decisions below.
- **QA package and manual steps:** none (decision only); can be taken during QA-03.
- **Dependencies / decisions:**
  1. Should Firepeak get an optional Great Storybook page, sourced from FIREPEAK_HEART_COMPLETE? LAI 03 recommends yes.
  2. Should `fh-badge-heart-of-firepeak` get a seventh Trophy Room pedestal, or appear in the backpack only? LAI 03 recommends backpack only for now.
  - Either "yes" means a new castle-owned ticket after FPV-24.
- **Related / duplicate cards:** #200 FPV-24 lists the FPV-22 decision among its acceptance items. Same decisions; decide once and record on both.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Firepeak side of the Great Storybook and Trophy Room contracts (page sourced from FIREPEAK_HEART_COMPLETE, keepsake trophy bindings) as data and docs; castle registration deferred. Verified on main 3ad87984 (cbc4acc8 ancestor; storybookContract.ts and STORYKEEPER_INTEGRATION.md present). PRs: #68 (cbc4acc8). Tests: storybookContract.test.ts present on main, not run in this audit. Owner QA evidence: none; no decision recorded. Outstanding: owner decisions (1) optional Firepeak Great Storybook page yes/no (agent recommends yes); (2) seventh Trophy Room pedestal for fh-badge-heart-of-firepeak or backpack only (agent recommends backpack only). Classification: G (Owner Decision Required). Disposition: owner records both decisions; card then Complete, any approved castle work becomes a new Storykeeper-owned ticket after FPV-24. Package: none (decision; can be taken during QA-03).
```

### #200 FPV-24 | Heart of Firepeak: owner QA and release acceptance (yikiuVnE)
- **Classification:** C. This is the owner's playthrough card. The 2026-12-03 retest was blocked at the map; the fixes are merged, but the playthrough has not resumed.
- **Proposed Trello list:** stays in Owner QA.
- **Merge commit / PRs on main:**
  - Playable Heart: #44 (09bf988e), #68 (cbc4acc8), #107 (fa6f1ed9, from the card).
  - P0 fixes: #224 (919360d8).
  - E07 locked Heart card: #493, merged 2026-12-16 as dc9d2a62 (confirmed).
  - #44, #68, #224 and #493 verified on GitHub; #73, #79 and #107 are cited from the card and not re-checked.
- **Automated test evidence:** `react/e2e/firepeak.spec.ts` and `react/e2e/acceptance/firepeak.spec.ts` present, not run in this audit. The card reports Playwright firepeak.spec.ts at 5 passed, CI green on #224, and LAI-11 on 2026-12-16 with Django 296 passed; not re-verified.
- **Prior owner QA evidence:**
  - Owner retest 2026-12-03 on d17b530f: "Flint explains objective (PASS); map opens but clicking anything inside does nothing ... QA blocked at map interaction."
  - The owner's E07 finding (Heart card missing before unlock) in the Dec 16 QA-STAB session; fixed by #493 (`docs/status/2026-12-16-qa-stab-lai11-game.md`).
  - No pass is recorded since.
- **Outstanding requirements:** `docs/firepeak/FIREPEAK_OWNER_QA.md` section 0 (P0 retest), then section 2 from E5, plus sections A1 to H2; desktop, touch, gamepad and reduced motion; Django Admin authoring review; naming decisions; the FPV-22 decisions.
- **QA package and manual steps:** QA-03 Firepeak.
  - Navigation: sign in, choose a Pathfinder (then an Explorer), go to Realms. Check the Heart of Firepeak card is shown locked before the unlock (E07, #493). Open `/island/<child>/explore/firepeak-heart`.
  - Actions:
    1. Flint, then the map: tap entries (the 12-03 blocker).
    2. Emberwood, then the basalt bridge (no jump).
    3. C1 lava recovery, C3 crumbling stone, C4 steam, C7 resume.
    4. Forge lift; F5 persistence after signing out and back in.
  - Expected: as in the checklist. Map entries respond, the Hint names the next activity, answers and stones survive a re-render, the required route needs no jump.
  - Evidence: pass, fail or skip per id in FIREPEAK_OWNER_QA.md.
  - Partially verified: yes, only the Flint objective (12-03 PASS).
- **Dependencies / decisions:** FPV-22 decisions (#198); naming decisions; production assets (stand-ins and silent cues today); scoring is off (`LAI_SCORING_ENABLED=false`).
- **Related / duplicate cards:** 9AxxeyUm Heart of Firepeak E07 (another shard). ENGINE_BEHAVIOUR_OWNER_QA §6, FOUR_ENGINE_RC_OWNER_QA MOV-4, FIREPEAK_NORTH_POLE_ENTRY_QA §4 F-E3, MVP_PLAYABILITY_OWNER_QA §D: one Heart playthrough should tick all of these; propose a single QA-03 run.
- **Defects found:** a known open item from 2026-11-24 (LAI 03), not re-checked in this audit: `playCue('puzzleComplete')` and `playCue('restoration')` are never called, so those cues stay silent even once audio exists. Propose a dev ticket if one does not already exist.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: owner plays Heart of Firepeak per docs/firepeak/FIREPEAK_OWNER_QA.md (desktop, touch, gamepad, reduced motion), reviews Django Admin authoring, approves naming, then release acceptance. Verified on main 3ad87984. PRs: #44 (09bf988e), #68 (cbc4acc8), #224 P0 fixes (919360d8), #493 E07 locked card (dc9d2a62); #107/#73/#79 per card history. Tests: react/e2e/firepeak.spec.ts and acceptance/firepeak.spec.ts present, not run in this audit. Owner QA evidence: 2026-12-03 retest on d17b530f, Flint objective PASS, blocked at map (since fixed, not retested); 2026-12-16 E07 finding fixed by #493. Outstanding: FIREPEAK_OWNER_QA section 0 then section 2 from E5 and A1-H2; Admin review; naming; FPV-22 decisions. Classification: C (Manual Owner QA Required). Disposition: stays in Owner QA; one Heart playthrough should also satisfy ENGINE_BEHAVIOUR_OWNER_QA s6, FOUR_ENGINE_RC MOV-4, FIREPEAK_NORTH_POLE_ENTRY_QA F-E3, MVP_PLAYABILITY D and 9AxxeyUm. Package: QA-03 Firepeak.
```

### #314 [NP2-00] North Pole 2.0 design and repository audit (V6H6NOLC)
- **Classification:** G. Docs-only design card. D1 is done and merged; only the owner's D2 design approval and the open NP2 decisions remain. There is nothing to play.
- **Proposed Trello list:** Owner Decision. Complete once D2 is recorded; the phase-gated decisions (O5 to O8) move to the NP2 epic (#313).
- **Merge commit / PRs on main:** PR #170, merge 067ceae0 (2026-12-04), an ancestor of main. The nine `docs/NORTH_POLE_2_*.md` files are present (eight deliverables plus DEPENDENCY_MATRIX).
- **Automated test evidence:** none needed (docs only). The card reports CI green on #170 and docs-check passing (69 documents, 757 links); not re-run.
- **Prior owner QA evidence:** 2026-12-01, owner decisions in the LAI 03 session: approved NP2-O2 (story and slice), O3 (names), O4 (objectives) and O9 (stand-in playtests); the slice may start. `docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md` §6 matches. D2 (design approved) is not explicitly recorded.
- **Outstanding requirements:** the D2 approval, and NP2-O1, O5, O6, O7 and O8.
- **QA package and manual steps:** none (decision only); QA-07 North Pole review item if a package is wanted.
- **Dependencies / decisions:**
  - **D2:** approve the design as merged.
  - **NP2-O1:** do the gameplay principles apply to North Pole? Recommended: yes, as Guidance.
  - **O5:** ship the Candy Cane Express planning half before ER-13. Recommended: yes.
  - **O6:** village layout v6 portals, at Phase 2.
  - **O7:** replace the village with the 2.0 hub, decided after Phase 2.
  - **O8:** keep The Missing Christmas Star playable. Recommended: keep it as an "earlier story".
  - O5 to O8 are phase-gated and should not hold this card open.
- **Related / duplicate cards:** #329 FP2-00 is the parallel card; decide both in one sitting. NP2-02 slice draft #215 was parked by the owner (`docs/status/2026-12-04-lai05-production-readiness-2027-01-15.md`). The shipped North Pole is unaffected.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: audit shipped North Pole on d17b530f and produce the North Pole 2.0 gameplay-first design (eight docs/NORTH_POLE_2_*.md plus status file); no runtime code; D1 agent, D2 owner. Verified on main 3ad87984 (067ceae0 ancestor; docs present). PRs: #170 (067ceae0). Tests: docs only; CI green on #170 per card, not re-run. Owner QA evidence: 2026-12-01 owner approved NP2-O2, O3, O4, O9 (IMPLEMENTATION_PLAN s6); D2 not explicitly recorded. Outstanding: D2 design approval; NP2-O1 (recommend yes), O5-O8 phase-gated. Classification: G (Owner Decision Required). Disposition: owner records D2 and O1; move O5-O8 to epic #313 as phase gates; card then Complete. Package: none (decision; QA-07 review item if needed).
```

### #329 [FP2-00] Firepeak 2.0 design and repository audit (vqNFvhIS)
- **Classification:** G. Docs-only design card. D1 is done and merged; the D2 approval and the open FP2 decisions remain.
- **Proposed Trello list:** Owner Decision. Complete once D2 is recorded, with the phase-gated decisions moved to epic #328.
- **Merge commit / PRs on main:** PR #182, merge e7e6e9c6 (2026-12-04), an ancestor of main. The nine `docs/FIREPEAK_2_*.md` files are present.
- **Automated test evidence:** none needed (docs only). The card reports CI green on #182; not re-run.
- **Prior owner QA evidence:** 2026-12-01, owner decisions: approved FP2-O2 (story and slice), O3 (names), O5 (objectives) and stand-in playtests. FP2-O9 was superseded so the slices run in parallel. Recorded in `docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md` §6. D2 not explicitly recorded.
- **Outstanding requirements:** D2, and FP2-O1, O4, O6, O7 and O8.
- **QA package and manual steps:** none (decision only); optional QA-03 review item.
- **Dependencies / decisions:**
  - **D2:** approve the design.
  - **FP2-O1:** apply the gameplay principles. Recommended: yes, as Guidance.
  - **O4:** include Sprouts in 2.0 courses on hazard-free routes. Recommended: approve, conditional on a walkability test.
  - **O6:** FP-N1 environmental scanning as a shared capability. Recommended: approve in principle.
  - **O7:** Basecamp hub, decided after Phase 2.
  - **O8:** keep the shipped Heart and Volcano. Recommended: keep.
  - O7 and O8 are phase-gated.
- **Related / duplicate cards:** #314 (parallel card, decide together). #198 FPV-22 (a 2.0 Storybook page waits on FPV-22). FP2-02 slice draft #216 was parked by the owner.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: audit both shipped Firepeak Places on d17b530f and produce the Firepeak 2.0 gameplay-first design (eight docs/FIREPEAK_2_*.md plus status file); no runtime code; D1 agent, D2 owner. Verified on main 3ad87984 (e7e6e9c6 ancestor; docs present). PRs: #182 (e7e6e9c6). Tests: docs only; CI green on #182 per card, not re-run. Owner QA evidence: 2026-12-01 owner approved FP2-O2, O3, O5 and stand-in playtests; FP2-O9 superseded (parallel slices); D2 not explicitly recorded. Outstanding: D2 design approval; FP2-O1, O4, O6 (recommendations in IMPLEMENTATION_PLAN s6); O7, O8 phase-gated. Classification: G (Owner Decision Required). Disposition: owner records D2, O1, O4, O6 alongside NP2-00; move O7/O8 to epic #328; card then Complete. Package: none (decision; QA-03 review item if needed).
```

### #266 LAI-2205 | Dragon's Sanctuary 3D gaps: egg interaction, exit, unlock guard (6d5Cb9xM)
- **Classification:** C. All the code is merged, and the owner's 2026-11-29 lock decision is implemented. Browser QA of the egg, the exit and the locked direct URL is outstanding, and the card has `owner_approval_required: true`.
- **Proposed Trello list:** stays in Owner QA.
- **Merge commit / PRs on main:** PR #125, merge 1c965925 (2026-11-29), and PR #155, merge 1ca683f5 (2026-11-29), both ancestors of main. `runtime/manifests/dragonsSanctuary.ts` has `entryRequirements: ENTRY_REQUIREMENTS` and the egg object.
- **Automated test evidence:** present on main, not run in this audit: `react/src/features/island-map/three/runtime/manifests/dragonsSanctuaryParity.test.tsx`, `dragonsSanctuary.test.ts`, `dragonsSanctuary.engine.test.ts`, `react/src/routes/IslandLocationPage.test.tsx` (the locked and unlocked tests from #155), `react/src/features/island-map/DragonsSanctuaryWorldView.test.tsx`. The card reports 684 passed for #125 and 30 for #155, with CI green; not re-verified.
- **Prior owner QA evidence:** the owner decision on 2026-11-29 to keep the guard locked. No owner browser pass on record. `docs/qa/CROSS_REALM_VALIDATION.md` lists Dragon's Sanctuary as Pass, but that is automated validation, not owner QA.
- **Outstanding requirements:** browser check of the locked direct URL, the egg tap and the harbor exit.
- **QA package and manual steps:** QA-01 Harbor/Nav/Auth (unlock guard and navigation; the egg and exit are a short add-on).
  1. With a child who has not completed Dragon of Ember Mountain, open `/island/<child>/explore/dragons-sanctuary` directly.
  2. Check that the location card page shows no walk link.
  3. With a child who has completed it, enter, tap the egg beside Ember, then leave by the south-wall harbor exit.
  - Expected: before the unlock, a calm locked message with a link back to the map and no "(new!)" walk link; after the unlock, the egg message reads "The egg glows warm and safe...", and the exit returns to the harbor or hub.
  - Evidence: a pass or fail note for each step, with a screenshot of the locked screen.
  - Partially verified: no.
- **Dependencies / decisions:** none. The lock decision was resolved on 2026-11-29.
- **Related / duplicate cards:** LAI-NAV-03 chapter records re-point dragon chapters to `dragons-sanctuary` (`docs/qa/LAI_NAV_03_CHAPTER_RECORDS_REVIEW.md`). The Phaser retirement parity cards (parent #18 and #27).
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Dragon's Sanctuary 3D parity gaps: egg interaction, harbor exit, direct-URL unlock guard (owner 2026-11-29: keep locked), parity test vs Phaser table. Verified on main 3ad87984 (1c965925, 1ca683f5 ancestors; dragonsSanctuary.ts has entryRequirements and the egg). PRs: #125 (1c965925), #155 (1ca683f5). Tests: dragonsSanctuaryParity.test.tsx, dragonsSanctuary.test.ts, dragonsSanctuary.engine.test.ts, IslandLocationPage.test.tsx, DragonsSanctuaryWorldView.test.tsx present on main, not run in this audit. Owner QA evidence: owner lock decision 2026-11-29; no browser pass recorded. Outstanding: owner browser check: locked direct URL before DRAGON_OF_EMBER_MOUNTAIN_COMPLETE, egg tap, south-wall harbor exit after unlock. Classification: C (Manual Owner QA Required). Disposition: stays in Owner QA; short add-on to the navigation session. Package: QA-01 Harbor/Nav/Auth.
```

### #268 LAI-2206 Fossil Ridge Camp Three.js region (VEDPdnpu)
- **Classification:** C. The code and every scope item except the final art are on main. The owner has not played through the 3D camp, and the card has `owner_approval_required: true`.
- **Proposed Trello list:** Owner QA (stays).
- **Merge commit / PRs on main:** #131 (82d8a612, 2026-11-29): manifest, unlock guard, Phaser parity. #130 GE-077 (4506e62b, commit 071bc1c6): the harbor exit stays in 3D. #322 LAI-NAV D2 (183d3649, 2026-12-12): 857d0c26 lets Sprouts walk into the 3D camp (owner decision 2026-12-06); e0e3cc80 takes Phaser views off child navigation.
- **Automated test evidence:** ran on 3ad87984: `fossilRidgeCamp.test.ts`, `fossilRidgeCampParity.test.tsx`, `react/src/test/phaserParity.test.ts` (audit agent: 15, 12 and 23 passed; re-run by LAI-12 together with `phaserRetirement.test.ts`: 4 files, all passed). `welcomeHarborHub.test.ts` (fossil-ridge-path gate) present, not run.
- **Prior owner QA evidence:** none for the camp. `docs/qa/CROSS_REALM_VALIDATION.md:46` lists it as Pass on automated checks only. `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` section 10 (SL-S, SL-R) includes the camp; no owner result recorded.
- **Outstanding requirements:** the owner's play-through; final models from LAI 07 (skeleton, tent and ridge are placeholder boxes, `fossilRidgeCamp.ts:37`; blocks only final art); stale test title and comment in `fossilRidgeCamp.test.ts:121/128` ("still to the map until the 3D hub", though #130 merged; cosmetic).
- **QA package and manual steps:** QA-01 Harbor/Nav (or fold into QA-05 SL-S/SL-R). Partially verified: automated parity, unlock guard and exit target only.
  - Navigation: a Pathfinder or Explorer who has finished the Dinosaur Expedition goes from the 3D Welcome Harbor fossil-ridge-path, or the Fossil Ridge Camp card ("Walk into the camp"). Repeat with a child who has not finished it, typing `/island/<child>/explore/fossil-ridge-camp`.
  - Expected: unlocked, the camp loads at the trailhead; tapping the skeleton ("meet-the-fossil") and the dig tools shows the authored lines; the west strip exits to the 3D Welcome Harbor, not Phaser; leaving and returning resumes at the checkpoint. Locked: the locked state shows.
  - Evidence: one tablet and one desktop screenshot or recording; pass or fail per step.
- **Dependencies / decisions:** LAI 07 models. **Owner sub-decision:** Sprouts are routed into the camp (owner 2026-12-06), but its only unlock, the `dinosaur-expedition` story, supports only PATHFINDER and EXPLORER (`react/src/features/story/content/dinosaurExpedition.ts`, `supportedAgeBands`; confirmed), so a Sprout always sees the locked state. Confirm whether that is intended.
- **Related / duplicate cards:** #261 LAI-2301R (camp ids in the parity ratchet); GE-077 (#130); LAI-NAV D2 (#322); LAI-2104S B1 (#129). The camp walk can share one session with QA-05 SL-S/SL-R.
- **Defects found:** stale test title and comment (cosmetic); propose a low-priority follow-up for LAI 03.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: Three.js Fossil Ridge Camp (3 Phaser ids with same messages, DINOSAUR_EXPEDITION_COMPLETE unlock guard, exit to 3D hub, jumping decision, Sprouts route, parity test). Verified on main 3ad87984. PRs: #131 (82d8a612), #130 GE-077 (4506e62b, hub exit), #322 LAI-NAV D2 (183d3649, Sprouts enter the 3D camp per owner 2026-12-06). Tests: ran fossilRidgeCamp.test.ts 15/15, fossilRidgeCampParity.test.tsx 12/12, phaserParity.test.ts 23/23. Owner QA evidence: none recorded for the camp. Outstanding: owner play-through; LAI 07 final models (placeholders remain); stale test title "still to the map until the 3D hub" (cosmetic); owner to confirm Sprouts can never unlock (dinosaur-expedition is Pathfinder/Explorer only). Classification: C. Disposition: stays in Owner QA. Package: QA-01 (camp entry, 2 taps, exit to 3D harbor, locked state).
```

### #234 GE-067 Shared host claims discoveries and NPC talks for every location (jUueOR1J)
- **Classification:** B. Internal claim plumbing with no child-visible effect (scoring is off by default). The card says `owner_approval_required: false`, and every criterion is objectively met and tested.
- **Proposed Trello list:** Complete.
- **Merge commit / PRs on main:** PR #44 (09bf988e, 2026-11-20); dc8c3903 and follow-up 4c60ce7d (GE-L11 default binding) are ancestors of 3ad87984. `claimInteractions` is in `RegionPlayCompanion.tsx` and `useNpcSceneHost.tsx`.
- **Automated test evidence:** ran on 3ad87984 (audit agent): `useNpcSceneHost.test.tsx` 44 passed, `gameplayClaimSink.test.ts` 7 passed, `DiscoveryAction.claims.test.tsx` 2 passed.
- **Prior owner QA evidence:** the owner accepted Game Engine 1.0 on 2026-11-22 on candidate 60ab15a4, which contains #44 (`docs/engineering/game-engine/engine-1.0-acceptance.md`, Status: Accepted; confirmed by LAI-12). LAI 18's 2026-12-05 audit read that doc as "Proposed"; that is now stale. Conflict: `implementation-status.md` section 3.1 still lists GE-065 to GE-069 manual acceptance as "Pending".
- **Outstanding requirements:** none technical. LAI 18's optional suggestion (enable scoring locally, talk to an NPC, check one claim) is a developer check.
- **QA package and manual steps:** none (claim visibility belongs to QA-06).
- **Dependencies / decisions:** none.
- **Related / duplicate cards:** #236 GE-068 and #219 GE-050..056 (same PR #44); scoring cards GE-100..110 (LAI 06) consume these claims.
- **Defects found:** none. Stale "Pending" row in `implementation-status.md` section 3.1; update at closure.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: shared host claims exploration.discovery.found (FOUND_NOW) and npc.interaction.completed after a successful talk via gameplayClaimSink; region play opts out; no double claims. Verified on main 3ad87984. PRs: #44 (09bf988e; dc8c3903, 4c60ce7d). Tests: ran useNpcSceneHost.test.tsx 44/44, gameplayClaimSink.test.ts 7/7, DiscoveryAction.claims.test.tsx 2/2. Owner QA evidence: Game Engine 1.0 accepted by owner 2026-11-22 on candidate 60ab15a4, which contains #44 (engine-1.0-acceptance.md section 0); no child-visible behaviour (scoring off). Outstanding: none technical; implementation-status.md section 3.1 "Pending" row is stale. Classification: B. Disposition: propose Complete. Package: none (claim visibility belongs to QA-06).
```

### #236 GE-068 Engine platform parity for region play: staff tuning, look, safe ground, inspection API (xxgebW54)
- **Classification:** C, partially verified. Code on main and tested. Two parts need a staff or owner check: Django Admin `scene.platformTuning` taking effect in game, and the barrel model look.
- **Proposed Trello list:** Owner QA (stays).
- **Merge commit / PRs on main:** PR #44 (09bf988e); 21c57363 and docs c87cf6b5 are ancestors. `engineBridge.ts:277-291` holds the platformTuning; `isSafeGround` and `platforms()` are on main. Pirate's Leap, Crocodile Creek, Firepeak Heart and North Pole use the engine bridge.
- **Automated test evidence:** ran (audit agent): `engineBridgePlatformParity.test.ts` 17 passed. Present, not run: `piratesLeap.engine.test.ts`, `piratesLeap.walkingRoutes.engine.test.ts`; `lai/apps/regions` pytest (tuning validation) not run.
- **Prior owner QA evidence:** per the brief, Crocodile Creek CC01-CC20 was owner-PASSED (Dec 16-20); that realm runs on engine-bridge platforms (coloured boxes, bounce drums, lily rafts, water recovery), exercising the colour look and safe-ground recovery. The CC card itself was not read in this shard. Engine 1.0 owner-accepted 2026-11-22. No record of an Admin tuning check or a barrel-model check (`TREASURE_RUSH_ENGINE_MIGRATION_QA.md` item 12 has no result).
- **Outstanding requirements:** a staff tuning change visible in game; Pirate's Leap barrels render with their model, or fall back to a coloured box.
- **QA package and manual steps:** QA-02 Treasure Rush (alternatively QA-05). Partially verified: yes (safe ground and colour look via the CC owner pass; parity tests pass).
  1. Django Admin: open the Treasure Cove / Pirate's Leap scene, change one moving platform's speed or `pauseSeconds` in `scene.platformTuning`, publish.
  2. As a child, open Treasure Cove and go to Pirate's Leap.
  - Expected: the platform moves at the new speed; barrels show the barrel model scaled to their box; falling into the water never respawns the child on a moving platform.
  - Evidence: a before and after recording or note, and a screenshot of the barrels.
- **Dependencies / decisions:** GE-066 (done). Required-route policy unchanged (owner chose walking routes).
- **Related / duplicate cards:** GE-071 Pirate's Leap; #284 (stepping-stone/water recovery, other shard); the CC run covers safe ground; one Pirate's Leap play in QA-02 covers the rest.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: engine platforms honour staff scene.platformTuning (Django validation accepts bridge ids), optional color/assetId look with box fallback, bridge isSafeGround combined with platformSystem, api.platforms() inspection. Verified on main 3ad87984. PRs: #44 (09bf988e; 21c57363, docs c87cf6b5). Tests: ran engineBridgePlatformParity.test.ts 17/17; piratesLeap engine tests and lai/apps/regions pytest present, not run. Owner QA evidence: Engine 1.0 accepted 2026-11-22 (candidate contains #44); Crocodile Creek CC01-CC20 owner-passed (engine-bridge platforms, colours, rafts, water recovery) covers safe ground and colour look. Outstanding: Django Admin tuning change visible in game; Pirate's Leap barrel model look. Classification: C (partially verified). Disposition: stays in Owner QA. Package: QA-02 (one Pirate's Leap session + one Admin tuning edit).
```

### #219 GE-050 to GE-056 Realm and Adventure SDK, profiles, validator, scaffolding and service adapters (bRZ66EWD)
- **Classification:** B. Developer-facing SDK, validator and CLI pieces with no gameplay surface. The card says `owner_approval_required: false`, and the criteria are objectively met and tested.
- **Proposed Trello list:** Complete.
- **Merge commit / PRs on main:** PR #44 (09bf988e, 2026-11-20); follow-up cba9ed54 (E16, one meaning of `optional`) is an ancestor. On main: `game/src/sdk/*` (adventure, realm, location, profiles, lifecycle, componentRegistry, contentCompatibility, scaffold, semver), `game/src/services/`, `scripts/game-engine/`; `package.json` has `engine:scaffold` and `engine:validate`.
- **Automated test evidence:** `cd game && npx vitest run src/sdk` on 3ad87984: 9 files, 94 passed (run by the audit agent and re-run by LAI-12 with the same result). `engine:validate` and `engine:scaffold` not run.
- **Prior owner QA evidence:** Game Engine 1.0 owner-accepted 2026-11-22 on 60ab15a4, which contains #44. Conflict: `implementation-status.md` section 3.1 lists GE-050..056 manual acceptance as "Pending" and notes the GE-006 owner decisions are open.
- **Outstanding requirements:** none technical.
- **QA package and manual steps:** none (an optional contract review would be QA-11).
- **Dependencies / decisions:** GE-003 and GE-004 (done). The GE-006 open decisions are separate and do not block this card.
- **Related / duplicate cards:** #234 GE-067 and #236 GE-068 (same PR #44); GE-001 parent.
- **Defects found:** none. Stale "Pending" row in `implementation-status.md`.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: GE-050..056 Realm/Adventure contracts, age-band profiles, lifecycle claims, component registry, content compatibility validator, engine:scaffold/engine:validate CLIs, service ports and fakes. Verified on main 3ad87984. PRs: #44 (09bf988e), follow-up cba9ed54. Tests: ran game/src/sdk 9 files, 94/94 passed. Owner QA evidence: Game Engine 1.0 accepted by owner 2026-11-22 on candidate 60ab15a4 containing #44 (engine-1.0-acceptance.md section 0); no gameplay surface. Outstanding: none technical; implementation-status.md section 3.1 "Pending" row stale. Classification: B. Disposition: propose Complete. Package: none (optional contract review would be QA-11).
```

### #261 LAI-2301R Phaser-table parity ratchet for every world (9QM0qkwx)
- **Classification:** B. A test-only ratchet with `owner_approval_required: false`; every acceptance item is met. The card's "owner confirms the parity bar" is a policy question for the Phaser removal gates, not a QA step.
- **Proposed Trello list:** Complete.
- **Merge commit / PRs on main:** PR #113 (2f90c699, 2026-11-28).
- **Automated test evidence:** ran on 3ad87984: `react/src/test/phaserParity.test.ts` 23 passed, `phaserRetirement.test.ts` 7 passed (re-run by LAI-12, all passed). `GAPS = {}` and `STATE_GAPS = {}`; `RENAMED` has one entry.
- **Prior owner QA evidence:** none specific. LAI 04 confirmed the ratchet on 2026-12-05.
- **Outstanding requirements:** none technical. Whether this is the right parity bar is decided at the per-world removal gates (LAI-2303 / LAI-2304), which stay owner-gated.
- **QA package and manual steps:** none.
- **Dependencies / decisions:** Phaser removal not authorized; decision stays with LAI-2303.
- **Related / duplicate cards:** #268 LAI-2206 (camp ids covered); #263 R7 (same retirement track); #27; LAI-NAV D2 #322.
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: ratchet test checking every converted world's Phaser interaction ids, actions, gates and world-state changes exist in 3D or are listed gaps that may only shrink. Verified on main 3ad87984. PRs: #113 (2f90c699). Tests: ran src/test/phaserParity.test.ts 23/23, src/test/phaserRetirement.test.ts 7/7; GAPS and STATE_GAPS empty. Owner QA evidence: none needed (test-only, owner_approval_required false). Outstanding: none; adequacy of the parity bar is decided at the LAI-2303/2304 Phaser removal gates, which remain owner-gated. Classification: B. Disposition: propose Complete. Package: none.
```

### #263 [LAI-CORE-T263] R7 Rename IslandWorldView.module.css to a neutral stylesheet (bf0kSLKP)
- **Classification:** B. A pure file rename with no CSS rule changed (LAI 04, 2026-11-28), `owner_approval_required: false`. Owner QA sessions since then (Dec 16-20) ran on main builds that use the renamed stylesheet, so a separate "looks as before" check adds nothing.
- **Proposed Trello list:** Complete.
- **Merge commit / PRs on main:** PR #123 (70602678, 2026-11-29); implementation commit 36e696ca is an ancestor of 3ad87984.
- **Automated test evidence:** ran `phaserRetirement.test.ts` 7 passed (includes the guard that a Three.js import of `IslandWorldView.module.css` fails). A grep of `react/src` finds the old name only in that guard. `react/src/features/island-map/WorldView.module.css` exists.
- **Prior owner QA evidence:** no R7-specific owner note; the Dec 16-20 owner sessions (Treasure Cove, Storykeeper Castle, Crocodile Creek) ran on builds that include the rename.
- **Outstanding requirements:** none for R7. The castle full-screen panels changed later in SC-R11-04 (#566), which did not touch `WorldView.module.css` (`docs/status/2026-12-20-sc-r11-04-castle-fullscreen.md:54`); its owner QA is in QA-04.
- **QA package and manual steps:** none (any visual issue goes to QA-04 castle panels or QA-02 cove HUD).
- **Dependencies / decisions:** none. Phaser removal still not authorized.
- **Related / duplicate cards:** #261 LAI-2301R; SC-R11-04 / LAI-NAV-02d (#566).
- **Defects found:** none.
- **Trello reconciliation comment:**
```
OQA reconciliation 2026-12-20 (LAI-12 shard). Original scope: rename the Phaser view stylesheet IslandWorldView.module.css to a neutral name so no Three.js module imports a Phaser-named file; visual output unchanged. Verified on main 3ad87984. PRs: #123 (70602678; commit 36e696ca). Tests: ran src/test/phaserRetirement.test.ts 7/7 (guard fails any Three.js import of the old name); old name appears only in that guard. Owner QA evidence: pure rename, no CSS rule changed; owner sessions Dec 16-20 (Treasure Cove, Storykeeper Castle, Crocodile Creek) ran on builds that include it. Outstanding: none for R7; castle panel visuals from SC-R11-04 (#566) are tracked in QA-04. Classification: B. Disposition: propose Complete. Package: none.
```
