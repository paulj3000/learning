## LAI-14-XRV-02: cross-realm validation and consolidated gameplay defect register (2026-12-13, `test/LAI-14-XRV-02-cross-realm-validation`, from `main` `66d91987`)

Status: Development Complete (draft PR). Not merged, not owner-accepted.

- **Directive:** the owner's Engine Completion Directive of 2026-12-13, items 4 and 5, assigned
  to LAI-14 by the LAI 09–16 manager.
- **Added:**
  - `docs/qa/CROSS_REALM_VALIDATION.md`: a per-realm matrix across five dimensions (required
    routes, optional jumps, checkpoints and respawn, server authority, layout upgrades) and the
    consolidated defect register:
    - five real defects (X1 to X5), each with its card and fixing PR;
    - three validator limitations (L1 to L3);
    - two optional-by-design entries (O1, O2);
    - three cross-PR coordination items (K1 to K3).
  - `react/src/test/crossRealm/sourceCheckpoints.engine.test.ts`: checkpoints and respawn in the
    eight client-authored locations, in the real runtime (62 tests).
- **Reclassified:** the castle Illustration Studio pads and the Great Library clue note were
  allowlisted against the validator card. They are real required-route defects (X3, X4), fixed by
  #314. The allowlist is left for #314 to remove.
- **Tests:** listed in section 3 of the document, by path.
