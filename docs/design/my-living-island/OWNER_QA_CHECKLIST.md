# My Living Island, Phase 1: consolidated Owner QA checklist (MLI-08, draft)

Status: UPDATED draft by LAI-14 against `main` 9e00f18a (the Phase 1 stack is merged into `main`; the server flag
`LAI_MY_ISLAND_ENABLED` defaults ON in code by owner decision 2026-12-31, the web flag `VITE_LAI_MY_ISLAND_ENABLED` is ON unless set
to `false` (web default-on PR; manager's reading of the same decision); per the agent manager, nothing is deployed). With no seeded island content the island answers 404. Nothing here has been run by the owner. Only the owner passes Owner QA.
The spec is `SPECIFICATION.md` (this folder); the decisions are `OWNER_DECISIONS.md`; the local setup is `QA_SETUP.md`.
D1 to D15 are answered according to the manager's relay of the owner (the answers are not all written into `OWNER_DECISIONS.md` yet; only the D10 ADR-100 reservation is in `DECISIONS.md`) (D5: original placeholder lighthouse for QA, owner supplies the production model; D6: a parent's quest
clear erases the selection; D10: ADR-100 reserved). **What can run today:** the backend steps in `QA_SETUP.md` section 4
(eligibility, choose, reset, erasure, isolation, flag off). **What cannot run until the scene reads the server snapshot
(LAI-11's pending PR; the scene fetch is still absent on `main` 9e00f18a):** the on-screen parts of QA02 to QA07, QA10 and QA12. Mark those Blocked, not Fail.

**Snapshot fetch wiring (#696):** its browser-level behaviour (the island drawn from the snapshot, the plain template when the fetch fails, touch and keyboard) has NOT been run in any browser: UNVERIFIED until a browser run happens. The spec idea is in `docs/status/2026-12-31-mli-06-snapshot-wiring.md`.

## Record for every run (spec 14.1)
Result (Pass / Fail / Blocked) | exact main or QA commit SHA | feature-flag configuration | device | defect ticket.
Setup rule (same as the consolidated checklist): the owner's own local database and servers, a flag-on QA
environment, two children in one family plus a second family for MLI-QA09. No production, no live AWS.

## Walkthrough (spec 14.1, MLI-QA01 to 12) and the acceptance criteria each one covers
| Test | Steps (from the spec) | Expected | Covers criteria (spec 14) | Result | SHA | Flag | Device | Ticket |
|---|---|---|---|---|---|---|---|---|
| MLI-QA01 Flag off | Parent signs in, enters the child experience with the feature disabled | Navigation, Realms and adventures unchanged; no My Island access by direct route | 1, 13 | | | | | |
| MLI-QA02 First visit | Flag on; select My Island for a child with no eligible improvements | Attractive starter template, safe arrival, authored intro | 2, 3 | | | | | |
| MLI-QA03 Movement and exit | Walk cottage, plaza, garden, dock | Collisions, camera, touch controls, non-jump paths work; exit to child home or Realms | 3, 16 | | | | | |
| MLI-QA04 Unavailable landmark | Inspect the lighthouse site before the accomplishment | Not falsely granted; free exploring | 4, 6 | | | | | |
| MLI-QA05 Cross-realm learning | Complete the approved Treasure Cove adventure (Pip's Missing Treasure, decision D1); return | Lighthouse option appears only after verified completion | 4, 5 | | | | | |
| MLI-QA06 Personalization | Select and confirm one approved appearance | Correct building at the fixed site; unavailable option or arbitrary placement refused | 7 | | | | | |
| MLI-QA07 Persistence | Refresh, leave and re-enter, sign out and in, another supported device | Lighthouse and appearance remain | 9 | | | | | |
| MLI-QA08 Replay | Replay the adventure and repeat the confirmation | Exactly one improvement; no duplicate reward or altered evidence | 8 | | | | | |
| MLI-QA09 Sibling isolation | Switch to a sibling with different progress; then, signed in as a parent of the second family, try the first child's island | Independent island; neither the sibling nor the other family can see or change the first child's choices | 10 | | | | | |
| MLI-QA10 Cosmetic reset | Reset or change the lighthouse appearance | Earned improvement and learning records intact (discoveries, achievements, stars, mastery) | 11 | | | | | |
| MLI-QA11 Regression | Another Realm; complete and replay an activity; return | Progression, scoring behaviour and other scenes unchanged | 12, 13 | | | | | |
| MLI-QA12 Device and fallback | Repeat the core walk on desktop and a supported touch device | Fallback presentation, loading, asset bounds, reduced motion, scene cleanup | 14, 16 | | | | | |

## Criteria with no owner step (evidence the owner reads, not tests the owner runs)
| Spec 14 criterion | Evidence required | Who |
|---|---|---|
| 4 Improvements derive from verified server-side accomplishments (forgery) | automated backend negatives: forged or unverified completion denied | implementer; LAI-14 and LAI-13 review |
| 10 Unrelated families cannot read or write | automated tenant tests (deny-by-default) | LAI-13 |
| 6 Five landmark definitions available | configured, validated definitions in the content check | implementer |
| 12 No new score, currency, XP, level, leaderboard, timer or daily task | diff review plus a grep for new models and settings | LAI-14 |
| 14 Assets: budgets met (QA12 checks the bounds the owner can see) | asset budget report | LAI-09 |
| 14 Assets: rights verified (not covered by any QA step) | licence gate evidence (confirmed licence, archived evidence) | LAI-09 and the owner's licence confirmation |
| 15 Targeted backend, contract, frontend, regression tests pass | exact-head CI (3 jobs) and the named test paths | LAI-14 reads CI |
| 17 Activation and release only after separate owner approval | Activation of MLI in code was approved by the owner on 2026-12-31 ("go ahead and turn on MLI as LAI has not been launched"): the server flag defaults on in code. Release and deployment still need the owner's explicit word | owner |
Backend cases the spec lists for security and concurrency: forged eligibility, unrelated-family access, retries,
conflicting selections, deleted or retired content, existing deletion pathways. The deletion case is covered: D6 is answered
(a parent's quest clear erases an unqualified selection in one transaction) and tested through the real `DELETE /children/<id>/quests/`.

## Gates (kept separate, spec 14.2)
Development Complete | Integration Complete | Owner QA Passed (owner only) | Production Ready. This checklist can
at most support Owner QA Passed for the Phase 1 scope; it does not authorize merge, activation or deployment.

## What the owner must supply or decide before Owner QA can finish
| Item | Why | Where |
|---|---|---|
| The production lighthouse model (owner upload, with author, licence evidence, date, checksum; AI-generated needs the tool, plan and terms) | QA runs on the original placeholder (D5); rights are not verified until the real model passes intake | `docs/assets/ISLAND-LIGHTHOUSE-PRODUCTION-MODEL-INTAKE.md` |
| Which touch device counts for QA12 | The only spec step that needs a named device | the owner |
| Whether Phase 1 ships the lighthouse only, or MLI-09 demonstrations too | Release scope; MLI-09 to 17 are not authorized | the owner |
| A word on ADR-091 to ADR-099 (all Proposed) | Phase 1 adds no new score, currency or reward (spec criterion 12), so it does not depend on them | the owner |
| `manage.py check_island_rules` run after every content import | A rule that cannot be judged makes a parent's quest clear fail closed (503) | `QA_SETUP.md` section 7 |

## Development Complete cards that tie in (do not merge them into this walkthrough; accept or fail each on its own card)
- MLI-QA11 (regression) and QA01 (flag off) overlap the Development Complete navigation cards: NAV-ENGINE-02, -03, -04 (Trello cards #386, #387, #388, listed Development Complete on 2026-12-31) and the review tickets #419, #421, #422, which need a real browser. Run them in one sitting with QA11 so the owner opens the browser once.
- Card #413 (secret-Place unlock on Place-scoped routes): LAI-14 ran `lai/apps/regions/tests/test_bolts_workshop_gate.py` on `main` d477c789 on 2026-12-31 (28 passed; removing the gate fails route tests), so it is a candidate to close without an owner step; the manager decides.

## Answered since the first draft
Flag names (`LAI_MY_ISLAND_ENABLED`, server, default ON in code since 2026-12-31; `VITE_LAI_MY_ISLAND_ENABLED`, web, default ON unless `false`); ADR-100 reserved; the erasure and
privacy answer (D6). Still open: the items in the table above and the exact QA commit SHA, recorded per run.
