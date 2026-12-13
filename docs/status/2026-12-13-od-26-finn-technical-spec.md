# OD-26: Finn technical specification (docs only)

- **Status:** Development Complete (agent), draft for owner review. Owner QA and the creative
  design are the owner's.
- **Branch / worktree:** `docs/OD-26-finn-technical-spec`, `../lai-13-finn-spec`
- **Baseline:** `origin/main` `0fc9950b`
- **Owner decision:** OD-26 (Finn is not a first-release requirement; technical specification due
  2026-12-18; the owner approves the creative design)

## What changed

- New `docs/FINN_TECHNICAL_SPECIFICATION.md` (Proposed), following the feature specification
  template and the D21 standard (#411).
- It covers: the owner's creative choices C1 to C7 with the technical consequence of each; three
  role options, recommending an NPC (no new code); skeleton, clips and state mapping per D21;
  budgets; OD-7 licensing (an original model preferred); dialogue, AI and voice rules;
  accessibility; work packages; tests; acceptance criteria.

## Found while writing

- Nothing in the repository or on Trello says who Finn is, so every creative point is left open
  for the owner.
- D21 (#411) names `npc-harbor-master` as the test model for its Quaternius profile, and #419
  (OD-22) removes that file. The specification notes it; #411 or the profile ticket needs another
  test model.

## Checks

- `make docs-check`: passed. `npm run adr:check`: passed. Relative links resolve.
- No code changed, so no tests apply.
