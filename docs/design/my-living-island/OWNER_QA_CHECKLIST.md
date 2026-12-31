# My Living Island, Phase 1: consolidated Owner QA checklist (MLI-08, draft)

Status: draft by LAI-14 from spec sections 14 and 14.1 (SPECIFICATION.md, in PR #675; update this pointer when #675 merges)
(commit a5a69993, branch claude/happy-hopper-nfj7c3). Nothing here has been run. Only the owner passes Owner QA.
No implementation exists yet; it cannot be used until MLI-02 to MLI-07 are on a tested head. Owner decisions D5, D6 and D10 are still open.
Until D5 (the lighthouse asset) is answered, QA04 to QA07 and QA10 cannot run, because they need a real lighthouse and its appearances.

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
conflicting selections, deleted or retired content, existing deletion pathways. The deletion case waits on the
owner's answer to the erasure/privacy question (D6), still open.

## Gates (kept separate, spec 14.2)
Development Complete | Integration Complete | Owner QA Passed (owner only) | Production Ready. This checklist can
at most support Owner QA Passed for the Phase 1 scope; it does not authorize merge, activation or deployment.

## Not yet decidable (from the cards and spec; goes to LAI-10's audit and the owner)
Flag name and default off; ADR numbers (reserve in the main registry first); release-candidate scope (lighthouse only,
or MLI-09 demonstrations too); dependence on ADR-091 to ADR-099 (all Proposed); exact main SHA at the implementation
baseline; the erasure/privacy answer; supported touch device for QA12.
