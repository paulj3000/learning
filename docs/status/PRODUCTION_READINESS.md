# Production readiness status (target: release candidate 2027-02-15)

- **Status:** Second version (2026-12-31). Maintained by LAI-14 (independent review and release quality).
  Nothing here is an acceptance, an authorization or a claim that anything is production ready.
- **Written against:** `main` `722e48f1` (2026-12-31; the first version was written against `2e096f48`). Every row says what was verified and how; a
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
| **Parent auth and child sign-in** | Partial | Unverified | Partial | No | Per Trello comments, not verifiable from the repository and with no tested SHA recorded: owner passed AU02 to AU07 and AU09 to AU15 (2026-12-25). **AU08 failed, not reproduced, cause unknown (B4).** AU01 has no recorded result; AU07, AU09 and AU13 are recorded passes with a post-fix retest idea from the 2026-12-30 reconciliation comment, not the owner's words. Production child sign-in stays OFF until privacy, security, consent and legal gates are met (owner decision). |
| **Privacy, consent, COPPA** | No | n/a | No | No | `docs/platform/COPPA_PRIVACY_REQUIREMENTS.md` (R1 to R17) lists what the policy must match. No Privacy Policy route, breach process or privacy contact found at `main`. Never claim COPPA compliance without qualified legal review. |
| **CAE (characters and avatars)** | Partial | Partial | No | No | `LAI_CAE_ENABLED` default off (`base.py:752`). Avatar customisation behind a per-child parent switch (#608, #610, #593). CAE-04 NPC looks for Pirate Pip, Keeper Quill and Professor Orion are on `main` (#609, merge `eb885290`): local only, seeded by `seed_npc_cae_looks`, **Integration Complete is NOT reached** (gap list: draft #648). Open: #630 swap-back, #635 vocabulary, #647 flag-off tests. ADR-097 and ADR-098 are Proposed. Ada and Bo are local-only; no production-safe humanoid exists. |
| **DS9 (NPC, quest, world adapters)** | Partial | Partial | No | No | Merged unflagged by owner decision (#596); revisit before any deployment. No DS9 engine has its own flag. The independence guard and flag runbook are on `main` (#639); QPE DB tests (#643) and world-state persistence tests (#641) are on `main`. LWE day cycle in Pirate Builder Bay is on `main` (#644, merge `d8e2230e`) behind `VITE_LAI_LWE_ENABLED`, read as exactly `true` (`lweConfig.ts`), default off; nothing in `.github`, `scripts`, `vite.config.ts` or the Playwright configs sets it. The QPE journal API has no mounted client (the live `/quests` page is the legacy route); draft #660 proposes retiring the unmounted client. One-table view: draft #663. |
| **NGE (ALE, WSE, EML, DAD)** | Partial | Partial | No | No | All flags default off: only `LAI_WSE_ENABLED` has a settings line (`base.py:507`); ALE, EML and DAD are read with a False default. Owner QA baseline: `docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md` (#619). No owner NGE QA recorded. |
| **Scoring and economy (stars, Learning Points)** | Partial | Partial | No | No | `LAI_SCORING_ENABLED` default off (`base.py:746`). Economy D1 option C: children see stars, parents see Learning Points and mastery; XP, levels and coins are built but not activated. Merged: #615, #616, #618, #620, and the D6 erasure tombstone backend (#631, merge `a3a34269`, backend only). **The #631 migration must not reach a deployed database before the owner answers the privacy and legal question about the retained hashed set.** Open: backfill dry run (draft #659, counts only), parent erase control not built. Production activation and backfill are not authorized. |
| **Treasure Cove / Treasure Rush** | Yes (code in main) | Partial | Partial | No | Per Trello comments, no tested SHA recorded: owner passed TR01 to TR16 (TC11 closed as not reproducible) and T139 TR01 to TR09. **TR17 failed 2026-12-26; fix merged (#594), no retest recorded. TR18 to TR34 not run;** TR17 to TR29 procedures are in Owner QA Session C (procedures sheet: draft #654). Audio: 13 of 16 required cues exist (local only); the 3 music cues wait for owner decisions D1 and D10 (draft #661). |
| **Crocodile Creek** | Yes (code in main) | Unverified | Yes | No | Per Trello comments, no tested SHA recorded: owner passed CC01 to CC33 (card #288 comment 2026-12-18 and later). |
| **Pirate Builder Bay and Sprouts entry** | Partial | Unverified | No | No | Sprouts 3D entry (#604) merged. LWE day cycle behind a flag (above). Harbor, bridge and bay retest list is on `main` (#637). No owner result recorded. |
| **Storykeeper's Castle and audio** | Unverified | Unverified | No | No | No owner result recorded. The 18 castle audio files do not exist; the castle is silent by design until the owner decides CC0 sourcing and music (draft #661). The castle lectern flake is fixed on `main` (#658). |
| **Asset engine and licensing gate** | Yes (code in main) | Partial | No | No | Licence publish gate enforced; ADR-098 pins four assets by SHA-256, local only. Feather: procedural feather shown, CC-BY feather and `npc-pip-pirate` quarantined; CC0 replacement is open (draft #662). Card #587 acceptance is not met (B1). |
| **Infrastructure and deployment** | n/a | n/a | n/a | No | Nothing is deployed from this programme. Deploy workflows ran on pushes to `main` since the merges; the test job of Deploy Django (EC2) failed on the registry limit and its build and deploy jobs were skipped (B3). The hosted dev environment and the five ordered AWS approvals are documented plans only; no AWS change is authorized. The owner should confirm `LAI_DEPLOY_ENABLED` and `LAI_DEV_NATIVE_ENABLED` (repository variables an agent cannot read). |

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

Main CI (workflow `CI`, read with `gh run list` on 2026-12-31): the runs on `6ef64020` to `4e3906e1` failed (the causes I identified were the Docker registry limit and, from 2026-12-31, the calendar-dependent analytics tests; I did not read the cause of every run). The first green run is `cc5deac0` (#666), followed by green runs on `f9ca4e44` and `1126772e`. The runs on `5cf7e8b0`, `d8e2230e`, `fd695a34`, `c9d95ca4` and `722e48f1` were still in progress when this was written; re-read before relying on them. Whether the CI Python job still hits the "Data limit exceeded" Docker failure after #628 is not yet established: no run has been read to a green or red result for that cause. The Deploy Django (EC2) test job did hit it (B3).

## 5. Open PRs at `main` `722e48f1`

Heads are read from the GitHub API on 2026-12-31 and move when authors push; re-read before relying on one.
"Review" is LAI-14's verdict at that head. **Approved is always conditional on 3 green CI jobs on that exact
head, and none of these is authorized to merge without the owner's "Merge N".**

### 5a. Reviewed and approved, ready for the owner's merge decision (code and tests)

| PR | Head | Note |
|---|---|---|
| #629 | `fa252ff4` | Route matrix test (LAI-11). |
| #630 | `7ec93588` | CAE-09 swap-back admin action (LAI-09). |
| #635 | `328838e2` | CAE D4 animation vocabulary (LAI-09). |
| #642 | `3912e3a7` | OIE-05 Bay adapter behind `VITE_LAI_OIE_ENABLED` (off). |
| #647 | `6d4707a8` | CAE-12 flag-off regression tests. |
| #659 | `f52f453a` | #212 part 2, backfill dry-run counts (stacked on merged #631). |
| #664 | `569d3c46` | NBDE-16 phase 1: three DRAFT harbour seeds, excluded from `seed_all`. |
| #667 | `bc3926b1` | CI: the same retried PostgreSQL pull for `deploy-django-ec2.yml` and `deploy-dev-native.yml`. Authored by LAI-14, approved by LAI-12 (conditional on 3 green CI). **Gated on the owner confirming the deploy gate variables** (`LAI_DEPLOY_ENABLED`, `LAI_DEV_NATIVE_ENABLED`): the merge touches both workflows' own trigger paths. LAI-12 asked for one more assertion that a retry loop exists. |

### 5b. Reviewed and approved, docs only

#632 `453603c0` (DS9 audit), #634 `3d70b3fe` (ADR-099), #636 `023bb09c` (D-NAV-5 one-pager), #638 `0fcccc98`,
#646 `e703cf59` (ADR-097/098 entries), #648 `bb1401fd`, #649 `3c6e63c4`, #650 `443c13fd`, #651 `991671fe`,
#652 `e0235dd3`, #653 `d09b1bc5`, #654 `e7438064`, #655 `0e075489`, #661 `50cc32bc`, #662 `18a7eb08`,
#663 `93da86c9`, #665 `7986669a`, #668 `2447737c` (ADR-092 registry row and section, Proposed).

### 5c. Decision or work needed first

| PR | Head | State |
|---|---|---|
| #660 | `99ebd4fa` | Retire the unmounted quest-journal UI. Approved, but deleting code is an **owner decision**. |
| #656 | `e6f7438f` | Card #587 fix, still red in the acceptance suite at test 8 (404 `place_not_found` for a secret Place). Not a candidate to merge as a fix; the card's acceptance is not met. |

### 5d. Stale drafts: proposed disposition (proposed, not decided)

Judged from each PR's body, mergeability and whether its content is in `main`; the code of none was
reviewed. The manager takes the "close" items to the owner; nothing is closed without that.

| PR | Proposal | Reason |
|---|---|---|
| #568 | Close as superseded | ADR-097 is already in `docs/DECISIONS.md` on `main`. |
| #554 | Close as superseded | ADR-091 is already in the registry. Merging would also reset "next free" to 092 while `main` says 100. |
| #526 | Close as superseded | "DO NOT MERGE" aggregate (216 files, baseline `ec2c2198`); its source PRs merged. |
| #340, #337 | Keep; merge as record docs after a freshness check, or ask the owner | EML-01 and EML-07 audits, neither file is in `main`. |
| #343, #344 | Keep as backlog | EML-03 and EML-04 code, not in `main`; deferred EML pieces. |
| #384 | Keep as post-release backlog | v1.1; the file it touches moved on `main`, so it needs a rebase. |
| #226 | Keep; rebase and merge as a record doc, or have LAI-13 confirm | Asset Engine audit, cited by Trello cards, not in `main`. |
| #211 | Keep; needs a full independent review | Asset library code with licensing implications. |
| #345 | Owner decides | Automated hand-off artifact for an old card; cannot tell without the card. |

## 6. Engineering blockers and release-blocker candidates

| Id | Blocker | Owner of fix | Reviewer | State |
|---|---|---|---|---|
| B1 | Card #587: `npc-1-admin.spec.ts` fails in the **acceptance suite only** (not run by CI). Provenance is fixed in draft #656, but test 8 fails with 404 `place_not_found` for the secret Place `fossil-ridge-camp` (the spec predates the secret-Place gate). The regression test that a fixture without provenance is still refused is not in the PR. Never weaken the gate. | LAI-14 with LAI-13 | LAI-12 | Open, acceptance not met |
| B2 | Card #411: Playwright `webServer` 60 s timeout. Fixed on `main` by #625 (build before Playwright). A cold-start run on the original dev host was not verified. | LAI-14 | owner | Merged, acceptance unverified |
| B3 | CI "Initialize containers" Docker pull flake. `ci.yml` is mitigated on `main` (#628). `deploy-django-ec2.yml` and `deploy-dev-native.yml` still use a registry service container; draft #667 fixes them. | LAI-14 | another reviewer | Open |
| B4 | AU08 (child sign-in): failed, **not reproduced, cause unknown**. One lead only: a throttled request on the parent management page shows the same wording (`signInManagementApi.ts:251`; `child_account` throttle 30/min). A sign-out race (the sign-out request failure is swallowed and the cookie survives) is a separate finding. The owner needs the capture procedure from LAI-13. | LAI-13 | LAI-14 | Open |
| B5 | TR17 retest not recorded; TR18 to TR34 not run. Procedures are written (draft #654, Owner QA Session C). | owner (run) | LAI-11 | Waiting for the owner |
| B6 | D6: erased scoring awards come back on the next reconcile. Option A is approved for development and non-production testing; the backend is on `main` (#631). The privacy and legal question is open, so the migration must not reach a deployed database. | LAI-12 | LAI-14 | Open (owner and legal) |
| B7 | Privacy Policy page, consent wording M1 to M8, breach process, privacy contact absent at `main`. | LAI-13 | owner and legal | Not started |
| B8 | No production-safe humanoid: Ada and Bo are local only (ADR-098); Finn undelivered; the six avatars need original or verified-CC0 assets (brief on `main`, #645). | owner | LAI-14 | Waiting for the owner |
| B9 | Calendar-dependent tests: two analytics tests broke on 2026-12-31 (fixed, #666). ISO-string date fixtures in other apps (for example assets acquisition and licence dates) were not scanned. | LAI-11 or LAI-14 | | Open follow-up |
| B10 | Deploy gate variables unconfirmed (`LAI_DEPLOY_ENABLED`, `LAI_DEV_NATIVE_ENABLED`): an agent cannot read them. | owner | | Owner to confirm |

## 7. Owner QA

The consolidated checklist is `docs/qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md` (#657, merged
`722e48f1`), Sessions A to F: A authentication and child sign-in; B Welcome Harbor, character picker and CAE; C Pirate's
Leap TR17 to TR29; D Harbor, bridge and Pirate Builder Bay; E NGE baseline and a Crocodile Creek look; F scoring.
It supersedes `docs/qa/OWNER_QA_MASTER_2026-12-30.md` and the closed draft #576. Previously recorded passes
are preserved. Three one-line owner confirmations are still owed, not retests: **WH01 to WH08 at pin
`f0b9f4a5`**, **AU01** (no recorded result), and **the TR18 to TR29 numbering**. Rows that need unmerged work say so (#630, #659;
Q06-02e and f are not runnable). No section was verified by anyone against a running app.

## 8. Outstanding owner decisions

Ready to merge flags (section 5a, 5b) are not decisions; these are:

- ADR-091 to ADR-099 are all **Proposed**; none is accepted (packages #633 merged and #634, #646, #668 open). Merging them does not accept them.
- D6 privacy and legal question on the retained hashed set; D2 flag names; D4 NPC vocabulary (#635); D-NAV-5 (#636).
- D1 (Treasure Rush music), D10 (shared audio publication), castle CC0 sourcing (#661).
- Feather: accept the procedural feather for the release candidate, or wait for a CC0 model (#662).
- Retire the unmounted quest-journal UI (#660).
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
6. Draft PR sprawl (40 open PRs when counted with `gh pr list` on 2026-12-31) obscures what is live; triage in section 5d.

## 10. Next actions

1. LAI-14: keep reviewing each PR at its exact head; read CI on `main` after each merge.
2. LAI-14: DS9 activation and deployment-safety audit (inputs: #639 on `main`, #663).
3. LAI-14: card #587 (B1) and the ISO-date fixture scan (B9).
4. LAI-09 to LAI-13: their PRs, as they arrive; LAI-13 owes the AU08 capture procedure and the log-content guard.

## 11. Update log

| Date | Change |
|---|---|
| 2026-12-31 | Skeleton created against `main` `2e096f48`. |
| 2026-12-31 | Second version against `main` `722e48f1`: merges since #624, open PR table by readiness, blockers B1 to B10. |
