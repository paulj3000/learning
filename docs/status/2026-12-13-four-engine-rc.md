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
| 5 | `main` (adds #401, #448, #447 and the 11 nav PRs: #313, #323, #325, #328, #318, #326, #327, #314, #376, #397, #378) | `fae774bd` | `57285573` (normal merge, no conflicts) |
| 6 | `main` (adds #354, #365, #392, #406, #418) | `385b576c` | `6c0dcd2e` (normal merge, no conflicts) |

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

The RC is `main` `385b576c` plus the PRs below. Earlier rows are on `main` through the owner's
merges (steps 1 to 6). The five AI PRs were merged into the RC at their approved heads
(`59457c25` to `055ea026`) and are now on `main` as well.

| # | PR | Head merged | Review covering it | RC merge commit |
|---|---|---|---|---|
| 1 | #388 GE-PHYS-01 | `3434a796` | LAI-14 at `559960a3`; only clean `main` merges since. LAI-12's fresh review pending | `4731d969` |
| 2 | #398 NAV-ENGINE-02d objective ids | `e13d4f8e` | LAI-11 APPROVE at head | `1823dfe3` |
| 3 | #405 NAV-ENGINE-04a typed portals | `acec6b87` | LAI-11 APPROVE at head | `7955ee99` |
| 4 | #433 NAV-ENGINE-DEST-01 | `0e1f4ae4` | LAI-11 APPROVE at head | `5497f503` |
| 5 | #400 LAI-14-XRV-01 grove chest gap | `7ba736b7` | LAI-16 APPROVE at head | `acb7b5c4` |
| 6 | #431 NAV-ENGINE-04b arrival | `0e4e83fa` | LAI-11 APPROVE at head | `c5f31a91` |
| 7 | #435 NAV-ENGINE-PRELOAD-01 | `e7f7f2b9` | LAI-11 APPROVE at head | `f2722234` (docs conflict, see below) |
| 8 | #432 LAI-14-XRV-02 validation matrix | `816b2ef3` | LAI-16 APPROVE at head | `407be924` |
| 9 | #386 LAI-14 Owner QA engine steps | `4c5ff659` | LAI-16 APPROVE at head | `6cc1692d` |
| 10 | #410 OD-4 duplicated hosting inventory | `1814d09d` | LAI-16 APPROVE at head | `d0e42fc0` |

**Conflict in #435.** `docs/engineering/navigation/portals.md`: #431 and #435 each add a section
at the same place. Both are kept, Arrival (04b) first, then Transition preload. Docs only. Whichever
of the two merges to `main` second needs the same resolution.

**#405 and the Bolt's Workshop portal row.** #405's head `acec6b87` now carries the pinned row,
so the RC-only commit `e3b746d8` is the same line and merged without a conflict.

None of these touch migrations. `content:check` (13 files) and `golden:check` (8 files) pass.

## Excluded, with reasons

| Group | PR @ head | Reason |
|---|---|---|
| Game | #399 @ `1903dd89` | LAI-12 requested changes at `1732d93b`; new head not yet reviewed |
| Game | #369 @ `4ced0e9e`, #306 @ `2747b4eb`, #315 @ `77084e9c`, #408 @ `1b641974` | LAI-14 reviewing; no approval yet |
| Cross-realm | #384 | Parked (D-GE-4) |
| Not in the order | #438 | LAI-15's NAV-ENGINE-03b/c; no reviewer assigned |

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
| CI, all three jobs | GitHub, #440, run 49140712046 | `c99c8f78` | success. react 699 files, 7936 passed, 2 expected fail; game 83 files, 1039 passed; Python 11704 passed, 65 skipped; end-to-end success |
| After `main` `fae774bd` (step 5): react `island-map/three`, `crossRealm`, `portal`, `quests`; game `navigation`, `physics`, `sdk`; both tsc; `content:check`, `golden:check` | LAI-15 workstation | `57285573` | react 274 files, 3331 passed, 2 expected fail; game 16 files, 173 passed; tsc exit 0; both checks up to date |
| A pytest call with an empty file list started the whole Django suite on the workstation by mistake. I stopped it and recorded no result from it | same | local | stopped, not counted |
| After #433 and #400: pytest Treasure Cove upgrade and layout tests; react `crossRealm`, `runtime`, `portal`; tsc | same | `acb7b5c4` | 60 passed; react 142 files, 1756 passed, 2 expected fail; tsc exit 0 |
| CI, all three jobs | GitHub, #440, run 49143088160 | `55c43775` | success. react 700 files, 7940 passed, 2 expected fail; game 83 files, 1039 passed; Python 11715 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| After rows 3 and 6 to 10 and the AI PRs: pytest changed AI test files; react changed tests, `crossRealm`, `runtime`, `portal`; game `navigation`, `contracts`; both tsc | LAI-15 workstation | `055ea026` | pytest 128 passed; react 145 files, 1840 passed, 2 expected fail; game 10 files, 215 passed; tsc exit 0 |
| CI, all three jobs | GitHub, #440, run 49146790967 | `43576107` | success. react 703 files, 8024 passed, 2 expected fail; game 85 files, 1089 passed; Python 11809 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
