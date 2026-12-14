# OD-26: Finn technical specification (docs only)

- **Status:** Development Complete (agent), draft for owner review. Owner QA and the creative
  design are the owner's.
- **Branch / worktree:** `docs/OD-26-finn-technical-spec`, `../lai-13-finn-spec`
- **Baseline:** `origin/main` `0fc9950b`; brought up to `main` `6ad10413` on 2026-12-14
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
- (Resolved.) D21 named `npc-harbor-master` as the test model for its Quaternius profile, and
  #419 (OD-22) removed that file. D21 on `main` (#411) now says the Quaternius profile is not to be
  defined until a CC0-verified rig exists, and the spec follows it.

## Checks

- `make docs-check`: passed. `npm run adr:check`: passed. Relative links resolve.
- No code changed, so no tests apply.

## 2026-12-14 update (LAI-16 review of `5f317a31`; manager)

- `main` `6ad10413` merged normally (`87766a10`), with no conflicts.
- A note at the top says Finn's creative design is approved by the owner (OD-26), not by this
  document.
- The NPC Manager model is `npcs.NpcCharacter`, the profile of one canonical
  `catalog.NpcDefinition`. This is fixed in "Role options" and "Data Models".
- Stale since #411 (`810d3ba0`) and #419 (`0dcc4d5b`) merged: D21 is linked as merged and as
  policy (Canonical sources, Dependencies); the note on profiles follows D21's Mixamo-first rule,
  with no Quaternius profile; `characterImports.test.ts` is on `main` and uses the original rigged
  test character.
- Checks: `check_engineering_docs.py`, `adr:check` and Prettier.
