# QA packages, by realm (draft for the manager's restored assignment map)

- Status: Draft synthesis, no new testing run. Not Owner QA, not Owner Accepted, nothing merged
  or deployed.
- Agent: LAI-15 (Agent 7), drafted for Agent 6 (LAI-14)'s production-readiness doc and adoption
  matrix, per the manager's restored assignment map (2027-01-01).
- Built entirely from existing QA documentation, read on main `08148dd9`:
  [`docs/qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md`](../qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md),
  [`docs/qa/FIREPEAK_NORTH_POLE_ENTRY_QA.md`](../qa/FIREPEAK_NORTH_POLE_ENTRY_QA.md),
  [`docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md`](../qa/NGE_OWNER_QA_BASELINE_2026-12-30.md),
  [`docs/design/my-living-island/OWNER_QA_CHECKLIST.md`](../design/my-living-island/OWNER_QA_CHECKLIST.md),
  [`docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md`](../qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md),
  [`docs/qa/CROSS_REALM_VALIDATION.md`](../qa/CROSS_REALM_VALIDATION.md), and
  [`docs/status/PRODUCTION_READINESS.md`](PRODUCTION_READINESS.md). No row below is a new result;
  this document only reorganizes existing, already-recorded evidence by realm instead of by
  engine ticket, per the manager's request.

## Terminology note

Treasure Cove is a sub-region of Pirate Builder Bay (navigation path: Island -> Pirate Builder Bay
-> Treasure Cove), not a rival or separate realm. Pip's Missing Treasure and Pirate's Leap are
inside Treasure Cove; the harbor-bridge adventure and the wider HBR regression ids are the
separate "Welcome Harbor / Pirate Builder Bay" package below. `LAI-ORCH-Q06`'s description
("Treasure Rush 2.0 ... direct Pirate Builder Bay entry, bridge repair") conflates the two. Worth
a one-line correction if it reaches child-facing copy or a new card description; not a blocking
contradiction.

## Summary table

| # | Package | Steps defined | Results recorded | SHA-pinned? | Biggest gap |
|---|---|---|---|---|---|
| 1 | Treasure Cove | TR01-TR29 | TR01-16 PASS (2026-12-26); TR17 FAILED, fix #594 merged | No | TR17 retest; TR18-29 never run |
| 2 | Firepeak | F-E1-F-E7 (prepared, not executed) | E07 FAILED 2026-12-14 at `fae774bd`; fix #493 merged 2026-12-16 | Owner-unverified | Whole F-E1-F-E7 list unexecuted |
| 3 | North Pole | N1-N8 (prepared, not executed) | None recorded | - | Entire list unexecuted; confirm region-catalog PR #110 is in the tested build |
| 4 | Welcome Harbor / Pirate Builder Bay | HBR-01-07 | PB01/PB02/PB08 FAILED 2026-12-17/18; WH01-08 reported PASS 2026-12-17 but card #264 says the pass itself is unconfirmed | No | Every HBR row needs a fresh SHA-pinned run |
| 5 | Storykeeper Castle | Ad hoc (#569, #570) | Only automated nav-reachability checks (X3-X5); not Owner QA | - | No real Owner QA row exists yet |
| 6 | Pirate's Leap (inside Treasure Cove) | TR17-TR29, fully specified | TR17 as above; TR18-29 written from code, never browser- or device-tested | No | Fully specified, zero executed |
| 7 | Child sign-in | AU01-AU15 | AU02-07, AU09-15 reported PASS 2026-12-25; AU08 FAILED, cause unknown | No | AU08 repro; the 15-character minimum and the production-release switch exist only on LAI-13's local, unpushed branch |
| 8 | My Living Island | MLI-QA01-12 | None; the checklist itself states no browser step has been run | - | Entire walkthrough; owner must also supply the production lighthouse asset and licence evidence |
| 9 | New engine baseline (NGE: ALE/WSE/EML/DAD) | Pass A/B/C, baseline `d0de17e4` | None recorded | - | No engine adopted on `main` yet; live work is on `integration/realm-engine-adoption-firepeak-treasure-cove` (docs-only status entries so far, last commit `83453667`, PR #702 merged) |

## Cross-cutting gap

No Playwright, browser, or device run backs any of these 9 packages as of 2027-01-01: every
package's steps are "written from code, not browser-tested." That is the single largest gap
feeding into release readiness, larger than any one package's individual defect.

## What this draft does not claim

- No Owner QA pass is recorded here, nothing is marked Owner Accepted, and no card is moved.
- No feature flag's state is asserted; no flag was changed by this document.
- Nothing was deployed and no live AWS, Cognito, or Bedrock call was made to produce this draft.
- This is a reorganization of existing evidence, not a new test run; exact per-step detail
  (stimulus, expected result, evidence) stays in the source documents linked above.
