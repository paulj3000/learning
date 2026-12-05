## LAI-17: WSL integration review of the first six orchestrator jobs (2026-12-05)

**Status: Review complete. Three tickets reached Development Complete with green CI and their agents were released; three are blocked or need rework.**

- Branch `feature/lai-17-integration-manager`, worktree `lai-17-integration-manager`, baseline
  `21569647`.
- **Verification:** every job's work is on its own branch and draft PR. Full CI (pytest on
  PostgreSQL 18, Vitest, typecheck, lint, build, end-to-end) is green on all seven PRs. LAI-17
  fixed three defects that CI found in agent code:
  - a ruff format error (LAI-09);
  - two E501 lines (LAI-14);
  - an on-commit capture bug in the new LAI-15 test.

  A second LAI-09 fix reads the response key `turn.spokenText`.
- **Development Complete, agent auto-released:**
  - LAI-CORE-T67 (#265, `bafcb5e2`): owner live items remain.
  - SC-JMP-20 (#267, `4a41f3b1`): owner device QA remains.
  - LAI-AQS-025/026/027 (#269, `e2781a8f`).
- **Blocked:** LAI-JMP-01d (#266). The card's allowed paths are wrong, and the owner must decide
  whether a child session may write the camera view.
- **Rework Required:**
  - LAI-ENV-02a (#268, the audit command verified): continuation LAI-ENV-02b in Backlog for the
    runbook and status file.
  - LAI-CORE-T79 (#270, audit only): continuation LAI-CORE-T79a in Backlog for the Space/Enter
    keyboard fix.
- **Still held in the orchestrator:** LAI-11, LAI-14 (interrupted) and LAI-16. Release needs the
  service stopped while no worker is running (owner authorization of 2026-12-05).
- **Security:** the tracked `.claude/settings.json` held a test-account credential in two allow
  rules (the repository is public). Removed in `5355d4e1` (#271); the owner is rotating the password.
- **Not done locally:** tests did not run on the WSL host, because Docker socket access for this
  session is still pending. CI is the evidence.
- Proposal: [wsl-integration-review-service-proposal.md](../engineering/wsl-integration-review-service-proposal.md),
  not approved and not installed.
