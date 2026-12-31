# Production readiness status (target: release candidate 2027-02-15)

- **Status:** Skeleton, first version. Maintained by LAI-14 (independent review and release quality).
  Nothing here is an acceptance, an authorization or a claim that anything is production ready.
- **Written against:** `main` `2e096f48` (2026-12-31). Every row says what was verified and how; a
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
`lai/config/settings/base.py` at `main`.

| Subsystem | Development Complete | Integration Complete | Owner QA Passed | Production Ready | Notes and evidence |
|---|---|---|---|---|---|
| **Parent auth and child sign-in** | Partial | Unverified | Partial | No | Per Trello comments, not verifiable from the repository: owner passed AU02 to AU07 and AU09 to AU15 (2026-12-25, no SHA recorded). **AU08 failed, not reproduced, cause unknown (B4).** AU01, AU07, AU09 and AU13 are listed both as passed and as outstanding. Production child sign-in stays OFF until privacy, security, consent and legal gates are met (owner decision). |
| **Privacy, consent, COPPA** | No | n/a | No | No | `docs/platform/COPPA_PRIVACY_REQUIREMENTS.md` (R1 to R17) lists what the policy must match. No Privacy Policy route, breach process or privacy contact found at `main`. Never claim COPPA compliance without qualified legal review. |
| **CAE (characters and avatars)** | Partial | Partial | No | No | `LAI_CAE_ENABLED` default off (`base.py:752`). Avatar customisation behind a per-child parent switch (#608, #610). Open: PR #609 (CAE-04 legacy NPC migration, draft). ADR-097 is Proposed. Ada and Bo are local-only (ADR-098, Proposed); no production rights record. |
| **DS9 (NPC, quest, world adapters)** | Partial | Partial | No | No | Merged unflagged by owner decision (#596); revisit before any deployment. Child-session route allowlist and isolation sweep pass at `main`. Activation audit is a pending LAI-14 package. |
| **NGE (ALE, WSE, EML, DAD)** | Partial | Partial | No | No | All flags default off: only `LAI_WSE_ENABLED` has a settings line (`base.py:507`); ALE, EML and DAD are read with a False default. Owner QA baseline: `docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md` (#619). No owner NGE QA recorded. |
| **Scoring and economy (stars, Learning Points)** | Partial | Partial | No | No | `LAI_SCORING_ENABLED` default off (`base.py:746`). Merged: restricted policy (#615), approval refuses unrestricted policies (#618), age-band presentation (#616), My stars panel (#620). D6: the owner approved Option A (2026-12-31, relayed); the plan #621 is merged and the build is draft #631, in review. The privacy and legal question about the retained hashed set is still open, so the migration must not reach a deployed database yet. Backfill (#212 part 2) and the parent UI are not built. Production activation and backfill are not authorized. |
| **Treasure Cove / Treasure Rush** | Yes (code in main) | Partial | Partial | No | Per Trello comments, unverified here: owner passed TR01 to TR16 (TC11 closed) and T139 TR01 to TR09. **TR17 failed 2026-12-26; fix merged (#594), no retest recorded. TR18 to TR34 not run.** |
| **Crocodile Creek** | Yes (code in main) | Unverified | Yes | No | Per Trello comments, unverified here: owner passed CC01 to CC33 (2026-12-18 and 12-26, no SHA recorded). |
| **Pirate Builder Bay and Sprouts entry** | Partial | Unverified | No | No | Sprouts 3D entry (#604) merged. No owner result recorded. |
| **Storykeeper's Castle and audio** | Unverified | Unverified | No | No | No owner result recorded. Audio and playthrough defects are assigned (LAI-12). |
| **Asset engine and licensing gate** | Yes (code in main) | Partial | No | No | Licence publish gate enforced; ADR-098 pins four assets by SHA-256, local only. Card #587 (npc-1-admin spec fixtures without provenance) is open. |
| **Infrastructure and deployment** | n/a | n/a | n/a | No | Nothing is deployed from this programme. The hosted dev environment and the five ordered AWS approvals are documented plans only; no AWS change is authorized. |

## 4. Open PRs at `main` `2e096f48`

This is a snapshot taken at `main` `2e096f48`. Newer PRs opened after it are listed in section 4a. Heads
are the heads at the time of writing; re-read before relying on one.

| PR | Head | State | Note |
|---|---|---|---|
| #609 | `b88ef57a` | draft | CAE-04 legacy NPC migration (LAI-09). Not yet independently reviewed by LAI-14 at this head. |
| #576 | `8a6f4946` | draft | CAE Owner QA consolidated (LAI-14). To be superseded by the consolidated Owner QA document. |
| #568 | `72a28b90` | draft | ADR-097 registry reservation; ADR-097 is already in the registry. See section 4b. |
| #554 | `749f1f10` | ready | ADR-091 reservation; ADR-091 is in the registry. See section 4b. |
| #526 | `d8509ef3` | draft | "DO NOT MERGE" QA-STAB-01 combined RC. See section 4b. |
| #384, #345, #344, #343, #340, #337, #226, #211 | see `gh pr list` | draft | Older drafts. See section 4b. |

Review and CI results for the PRs merged in this period are on each PR; none is repeated here.

### 4a. Opened after the snapshot

| PR | Head | State | Note |
|---|---|---|---|
| #624 | this file | draft | This status file. |
| #625 | `4af79b52` | draft | Card #411: build before Playwright starts. LAI-12 approved, conditional on CI. CI change: owner decision. |
| #626 | `7cfee61a` | draft | Pirate's Leap TR18 to TR29 facts sheet (LAI-11). LAI-14 approved as a facts source. |
| #627 | `cd19c417` | draft | PB08 regression test (LAI-11). LAI-14 approved, conditional on CI. |
| #628 | see PR | draft | Retried PostgreSQL pull in the Python job. LAI-12 approved, conditional on CI. CI change: owner decision. |
| #629 | `94245bce` | draft | Route matrix test (LAI-11). LAI-14 requested one assertion change. |
| #630 | `7e1b618d` | draft | CAE-09 "Swap back" admin action (LAI-09). LAI-14 requested an atomicity test. |
| #631 | `3475221c` | draft | #212 part 1, D6 Option A (LAI-12). In review. |

### 4b. Stale drafts: proposed disposition (proposed, not decided)

Judged from each PR's body, mergeability and whether its content is in `main`; the code of none was
reviewed. The manager takes the "close" items to the owner; nothing is closed without that.

| PR | Proposal | Reason |
|---|---|---|
| #568 | Close as superseded | ADR-097 is already in `docs/DECISIONS.md` on `main`. |
| #554 | Close as superseded | ADR-091 is already in the registry. Merging would also reset "next free" to 092 while `main` says 100. |
| #526 | Close as superseded | "DO NOT MERGE" aggregate (216 files, baseline `ec2c2198`); its source PRs merged. |
| #576 | Close when the consolidated Owner QA document merges | Replaced by it. |
| #609 | Keep (LAI-09) | CAE-04; needs a final head and a full review. |
| #340, #337 | Keep; merge as record docs after a freshness check, or ask the owner | EML-01 and EML-07 audits, neither file is in `main`. |
| #343, #344 | Keep as backlog | EML-03 and EML-04 code, not in `main`; deferred EML pieces. |
| #384 | Keep as post-release backlog | v1.1; the file it touches moved on `main`, so it needs a rebase. |
| #226 | Keep; rebase and merge as a record doc, or have LAI-13 confirm | Asset Engine audit, cited by Trello cards, not in `main`. |
| #211 | Keep; needs a full independent review | Asset library code with licensing implications. |
| #345 | Owner decides | Automated hand-off artifact for an old card; cannot tell without the card. |

## 5. Engineering blockers (known)

| Id | Blocker | Owner of fix | Reviewer | State |
|---|---|---|---|---|
| B1 | Card #587: `npc-1-admin.spec.ts` fails in the **acceptance suite only** (it is not run by CI) because the licence gate refuses its fixtures, which carry no provenance. Fix the fixtures with honest provenance; never weaken the gate. The owner has authorized an isolated local acceptance run to reproduce and verify. | LAI-14 (handed over by LAI-13) | LAI-12 | In progress |
| B2 | Card #411: Playwright `webServer` times out at 60 s before the build finishes. Prefer a separate build step; never skip a test. | LAI-14 | owner (CI change) | Not started |
| B3 | CI "Initialize containers" Docker pull flake on the Python job. Mitigate by retry or pre-pull; never skip a test. | LAI-14 | owner (CI change) | Not started |
| B4 | AU08 (child sign-in): failed, **not reproduced, cause unknown**. The owner saw the generic "That did not work. Nothing was changed.", which means a 4xx with an unlisted code; LAI-13 could not reproduce it on `main` (two-browser Playwright passes). The owner needs the capture procedure from LAI-13. | LAI-13 | LAI-14 | Open |
| B5 | TR17 retest not recorded; TR18 to TR34 not run; TR18 to TR29 procedures not written. | LAI-14 (procedures), owner (run) | LAI-11 | In the consolidated Owner QA package |
| B6 | D6: erased scoring awards come back on the next reconcile (root cause confirmed in code). Option A approved; implementation in draft #631 (in review); the privacy and legal question about the retained hashed set is open. | LAI-12 | LAI-14 | In review |
| B7 | Privacy Policy page, consent wording M1 to M8, breach process, privacy contact absent at `main`. | LAI-13 | owner and legal | Not started |

## 6. Remaining Owner QA

Sessions in the consolidated document (in preparation): A authentication and child sign-in; B
Welcome Harbor, character picker, CAE and avatar preview; C Treasure Cove and Pirate's Leap; D Pirate
Builder Bay, Sprouts and voice-first play; E Storykeeper's Castle and audio; F NGE, DS9 and scoring
where authorized. Previously recorded passes are preserved unless a code change requires a retest.
Until that document merges, the working lists are `docs/qa/OWNER_QA_MASTER_2026-12-30.md` and
`docs/qa/NGE_OWNER_QA_BASELINE_2026-12-30.md`.

## 7. Outstanding owner decisions

- ADR-091 to ADR-099 are all **Proposed**; none is accepted (consolidated package in preparation).
- D6 privacy and legal question on the retained hashed set (Option A itself is approved; build in #631); D2 flag names; D4 NPC vocabulary; D-NAV-5.
- Ada and Bo production rights record; Finn and the six avatar assets (original or verified CC0).
- Revisit the unflagged DS9 activation before any deployment.
- Hosted dev environment; the five ordered AWS approvals; Cognito protection before any Amplify
  decommissioning.
- Privacy Policy and COPPA wording, with qualified legal review.

## 8. Risks to 2027-02-15

1. Owner QA volume (sessions A to F) against owner availability.
2. Owner QA results carry no commit SHA, so what was tested is not reproducible; the new document
   records one.
3. DS9 is unflagged in `main`, so any deployment turns it on.
4. Privacy and legal review is outside engineering control and gates child sign-in.
5. CI flakiness (Docker pull) can delay merges; real-device (GPU, tablet) behaviour is unproven.
6. Draft PR sprawl obscures what is live; triage in section 4.

## 9. Next actions

1. LAI-14: consolidated Owner QA document stage 1 (TR17 to TR29 procedures, from LAI-11's facts sheet).
2. LAI-14: cards #411 and #587 as draft PRs (CI-only evidence; no local Playwright).
3. LAI-14: DS9 activation audit; ADR-091 to ADR-099 decision package.
4. LAI-09 to LAI-13: their PRs reviewed at the exact head as they arrive.

## 10. Update log

| Date | Change |
|---|---|
| 2026-12-31 | Skeleton created against `main` `2e096f48`. |
