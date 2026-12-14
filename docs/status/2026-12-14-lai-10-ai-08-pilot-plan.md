## LAI-10: AI-08 pilot design and test plan (2026-12-14)

**Status:** Draft, docs only, awaiting LAI-09's review. LAI-10, branch
`docs/LAI-10-ai-08-pilot-plan`, from `main` `4fa1fcf0`. Owner decision OD-36. **No AI-08 code:
OD-5 stands.** Not owner accepted.

- **New:** `docs/engineering/ai-08-pilot-design-test-plan.md`. It covers:
  - the card's scope, unchanged;
  - what `main` already has, traced at `4fa1fcf0`;
  - six slices, each built on merged pieces: P1 the server composer, P2 adaptive math at chests,
    P3 variable treasure locations, P4 Pip hints, P5 route variants, P6 the region-play host;
  - test plan T8-1 to T8-16;
  - the OD-5 gates;
  - owner questions A to D.
- **Built on:**
  - the AI-08 gate items in the evidence record §0.2: at most one model call per signal; the
    required `model_call_spent` (#461); flags off;
  - the AI-06 and AI-07 plan's fixed rules.
- **Found while tracing, for the owner:**
  - no production code composes the director's component, pacing and route-variant choices;
  - the director endpoint serves v1 only, and `treasure-rush` is not allowlisted;
  - no published question pool exists for the cove or the creek;
  - no set of approved treasure locations exists. Chest spots are fixed in the layout manifest,
    and CLAUDE.md section 20 keeps spatial layouts out of Django until LAI-0805's ADR. That is
    question A.
- **Also:** the evidence record's AI-08 row points to the plan.
- **Checks:** `make docs-check`. No code, no test run, no AWS call.
