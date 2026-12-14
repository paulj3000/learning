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
| 7 | `main` (adds #451, #452, #342, #453, #454, #455; #398, #433, #405, #431; #388, #399; #386, #410, #432) | `93867f03` | `13503d70` (rebuild: tree is `main` plus this record; see below) |
| 8 | `main` (adds #456, #457) | `8be15548` | `7334b713` (normal merge, no conflicts) |
| 9 | `main` (adds #400, #435, #438, #456, #457, #458, #460) | `84a3486b` | `5b2248cc` (recompose: tree is `main` plus this record; a plain merge conflicted in portals.md only through #435's older RC merge `f2722234`) |
| 10 | `main` (adds #461, #462, #463, #464, #466, #459, #449 K6, #450 N1, #465, #369, #408) | `4fa1fcf0` | `35870281` (normal merge, no conflicts) |
| 11 | `main` (adds #467 to #475 and #306) | `eec07fbd` | `c64cac47` (normal merge, no conflicts) |
| 12 | `main` (adds #476 and #315; the last PR in the order) | `6ad10413` | `a3aff9e0` (normal merge, no conflicts) |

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

**Step 7 rebuild (2026-12-13).** The owner merged every RC PR except #435 and #400, which now
conflict with `main` and are held while their authors resolve them. `13503d70` is a merge with
`main` `93867f03` as second parent whose tree is exactly `main` plus this record (built with
`git commit-tree`, no force-push), so #435 `e7f7f2b9` and #400 `7ba736b7` are out of the RC.
`git diff origin/main 13503d70` touches only this file.

After step 12 the RC is `main` `6ad10413` with no PR on top. Every PR in the directive's order is on `main`: every PR it carried is on `main`. Held PRs go in as they clear (new head
approved, CI green):

| PR | Was in the RC at | Now |
|---|---|---|
| #388, #398, #405, #433, #431, #432, #386, #410 | `4731d969` to `d0e42fc0` | on `main` |
| #399 GE-PHYS follow-up | never | on `main` |
| #435 NAV-ENGINE-PRELOAD-01 | `f2722234` | on `main` |
| #400 LAI-14-XRV-01 grove chest gap | `acb7b5c4` | back in at `4d694826` (LAI-16 APPROVE at head; CI green, run 49172184221): RC commit `cee6e4c4`; on `main` since step 9 |

**#400 re-added.** A plain merge of `4d694826` conflicted only because the step 7 rebuild had
removed #400's older head from the RC. #400 merges cleanly into `main` `8be15548`, so `cee6e4c4`
(parents: the RC, `main` `8be15548`, #400 `4d694826`) takes the tree of
`git merge-tree --write-tree origin/main 4d694826` plus this record. No hand edits.

The earlier portals.md docs conflict (#431 and #435) now falls to #435's author, since #431 is on
`main`.

## Excluded, with reasons

| Group | PR @ head | Reason |
|---|---|---|
| Cross-realm | #384 | Parked (D-GE-4) |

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
| CI, all three jobs (step 7 rebuild: `main` `93867f03` plus this record) | GitHub, #440, run 49170657000 | `9acd51a0` | success. react 703 files, 8019 passed, 2 expected fail; game 87 files, 1129 passed; Python 12045 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| After #400 `4d694826`: pytest Treasure Cove boulder upgrade, layout upgrade and layout tests; react `src/test/crossRealm`; `content:check`, `golden:check` | LAI-15 workstation | `cee6e4c4` | 60 passed; 4 files, 100 passed; both checks up to date |
| CI, all three jobs (`main` `8be15548` plus #400) | GitHub, #440, run 49174368642 | `3428218e` | success. react 703 files, 8019 passed, 2 expected fail; game 87 files, 1129 passed; Python 12198 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| CI, all three jobs (step 9: `main` `84a3486b` plus this record) | GitHub, #440, run 49180730956 | `08051c59` | success. react 706 files, 8046 passed, 2 expected fail; game 89 files, 1145 passed; Python 12329 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| CI, all three jobs (step 10: `main` `4fa1fcf0` plus this record) | GitHub, #440, run 49183793272 | `7a7b9fe2` | success. react 708 files, 8074 passed, 0 expected fail (K6 flipped the two pins); game 90 files, 1159 passed; Python 12379 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| CI, all three jobs (step 11: `main` `eec07fbd` plus this record) | GitHub, #440, run 49271366245 | `ebccf812` | success. react 709 files, 8100 passed, 0 expected fail; game 92 files, 1181 passed; Python 12455 passed, 65 skipped; end-to-end 7 passed, 11 skipped |
| **CI, all three jobs (step 12, final: `main` `6ad10413` plus this record, every PR in the order on `main`)** | GitHub, #440, run 49273516745 | `970ec110` | **success. react 709 files, 8100 passed, 0 expected fail, 0 failed; game 93 files, 1197 passed, 0 failed; Python 12457 passed, 65 skipped, 0 failed; end-to-end 7 passed, 11 skipped, 0 failed** |
