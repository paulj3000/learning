## LAI-07 open asset decisions for the owner (2026-12-04, `docs/LAI-07-asset-owner-decisions`, `main` `ad3f4873`); docs only, NOT merged

- [ASSET_OWNER_DECISIONS.md](../ASSET_OWNER_DECISIONS.md): every open asset decision (D1 to
  D21), one line each, with options, LAI 07's recommendation, cost and the cards it unblocks, so
  the owner can answer in one reply.
- No purchase recommended; every recommendation is CC0 or a commission decision.
- Tests: `make docs-check`.

### Update 2026-12-05 (`main` `ef353c78`): consolidated decision package (Wave 2 brief)

- The memo is now the single package that the Wave 2 brief asks for. It puts the eleven blocking
  decisions first, in eight steps. A classification table marks which decisions block
  production, block acceptance, can be deferred, need a purchase or commission, need visual or
  listening approval, or need licensing clarification.
- It adds D22 (Firepeak audio sourcing) and D23 (North Pole audio sourcing), both found by the
  audio readiness report (PR #255).
- Tests: `make docs-check`.
