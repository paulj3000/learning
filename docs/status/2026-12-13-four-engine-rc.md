# Four-engine release candidate: composition record

- Branch `integration/four-engine-rc`, owned by LAI-15 (Engine Completion Directive, Wave 3,
  2026-12-13). Worktree `learning-worktrees/lai15-rc-int`.
- **Never merged.** The draft PR "DO NOT MERGE — four-engine RC" exists so GitHub CI runs the full
  gates in the cloud. Merging it needs separate owner authorization; each PR still merges on its own.
- Test plan: #409 (`docs/status/2026-12-12-lai-15-rc-test-plan.md`).

## Base

| Step | Ref | SHA |
|---|---|---|
| 0 | `main` | `66d91987` |

## PRs merged in (dependency order from the agent manager)

None yet. Each row will record the PR, its head SHA at merge, the merge commit, conflicts and how
they were resolved. Generated files (content export, goldens, admin preview) are regenerated with
their npm scripts, never hand-merged; Django migration numbering clashes are renumbered on this
branch only and reported to the PR's owner.

| # | PR | Head merged | RC merge commit | Conflicts / regenerated |
|---|---|---|---|---|

## Results

Kept separate from each agent's own targeted results (Wave 4).

| Run | Where | Candidate SHA | Result |
|---|---|---|---|
