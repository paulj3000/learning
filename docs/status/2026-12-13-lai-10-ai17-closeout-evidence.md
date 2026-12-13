## LAI-10: AI-17 close-out evidence (2026-12-13)

**Status:** Development Complete (docs only), awaiting LAI-09's review. LAI-10, branch
`docs/LAI-10-ai17-closeout-evidence`, from `main` `84a3486b`. This is the manager's request, so
the owner can close AI-17 on 12-18. LAI-09, AI-17's owner, agreed the split: #463 (AI-FU-1 in
`AI_COST_CONTROLS`) is theirs, and this PR is LAI-10's. Not owner accepted.

- **`docs/engineering/ai-pilot-safety-readiness.md`:**
  - Section 3: the AI-17 rows are now marked merged, with their SHAs.
  - Section 6, "AI-17 close-out": the merges the owner was asked to authorize are done. In their
    place are the merged SHAs for the 8 PRs, the test counts re-run by path, and the remaining
    owner steps only. Those steps are confirming the deployed alarms, the AI-FU-1 overlaps
    (pointing to #463), AI-FU-2 SSM settings, the response cache staying off, and acceptance.
- **`docs/engineering/ai-06-07-design-test-plan.md` §4.1:** the AI-FU-1 row is set from LAI-09's
  answer.
- **`docs/engineering/ai-engine-completion-evidence.md`:** the AI-17 close-out row points to
  section 6.
- **Tests (by path, `main` `84a3486b`):**
  - The AI-17 Django tests gave 176 passed.
  - `tests/lambda` gave 229 passed.
  - The CDK test was not run here; it passed in #424's CI.
- **Alarms:** LAI-09's status file of 2026-12-12 ("not deployed") is superseded by the owner's
  later release report of 2026-12-13 (OD-28), which no agent has verified. Owner step 1 asks the
  owner to confirm (manager, 2026-12-13). LAI-09 is asked to add a pointer to OD-28 in their file
  in a later PR, not on an approved head.
- **Flagged, not edited:** `docs/ai/AI_RUNTIME_AUDIT.md` G3, which belongs to LAI 05.
- **Checks:** `make docs-check`. No AWS call.
