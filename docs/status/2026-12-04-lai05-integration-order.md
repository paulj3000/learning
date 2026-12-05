## LAI 05: integration order and dependency matrix for the open PRs (2026-12-04, refreshed 2026-12-05, `main` `28cdb49a`)

Status: Recommendation for the owner. LAI 05 merges nothing; every merge to `main` needs the
owner's authorization. Engine work (Game Engine, Asset Engine, AI Engine) stays apart from
non-engine integration.

### 0. Wave 2 classification and integration candidate (2026-12-05, `main` `28cdb49a`)

The owner's Wave 2 brief (Priority 0) asks for each open PR to be put into one or more of eight
classes:

1. Ready for integration.
2. Requires CI.
3. Requires conflict resolution.
4. Requires another PR first.
5. Requires owner approval.
6. Requires owner QA.
7. Belongs to a separate engine initiative.
8. Superseded or duplicated.

CI comes from GitHub and conflicts from `git merge-tree` (section 2), both refreshed on
2026-12-05 against `28cdb49a`.

The owner closed #215 and #216 as parked on 2026-12-05, with their branches kept, so they are out
of this order. The owner then merged seven of the first candidate's PRs (section 1).

| PR | Agent | Class | Why |
|---|---|---|---|
| #242 | LAI 02 | 1 | Castle 1.0 journey tests and the play-through guide; green (36 behind; green again inside the candidate) |
| #252 | LAI 01 | 1 | Docs; green |
| #253 | LAI 06 | 1 | Server tests and contract C-11; green; evidence for #208 |
| #249 | LAI 07 | 1 | Docs; owner asset decisions D1 to D23, which the owner answers after the merge; green |
| #255 | LAI 07 | 1 | Docs; audio readiness report |
| #246 | LAI 07 | 1 | Docs; realm asset gaps audit |
| #243 | LAI 07 | 1 | Docs; sourcing sheets, candidates only, nothing imported; green |
| #257 | LAI 07 | 1, 4 | Docs; realm manifests and licensing report; it links to files in #243, #246, #249 and #255, so it merges after them |
| #256 | LAI 04 | 1 | Docs; Wave 2 runtime regression report |
| #259 | LAI 01 | 1 | Docs; the owner's Creek checklist against `28cdb49a` |
| #261 | LAI 04 | 1 | Docs; the GE-076 line left out when #241 merged at `693d7ba6` |
| #264 | LAI 01 | 1 | Docs; Pirate Builder Bay dependency states for Wave 2 (LAI-2202). Joins the candidate at its next update, after v2's CI run, so runners are not used twice |
| #250 | LAI 01 | 6 | Green and conflict-free, but it changes seeded Creek, Cove and Pirate's Leap content. It needs the Creek and Treasure Rush browser specs at a merge-readiness gate, then owner QA on a fresh database (section 7) |
| #251 | LAI 01 | 4, 6, 3 | Stacked on #250 (green, `0cceb9d8`); same gate as #250; in the content-export group with #210 and #206 (section 5) |
| #258 | LAI 08 | 5, 6, 2 | Draft. Adds the parent's #187 platforming control; no server change, no conflict. It goes with the owner's #187 decision beside #208; CI pending |
| #260 | LAI 06 | 6, 2 | AP-07 child treasure collection: React only, reads existing inventory records, no XP or coins (ADR-011). New child UI, so owner QA; CI pending |
| #263 | LAI 01 | 5, 6, 2 | AP-05 Featured Adventure (Trello #126): new model and migration `regions` 0012 `FeaturedArea`, which the owner reviews; Admin, home API field, React card. No conflict with any open PR. At the gate: the child Home card at 320, 375, 768 and 1440 px, and AP-05 acceptance 1 and 2. The seed is create-only: rerun `seed_treasure_rush` or add the record in Admin. CI pending |
| #119 | LAI 08 | 5, 6 | Green. Open owner and legal items: R9, D9, OD-2/G9, OD-3/G7, `LAI_NUM_PROXIES`, the live ADR-043 Cognito gate; phone, tablet and screen reader QA |
| #238 | LAI 08 | 4 | Draft, stacked on #119 (`f09e4a72`); tests and the security acceptance doc |
| #208 | LAI 04 | 5, 3 | The owner's "How tricky?" decision; conflicts with #234 in one file; merge it first |
| #234 | LAI 04 | 5, 3, 7 | FP-P0-D (owner); Game Engine guidance; after #208 |
| #226 | LAI 07 | 7, 5, 3 | Asset Engine audit and budgets (draft); conflicts with #119 on `docs/DECISIONS.md` |
| #211 | LAI 07 | 7, 5 | Image packs (draft); D9 art direction; adds an importer, so it needs an Asset Engine scope check |
| #209 | LAI 07 | 5, 4 | Draft plan for the Realm 2.0 slices, two of which (#215, #216) are parked |
| #210 | LAI 06 | 5, 2, 3 | Draft until the owner authorizes it; 241 behind, so CI must rerun on the current base; content-export group |
| #177 | LAI 02 | 5, 2 | Castle 2.0 design, review package and Whispering Woods spec (draft, `37673f38`); owner D2 and CD-14 |
| #206 | LAI 02 | 4, 5, 2, 3 | Stacked on #177; content-export group; runtime frozen |
| #254 | LAI 05 | n/a | The integration candidate; never merged itself |

