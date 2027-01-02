# Production readiness status (target: release candidate 2027-02-15)

- **Status:** Third version (2027-01-01). Maintained by LAI-14 (independent review and release quality).
  Nothing here is an acceptance, an authorization or a claim that anything is production ready.
- **Written against:** `main` `dc4c2f21` (2027-01-01; the second version was written against `722e48f1`, the first against `2e096f48`). Every row says what was verified and how; a
  blank or "unverified" cell means nobody has checked it yet. Trello card #589 is the tracking card.
- **Rule for this file:** it is corrected from evidence (code at a SHA, a merged PR, a CI run, a
  recorded owner result), never from a card's text or a peer's say-so. An agent's "done" is
  Development Complete at most.

## 1. The four gates (kept separate)

| Gate | Who or what sets it |
|---|---|
| **Development Complete** | The code is merged to `main` with tests; independent review done. An agent may reach this. |
| **Integration Complete** | The feature works with its neighbours on `main` (cross-engine checks, guards, regression). |
| **Owner QA Passed** | Only the owner, on a recorded commit SHA. No agent marks it. |
| **Production Ready** | Owner QA passed, privacy, security and legal gates met, infrastructure approved, and the owner authorizes the deployment. Nothing is Production Ready today. |

**Merge rule:** a PR merges only on the owner's explicit "Merge <PR>", with all three CI jobs
(`Typecheck, lint, unit test, build`; `Python, Django, PostgreSQL`; `End-to-end tests`) successful on
the exact head and an independent LAI-14 review of that head. A new head means a new review (a
merge-only head is checked as a delta). No production deployment, live AWS call or flag change
without explicit owner approval.

## 2. Milestones (targets, not authorization to skip criteria)

Tracking: Trello card #589 (the initiative) and the milestone cards #592 (M1, 2027-01-10), #593 (M2,
2027-01-24), #591 (M3, 2027-02-07) and #590 (M4, release candidate and owner go/no-go, 2027-02-15).
Agents may comment factual progress on their own cards; no agent marks Owner QA passed.

