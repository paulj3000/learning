# NGE: integrated Owner QA readiness report (manager, 2026-12-17)

Status: **Ready for integrated Owner QA**. This is not Owner QA Complete or Production Ready.
Nothing has been merged to `main` or deployed. Owner QA stays pinned to `f0b9f4a5`.

Directive: owner continuation directive, 2026-12-17, under NGE-00 (Trello NPrs5uVP). The contracts,
plan and acceptance criteria are in PR #532, `docs/engineering/integration/next-generation-engines.md`:
section 11 (ownership, branch rules, wiring), section 12 (acceptance) and section 12.6 (consolidated run).

## 1. What is ready

Integration branch `integration/nge-phase3` at tip **`da9a5a19`**, built from `main` `5f871cec`.
`main` is an ancestor; the diff is 109 files, +15,799 and -115.

GitHub CI on `da9a5a19`, through the CI-only draft PR #549 (do not merge), passed all three jobs:
- Typecheck, lint, unit test, build;
- Python, Django, PostgreSQL;
- End-to-end tests.

| Engine | Owner | PR | Reviewed head | Stage |
|---|---|---|---|---|
| Adaptive Learning Engine (ALE) | LAI-09 | #531 | `067a52a1` | Code review complete; integrated |
| World State and Checkpoint Engine (WSE) | LAI-10 | #538 | `fab7ad55` | Code review complete; integrated |
| Educational Mechanics Library (EML) | LAI-11 | #530 | `205213b6` | Code review complete; integrated |
| Dynamic Adventure Director (DAD) | LAI-12 | #533 | `85ef2d72` | Code review complete; integrated |

All four engines sit behind flags that are off by default: `LAI_ALE_ENABLED`, `LAI_WSE_ENABLED`,
`LAI_EML_ENABLED` and `LAI_DAD_ENABLED`. With every flag off (M0), behaviour matches `main`.

PRs merged into the integration branch, each one independently reviewed and mutation-checked by
LAI-14:

| Phase | PRs | What |
|---|---|---|
| Phase 3 wiring | #540 | W-1, break cycle C1 (N6) |
| | #539 | W-2 and W-3: DAD on the real WSE and ALE |
| | #541 | W-6: DAD child route; security review |
| | #542 | DAD's AI gate uses `ale.adaptive_enabled` |
| Phase 4 Treasure Cove | #543 to #548 | Includes `wse.v0` `region_state` (#546) |
| Fixes | #550 to #553 | CI formatting, xdist id stability, three flag- and order-dependent tests |

G19 (Start Over eligibility) is already on `main` through #537.

## 2. Test evidence

The counts below are the agents' own runs plus GitHub CI. Playwright beyond the CI end-to-end
job, browser and WebGL checks, and live AWS were not run.

LAI-14's consolidated run on `bf56db4d` covered ten Django apps plus core unique routes in each
mode, every mode on its own database:

| Mode | Settings | Passed | Failed | Skipped |
|---|---|---|---|---|
| M0 | All flags off | 6,477 | 1 (F1) | 4 |
| M1 | All four on, fake AI | 6,475 | 3 (F1, F2, F3) | 4 |
| M2 | Adaptive off | 6,371 | 107 | 4 |
| M3 | AI provider disabled | 6,112 | 366 | 4 |

- **Client:** 2,998 Vitest tests passed and `tsc` is clean.
- **F1, F2 and F3:** test-only (order and flag-default dependence) and fixed in #552 and #553.
  Each passes in M0, M1 and a real `pytest -n 2`.
- **M2 and M3 failures:** each was classified by where it was raised. They are tests that assert
  the default configuration, or the correct refusal of AI work with AI disabled. No product defect
  was found. Gameplay and the dedicated M2 and M3 acceptance tests pass.
- **After `bf56db4d`:** the only changes were to tests and formatting. GitHub CI on `da9a5a19` is
  the full-suite check.
- **Security:** isolation sweep, child-session allowlist and drift, unique routes, and cross-family
  404 on every NGE route all passed.

## 3. Step-by-step Owner QA checklist

Run this on a **QA build of `integration/nge-phase3` at `da9a5a19`** with its own QA database.
Never use the Owner QA baseline checkout or its database.

### Setup

1. Check out `integration/nge-phase3` at `da9a5a19` in a separate worktree or QA environment, and
   record the SHA you actually check out.
2. Use a fresh QA database: run the migrations and load the standard content seed. No new migration
   is introduced.
3. Create one parent with two children: a Pathfinder and a sibling. Create a second parent with one
   child, for the isolation check.
4. Optional: to show puzzles in steps 7 and 8, publish Pip's stage puzzles for Treasure Cove in
   Django Admin on the QA database. They are DRAFT today. Without them, Treasure Cove offers
   chests only, which is enough to pass.

### Pass A: every NGE flag off (M0)

5. Play Treasure Cove from Home and from a signpost: start, open a chest, leave, return.
   **Expected:** exactly as on your baseline, with no new prompts, routes or behaviour.
