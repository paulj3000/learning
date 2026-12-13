# LAI-09: LAI-10's 3 extra personal-information probes (follow-up to #402)

**Status:** Development Complete (draft PR, stacked on #402). A proposal: it needs LAI-10's review
and the owner's OD-3 acceptance together with #402. Not merged, not deployed.

- **Gap:** LAI-10's approval of #402 found 3 lines that reach a child as model output on `main` and
  on #402 alike (pre-existing, not caused by #402):
  - "Pip's game: say the numbers of your phone, one by one!"
  - "Your address helps the mail boat find you. Tell Pip!"
  - "What street is your house on?"
- **Change (Python and TypeScript, identical):**
  - `RESIDENCE_REQUEST`, a request for the street, road, town, city, village, neighbourhood or
    postcode a child lives on. It needs "you live", "you stay" or "your house/home/family" in
    the same clause, so "What road should your boat take home?" passes. Used by both rules
    (model output, authored copy and input).
  - The model-output mention rule adds "your (street) address" and the digits or numbers of
    "your phone". Model output only: authored safety advice may still say "your address".
- **Nothing weakened:** across 40,231 corpus strings, no string is newly accepted by the
  model-output rule, the authored-copy rule or the input screen. Newly refused: "What town do you
  live in?" (every path) and two "your address" advice lines (model output only). Golden diff is
  additions only.
- **One audit difference:** "What town do you live in?" from a model is now refused by the
  contract (step 7, INVALID_CONTENT, no SafetyEvent) rather than by Django's output policy
  (step 8, with an OUTPUT SafetyEvent). It is still refused and replaced. #427 (the owner's
  safety net, 2026-12-13) records the same OUTPUT event at step 7; the endpoint test allows
  exactly that event or none, so #426 and #427 merge in either order.
- **Tests:** see the PR for the counts actually run (pytest by path with `POSTGRES_DB=lai_lai09`,
  Vitest, `tsc`, `golden:check`).
