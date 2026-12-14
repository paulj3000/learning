# Four-engine final completion report (LAI 09–16)

- **Author:** agent manager for LAI 09–16, under the "LAI Engine Completion Directive — Final Push"
  (2026-12-13).
- **Baseline:** `main` at `86865e2f` (2026-12-14), after the last merge (#479). CI on that commit: all three required jobs green (end-to-end, Python/Django/PostgreSQL, typecheck/lint/unit/build), plus Django tests and checks.
- **Status labels** follow the directive and are kept distinct. Nothing in this report is Owner
  Accepted or Complete unless an owner decision says so. No agent deployed, called AWS, changed a
  deployed database or switched on a production flag.
- **Owner decisions:** OD-1 to OD-41 in
  [owner-decisions-2026-12-12-four-engine.md](owner-decisions-2026-12-12-four-engine.md).
- **Owner QA package:** [docs/qa/FOUR_ENGINE_RC_OWNER_QA.md](../qa/FOUR_ENGINE_RC_OWNER_QA.md)
  (#409, merge `8e62965e`), in the directive's 8 sections.

## Executive summary

All four engines are **Integration Validated** and **Ready for Owner QA**. Every development PR in
the LAI 09–16 set is merged into `main` with the owner's merge authorization, a peer approval at
the merged head, all three required CI jobs green on that head, and a clean merge against the
`main` of the moment. The release candidate (#440, a draft that is never merged) was recomposed as
`main` `6ad10413` with nothing on top, and full CI passed on it (run 49273516745):

| Job | Result on the RC (`970ec110`, = `main` `6ad10413` plus the record file) |
|---|---|
| Typecheck, lint, unit test, build | React: 709 files, 8,100 passed, 0 failed, 0 expected failures. Game: 93 files, 1,197 passed, 0 failed |
| Python, Django, PostgreSQL | 12,457 passed, 65 skipped, 0 failed |
| End-to-end tests | 7 passed, 11 skipped, 0 failed |

The two expected failures that pinned the K6 destination-gate defect now pass as ordinary tests
(#449). Only #384 is excluded, parked after release under D-GE-4 / OD-4.

Work found and fixed during the push, beyond the planned slices:
- **Quests a child could not finish** (pre-existing): every new Pathfinder in light-the-harbor,
  Explorers in repair-the-bridge, all Explorers in tell-a-story-together. Fixed by OD-38 to OD-41
  (#470, #472, #474, #475), with guard tests so the class of defect cannot return (#475, #476).
- **Forgeable world change:** `CLOCKWORK_LIGHTHOUSE_FIXED` could be written by a bare client claim.
  Protected by name (#474, OD-41).
- **A request-shape bug** in AI-07 assembly that could have opened the provider breaker shared with
  children's AI turns. Fixed before merge (#458), and the fake provider now rejects malformed
  requests (#460).
- **Staff AI spend outside the cap:** assembly tokens, retries and fallbacks are now charged to the
  existing staff cap with a never-below-real-use bound (#458). No cap was added or raised.
- **Production could route a child's turn to the fake provider** by misconfiguration. It now
  refuses to start (#462).
- **Started out-of-band quests vanished** from region status. They now stay visible (#469).

## Per-engine status

| Engine | Status | Merged this push (selection) | Remaining (owner) |
|---|---|---|---|
| Navigation (LAI-12, LAI-15) | Merged, Integration Validated, Ready for Owner QA | #313, #323, #325, #328, #318, #326, #327, #314, #376, #397, #378, #398, #405, #431, #433, #435, #438, #449 (K6 fail-closed), #450 (N1 unsaved-work guard), #465 | NAV-ENGINE-04c door anchors deferred after release (OD-33). Owner QA section 2 |
| AI (LAI-09, LAI-10) | Merged, Integration Validated, Ready for Owner QA. AI-04 and AI-05 Owner Accepted (OD-32). AI-08 pilot not started (OD-5) | Safety: #393, #402, #304, #394, #426, #427, #442, #424, #425, #434, #423, #446, #457, #460, #462. Director and assembly: #354, #365, #392, #406, #418, #451, #452, #342, #453, #454, #455, #456, #458, #461. Close-out: #463, #464, #466, #468, #477 | AI-17 close-out (12-18, five steps in readiness §6), AI-18 sign-off (12-19), AI-07 acceptance, T295 and Crocodile Creek playthrough, the four AI-08 plan questions (#468 §6), OD-5 |
| Game (LAI-11, LAI-14) | Merged, Integration Validated, Ready for Owner QA | #388, #399, #369, #306, #315, #408, #386, #410, #432, #400 (layout 12), #459, #428, #429 | Engine API version: stay at 0.2.0 (recommended). #384 after release |
| Asset (LAI-13, LAI-16) | Merged, Integration Validated, Ready for Owner QA. Licence gate: 12 flagged assets, all quarantined; 59 entries complete | #412, #413, #416, #420, #421, #439, #417, #395, #389, #419, #415, #411, #414, #444, #381, #403, #443, #396, #445, #383, #404, #436, #447, #401, #448, #407, #422, #479 (C3 dates; removes two unused, unreferenced generated files `forest-bush.gltf` and `forest-tree.gltf`, recoverable from git history) | A9 Orion fix at a deploy window (OD-34), A10, A8 at each release, npc-pip-pirate keep-or-remove, prodigy.png keep-or-delete, AWS-authorized shared-library audit, Finn creative approval (OD-26) |

Content and quest fixes (owner decisions OD-37 to OD-41): #467, #469, #470, #471, #472, #473,
#474, #475, #476, #478.

## Agent status

| Agent | Status |
|---|---|
| LAI-09 AI Engine Core | Development Complete; all PRs merged. Reviewer of record for LAI-10 |
| LAI-10 AI Adventure Integration | Development Complete; all PRs merged. Blocked on the owner for AI-08 (OD-5) |
| LAI-11 Game Engine Mechanics | Development Complete; all PRs merged; Trello cards record merge SHAs |
| LAI-12 Game Engine Activities (navigation) | Development Complete; all PRs merged; NAV-ENGINE cards updated |
| LAI-13 Asset Processing | Development Complete; all PRs merged. Owner items listed above |
| LAI-14 Asset Management (cross-realm) | Development Complete; all PRs merged and all assigned reviews done |
| LAI-15 Automated QA | RC #440 validated (never merged); Owner QA package merged (#409) |
| LAI-16 Performance Optimization | Development Complete; all PRs merged and all assigned reviews done |

## Merge recommendation

Every PR in the set is already merged in dependency order with owner authorization; there is no
outstanding merge. Out of scope and left untouched: #119, #211, #226, #238, #263, #274, #299, #301,
#337, #340, #343, #344, #345 (LAI 01–08 era), #384 (parked, OD-4) and #440 (the RC, never merged).

## Owner action register

**Decide (no rush):**
1. npc-pip-pirate: keep (document the Tripo and Mixamo provenance) or remove. Recommended: remove.
2. docs/images/prodigy.png: keep and cite it from the castle plans (recommended) or delete it.
3. Engine API version: stay at 0.2.0 until after release (recommended).
4. AI-08: OD-5 and the four plan questions in #468 §6 (treasure spots, flags, question authoring,
   cove first).

**Do (owner only):**
5. T295 and Crocodile Creek playthrough (`docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md`).
6. AI-17 close-out on 12-18, using readiness §6, starting with confirming the `ai.cost v1` alarms
   are live (reported released, OD-28; agents cannot verify).
7. AI-18 safety sign-off (12-19) and AI-07 acceptance.
8. Owner QA with the package, then Owner Accepted per engine.

**Deploy window (owner chooses and runs; none done by agents):**
9. A9 Orion correction (OD-23, OD-34), on `main` at `0dcc4d5b` or later.
10. Treasure Cove scenery: layout 11 and 12 (#417, #400).
11. `question_studio` 0003 migration (one additive table, #458).
12. Content imports for OD-37 to OD-40 (journal note, quest bands, BUILD stages), through an
    approved `load_content` import or ADR-047 revisions.
13. Keeper Quill: the reseed and the two Admin dialogue edits in the same NPC release (#472, #473).
14. #474 note: a lighthouse row outside clockwork-harbor no longer counts (only forged or hand-made
    rows could be affected).
15. AWS-authorized shared-library licence audit.
