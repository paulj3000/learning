# DS9 engines: one table (on main, production caller, flag, owner decision)

- **Status:** Finding, one source for LAI-14's activation audit and the ADR-091 to ADR-096 owner package
- **Owner:** LAI-10, Production Readiness follow-through
- **Baseline:** `main` dc4c2f21 (the first audit, `docs/status/ds9-adoption-audit.md`, used 2e096f48)
- **Last reviewed:** 2027-01-01 against main dc4c2f21 (244 commits after the earlier read at 4e3906e1): engine rows, flags, PR states and ADR statuses were re-read, and the changes are listed below

Words are kept apart on purpose. "On main" is code that exists. "Production caller" is a route, hook,
signal or command that runs it. Neither means Integration Complete, Owner QA Passed or Production
Ready. This document is docs only; nothing was run for it beyond reading code and `git` history.

## What changed on main since the first audit

**Since 4e3906e1 (the previous read of this table) up to dc4c2f21.** Re-read 2027-01-01 with `git diff --stat` over the same paths. DS9 engine code that changed: OIE-05 merged (#642: `react/src/features/game-engine/interaction/oieConfig.ts` and `manifestInteractables.ts`, flag `VITE_LAI_OIE_ENABLED`, off; nothing imports either outside their own test, so the OIE is still not wired into any realm); CAE D4 added animation states to the NPC vocabulary (`lai/apps/npcs/vocabulary.py`, `CONTRACT_VERSION` still 1). `apps.quests` changed for My Living Island, not for the QPE: `QuestListView.delete` (`lai/apps/quests/views.py`) now also removes an island selection in the same transaction (D6). My Living Island Phase 1 (#695 to #704) is on main; it is not a DS9 engine, and its server flag `LAI_MY_ISLAND_ENABLED` defaults ON in code (owner decision 2026-12-31). The QPE, NBDE, LWE, LAE and CAPE rows are unchanged from the earlier read; the quest-journal client still has no importer outside its own folder.

**Earlier changes (2e096f48 to 4e3906e1).**

Between 2e096f48 and 4e3906e1 **no DS9 engine code changed** (checked with `git diff --stat` over
`apps/quests`, `apps/npcs`, `apps/living_world`, `apps/analytics`, `apps/cape`, `game/src/interaction`,
`game/src/environment` and the matching React features). What did merge: CAE NPC looks (#609, not one
of the six), the QPE DB regression tests and the new QPE-13 real-database tests (#643), world-state
persistence tests (#641), the #212 erasure tombstone (#631, scoring track), CI and QA docs.

**One correction to the first audit.** It listed the QPE Quest Journal as mounted at
`/island/:childId/quests`. That route renders the legacy `routes/QuestJournal.tsx` (built from
`features/quests`). The QPE-12 client under `react/src/features/quest-journal/` has **no importer
outside its own folder** (grep on main), so the new `quest-journal/` API has no mounted client. LAI-12's
draft #660 proposes retiring that unmounted client; that is consistent with this finding.

## The table

| Engine | On main | Production caller today | Needs a flag? | Open work (draft PRs) | Owner must decide |
|---|---|---|---|---|---|
| **QPE** (ADR-091) | Engine, registry (chains for Treasure Rush, North Pole, Firepeak), journal API, DB tests incl. QPE-13 slice (#643) | Server only: `QuestJournalView` answers `quest-journal/`, but no React caller is mounted. Realm gameplay uses `apps.quests.services`, not the engine class. `get_cross_realm_quest_state` has no caller. | Not now: read-only, nothing writes. A client that reads it should be behind a build flag until it replaces the legacy journal. | #660 (retire the unmounted client). QPE-09 realm adoption and the QPE-13b demo (Trello #594) not started. | Journal surface: swap the live route to read the QPE API, or keep legacy. Accept the QPE-13 engine slice independently (owner already said yes if criteria met; they are met, see #643). |
| **NBDE** (ADR-092) | NPC Manager runtime, CAE looks (#609) | Yes in Treasure Rush, North Pole, Firepeak, Castle (`useNpcSceneHost`, `useCastleNpcs`). Legacy NPC paths remain in Welcome Harbor, Pirate Builder Bay, Wonderwild, Dragon's Sanctuary, Fossil Ridge, Bolt's, Clockwork Harbor. Adapters to LWE, QPE, NGE are Protocol stubs with no importer. | No flag of its own. A published NPC release is the gate (none published means the realm shows its legacy NPCs). `LAI_CAE_ENABLED` gates only appearances. | NBDE-16 placements (LAI-12): #664 and #665, open drafts at 2027-01-01. Welcome Harbor Pip has no NPC Manager row. | Placement architecture (owner already prefers centralized, with documented exceptions). Pip migration approach. Production body models (Ada and Bo are local only, ADR-098). |
| **LWE** (ADR-093) | Engine capability, profile model and API (204 today), React hooks | One, flag off: the Pirate Builder Bay manifest binds a living-world extension only when `VITE_LAI_LWE_ENABLED` is exactly `true` (#644, merged d8e2230e). `livingWorldCapability` is still registered nowhere; `features/living-world` has no importer. | Yes, a client build flag: `VITE_LAI_LWE_ENABLED` (off, exact `true`, merged in #644) for Pirate Builder Bay only. The server gate is a published `RealmEnvironmentProfile` (none exist). | Bay day cycle merged (#644, flag off). Weather, events, audio, NPC and QPE context not done. | Whether the flag is on in Owner QA builds (recommend yes after review). ADR-093's reference to `docs/lwe/ADR-093-lwe.md` is dangling; registry and section statuses are inconsistent: ADR-092 (#668 fixes the row and adds the missing section) and ADR-094 (registry row Proposed, section said Reserved; #668 corrects the section line). |
| **OIE** (ADR-094) | Registry and focus system; prompt UI | Registry only in Treasure Cove. Prompt overlay and `useInteractAction` only in the dev playground. No Django side. The OIE-05 reader and pure Bay adapter helper are on main (#642, merged) but no code imports them. | Yes, a client flag, on main since #642: `VITE_LAI_OIE_ENABLED` (off, exact `true`), `oieConfig.ts`. No consumer yet. | None open; wiring the Bay adapter to a scene is not started. Raycast-vs-nearest-radius focus can disagree (LAI-11's note). | Accept the contract as opt-in; decide realm adoption per realm, later (recommendation in the ADR package). |
| **LAE** (ADR-095) | `apps.analytics`, routes under `children/<id>/analytics/`, signal on `SkillEvidence` | **Yes**: parent dashboard `LearningAnalyticsPanel`; realm-agnostic. The AI Adventure Engine route has no React caller. | No flag for analytics (always on, read-only). The adventure director is gated by `LAI_AI_ADVENTURE_*` (off). | None for analytics. | Accept ADR-095 (recommendation: accept; it never writes progress). |
| **CAPE** (ADR-096) | `apps.cape` registry, admin, two commands, CAE publishing hook | Registry bootstrap, admin, commands and CAE publishing only. No URLs, no React, no realm publish path. | No flag; unused by realms. | CAPE hooks deferred; CAPE-08 blocked on LAI-0805 (spatial layouts). | Accept as a contract only, or hold until a realm publishes through it. |

## PR state, read from the GitHub API on 2027-01-01

State and head come from `gh pr view`, not from titles. A head moves when the author pushes, so
re-read before relying on one.

| PR | What | State | Head |
|---|---|---|---|
| #609 | CAE NPC migration | merged, merge eb885290 | 27ecf245 |
| #631 | #212 erasure tombstone (scoring track) | merged, merge a3a34269 | 8598e438 |
| #632 | DS9 adoption audit | merged, merge 163c4229 | 453603c0 |
| #633 | ADR-091 to ADR-096 owner package | merged, merge c9d95ca4 (the ADRs are not accepted by the merge) | 116044d6 |
| #639 | DS9 independence guard and flag runbook | merged, merge 1126772e | 4420f76f |
| #640 | CAE real-GPU and tablet QA procedure | merged, merge 5cf7e8b0 | e75973b1 |
| #641 | world-state persistence tests | merged, merge f87c852f | eb4bee53 |
| #642 | OIE-05 bay adapter, `VITE_LAI_OIE_ENABLED` | merged, merge 8a1a2897 | 3912e3a7 |
| #643 | QPE-13 verification and revived QPE DB tests | merged, merge 6ef64020 | 6dd99c64 |
| #644 | LWE day cycle in Pirate Builder Bay, `VITE_LAI_LWE_ENABLED` | merged, merge d8e2230e | 35a09f98 |
| #645 | CAE avatar sourcing brief | merged, merge fd695a34 | dfd79bb3 |
| #658 | castle lectern test flake | merged, merge f9ca4e44 | d7a2986d |
| #666 | calendar-dependent analytics test fix | merged, merge cc5deac0 | 2a36bcc0 |
| #660 | QPE-12: retire the unmounted journal client | open, draft | 99ebd4fa |
| #664, #665 | NBDE-16 placements (seed drafts, documented exception) | open, draft | 569d3c46, 7986669a |
| #343, #344 | EML-03, EML-04 | closed, unmerged | fd99cbed, 7b7aec49 |

## Flags, in one place

No DS9 engine has a server flag of its own. On main, the engine-related switches are these.
`LAI_WSE_ENABLED`, `LAI_SCORING_ENABLED`, `LAI_CAE_ENABLED` and `LAI_AI_ADVENTURE_*` are defined in
settings from the environment (all off). `LAI_DAD_ENABLED`, `LAI_DAD_AI_SELECTION_ENABLED`,
`LAI_ALE_ENABLED` and `LAI_EML_ENABLED` are **not defined in settings**: the code reads them with
`getattr(settings, ..., False)`, so they are off unless a settings module sets them. The client
build flag `VITE_LAI_CAE_ENABLED` is read on main in `react/src/features/npc-manager/api/caeConfig.ts` (exact `true`, off) and `react/src/features/island-map/three/runtime/createLocationEngine.ts`. `VITE_LAI_LWE_ENABLED` is on main since #644; `VITE_LAI_OIE_ENABLED` is on main since #642 (off, no consumer). Outside the DS9 set, `LAI_MY_ISLAND_ENABLED` defaults ON in code (owner decision 2026-12-31) and is not part of the DS9 off-by-default list. Procedures and the kill switch are in
`docs/engineering/ds9-flag-activation-runbook.md` (merged #639). A test pins production independence
from the NGE flags (#639).

## What is not verified here

- Nothing was run for this table, and no browser or device was used.
- The per-realm NPC content of Pirate Builder Bay, Wonderwild, Dragon's Sanctuary, Fossil Ridge and
  Bolt's was not inspected row by row (unchanged from the first audit).
- I did not review the content of PRs other than my own (#632, #633, #639, #641, #643, #644, #661,
  #662, #663, #668); their state is above.

## Owner decisions in one list

1. QPE journal: replace the legacy route with the QPE client, or keep legacy (and accept #660).
2. LWE flag on in Owner QA builds (yes, after review).
3. OIE: accept the contract as opt-in; adoption per realm later.
4. NPC placement exceptions and the Welcome Harbor Pip approach; production body models.
5. ADR-091 to ADR-096: accept, amend or defer each; fix the registry inconsistencies first (ADR
   package, #633).
