## LAI-17: WSL integration review of the first six orchestrator jobs (2026-12-05)

**Status: Review complete; nothing verified by tests; agents released by owner authorization once the service stop is done (see below).**

- Branch `feature/lai-17-integration-manager`, worktree `lai-17-integration-manager`, baseline
  `21569647`.
- **The six jobs reviewed:**
  - LAI-09 (LAI-CORE-T67, AI-FU-1): partial (docs plus a rehearsal test), unverified.
  - LAI-11 (LAI-JMP-01d): blocked; the card's allowed paths are wrong and an owner authorization
    decision is needed.
  - LAI-12 (SC-JMP-20): already satisfied on main; needs a re-run on current main.
  - LAI-14 (LAI-ENV-02a): interrupted, partial (the audit command and tests); the runbook and
    status file are missing.
  - LAI-15 (LAI-AQS-025/026/027): already satisfied on main; one new test, unverified.
  - LAI-16 (LAI-CORE-T79, AP-10): audit done; the keyboard fix is outstanding.
- **Preserved work:** each job's work is committed on its own local branch, all based on
  `21569647`:
  - `feature/LAI-CORE-T67-ai-fu-1-runbook-items` `20e66f3f`
  - `feature/LAI-JMP-01d-camera-sync-reconcile` `bcaa9ba5`
  - `feature/SC-JMP-20-movement-reconcile` `4a41f3b1`
  - `feature/LAI-ENV-02a-image-licence-audit` `b6701402`
  - `feature/LAI-AQS-025-026-027-reconcile` `e16fb1da`
  - `feature/LAI-CORE-T79-ap10-audit` `767fbadf`

  The agent worktrees are back on their feature branches and clean.
- **Tests:** none run. The WSL host has no venv, PostgreSQL, Docker or node_modules; the owner is
  installing PostgreSQL 18/Docker. Nothing is pushed: there are no GitHub write credentials yet.
- **Security:** the tracked `.claude/settings.json` held a test-account credential in two allow
  rules (the repository is public). Removed in `5355d4e1`; the owner is rotating the password.
- Proposal: [wsl-integration-review-service-proposal.md](../engineering/wsl-integration-review-service-proposal.md),
  not approved and not installed.
