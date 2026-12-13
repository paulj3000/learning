# Four-engine release candidate: composition record

- Branch `integration/four-engine-rc`, owned by LAI-15 (Engine Completion Directive, Wave 3,
  2026-12-13). Worktree `learning-worktrees/lai15-rc-int`.
- **Never merged.** The draft PR "DO NOT MERGE — four-engine RC" exists so GitHub CI runs the full
  gates in the cloud. Merging it needs separate owner authorization; each PR still merges on its own.
- Test plan: #409 (`docs/status/2026-12-12-lai-15-rc-test-plan.md`).

## Base

| Step | Ref | SHA | RC commit |
|---|---|---|---|
| 0 | `main` | `66d91987` | `34a59108` (this record) |
| 1 | `main` (15 owner-merged AI and asset PRs) | `0dcc4d5b` | `0d4aa146` (normal merge) |
| 2 | `main` (adds #446 and #415) | `ddc0bb5e` | `a0935607` (normal merge) |
| 3 | `main` (adds #411) | `810d3ba0` | `ac46b139` (normal merge) |
| 4 | `main` (owner merged #414, #444, #381, #403, #443, #396, #445, #383, #404, #436) | `271da50d` | `9a1f0a58` (normal merge, no conflicts) |

## Eligibility rule

A PR goes in only if all three of its CI jobs are green and a peer review covers its current
head (manager, 2026-12-13). An earlier review still counts only if every commit after the
reviewed head is a merge of `main` whose remerge-diff is empty, or touches only regenerated files.
Each merge is checked with `git show --remerge-diff <merge> --stat`, and its second parent must
be on `main`. A non-merge commit, or a hand edit inside a merge, after the review means the PR is
left out as "re-review needed".

Check run 2026-12-13 for the PRs whose review predates their head:

| PR | Reviewed | Merges after the review (second parent on `main`) | Remerge-diff | Non-merge commits | Verdict |
|---|---|---|---|---|---|
| #388 | `559960a3` | `63b67b9c` (`66d91987`), `3434a796` (`0c1bc0f6`) | empty | none | counts |
| #396 | `7c04375f` | `7ddc6cfd` (`c21b82ce`), `6f73f9cd` (`59c022bd`), `b22bd156` (`66d91987`) | empty | none | counts |
| #383 | `2e7a94cd` | `71267d9e` (`c21b82ce`), `37ed76f3` (`59c022bd`), `dac1eb0d` (`66d91987`) | empty | none | counts |

#381, #403 and #443 were reviewed at their exact heads.

## PRs merged in (manager's dependency order)

None conflicted. None touched Django migrations, the content export, the goldens or the admin
preview, so nothing was regenerated. (Duplicate migration numbers in `catalog`, `education`,
`game_sessions`, `regions` and `users` were already on `main`; this branch doesn't touch them.)

| # | PR | Head merged | Review covering it | RC merge commit |
|---|---|---|---|---|
| 1 | #388 GE-PHYS-01 | `3434a796` | LAI-14 at `559960a3`; only clean `main` merges since | `4731d969` |
| 2 | #381 ASSET-BUDGET-01 | `473e9e40`, then `a15c4b04` | LAI-16 APPROVE at each head | `0debc796`, `5189bfb0` |
| 3 | #403 ASSET-EVICT-01 | `d3532e98`, then `2b0d697e` | LAI-16 APPROVE at each head | `c0b6533a`, `bfaf74d7` |
| 4 | #443 ASSET-TEST-01 | `50e83de0`, then `f9e88ab1` | LAI-16 APPROVE at each head | `e6f84dd1`, `556b2cba` |
| 5 | #396 north-pole collision | `b22bd156`, then `1a2125a6` | LAI-13 at `7c04375f`; LAI-11 APPROVE at `1a2125a6` | `37972a59`, `9c7d983d` |
| 6 | #383 firepeak registry | `dac1eb0d`, then `0be383b8` | LAI-13 at `2e7a94cd`; LAI-11 APPROVE at `0be383b8` | `78a7588a`, `655e111f` |
| 7 | #314 NAV-02b castle reach | `19d6f66f` | LAI-14 APPROVE at head | `6db0ae9a` |
| 8 | #398 NAV-ENGINE-02d objective ids | `99b57386`, then `e13d4f8e` (clean `main` merge) | LAI-11 APPROVE at `99b57386` | `b681285c`, `1823dfe3` |
| 9 | #405 NAV-ENGINE-04a typed portals | `ccba234f`, then `fbb50991` (clean `main` merge) | LAI-11 APPROVE at `ccba234f` | `9abe7295`, `c691feca` |
| 10 | #313 NAV-16g unsaved work | `5dbf7845` | LAI-14 APPROVE at head | `6718651e` |
| 11 | #323 NAV-16h history guard | `1edeb088` | LAI-14 APPROVE at head | `89ee9813` |
| 12 | #325 writing room | `382eb420` | LAI-14 APPROVE at head | `05ae132e` |
| 13 | #328 keep fullscreen | `2bf4c074` | LAI-14 APPROVE at head | `961931a2` |
| 14 | #376 destinations v1 negative tests | `3ff2aff2` | LAI-14 APPROVE at head | `9ec51fd0` |
| 15 | #397 harbor 3D paths | `1958e5a1` | LAI-14 APPROVE at head | `32bf5daa` |
| 16 | #378 NAV-ENGINE-03 objective guidance | `4ac83b7b` | LAI-14 APPROVE at head | `1884aa42` |
| 17 | #318 Bolt's Workshop gate | `a990777b` | LAI-14 APPROVE at head | `fb283304` |
| 18 | #326 Place unlock | `c3cea649` | LAI-14 APPROVE at head | `38908c0d` |
| 19 | #327 Bolt's Workshop 3D | `0daf7e27` | LAI-14 APPROVE at head | `5e38e16c` |
| 20 | #414 ASSET-LIC-05 | `86882067` | LAI-16 APPROVE at head (includes the flagged-12 fix) | `3d508454` |
| 21 | #444 ASSET-LIC-12 | `79ea8a41` | LAI-16 APPROVE at head | `a8236606` |
| 22 | #404 coconut regression | `fad9fbb9` | LAI-11 APPROVE at head | `958a7e7d` |
| 23 | #401 ASSET-COLLISION-01 | `9da383c0` | LAI-16 APPROVE at head | `515b8562` |

Rows 2 to 6 and 20 to 22 are now also on `main` (owner merges up to `271da50d`). They stay
listed with the SHAs that went into the RC; from step 4 on, `main` carries them.

The guard stack (rows 10 to 13) is first in the manager's navigation order. It landed after
rows 7 to 9 only because those were already pushed when its approvals arrived; I didn't
force-push to reorder them. The two sets touch different code.

**RC-only resolution `e3b746d8`.** #405 pins every 3D portal with the legacy strings it replaces.
#327 adds a Bolt's Workshop scene whose `copy.altNav.to` is `locations/bolts-workshop`;
`portals.ts` already derives it as `place-page:bolts-workshop`. The only change is the pinned
row in `portalGate.test.ts`. Whichever of #405 and #327 merges second must carry the same line.

`#327`'s merge changes `content/exported/*` and `tests/golden/director-content.json` without
conflict. `content:check` (13 files) and `golden:check` (8 files) pass on the result, so nothing
was regenerated.

## Excluded, with reasons

| Group | PR @ head | Reason |
|---|---|---|
| Game | #399 @ `1732d93b` | Re-review needed: docs-only non-merge commit `e0bc435e` after LAI-14's review at `ccdeca1a` |
| Game | #369, #306, #315, #408 | CI green. No peer review yet |
| Cross-realm | #400, #386 | CI green. No peer review found |
| Cross-realm | #384 | Left out as instructed: waiting on LAI-14's D-GE-4 ruling |
| Asset | #411 | Merged to `main` by the owner (`810d3ba0`); it is in the RC through `main` |
| Realm | #415 | Merged to `main` by the owner (`ddc0bb5e`); it is in the RC through `main` |
| AI | #441 | Superseded: #446 is on `main` |
| AI | #354, #365, #392, #406, #418 | CI green. No peer review found |
| Not in the order | #438, #448 | Not in the manager's dependency order. (#445 and #436 are on `main`.) #448 would also need re-review: docs-only `b793ecbe` follows LAI-13's approval at `4721e239` |

## Results

Kept separate from each agent's own targeted results (Wave 4).

| Run | Where | Candidate SHA | Result |
|---|---|---|---|
| Targeted pytest: the RC's changed test files plus `apps/assets/tests` | LAI-15 workstation, `POSTGRES_DB=lai_lai15` | `78a7588a` | 1753 passed |
| Targeted pytest, first try with #414 and #444 included | same | local, not pushed | 3 failed, 387 passed (the #414 failures above) |
| `vitest run src/physics` (game) and game `tsc --noEmit` | same | `78a7588a` | 2 files, 14 passed; tsc exit 0 |
| `vitest run` react `game-engine/bridge`, `island-map/three/{assets,platforms,runtime}`, and `tsc -b` | same | `78a7588a` | 148 files, 1630 passed; tsc exit 0 |
| CI "Typecheck, lint, unit test, build" | GitHub, #440, run 49127874356 | `92211a5b` | success. React vitest 683 files, 7680 passed and 1 expected fail; game vitest 81 files, 1018 passed |
| CI "Python, Django, PostgreSQL" | same | `92211a5b` | success. 11456 passed, 65 skipped |
| CI "End-to-end tests" | same | `92211a5b` | success. 7 passed, 11 skipped |
| Targeted after #314, #398 and #405: game `src/navigation`, `src/sdk/location.test.ts`, `src/physics`; react `src/test/crossRealm`, `runtime/locations`, `storykeeper-castle`, `island-map`, `portalGate`, `navigationGraphValidation`, `objectiveSubjects`; both tsc | LAI-15 workstation | `9abe7295` | game 7 files, 72 passed; react 281 files, 3107 passed; tsc exit 0 both |
| CI, all three jobs | GitHub, #440, run 49132118191 | `c71d0ab6` | success. react 686 files, 7705 passed, 1 expected fail; game 82 files, 1027 passed; Python 11456 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| Targeted after rows 10 to 19: react changed tests, `crossRealm`, `portal`; pytest changed test files and `apps/regions`; tsc | LAI-15 workstation | `5e38e16c` | react 31 files, 522 passed, 2 expected fail; pytest 1126 passed; tsc exit 0 |
| First try at #411 `81535082` on `main` `ddc0bb5e` (local, not pushed; #411 then left out) | same | local | 1 failed (`test_firepeak_defect_its_seed_keeps_talk_so_a_talkless_model_blocks_the_release`), 2055 passed |
| Targeted after rows 20 to 22: pytest `apps/assets/tests`, `apps/npcs`; react `island-map/three`, `crossRealm`, `portal` (with `e3b746d8`); tsc | same | `958a7e7d` | pytest 2195 passed; react 266 files, 3229 passed, 2 expected fail; tsc exit 0. Before `e3b746d8`: 1 failed (`portalGate.test.ts`) |
| After `main` `810d3ba0`: pytest `apps/npcs`, `test_release_evidence.py`; `content:check`, `golden:check` | same | `ac46b139` | 556 passed; both checks up to date |
| CI at `4c609ef7` | GitHub, #440 | `4c609ef7` | did not run: #440 was in conflict with `main` `271da50d` after the owner's merges |
| After `main` `271da50d`: pytest `test_pip_pirate_quarantine.py`, `apps/npcs`; react `instancedAssetRelease`, `realmLeaveRevisit`; `content:check`, `golden:check` | LAI-15 workstation | `9a1f0a58` | 530 passed; 2 files, 30 passed; both checks up to date |
| CI, all three jobs | GitHub, #440, run 49138880472 | `7eb06f40` | success. react 699 files, 7936 passed, 2 expected fail; game 83 files, 1039 passed; Python 11694 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| After #401: pytest `test_default_collision_helper.py`, `apps/assets/tests`, North Pole region tests; `content:check`, `golden:check` | LAI-15 workstation | `515b8562` | 1684 passed; 267 passed; both checks up to date |
| CI, all three jobs | GitHub, #440 | head of this record | pending |
