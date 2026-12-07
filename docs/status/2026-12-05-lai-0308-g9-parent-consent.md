## LAI-0308 / G9: parent consent and child-data privacy gate (LAI-15, Trello #29)

**Status:** Design and evidence prepared for owner and legal review. **Gate G9 stays open; nothing
approved.** Branch `feature/lai-15-automated-qa`, uncommitted, left for integration review.

- Reconciled against `main` (`21569647`): no `ParentConsent` model and no consent enforcement on
  `main`; G9 open everywhere it is cited. Not superseded. Unmerged #119
  (`feature/family-child-authentication`) adds a narrow, fail-closed `users.ParentConsent` for
  one purpose (`CHILD_INDEPENDENT_SIGN_IN`) and defers every other purpose to LAI-0308.
- New `docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md`: the reconciliation, an inventory of every
  child-linked model on `main` and on #119, a proposed per-child, per-purpose, versioned consent
  design that extends #119's model, findings F1 to F9 (including AI on by default with no consent
  record, consent proof deleted with the child, unapproved retention periods), and the G9 closure
  checklist for the owner.
- No model or migration added on purpose: #119 owns `users.ParentConsent` and the next users
  migration, and the design is not approved.
- New `lai/apps/users/tests/test_child_data_inventory.py`: fails when a child-linked model is added
  without a row in the inventory, so the reviewed list cannot fall behind the schema.
- `docs/DATA_MODEL.md` "ParentConsent" now points to the design.
- Tests not run in this worktree: no Python environment with Django here (see the completion
  report). Run `make py-test` or
  `pytest lai/apps/users/tests/test_child_data_inventory.py` in an environment with
  `requirements-dev.txt`.
- Not done (needs the owner): legal review, the purpose decisions, retention periods, the
  `tasks/TASK_TRACKER.md` LAI-0308 line (outside this ticket's paths), closing G9.