Class 8: none. No open PR duplicates another. The stray commit `05fd63f1` on
`docs/2026-12-04-merged-status-reconcile` is not a PR (owner: delete the branch or keep it).

**Non-engine integration candidate, v2.** Branch `integration/2026-12-05-wave2-candidate` at
`431038f8`, draft PR #254 marked "do not merge":

- **Contents:** `main` `28cdb49a`, plus the eleven class 1 PRs in the order of the table. No
  engine, Asset Engine or AI Engine branch is in it.
- **Change:** everything except #242 and #253 is documentation, and neither of those changes
  runtime code.
- **v1:** `0136bfcb` on `ef353c78`, eleven PRs, all three CI checks green (run 47487423021).
  The owner merged seven of its PRs at 06:17Z.

**Owner QA scope for v2:** nothing changes for a child or parent, so there is no play-through to
do on it. What the owner can do on it:

- Run the Castle 1.0 play-through (#242, acceptance doc section 4.6) on `main`.
- Use the updated Creek checklist (#259) for the Creek play-through already awaiting the owner.
- Answer the asset decisions D1 to D23 (#249).

**Merging.** Each PR merges to `main` on its own, with the owner's authorization, in the order of
the table; #254 is then closed.

### 1. Merged (owner)

- **2026-12-04:** `bc37052f` #212; `10ad018c` #236 (the environmental stack: #227, #231, #232,
  #233 and LAI 05's seed line; GitHub marked all four merged); `22952a5c` #165; `067ceae0` #170;
  `e7e6e9c6` #182; `ab8d28d4` #199; `d8dbd8b9` #202; `ce4b372a` #207; `059d0fe2` #237 (#225);
  `9dbbc6e2` #235; `9c5d0a92` #228; `dd5c425a` #230; `ad3f4873` #200; `ef353c78` #201.
- **2026-12-05, 06:16Z to 06:18Z:** `cc2cf76c` #239; `b34cc0a5` #240; `9ffc05c7` #241 (at
  `693d7ba6`; its later line is #261); `55a45c5c` #244; `2e71a9d3` #245; `230f7b64` #247;
  `28cdb49a` #248.

### 2. Method

- `git merge-tree --write-tree` of each open PR head onto `main` `28cdb49a`, then of every pair
  (PR A merged onto `main` first, then PR B onto the result).
- CI from each PR's latest checks on GitHub. A clean merge is not a green build: a PR far behind
  `main` ran CI on an older base and must run it again on the updated base before it merges. The
  candidate's CI covers the class 1 PRs together on the current base.

### 3. Each open PR against `main` `28cdb49a`

Every open PR merges onto `main` without conflict. Heads, and commits behind `main`:

| PR | Head | Behind | CI |
|---|---|---|---|
| #119 | `1d737a23` | 51 | Green |
| #177 | `37673f38` | 241 | Green |
| #206 | `c501d63e` | 241 | Green (old base) |
| #208 | `b9d366de` | 125 | Green |
| #209 | `95463a67` | 59 | Green |
| #210 | `eff368a7` | 241 | Green (old base) |
| #211 | `e73576e8` | 59 | Green |
| #226 | `6353ff17` | 51 | Green |
| #234 | `2e776722` | 51 | Green |
| #238 | `f09e4a72` | 51 (on #119) | Running |
| #242 | `a1a6632a` | 36 | Green |
| #243 | `6a5fb792` | 51 | Green |
| #246 | `431c6de8` | 43 | Running |
| #249 | `a0f59302` | 51 | Green |
| #250 | `be8e5517` | 39 | Green |
| #251 | `0cceb9d8` | 39 (on #250) | Green |
| #252 | `d8c7d25c` | 36 | Green |
| #253 | `809dc4b6` | 36 | Green |
| #255 | `eea04016` | 36 | Running |
| #256 | `b646e757` | 36 | Running |
| #257 | `8288b160` | 36 | Running |
| #258 | `ef0cfe13` | 36 | Running |
| #259 | `b0815aa7` | 0 | Running |
| #260 | `c55c20e7` | 36 | Running |
| #261 | `91633b74` | 0 | Running |
| #263 | `a93a17a1` | 0 | Running |
| #264 | `b01c3b92` | 0 | Running |
| #254 | `431038f8` | 0 | Running (v2) |

### 4. Conflicts and how to resolve them

| PR | With | File | Resolution |
|---|---|---|---|
| #208 | #234 | `react/src/features/island-map/three/runtime/ThreeLocationWorldView.tsx` | **Code.** Keep both imports (`PlatformingChoiceControl`, `GuideArrow`) and both uses; typecheck and the world-view tests by path. The second to land resolves it (recommended: #234, after #208) |
| #226 | #119 | `docs/DECISIONS.md` | Same ADR-074 and ADR-075 rows on both sides: keep #119's ADR-075 row and #226's ADR-074 wording. The second to land resolves it |
| #210, #206, #251 | each other | `content/exported/*.json`, `tests/golden/director-content.json`, `react/src/features/content-export/*` | Never hand-merge: section 5 |

No other pair of open PRs conflicts.

### 5. The content export and golden-file rule (#210 and the Realm 2.0 slices)

#210, #206 and #251 each regenerate `content/exported/` and
`tests/golden/director-content.json`, so they conflict with each other in every order. (The
parked #215 and #216 also did and changed the export builder; if they reopen, they rejoin this
group.) The rule:

1. Merge one of them; the others never resolve these files by hand.
2. Each later PR updates to the new `main`, takes `main`'s version of the generated files,
   reruns the export (`scripts/export-content.ts`) and the golden-vector generator, and commits the
   regenerated output with its own change.
3. Run `contentExport.test.ts` and the Django `load_content` tests by path before review.

Order among them: #251 is likeliest to land first (it is green and non-draft); #210 and #206
then regenerate. If the owner authorizes #210 first, #251 regenerates instead.

### 6. Recommended order

1. **#119** (LAI 08). `1d737a23`, 51 behind, CI green. Before merging: the
   owner's open #119 items (R9 password length; consent text OD-2 before real child accounts;
   phone, tablet and screen reader QA; `LAI_NUM_PROXIES` behind a load balancer; the live ADR-043
   Cognito gate). #238 (tests only) follows, retargeted to `main`.
2. **Class 1 items** in the order of section 0 (candidate v2, #254).
3. **#250 then #251** (content; at a merge-readiness gate with the Creek and Treasure Rush browser specs). #251 is in the content-export group: if #210 or #206 lands first, #251 regenerates `content/exported`.
4. **#208** (#187): the in-world "How tricky?" control, an owner decision. #258 (the parent side of #187) and #260 (AP-07) after their CI and the owner's decision or QA.
5. **#234** after the owner's FP-P0-D decision, and after #208 (their one code conflict).
6. **Drafts held for owner decisions:** #209; #210 (section 5); #211
   (art direction, shared publication); #226 (budgets); #177 with #206.

### 7. Dependencies outside Git

- **#211:** the environmental runtime on `main` is opt-in; no shipped scene uses it until #211's
  image packs are published and a realm scene references them (owner: art direction and shared
  publication; Trello #279 is the Treasure Rush pilot).
- **#226** proposes the budgets #230 (merged) already follows.
- **LAI 03's coming #229 fix** changes `react/src/features/region-play/audio/regionAudio.ts`, which #247 (merged, `230f7b64`) also changed: it starts from `main`.
- **#250 and #251** change seeded Creek, Cove and Pirate's Leap content. At merge readiness they need the Creek and Treasure Rush browser specs. The specs read the served variants by prompt and pin no answer, per LAI 01. Re-running the seed commands does **not** update existing puzzles: `seed_puzzle` is create-only (ADR-047). For owner QA, use a fresh local database (recreate, then setup, seed and publish), or publish the new bodies in Django Admin. Refreshing unedited seed content in existing environments is an owner decision.
- **#234** depends on FP-P0-D (owner) and touches the world view #208 also touches; merge #208
  first.
- **#119** depends on owner and legal items, not on code.
