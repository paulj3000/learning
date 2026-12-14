## LAI-10: ADR-082 accepted (OD-31) (2026-12-13)

**Status:** Development Complete (docs only), awaiting LAI-09's review. LAI-10, branch
`docs/LAI-10-adr-082-accepted`, from `main` `1c7ea2c0`.

- **What changed:** `docs/DECISIONS.md` marks ADR-082 (the declared `PuzzleRules` registry)
  Accepted in its registry row and its section, citing owner decision OD-31 (2026-12-13,
  `docs/engineering/owner-decisions-2026-12-12-four-engine.md`, branch
  `claude/happy-hopper-nfj7c3` at `7f2d8eb4`).
- **Unchanged:** ADR-083 and ADR-084 stay Proposed. ADR-082's code still lands in its own Phase 1
  pull requests; OD-31 authorizes #342 (EML-02) to merge once it passes peer review and CI at a
  recorded head. That merge is not part of this change.
- **Checks:** `make docs-check` passed. No code, test, AWS or deployed-resource change.
