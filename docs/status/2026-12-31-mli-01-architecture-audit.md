# MLI-01: My Living Island architecture and reuse audit

- **Status:** Development in progress (design document only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready. Nothing here is accepted.
- **Owner:** LAI-10 (leads); LAI-14 reviews the exact head
- **Ticket:** Trello MLI-01 (card #597); epic MLI-00 (#596)
- **Baseline:** `origin/main` 722e48f1
- **Integration branch:** `integration/my-living-island` (never merged to `main` without owner authorization)

## What changed

Documents only, under `docs/design/my-living-island/`: the audit and design, the owner decision list, and the owner-supplied specification. No code, migration, flag, content, registry row, asset or Trello change.

## Checks actually run

- `python3 scripts/check_engineering_docs.py`: see the PR for the result on the exact head.
- No unit, browser, database, AWS or paid-service check was run. Findings come from reading `origin/main`; items not read are marked UNVERIFIED in the audit.

## Open

Owner approval of the design and decisions D1 to D14 before MLI-02 to MLI-08 may start; an ADR number reservation (ADR-100) is not made; a real lighthouse asset does not exist on main.
