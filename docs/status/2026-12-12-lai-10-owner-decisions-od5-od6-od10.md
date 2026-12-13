## LAI-10: owner decisions OD-5, OD-6 and OD-10 recorded in the AI docs (2026-12-12, `docs/LAI-10-owner-decisions-od5-od6-od10`)

**Status: Development Complete (docs only). Not owner acceptance.**

- Baseline `main` `59c022bd`. Source: the Owner Decision Directive of 2026-12-12, `docs/engineering/owner-decisions-2026-12-12-four-engine.md`, commit `75fe1209` on `claude/happy-hopper-nfj7c3`. That file is not yet on `main`, so it is cited by path and commit, not linked.
- **OD-10 (parent reports), in `docs/ai/PARENT_LEARNING_REPORTS.md`:**
  - every per-skill learning statement needs at least 5 relevant graded attempts, with no rates or percentages; 5 is a minimum, not mastery;
  - the banned-claims list is approved; reports describe observed activity and never judge;
  - the AI ordering layer is approved architecturally but disabled for v1.0; it may only order approved statements and pick authored intros, and the deterministic report works without AI;
  - the report and `weeklySummary.ts` are both kept, and parent reporting does not block the release.

  Section 9 now records these decisions instead of the open questions. The suggestion rule table is still the owner's to confirm before any `SUGGESTION` ships.
- **OD-5 and OD-6 (ownership):**
  - `docs/engineering/ai-director-readiness.md` section 7: OD-11, OD-5 and OD-6, and an AI ownership table (AI-06 to AI-13).
  - One row added to the ownership map in `docs/eml/EML-19-engine-audit.md`.
  - No doc on `main` named LAI-13 as owner of AI-09 to AI-13. The only LAI-13 AI row was AI-07, which OD-6 does not move; OD-25 (2026-12-13) later moved AI-07 to LAI-10, and readiness section 7 and EML-19 now say so (LAI-09's #406 review note).
- **Trello:** AI-08 (`wdpMbxTK`) has the blocker map as a comment, and its orchestrator agent is now LAI-10. The manager updated AI-09 to AI-13.
- Checks: `make docs-check` passed; Prettier clean.
- Deferred: nothing applies (docs only).