6. With the flags still off, request the DAD route `children/<id>/dad/next/` under the API prefix.
   **Expected:** 404.

### Pass B: all four flags on (M1)

Set `LAI_ALE_ENABLED`, `LAI_WSE_ENABLED`, `LAI_EML_ENABLED` and `LAI_DAD_ENABLED` to true and
restart Django. Use the fake AI provider.

7. **Start.** From Home or a Cove signpost, start an adventure. **Expected:** it starts.
8. **Continue.** Leave part-way through and come back. **Expected:** Continue is offered and resumes
   at the same step.
9. **Checkpoint.** Reach a second Cove checkpoint, leave and return. **Expected:** the child is at
   that checkpoint, not at the entry.
10. **Start Over.** Choose Start Over. **Expected:**
    - a fresh attempt;
    - opened chests, items, quests and stars are kept;
    - when the child may not start a new run, Start Over is not shown and the server refuses it
      (G19).
11. **Play Again.** Finish an adventure, then choose Play Again. **Expected:** a new attempt, with
    earlier completions and rewards kept.
12. **World changes.** **Expected:** opened chests and solved puzzles stay solved after leaving,
    after Start Over and after Play Again.
13. **Challenge selection.** **Expected:** the suggested next adventure and its challenge suit the
    child's band and skills.
14. **Mechanic.** Play a chest challenge, and a puzzle if published. **Expected:**
    - it plays as today;
    - the jump route and the panel route count the same;
    - there is no timer.
15. **Learning evidence.** Open the parent learning profile. **Expected:** the practised skills
    moved once per answer, and there are no transcripts.
16. **Next challenge.** After finishing, check the next suggestion. **Expected:** the child can
    start it; it is never locked and never from another band.
17. **Cross-session and device.** Sign out and in, then open it on another device or through the
    child sign-in. **Expected:** the same progress.

### Pass C: parental controls and failure modes

18. **Adaptive off (M2).** Turn adaptive play off for the Pathfinder only. **Expected:**
    - suggestions and chest questions follow the fixed order;
    - evidence is still kept;
    - the sibling is unaffected.
19. **AI unavailable (M3).** Set `LAI_AI_PROVIDER=disabled` and restart. **Expected:**
    - nothing breaks;
    - authored text appears;
    - selection is deterministic.
20. **Isolation (S).** Signed in as the second parent, try the first family's child links and the
    `dad/next` URL. **Expected:** not found, everywhere.

Record each step as pass or fail with the SHA. Report defects to LAI-13, which is reserved for
Owner QA defects.

## 4. Recommended integration and merge sequence (for owner approval)

Nothing below is authorized. Each step needs your explicit approval.

1. **Owner QA** on `integration/nge-phase3` at `da9a5a19`, using section 3. Defects are fixed on
   the integration branch through reviewed PRs, and CI is re-run through #549.
2. **Merge #532** (contracts and ADR documentation) into `main`. It is docs-only and is marked "DO
   NOT MERGE" today, so lift that label first. The `wse.v0` ledger, ownership rules and acceptance
   criteria then become the record.
3. **Merge the integration branch into `main` as one unit**, by re-titling #549, with a merge commit
   and only after a fresh green CI run. This is recommended over merging #530, #531, #533 and #538
   one at a time. The four were integration-tested together, and the Phase 3 and 4 wiring and fixes
   exist only on the integration branch. The flags stay off, so production behaviour does not
   change (M0 is identical to `main`).
4. Close #530, #531, #533 and #538 as "merged through the integration branch", and record their
   merge SHAs on the Trello epics.
5. Enabling any NGE flag in any deployed environment is a separate owner decision. It is not part
   of this sequence.

## 5. Deferred or owner items (not blocking Owner QA)

- **G1 client wiring** (scene host reads the WSE checkpoint), deferred by trigger (W8). No 3D scene
  runs under an entry grant today. The epic that first adds one notifies LAI-10. See #532 section
  11.3 W-5.
- **Five new EML graders** (memory, spelling, colour recognition, letter recognition, graded
  obstacle courses): approved by the owner and deferred until after integrated Owner QA.
- **Locked-objective option (b):** ALE could recommend an offered but locked objective. Kept as
  (a), no recommendation past a prerequisite. Changing it is later scope for the owner.
- **Pip's stage puzzles** are DRAFT content. Publishing them is your decision or LAI-13's.
- **Not run without your authorization:** browser and WebGL checks, Playwright beyond the CI
  end-to-end job, live AWS, and deployment.

## 6. Agents

- **Active:** none. All engine work is delivered and each agent is on temporary standby.
- **On demand:** LAI-14 (reviews and integration) and LAI-13 (Owner QA defects).
- **Standby:**
  - LAI-09, LAI-10, LAI-11 and LAI-12, until Owner QA defects come in.
  - LAI-15 and LAI-16, not started.

Remaining development effort: about 0 to 6 agent-hours, depending on Owner QA findings.
