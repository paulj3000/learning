## LAI 05: integration order and dependency matrix for the open PRs (2026-12-04, `main` `ef353c78`)

Status: Recommendation for the owner. LAI 05 merges nothing; every merge to `main` needs the
owner's authorization. Engine work (Game Engine, Asset Engine) stays apart from non-engine
integration.

### 0. Ready to merge now (owner list, `main` `ef353c78`)

Each of these is not a draft, is green on all three CI checks, merges onto `main` with no conflict,
conflicts with no other open PR, and waits on no owner product decision. Merge in this order:

1. #241 (LAI 04, docs), #248 (LAI 07, licence ledger corrections, docs), #249 (LAI 07, owner
   asset decisions D1 to D21, docs), #240 (LAI 05, docs).
2. #244 (LAI 01, guard tests and TR2-02 checklist), #245 (LAI 01, content drafts, no seed change),
   #239 (LAI 04, engine tests).
   Once their CI is green: #252 (LAI 01, Pip dialogue spec, docs) and #253 (LAI 06, #187
   scoring-neutrality tests; useful evidence for the owner's #208 decision).
3. #247 (LAI 01, Creek sound cues; silent until TR2-07 publishes). LAI 03's coming #229 fix
   changes the same file and goes after it.
4. #242 (LAI 02, Castle 1.0 journey tests and guide), updated to `main` at `a1a6632a`; merge once
   its CI rerun is green.

Not on this list:
- #119 waits on owner items (R9, OD-2, OD-3/G7, device and screen reader QA).
- #208 waits on the owner's "How tricky?" decision and goes before #234.
- #234 waits on FP-P0-D.
- #250 changes seeded content and needs the Creek and Treasure Rush browser specs at a
  merge-readiness gate.
- #251 fails CI.
- Every draft waits on owner decisions.

### 1. Merged on 2026-12-04 (owner)

`bc37052f` #212; `10ad018c` #236 (the environmental stack: #227, #231, #232, #233 and LAI 05's
seed line; GitHub marked all four merged); `22952a5c` #165; `067ceae0` #170; `e7e6e9c6` #182;
`ab8d28d4` #199; `d8dbd8b9` #202; `ce4b372a` #207; `059d0fe2` #237 (#225); `9dbbc6e2` #235; `9c5d0a92` #228; `dd5c425a` #230; `ad3f4873` #200; `ef353c78` #201.

### 2. Method

- `git merge-tree --write-tree` of each open PR head onto `main` `9dbbc6e2`, then of every pair
  (PR A merged onto `main` first, then PR B onto the result).
- CI from each PR's latest checks on GitHub. A clean merge is not a green build: a PR far behind
  `main` ran CI on an older base and must run it again on the updated base before it merges.

### 3. Each open PR against `main` `ef353c78` (refreshed after #201)

| PR | Agent | Kind | Head | Behind | Merges onto `main` | CI |
|---|---|---|---|---|---|---|
| #119 | LAI 08 | Child sign-in (ADR-075) | `1d737a23` | 15 | Clean | Green |
| #238 | LAI 08 | Child-session isolation tests (draft, stacked on #119) | `85d416ab` | 15 | Clean | Green |
| #208 | LAI 04 | ER-06 "How tricky?" control (#201 merged; GitHub retargeted the base to `main`) | `b9d366de` | 89 | Clean; conflicts with #234 (section 4) | Green |
| #234 | LAI 04 | Next-activity guidance (#221) | `2e776722` | 15 | Clean; conflicts with #208 (section 4) | Green |
| #239 | LAI 04 | Presentation-event regression tests | `352174e3` | 23 | Clean | Green |
| #241 | LAI 04 | Phaser retirement readiness section 0.1 (docs, follow-up to #202) | `693d7ba6` | 3 | Clean | Green |
| #242 | LAI 02 | Castle 1.0 journey tests (4, PostgreSQL) and the owner play-through guide (SC-R12) | `a1a6632a` | 0 | Clean | Running (updated to `main`) |
| #244 | LAI 01 | #197 doubloon-counter guard tests and the TR2-02 owner checklist for `main` (test and docs) | `8048c9a9` | 11 | Clean | Green |
| #245 | LAI 01 | #112 content drafts (data, a database-free test and docs; no seed or runtime change) | `b2d680a6` | 7 | Clean | Green |
| #247 | LAI 01 | Creek log, crate, coconut and Snappy-splash sound cues on existing engine presentation events (adventure audio; silent until TR2-07 publishes) | `3ec09170` | 7 | Clean | Green |
| #250 | LAI 01 | More Creek puzzle and Cove stage variants (content and tests; LAI 06 reviewed): `crocodile_creek_content.py`, `treasure_cove_stages.py` and their JSON snapshots | `be8e5517` | 3 | Clean | Green |
| #251 | LAI 01 | Child copy fixes, stacked on #250: Creek, Cove and Pirate's Leap content, the Bay adventures, `content/exported`, Treasure Rush strings in `regionPlayUi.ts` | `d5e7149d` | 3 | Clean; content-export group (section 5) | **Fails** typecheck and Django; LAI 01 fixing |
| #252 | LAI 01 | Pip dialogue revision spec (docs only; the two deferred Pip lines, applied by an admin release under ADR-047) | `d8c7d25c` | 0 | Clean; no conflict with any open PR | Running |
| #253 | LAI 06 | #187 scoring-neutrality tests (2 server tests: an answer carrying the easier choice is refused with 400 and records nothing) and contract C-11 (tests and docs) | `809dc4b6` | 0 | Clean; no conflict with any open PR | Running |
| #246 | LAI 07 | Realm asset gaps audit (draft, docs; LAI 01 and LAI 03 reviews applied) | `e932c9bc` | 7 | Clean | Running |
| #248 | LAI 07 | `ASSET_LICENCES.md` corrections (counts, KayKit archive, where used, campfire and feather pins; no licence changed) | `0d8333e8` | 3 | Clean | Green |
| #249 | LAI 07 | `ASSET_OWNER_DECISIONS.md`: 21 asset decisions D1 to D21 for one owner reply (docs) | `35d9a586` | 3 | Clean | Green |
| #243 | LAI 07 | Audio, model, NPC and avatar sourcing sheets (draft, docs; owner approval) | `6a5fb792` | 15 | Clean | Running |
| #226 | LAI 07 | Asset Engine audit and budgets (draft) | `6353ff17` | 15 | Clean; conflicts with #119 on `docs/DECISIONS.md` | Green |
| #209 | LAI 07 | Realm asset inventories (draft, docs) | `95463a67` | 23 | Clean | Green |
| #211 | LAI 07 | Image packs (draft) | `e73576e8` | 23 | Clean | Green |
| #210 | LAI 06 | Realm 2.0 catalog objectives (draft) | `eff368a7` | 205 | Clean | Green (old base) |
| #177, #206 | LAI 02 | Castle 2.0 design and literacy content spec (drafts; #206 on #177; LAI 06 approved #206) | `7f39daf1`, `c501d63e` | 205 | Clean | Green (old base) |
| #215 | LAI 03 | North Pole 2.0 slice (draft) | `e58613d3` | 202 | Clean | **Fails** `Typecheck, lint, unit test, build` |
| #216 | LAI 03 | Firepeak 2.0 slice (draft) | `2a5babd2` | 203 | Clean | **Fails** `Typecheck, lint, unit test, build` |

