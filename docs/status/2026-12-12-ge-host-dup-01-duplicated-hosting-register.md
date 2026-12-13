# GE-HOST-DUP-01: duplicated engine-hosting register (OD-4)

- **Request:** Owner Decision Directive OD-4 (2026-12-12), through the LAI 09–16 manager. Owner:
  LAI-11 (engine), with LAI-14 on the integration side.
- **Branch / worktree:** `docs/GE-HOST-DUP-01-duplicated-hosting-register`, `lai-11-ge-host-dup`.
- **Baseline:** main `59c022bd`.
- **Status:** Development Complete (docs only, draft PR). Owner QA and Complete belong to the owner.

## What changed

- New `docs/engineering/game-engine/duplicated-hosting-register.md`: the hosting paths, ten
  duplicated concerns (D1 to D10) with each one's guard and risk, a per-location table (live and
  bridge platform counts, checkpoints, atmosphere) and the post-release tickets.
- `legacy-retirement-plan.md` section 2 points to it; the game-engine README lists it.
- No code, manifest, layout or test changed. The D-GE-4 deferral stands: no migration before the
  first production release without a release-blocking defect and separate owner approval.

## Post-release Trello tickets (Backlog)

GE-MIG-01 North Pole platforms (lnIRIwfQ); GE-MIG-02 Heart of Firepeak, the mixed scene
(xgAAk7MS); GE-MIG-03 castle and Writing Room (wIERxAVf); GE-MIG-04 retire the live platform
system (Foez6RZE); GE-MIG-05 atmosphere (gM3fhDsP); GE-MIG-06 runtime swap (pMvO9Yiu);
GE-MIG-07 retire the live host (uVMOsBgx); GE-MIG-08 integration harness, owned by LAI-14
(0ILf3uAC).

## Checks

- `make docs-check`.

## 2026-12-13: LAI-14 review addressed

- LAI-14 approved at `d2143a7d` with four findings, all fixed in the register:
  - D6 importer count is now 23, rechecked on `main` `fae774bd`;
  - #384 is marked parked post-release (GE-MIG-04);
  - sections 6 to 8 add #410's Python counterparts, stale retirement-plan entries and guards, each checked on `fae774bd`.
- The OD-4 reference stays the manager-branch commit `75fe1209`: the decision file is not yet on `main`.
- `make docs-check` passed; Prettier clean. Docs only. No main-merge.
