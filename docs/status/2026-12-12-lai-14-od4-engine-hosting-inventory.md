## LAI-14 OD-4: duplicated engine-hosting inventory (2026-12-12, `docs/LAI-14-od4-engine-hosting-inventory`, from `main` `59c022bd`)

Status: Development Complete (draft docs PR). Not merged, not owner-accepted.

- **Directive:** owner decision OD-4. The realm migration deferral is kept until after the first
  production release. Duplicated engine-hosting code is documented, and LAI-11 turns it into
  post-release tickets.
- **Delivered:**
  `docs/engineering/game-engine/duplicated-engine-hosting-inventory.md`, which contains:
  - nine duplicated React-host modules (D1 to D9), each with its engine counterpart, production
    importers, the realms still on the live path, and whether it is release-critical (none is);
  - four Python-side counterparts (P1 to P4);
  - stale entries in `legacy-retirement-plan.md`: its eight shim rows (those files are gone)
    and the `createLocationEngine.ts` size (now 2,524 lines);
  - a suggested ticket order;
  - the integration tests each ticket keeps green.
- **No code changed.** No migration was started. Firepeak Volcano (D4) stays on HOLD.
- **Tests:** none; this is a docs-only change. The facts were read from `main` `59c022bd`
  (file line counts, import greps, layout sources).