### 4. Conflicts and how to resolve them

| PR | With | File | Resolution |
|---|---|---|---|
| #208 | #234 | `react/src/features/island-map/three/runtime/ThreeLocationWorldView.tsx` | **Code.** Keep both imports (`PlatformingChoiceControl`, `GuideArrow`) and both uses; typecheck and the world-view tests by path. The second to land resolves it (recommended: #234, after #208) |
| #226 | #119 | `docs/DECISIONS.md` | Same ADR-074 and ADR-075 rows on both sides: keep #119's ADR-075 row and #226's ADR-074 wording. The second to land resolves it |
| #210, #206, #215, #216, #251 | each other | `content/exported/*.json`, `tests/golden/director-content.json`, `react/src/features/content-export/*` | Never hand-merge: section 5 |

No other pair of open PRs conflicts.

### 5. The content export and golden-file rule (#210 and the Realm 2.0 slices)

#210, #206, #215, #216 and #251 each regenerate `content/exported/` and
`tests/golden/director-content.json`; #215 and #216 also change the export builder. They
conflict with each other in every order. The rule:

1. Merge one of them; the others never resolve these files by hand.
2. Each later PR updates to the new `main`, takes `main`'s version of the generated files,
   reruns the export (`scripts/export-content.ts`) and the golden-vector generator, and commits the
   regenerated output with its own change.
3. Run `contentExport.test.ts` and the Django `load_content` tests by path before review.

Order among them: #210 first (protected `FP2_` and `NP2_` prefixes and the catalog objectives the
slices use); then the slices as the owner accepts their designs. #215 and #216 must first be
green.

### 6. Recommended order

1. **#119** (LAI 08). Updated by LAI 08 (`1d737a23`, 15 behind, CI green). Before merging: the
   owner's open #119 items (R9 password length; consent text OD-2 before real child accounts;
   phone, tablet and screen reader QA; `LAI_NUM_PROXIES` behind a load balancer; the live ADR-043
   Cognito gate). #238 (tests only) follows, retargeted to `main`.
2. **Small items:** #239, #241, #242, #244, #245, #247, #248, #249, once their running checks are green.
3. **#250 then #251** (content; at a merge-readiness gate with the Creek and Treasure Rush browser specs). #251 is in the content-export group: if #210 or a Realm 2.0 slice lands first, #251 regenerates `content/exported`.
4. **#208** (#187; #201 merged as `ef353c78`). #208 adds the in-world "How tricky?" control, an owner decision.
5. **#234** after the owner's FP-P0-D decision, and after #208 (their one code conflict).
6. **Drafts held for owner decisions:** #209; #210, then the Realm 2.0 slices (section 5); #211
   (art direction, shared publication); #226 (budgets); #177 with #206.

### 7. Dependencies outside Git

- **#211:** the environmental runtime on `main` is opt-in; no shipped scene uses it until #211's
  image packs are published and a realm scene references them (owner: art direction and shared
  publication; Trello #279 is the Treasure Rush pilot).
- **#226** proposes the budgets #230 (merged) already follows.
- **#247 and LAI 03's coming #229 fix** both change `react/src/features/region-play/audio/regionAudio.ts`. Merge one, then the other updates to `main` and reruns the region-play audio tests by path.
- **#250 and #251** change seeded Creek, Cove and Pirate's Leap content. At merge readiness they need the Creek and Treasure Rush browser specs. The specs read the served variants by prompt and pin no answer, per LAI 01. Re-running the seed commands does **not** update existing puzzles: `seed_puzzle` is create-only (ADR-047). For owner QA, use a fresh local database (recreate, then setup, seed and publish), or publish the new bodies in Django Admin. Refreshing unedited seed content in existing environments is an owner decision.
- **#234** depends on FP-P0-D (owner) and touches the world view #208 also touches; merge #208
  first.
- **#119** depends on owner and legal items, not on code.
