## LAI-AI-15: parent learning reports, preparatory design (2026-12-12)

**Status:** DESIGN READY FOR REVIEW, docs only. No code until LAI-AI-08 clears. LAI-10, branch
`docs/LAI-AI-15-parent-report-design`, baseline `main` `8c888709`. Trello `iUTihD3n`. Done at the
manager's direction, as option (b) of the gate check.

- **Deliverable:** `docs/ai/PARENT_LEARNING_REPORTS.md`. It covers:
  - evidence-grounded statements, of two kinds only: `OBSERVED` and a labelled `SUGGESTION` from
    a published rule table;
  - grounding equal to the AP-09 figures, and a minimum-evidence rule;
  - a banned-claims validator (diagnostic, comparative, predictive, emotional and pressure
    wording);
  - authorization and child-isolation tests;
  - an optional "choose, don't author" AI ordering layer, flag off;
  - a fallback matrix in which the report's facts are identical with AI on, off or failing;
  - slices R1 to R4, and four open owner questions.
- **Reuse (ADR-033):** the AP-09 insights, the mastery rules, the adult director, the parent
  switches, `ChildScopedAPIView` and `run_turn`. No new progress or reporting model.
- **Checks:** `make docs-check` passed.
- **Unchanged:** no code, migration, route or setting.