| Date | Target |
|---|---|
| 2027-01-10 (#592) | `main` stabilized; critical engineering blockers assigned or resolved; owner decisions consolidated; deployment requirements and approvals documented |
| 2027-01-24 (#593) | CAE and DS9 integration blockers substantially resolved; content gaps done; hosted dev environment operational (owner approval needed); consolidated Owner QA underway |
| 2027-02-07 (#591) | Full regression, real-device testing, security and privacy acceptance addressed; remaining blockers identified |
| 2027-02-15 (#590) | Release candidate; all mandatory gates verified; final deployment presented for owner authorization |

## 3. Subsystems and gates

Legend: **Yes** (evidence named), **Partial**, **No**, **Unverified**. "Flag" is the default in
`lai/config/settings/base.py` at `main`. **Merged is not Owner QA passed**, and nothing below is Production Ready.

| Subsystem | Development Complete | Integration Complete | Owner QA Passed | Production Ready | Notes and evidence |
|---|---|---|---|---|---|
| **Parent auth and child sign-in** | Partial | Unverified | Partial | No | Per Trello comments, not verifiable from the repository and with no tested SHA recorded: owner passed AU02 to AU07 and AU09 to AU15 (2026-12-25). **AU08 failed, not reproduced, cause unknown (B4).** AU01 has no recorded result; AU07, AU09 and AU13 are recorded passes with a post-fix retest idea from the 2026-12-30 reconciliation comment, not the owner's words. Production child sign-in stays OFF until privacy, security, consent and legal gates are met (owner decision). **What holds it off on `main` today is configuration only** (read at `dc4c2f21`): `LAI_CHILD_IDENTITY_PROVIDER` defaults to `disabled` (`base.py:711`) and `production.py:145` refuses a child consent version without an https `LAI_PRIVACY_POLICY_URL`. **The production release switch `LAI_CHILD_SIGN_IN_PRODUCTION_RELEASED` is NOT on `main`** (no match in `lai`, `docs` or `.github`), and **the owner's 15-character child password minimum (decision 2026-12-30) is NOT enforced**: `lai/apps/users/child_auth.py:78` has `PASSWORD_MIN_LENGTH = 8`. Both exist only on LAI-13's local, unpushed branches (`feature/lai-13-child-sign-in-release-switch`, `feature/lai-13-child-password-min-15`), so nothing on `main` or in review covers them. |
| **Privacy, consent, COPPA** | No | n/a | No | No | `docs/platform/COPPA_PRIVACY_REQUIREMENTS.md` (R1 to R17) lists what the policy must match. No Privacy Policy route, breach process or privacy contact found at `main`. Never claim COPPA compliance without qualified legal review. |
| **CAE (characters and avatars)** | Partial | Partial | No | No | `LAI_CAE_ENABLED` default off (`base.py:762`). Avatar customisation behind a per-child parent switch (#608, #610, #593). CAE-04 NPC looks for Pirate Pip, Keeper Quill and Professor Orion are on `main` (#609, merge `eb885290`): local only, seeded by `seed_npc_cae_looks`. Also on `main`: #630 swap-back, #635 animation vocabulary (18 states), #647 flag-off byte-identical tests, #648 Integration Complete gap list, #649 NPC migration matrix, #645 sourcing brief. **Integration Complete is NOT reached** (`docs/status/cae/CAE-INTEGRATION-GAPS.md`). Open: draft #705 (LAI-09's one consolidation of the five CAE guide drafts #650 to #653 and #655; reviewed at head `21e85923`). ADR-097 and ADR-098 are Proposed. Ada and Bo are local-only; no production-safe humanoid exists. CAE is not complete and stays disabled. |
| **DS9 (NPC, quest, world adapters)** | Partial | Partial | No | No | Merged unflagged by owner decision (#596); revisit before any deployment. No DS9 engine has its own server flag. The independence guard and flag runbook are on `main` (#639); QPE DB tests (#643) and world-state persistence tests (#641) are on `main`. LWE day cycle in Pirate Builder Bay is on `main` (#644, merge `d8e2230e`) behind `VITE_LAI_LWE_ENABLED`, read as exactly `true` (`lweConfig.ts`), default off. OIE-05 (#642, merge `8a1a2897`) is on `main` behind `VITE_LAI_OIE_ENABLED` (off); nothing imports its reader or Bay adapter helper yet. The QPE journal API has no mounted client (the live `/quests` page is `routes/QuestJournal`, a different module); draft #660 proposes retiring the unmounted `features/quest-journal` folder (nothing on `main` imports it). One-table view: draft #663. ADR-092 registry row and section: draft #668 (Proposed, not accepted). The DS9 audit is on `main` (#632). |
| **NGE (ALE, WSE, EML, DAD)** | Partial | Partial | No | No | All flags default off: only `LAI_WSE_ENABLED` has a settings line (`base.py:510`); ALE, EML and DAD are read with a False default. With WSE off, the checkpoint and start-over actions fall through to the lifecycle route (400, or 409 `invalid_transition`), not 404. Owner QA baseline: `docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md` (#619). No owner NGE QA recorded. Adoption per realm (Treasure Cove, Firepeak, North Pole) is being assessed on `integration/realm-engine-adoption-firepeak-treasure-cove` (section below); no engine is adopted there yet and nothing on `main` changed. |
| **Scoring and economy (stars, Learning Points)** | Partial | Partial | No | No | `LAI_SCORING_ENABLED` default off (`base.py:749`). Economy D1 option C: children see stars, parents see Learning Points and mastery; XP, levels and coins are built but not activated. Merged: #615, #616, #618, #620, and the D6 erasure tombstone backend (#631, merge `a3a34269`, backend only). **The #631 migration must not reach a deployed database before the owner answers the privacy and legal question about the retained hashed set.** Open: backfill dry run (draft #659, counts only; `apps/scoring` 422 passed on main plus #659), parent erase control not built. Production activation and backfill are not authorized. |
| **Treasure Cove / Treasure Rush** | Yes (code in main) | Partial | Partial | No | Per Trello comments, no tested SHA recorded: owner passed TR01 to TR16 (TC11 closed as not reproducible) and T139 TR01 to TR09. **TR17 failed 2026-12-26; fix merged (#594), no retest recorded. TR18 to TR34 not run;** TR17 to TR29 procedures are in Owner QA Session C on `main` (#657). Draft #654 (the stand-alone sheet) is superseded by Session C: TR17 to TR29 are all there (11 of 13 steps textually identical, TR20 and TR25 longer on `main`). Audio: 13 of 16 required cues exist (local only); the 3 music cues wait for owner decisions D1 and D10 (draft #661). |
| **My Living Island (MLI)** | Partial | Partial | No | No | Decisions D1 to D15 recorded in `docs/design/my-living-island/OWNER_DECISIONS.md` (#694). On `main`: scene template (#677), server flag `LAI_MY_ISLAND_ENABLED` default **ON** in code (`base.py:758`, #693), web flag `VITE_LAI_MY_ISLAND_ENABLED` default ON unless exactly `false` (#699), read-only snapshot wiring (#696), and a vertical-slice test suite on the real backend (#703, #704). The Owner QA run sheet is `docs/design/my-living-island/OWNER_QA_CHECKLIST.md` (#700, #701); nobody has run it in a browser. The original lighthouse placeholder is served in every build but never rendered in a production build; the production model and its licence evidence are owner-supplied and not delivered. Release and deployment still need the owner's word; MLI-09 to MLI-17 are not authorized; child sign-in stays off in production; the scoring tombstone and parent erase wording (GE-109) are open. |
| **Crocodile Creek** | Yes (code in main) | Unverified | Yes | No | Per Trello comments, no tested SHA recorded: owner passed CC01 to CC33 (card #288 comment 2026-12-18 and later). |
| **Pirate Builder Bay and Sprouts entry** | Partial | Unverified | No | No | Sprouts 3D entry (#604) merged. LWE day cycle behind a flag (above). Harbor, bridge and bay retest list is on `main` (#637). No owner result recorded. |
| **Storykeeper's Castle and audio** | Unverified | Unverified | No | No | No owner result recorded. The 18 castle audio files do not exist; the castle is silent by design until the owner decides CC0 sourcing and music (draft #661). The castle lectern flake is fixed on `main` (#658). |
| **Asset engine and licensing gate** | Yes (code in main) | Partial | No | No | Licence publish gate enforced; ADR-098 pins four assets by SHA-256, local only. Feather: procedural feather shown, CC-BY feather and `npc-pip-pirate` quarantined; CC0 replacement is open (draft #662). Card #587 acceptance is not met (B1). |
| **Infrastructure and deployment** | n/a | n/a | n/a | No | Nothing is deployed from this programme. On `main` the Deploy Django (EC2) workflow's test job passes (runs on `50fd2898` and `dc4c2f21`) and its build, deploy and rollback jobs are skipped because `LAI_DEPLOY_ENABLED` is not `true`; the run on `9e00f18a` failed in the test job (cause not read by me). Deploy DEV backend (native) and Deploy site (CloudFront) runs were skipped. The hosted dev environment and the five ordered AWS approvals are documented plans only; no AWS change is authorized. The owner should confirm `LAI_DEPLOY_ENABLED` and `LAI_DEV_NATIVE_ENABLED` (repository variables an agent cannot read); draft #667 (retry of the PostgreSQL pull in both deploy test jobs) waits for that decision. |

## 4. Merged since the first version of this file

Merge commits on `main`, verified with the GitHub API on 2026-12-31. Each merge needed the owner's
"Merge N", 3 green CI jobs on the head and an independent review of that head. A merge is Development
Complete at most.

| PR | What | Merge commit |
|---|---|---|
| #593, #610, #626, #627, #594 | Picker preview, avatar picker, TR18 to TR29 facts, PB08 gate test, TR17 fix | earlier, see `git log` |
| #637 | Harbor, bridge and bay retest list | `43f1b558` |
| #624 | This status file, first version | `1137712d` |
| #643 | QPE-13 verification and revived QPE DB regression tests | `6ef64020` |
| #631 | #212 part 1, D6 erasure tombstone (backend only) | `a3a34269` |
| #609 | CAE-04 legacy NPC migration, local only, flag off | `eb885290` |
| #641 | World-state persistence tests | `f87c852f` |
| #628 | Retried PostgreSQL pull and Docker Hub fallback in `ci.yml` | `961624d7` |
| #625 | Build before Playwright starts (card #411) | `4e3906e1` |
| #666 | Calendar-dependent analytics test fix (Python CI had gone red from 2026-12-31) | `cc5deac0` |
| #658 | Castle lectern right-order flake fix | `f9ca4e44` |
| #639 | DS9 independence guard and flag runbook | `1126772e` |
| #640 | CAE real-GPU and tablet QA procedure | `5cf7e8b0` |
| #644 | LWE day cycle in Pirate Builder Bay behind `VITE_LAI_LWE_ENABLED` (off) | `d8e2230e` |
| #645 | CAE avatar sourcing brief | `fd695a34` |
| #633 | ADR-091 to 096 owner package (the merge does not accept any ADR) | `c9d95ca4` |
| #657 | Consolidated Owner QA checklist, Sessions A to F (supersedes #576, closed) | `722e48f1` |

### Merged since the second version (`722e48f1` to `dc4c2f21`)

Merge commits read from `git log --first-parent` and the GitHub API on 2027-01-01. Same rule as above:
each needed the owner's "Merge N", 3 green CI jobs and an independent review; a merge is Development
Complete at most.

| PR | What | Merge commit |
|---|---|---|
| #629, #630, #635, #647 | NAV route matrix test; CAE-09 swap-back; CAE D4 vocabulary (18 states); CAE-12 flag-off byte-identical tests | `033d3f11`, `c346923f`, `6016409e`, `669ef961` |
| #632, #634, #636, #638 | DS9 adoption audit; ADR-099 entry; D-NAV-5 one-pager; Sprouts playtest facts | `163c4229`, `953852d4`, `4b2b7e0f`, `a7d9dab7` |
| #646, #648, #649 | ADR-097 and ADR-098 owner-package entries; CAE gap list; CAE NPC migration matrix | `5f8f349f`, `a668d0dd`, `1ab7a3d1` |
| #642 | OIE-05 Bay adapter behind `VITE_LAI_OIE_ENABLED` (off) | `8a1a2897` |
| #673 | Development Complete reconciliation (2026-12-31) | `a3f01b24` |
| #685, #692, #677 | ADR-100 reserved; MLI integration branch; MLI-02 scene template | `d477c789`, `8bf71764`, `f234a26a` |
| #693, #699 | MLI flags default ON (server, web) | `9e00f18a`, `ed590aec` |
| #691, #694, #695, #700, #701 | MLI checklist, recorded owner decisions, QA setup, Owner QA run sheet and placeholder wording | `916ac004`, `aa59a295`, `f1c6bf2c`, `b5dcb154`, `1de3e9d5` |
| #696 | MLI-06 island snapshot wiring (web, read only) | `55d57134` |
| #703, #704 | MLI-07 vertical slice tests on the real backend; isolation with an eligible sibling | `50fd2898`, `dc4c2f21` |

Main CI (workflow `CI`, `gh run list` on 2027-01-01): the 14 latest runs on `main`, `8a1a2897` to
`dc4c2f21`, all concluded success. The earlier red runs (Docker registry limit; calendar-dependent
analytics tests, fixed by #666) are history. A green run on a merge is not evidence for a PR head that
is behind `main` (section 5).

## 5. Open PRs at `main` `dc4c2f21`

Read with `gh pr list` and `git rev-list` on 2027-01-01: 23 open PRs, all draft, all based on `main`. Heads
move when authors push; re-read before relying on one. **Approved is always conditional on 3 green CI jobs on
that exact head, and none of these may merge without the owner's "Merge N".** Every head but the six marked
"0 behind" is 212 to 1444 commits behind `main`, so its CI ran on an old base; a clean merge
(`git merge-tree` of all heads in one order: no conflict between PRs, and none with `main` except #664 at its
old head) is not a green CI on the new base. Ask the author to merge `main` in, then read CI on that head.

| PR | Head | Behind | What | State and my verdict (LAI-14) |
|---|---|---|---|---|
| #705 | `21e85923` | 0 | CAE guides in one PR (API reference, admin guide, artist guide, known limitations, cross-engine matrix) | Reviewed at this head: acceptable docs; corrected the "only two importers" sentence. Replaces #650 to #653 and #655 |
| #650, #651, #652, #653, #655 | `443c13fd`, `991671fe`, `e0235dd3`, `d09b1bc5`, `0e075489` | 242 to 276 | The five CAE docs separately | Superseded by #705 once it is approved; close then |
| #654 | `e7438064` | 276 | TR17 to TR29 procedures | **Superseded by `main`** (Session C of `OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md`, `dc4c2f21`); only its section 5 has two lines not on `main` |
| #671 | `14ab13ca` | 0 | Owner QA: cards with no row yet (proposal) | Reviewed at this head: acceptable docs; Trello sources not re-read by me |
| #663 | `b8207f16` | 0 | DS9 engines in one table | Reviewed at this head: acceptable; one wording nit on where the CAE flag is read |
| #668 | `331ab34e` | 0 | ADR-092 registry row and section; ADR-094 section status (Proposed, accepts nothing) | Reviewed at this head: acceptable; `adr:check` passed |
| #664 | `823db03b` | 0 | NBDE-16 phase 1: three DRAFT harbour NPC seeds, excluded from `seed_all` | Reviewed at this head: acceptable; `apps/npcs` 597 passed; two mutants killed |
| #674 | `7c964722` | 0 | AI-23: NPC hint limiter clock fixture moved to `lai/conftest.py` | Reviewed at this head: acceptable; `apps/ai` plus `apps/npcs` 2171 passed |
| #659 | `f52f453a` | 242 | #212 part 2: backfill dry run, counts only | Approved earlier; re-checked: merges clean, `apps/scoring` 422 passed on `main` plus #659. Carries the owner's legal question on #631 |
| #661, #662, #665, #672 | `50cc32bc`, `18a7eb08`, `7986669a`, `e8ce1fd2` | 212 to 221 | Audio audit; feather finding; NBDE-16 placement exception (proposal); adaptive selectors re-trace | Approved earlier at these heads; re-read 2027-01-01 in progress. #665 is an owner decision |
| #660 | `99ebd4fa` | 242 | Retire the unmounted quest-journal folder (587 lines deleted) | Nothing on `main` imports the folder; **deleting code needs the owner's authorization** |
| #656 | `e6f7438f` | 272 | Card #587: provenance for the e2e fixture uploads | Not a complete fix: see B1 (root cause found, test-side fix prepared by LAI-13, not pushed) |
| #667 | `8157a683` | 242 | CI: retry the PostgreSQL pull in the two deploy test jobs | Owner decision (deploy gate variables); not to merge before that |
| #669, #670 | this file; `cd4263d6` | | Production readiness status; Trello description template | Authored by LAI-14; LAI-12 reviews |
| #384 | `1ed94b29` | 1444 | Island-map platform motion onto the engine (v1.1) | Deferred, post-release; not in `main` |

Closed since the second version (so section 5d of that version no longer applies): #568, #554, #526,
#340, #337, #343, #344, #226, #211 and #345.


## 6. Engineering blockers and release-blocker candidates

| Id | Blocker | Owner of fix | Reviewer | State |
|---|---|---|---|---|
| B1 | Card #587: `npc-1-admin.spec.ts` fails in the **acceptance suite only** (not run by CI). Provenance is fixed in draft #656, but test 8 fails with 404 `place_not_found` for the secret Place `fossil-ridge-camp`. **Root cause (read in code by LAI-13 and by me):** `npcs/api.py:66-68` answers `place_not_found` unless `discovery.place_open_to(child, place)`; `place_unlocked` (`game_sessions/discovery.py:362`) hides a Place whose `unlockRequirement.changeKey` (`DINOSAUR_EXPEDITION_COMPLETE` in `content/exported/locations.json`) is not among the child's world changes. The gate is correct and the spec predates it. A test-side fix (fixture Place `clockwork-harbor`, plus an assertion that a locked child still gets 404) is prepared locally by LAI-13 and not pushed. Still missing: a Django test that the NPC routes refuse a locked secret Place (none found in `apps/npcs/tests`), and a regression test that a fixture without provenance is still refused. Never weaken the gate. | LAI-14 with LAI-13 | LAI-12 | Open, acceptance not met |
| B2 | Card #411: Playwright `webServer` 60 s timeout. Fixed on `main` by #625 (build before Playwright). A cold-start run on the original dev host was not verified. | LAI-14 | owner | Merged, acceptance unverified |
| B3 | CI "Initialize containers" Docker pull flake. `ci.yml` is mitigated on `main` (#628). `deploy-django-ec2.yml` and `deploy-dev-native.yml` still use a registry service container; draft #667 fixes them and waits for the owner's decision on the deploy gate variables. The Deploy Django test job passed on `50fd2898` and `dc4c2f21` and failed on `9e00f18a` (cause not read). | LAI-14 | LAI-12 | Open (owner decision) |
| B4 | AU08 (child sign-in): failed, **not reproduced, cause unknown**. One lead only: a throttled request on the parent management page shows the same wording (`signInManagementApi.ts:251`; `child_account` throttle 30/min). A sign-out race (the sign-out request failure is swallowed and the cookie survives) is a separate finding. The owner needs the capture procedure from LAI-13. | LAI-13 | LAI-14 | Open |
| B5 | TR17 retest not recorded; TR18 to TR34 not run. Procedures are written (Owner QA Session C on `main`). | owner (run) | LAI-11 | Waiting for the owner |
| B6 | D6: erased scoring awards come back on the next reconcile. Option A is approved for development and non-production testing; the backend is on `main` (#631). The privacy and legal question is open, so the migration must not reach a deployed database. | LAI-12 | LAI-14 | Open (owner and legal) |
| B7 | Privacy Policy page, consent wording M1 to M8, breach process, privacy contact absent at `main` (drafts exist only on LAI-13's local unpushed branches, see B14). | LAI-13 | owner and legal | Not started |
| B8 | No production-safe humanoid: Ada and Bo are local only (ADR-098); Finn undelivered; the six avatars need original or verified-CC0 assets (brief on `main`, #645). | owner | LAI-14 | Waiting for the owner |
| B9 | Calendar-dependent tests: two analytics tests broke on 2026-12-31 (fixed, #666). The same hardcoded-date-vs-real-clock-window pattern was scanned across assets, scoring, jobs, ai and users tests (all found safe — historical facts or explicit `now`/`as_of` injection) and two sibling analytics files still carrying #666's pre-fix constants were found and fixed. Draft PR #708 (not yet merged; needs review by an agent other than its author, Agent 6/LAI-14). | LAI-14 | LAI-12 (review) | Fix drafted, awaiting review and merge |
| B10 | Deploy gate variables unconfirmed (`LAI_DEPLOY_ENABLED`, `LAI_DEV_NATIVE_ENABLED`): an agent cannot read them. | owner | | Owner to confirm |
| B11 | **Corrected 2027-01-02** (was "23 open draft PRs, 212 to 1444 commits behind"): `gh pr list` today shows **5** open PRs — #656 (338 behind `main`, waiting on LAI-13's new head), #708, #709, #710, #711 (all within a handful of commits of `main`). #707 merged (the owner's "Merge 707", `fd884102`) since the count of 23 was written; the ten-stale-drafts closure from the 2027-01-01 version and further closures since then account for the rest. | each author | LAI-14 | Mostly resolved; #656 is the one PR still meaningfully behind |
| B12 | MLI has no browser-level check and no production lighthouse model or licence evidence; `lastCheckpointId` on `PATCH world-state/` validates only the `<a>:<b>` shape (pre-existing). | LAI-10, LAI-13, owner | LAI-14 | Open (owner supplies the model) |
| B13 | Child sign-in release switch `LAI_CHILD_SIGN_IN_PRODUCTION_RELEASED` is not on `main`; child sign-in is held off by configuration only (`LAI_CHILD_IDENTITY_PROVIDER` default `disabled`, `base.py:711`; `production.py:145`). The switch exists only on LAI-13's local unpushed branch `feature/lai-13-child-sign-in-release-switch`. | LAI-13 (needs its user's push authorization) | LAI-14 | Open: release blocker candidate |
| B14 | Owner decision 2026-12-30, child password minimum 15 characters, is not enforced: `PASSWORD_MIN_LENGTH = 8` (`child_auth.py:78`). Fix is on LAI-13's local unpushed branch `feature/lai-13-child-password-min-15`. Other LAI-13 local work is also unpushed: the AU08 message and test fixes, the Privacy Policy page and the consent wording M1 to M8. | LAI-13 (needs its user's push authorization) | LAI-14 | Open: release blocker candidate |

## 7. Owner QA

The consolidated checklist is `docs/qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md` (#657, merged
`722e48f1`), Sessions A to F: A authentication and child sign-in; B Welcome Harbor, character picker and CAE; C Pirate's
Leap TR17 to TR29; D Harbor, bridge and Pirate Builder Bay; E NGE baseline and a Crocodile Creek look; F scoring.
It supersedes `docs/qa/OWNER_QA_MASTER_2026-12-30.md` and the closed draft #576. Previously recorded passes
are preserved. Three one-line owner confirmations are still owed, not retests: **WH01 to WH08 at pin
`f0b9f4a5`**, **AU01** (no recorded result), and **the TR18 to TR29 numbering**. Rows that need unmerged work say so (#659;
Q06-02e and f are not runnable). The My Living Island run sheet is separate (`docs/design/my-living-island/OWNER_QA_CHECKLIST.md`, QA01 to QA08). No section was verified by anyone against a running app.

## 8. Outstanding owner decisions

Ready to merge flags (section 5a, 5b) are not decisions; these are:

- ADR-091 to ADR-099 are all **Proposed**; none is accepted (packages #633, #634 and #646 merged; #668 open). Merging them does not accept them.
- D6 privacy and legal question on the retained hashed set; D2 flag names; D4 NPC vocabulary (#635); D-NAV-5 (#636).
- D1 (Treasure Rush music), D10 (shared audio publication), castle CC0 sourcing (#661).
- Feather: accept the procedural feather for the release candidate, or wait for a CC0 model (#662).
- Retire the unmounted quest-journal UI (#660).
- My Living Island: release and deployment (the flags default ON in code), the production lighthouse model and licence evidence, the `lastCheckpointId` validation follow-up, and the scoring tombstone and parent erase wording (GE-109).
- Realm engine adoption (Treasure Cove, Firepeak, North Pole): Phase 1 is a read-only audit on `integration/realm-engine-adoption-firepeak-treasure-cove`; Phase 2 starts only when the owner approves the matrix and plan. CAE stays disabled.
- ADR-087 (WSE) is still Proposed in `docs/DECISIONS.md` although its code is on `main`.
- NBDE-16: take the documented exception for the manifest-based realms (#665).
- Ada and Bo production rights record; Finn and the six avatar assets (original or verified CC0).
- Revisit the unflagged DS9 activation before any deployment; confirm the deploy gate variables (B10).
- Hosted dev environment; the five ordered AWS approvals; Cognito protection before any Amplify decommissioning.
- Privacy Policy and COPPA wording, with qualified legal review.

## 9. Risks to 2027-02-15

1. Owner QA volume (sessions A to F) against owner availability.
2. Owner QA results carry no commit SHA, so what was tested is not reproducible; the new document records one.
3. DS9 is unflagged in `main`, so any deployment turns it on.
4. Privacy and legal review is outside engineering control and gates child sign-in.
5. CI flakiness (Docker pull) and date-dependent tests can turn `main` red without a code defect; real-device (GPU, tablet) behaviour is unproven.
6. **Corrected 2027-01-02:** the 23-open-draft sprawl noted on 2027-01-01 has substantially
   cleared — only 5 are open now (B11), one of them (#656) still meaningfully behind `main`.

## 10. Next actions

1. LAI-14: keep reviewing each PR at its exact head; read CI on `main` after each merge.
2. LAI-14: the dependency-ordered merge list and the closure list for the owner (P0 sprint), then the realm-adoption matrix, audit, dependency graph and PR plan.
3. LAI-14 with LAI-13: card #587 (B1), after the owner authorizes the push of the test-side fix; then the ISO-date fixture scan (B9).
4. LAI-14: DS9 activation and deployment-safety audit (inputs: #639 on `main`, #663).
5. LAI-09 to LAI-13: their PRs, as they arrive; LAI-13 owes the AU08 capture procedure and the log-content guard.

## 11. Update log

| Date | Change |
|---|---|
| 2026-12-31 | Skeleton created against `main` `2e096f48`. |
| 2026-12-31 | Second version against `main` `722e48f1`: merges since #624, open PR table by readiness, blockers B1 to B10. |
| 2027-01-01 | Third version against `main` `dc4c2f21`: MLI row and merges, 23 open PRs re-read at their heads (section 5), CAE and DS9 rows re-traced (flag lines `base.py:510`, `749`, `762`, `758`), B1 root cause, B3, B11, B12; section 5d replaced (ten stale drafts are closed). |
| 2027-01-01 | Third version, auth row: the child sign-in release switch and the 15-character minimum are not on `main`; blockers B13 and B14 added. |
| 2027-01-02 | Small refresh: B9 closed to "fix drafted" (#708); B11 and risk 6 corrected — open drafts fell from 23 to 5 after #707 merged into the realm-adoption integration branch (`fd884102`) and earlier closures; #656 is now the one PR still meaningfully behind `main`. |
