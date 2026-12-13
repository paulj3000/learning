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
| 1 | #388 GE-PHYS-01 | `3434a796` | LAI-14 at `559960a3`; only `main` merges since | `4731d969` |
| 2 | #381 ASSET-BUDGET-01 | `473e9e40` | LAI-16 APPROVE at head | `0debc796` |
| 3 | #403 ASSET-EVICT-01 | `d3532e98` | LAI-16 APPROVE at head | `c0b6533a` |
| 4 | #443 ASSET-TEST-01 | `50e83de0` | LAI-16 APPROVE at head | `e6f84dd1` |
| 5 | #396 north-pole collision | `b22bd156` | LAI-13 at `7c04375f`; only `main` merges since | `37972a59` |
| 6 | #383 firepeak registry | `dac1eb0d` | LAI-13 at `2e7a94cd`; only `main` merges since | `78a7588a` |
| 7 | #314 NAV-02b castle reach | `19d6f66f` | LAI-14 APPROVE at head (PR review, 2026-12-13) | `6db0ae9a` |
| 8 | #398 NAV-ENGINE-02d objective ids | `99b57386` | LAI-11 APPROVE at head (comment 7675590391) | `b681285c` |
| 9 | #405 NAV-ENGINE-04a typed portals | `ccba234f` | LAI-11 APPROVE at head (comment 7675590051) | `9abe7295` |

## Excluded, with reasons

| Group | PR @ head | Reason |
|---|---|---|
| Nav | #313 @ `abcc87b2` | Re-review needed: three non-merge commits (`86fefabb`, `540eac8b`, `bbc6c9d8`) after LAI-12's review at `8d14a062`. LAI-14 is reviewing it |
| Nav | #323 @ `132c4c46` | Re-review needed: it carries #313's three commits after the review at `6fa64c24`. LAI-14 is reviewing it |
| Nav | #325 @ `0f108eac`, #328 @ `9e83607d` | No peer review found. Both stack on #323 |
| Nav | #318 @ `34078537` | Re-review needed: non-merge commit `78547eaf` after the review at `10853474`. LAI-14 is reviewing it |
| Nav | #326 @ `3c60f74e`, #327 @ `c50b0ff8` | No peer review found. Both stack on #318 |
| Nav | #376, #397, #378 | CI green. LAI-14 is reviewing them |
| Game | #399 @ `1732d93b` | Re-review needed: docs-only non-merge commit `e0bc435e` after LAI-14's review at `ccdeca1a` |
| Game | #369, #306, #315, #408 | CI green. No peer review yet (requested 10:27Z) |
| Cross-realm | #400, #386 | CI green. No peer review found |
| Cross-realm | #384 | Left out as instructed: waiting on LAI-14's D-GE-4 ruling (LAI-14 proposes parking it) |
| Asset | #414 @ `903ff945` | Approved at head, but on `main` `0dcc4d5b` it fails 3 tests in `test_release_evidence.py`. Since #417, 12 assets are flagged and the test pins 2. LAI-13's flagged-count fix isn't on the branch yet |
| Asset | #444 @ `be9aa1c5` | Approved at head. Stacks on #414, so it's left out with it |
| Asset | #411 @ `25c18be1` | LAI-11 requested changes at `ed1ff170`. Only `main` merges since; no re-review |
| Asset / realm | #415 @ `5fe81ffa` | No peer review found. It pairs with #411 |
| Realm | #401 @ `8a70163a`, #404 @ `80003c9e` | No peer review found |
| AI | #441 @ `f79d198f` | LAI-10 approved at head, but the CI build job fails (stray `react/node_modules` symlink) |
| AI | #354, #365, #392, #406, #418 | CI green. No peer review found |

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
