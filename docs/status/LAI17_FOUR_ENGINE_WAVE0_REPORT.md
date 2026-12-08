## LAI-17: Four-engine initiative, Wave 0 audit and Wave 1 dispatch (2026-12-07)

Status: report. Base `main` `5c53ef9a` (after #293). Evidence comes from code on `main`, `gh`, Trello
and the orchestrator job database, read-only. Four read-only audits fed it: Game, Asset, AI and
Navigation. Nothing here records owner acceptance. "Merged" means on `main`; "Dev Complete" means
a card is in Development Complete or Owner QA.

### A. Engine status matrix

| | Game Engine | Asset Engine | AI Engine | Navigation Engine |
|---|---|---|---|---|
| Core status | `@lai/game-engine` v0.2.0 merged (#44 and later) | Library, validation, versions, dependency registry, delivery code merged; **nothing deployed** | Pipeline, providers and routing (#281), cost controls (#287), learning profile (#284), NPC asks (#293) merged | Fragments on main; the typed destination registry exists only on the unmerged LAI-NAV-04 branch |
| Owner-accepted | GE-090 (2026-11-22); GE-072/073/073F/074/077 | Asset Library local QA (2026-11-05) only | AI-03 (2026-12-07); ADR-044 rate limits | none |
| Awaiting owner | ~25 GE and scoring cards in Owner QA; ADR-059/060/063/077/078 Proposed | W2 checks §25.5; ENV-01 to 06; LAMBDA cards | AI-16, AI-17, AI-05/05b; cache switch; ADR-049 | NAV-01/03/06/07 Dev Complete; QA 01 retest |
| P0 | none inside the engine package; navigation P0s (column 4) | LAMBDA-011 dev acceptance, LAMBDA-012, LAI-1002/1004 (all deployment); TR2-07 Creek asset publication | none blocks a child; the game is playable with AI off | NAV-04 contract (no PR); #286 failing CI; #289 failing Prettier; Welcome Harbor LAI-2201 rework; server gates G1/G2 (#290) |
| P1 | GE-076 runtime swap unowned; no browser acceptance re-run on main; sinking platform (JMP-04); ER-10 carry and ER-11 mechanisms; LAI-2104S terrain ground height (blocks the Sprouts gate and Phaser retirement) | AM-16 delivery; licence gate for models and audio (R14); ENV-07 to 10 rollout; library fields in scene manifests (R3) | Settings not declared in `base.py`; AI-02 has no ADR or status file; Adventure Engine not used by any host; AI-04 not merged; T68 deployed Guardrail blocked on LAI-1002 | Objective markers (#234 conflicting, gated on FP-P0-D); no whole-graph validator; no server destinations endpoint |
| P2 | Flaky tests D1/D9; perf harness; freeze 1.0.0 | CloudFront AM-11; terrain blend; material preview; LOW tier | `ai.cost` alarms; prices unset; spoken NPC answers | Navmesh, minimap, NPC pathing (Phase 2) |
| Readiness | **Not ready for maintenance.** Gaps: navigation P0s, desktop and tablet acceptance on main, GE-076 owner, ER-10/11 ruling, stale docs, owner QA sweep | **Not ready for maintenance.** Gaps: licensing gate, deployed verification, manifest consumption of library assets (R3) | **Active development.** Met: isolation, fallback, no state override, one NPC (dev). Partly met: docs, observability, cost, safety, adaptive adventure | **Active development, P0** |
| Recommendation | Stabilize, then maintenance after the exit gaps close | Stabilize; track deployment as an infrastructure blocker | Continue AI-04 → AI-06 → AI-07 → AI-18 → AI-08 | Merge the P0 PRs first; then NAV-ENGINE-01 to 04 |

### B. Agent assignment matrix (orchestrator workers LAI-09 to LAI-16)

All eight worker worktrees were brought level with `main` `5c53ef9a` on 2026-12-07; they had been 65 or more commits behind. LAI-09's branch was merged with `main`, keeping `main`'s version of three conflicting AI-05 files.

| Agent | Engine (brief) | Just finished | Next (Trello) | Depends on | Branch / PR |
|---|---|---|---|---|---|
| LAI-09 | AI core | LAI-AI-04 adaptive challenges (reviewed below) | [LAI-AI-20](https://trello.com/c/pkzOVMIf): declare AI settings | none | `feature/LAI-AI-04-adaptive-challenges` |
| LAI-10 | AI adaptive learning | LAI-CORE-T74 Learning Journey (reviewed below) | LAI-CORE-T78 parent insights (already Ready, eligible) | AI-03 (Complete) | `feature/LAI-CORE-T74-learning-journey` |
| LAI-11 | Game Engine | LAI-CORE-T108 reconciliation, docs only: **Blocked**, PR #295 | [GE-STAB-01](https://trello.com/c/4BOzkIVz): engine docs and Treasure Cove exit test | manual release of T108 | #295 |
| LAI-12 | Navigation, world graph | LAI-JMP-14: **Blocked** on LAI-0805, no code | [NAV-ENGINE-01](https://trello.com/c/JphjTJM7): graph validator | manual release of JMP-14 | none |
| LAI-13 | AI NPC intelligence | none | none dispatched. Navigation explanations wait on NAV-ENGINE-02 | NAV-ENGINE-02 | none |
| LAI-14 | Asset Engine | none | [ASSET-NAV-01](https://trello.com/c/6nkXor6f): navigation metadata contract | none | dispatched |
| LAI-15 | Navigation guidance | none | [NAV-ENGINE-03](https://trello.com/c/Wh4e8S1a) (Backlog) | #289, #234 rebase, FP-P0-D | none |
| LAI-16 | Integration QA | none | [ENG-QA-01](https://trello.com/c/Z4jzDxOL): contract matrix and reference adventure | none | dispatched |
| LAI-17 | Brief: portals and traversal | n/a | [NAV-ENGINE-04](https://trello.com/c/j1KPzXEV) (Backlog), **owner to assign** | see conflict 1 | n/a |

Allocation conflicts needing an owner decision:
1. **LAI-17 is the integration coordinator.** The orchestrator manages only LAI-09 to LAI-16 (a standing rule). NAV-ENGINE-04 needs an owner: LAI 12 after NAV-ENGINE-01, another worker, or an interactive LAI-17 session.
2. **Existing cards carry the old allocation.** AI-06, AI-07 and AI-14 are on LAI-09; AI-08 to 13 and AI-15 on LAI-10; AI-18 on LAI-15; ENV-10 on LAI-16; LAI-2202/2203 on LAI-12. Under the brief, AI-06 belongs with LAI 10 and AI-18 with LAI 16. Their metadata is unchanged until the owner confirms, because none of them is eligible yet.
3. **Worktree folder names are historical** (for example `lai-13-asset-processing`). Only the names are wrong; this has no functional effect.

### C. Adventure dependency matrix

| Adventure | Blocker | Type | Major or optional |
|---|---|---|---|
| Welcome Harbor | LAI-2201 hub, bridge and 12 interactions (Rework); NAV-04 | Navigation | **Major (P0)** |
| | Dock, bridge, signs, boats | Missing assets | Optional (P2) |
| Treasure Rush / Crocodile Creek | Slice: no engine blocker. TR2-07 asset publication (10 models, 33 sounds local only); Snappy commission | Assets; owner decision | **Major for TR2 (P0)** |
| | TR2-03 to 05 need ER-10/11/12/13/15/16 | Game Engine; owner ADRs | Major for later phases |
| | Owner feel QA (ER-05/08), #134 open | Owner QA | Major |
| Pirate Builder Bay | Direct entry, NAV-01 #286 (CI failing), LAI-2202 | Navigation | **Major (P0)** |
| | J2/J3 need ER-10; crane needs ER-12 (excluded by ADR-078); barrels need ADR-078 | Game Engine; owner | Major for redesign |
| Storykeeper Castle | Entry and rooms, NAV-02 #288 (owner OK to force-push) | Navigation; owner | **Major (P0)** |
| | 18 audio cues, Ember rig, Orion model | Missing assets | Optional (P1) |
| Castle 2.0 | CR-1 (ER-11), CR-2/3/6/7 not built (#174); literacy #175 | Game Engine; adventure | Major for 2.0 |
| Firepeak | Direct entry, NAV-03 #289 (Prettier); #290 progression; owner retest (#100) | Navigation; owner QA | **Major (P0)** |
| | Firepeak 2.0: FP-N1 to N3; 38 asset ids without files | Game Engine; assets | 2.0 only |
| North Pole | Entry, NAV-03 #289; North Pole exit label (owner) | Navigation; owner | **Major (P0)** |
| | NP 2.0: NP-N1/2/3/5, ER-13 ADR; 46 asset ids | Game Engine; assets | 2.0 only |
| Wonderwild, others | Sprouts 3D route (LAI-2203) waits on LAI-2104S terrain | Game Engine | Major for Phaser retirement |
| All realms | 6 production player avatars missing | Missing assets | Major before production |
| All realms | Deployed asset delivery and dev platform not verified (LAI-1002/1004, LAMBDA-011, AM-16) | Infrastructure | **Major before production** |
| AI in any realm | AI-08 pilot chain; live Bedrock (T68) | AI Engine; infrastructure; owner | Optional for release (playable without AI) |

### D. Release readiness (mid-January 2027)

- **Must finish before production:**
  - the navigation P0 set (NAV-04 to NAV-08, LAI-2201/2202) through the matrix retest;
  - server gates G1/G2 (#290);
  - TR2-07 asset publication;
  - the dev platform and asset delivery verified (LAI-1002/1004, LAMBDA-011/012, AM-16);
  - player avatars;
  - a desktop and tablet browser acceptance run on the integration candidate;
  - the owner QA sweep of P0 adventures;
  - licence remediation for committed assets (`feather` CC-BY, `npc-pip-pirate` provenance).
- **Can be deferred:**
  - the 2.0 redesigns (Castle, Firepeak, North Pole beyond their slices);
  - ER-12 and ER-13;
  - navmesh, minimap and NPC pathing;
  - terrain blending, CloudFront AM-11, LOW-tier assets;
  - the AI realm chain (AI-08 onward) and live Bedrock, since the game is playable with AI off.
- **Adventure agents can work independently now on:**
  - content inside existing manifests and seeds;
  - Question Studio content;
  - NPC releases;
  - environment rollout once ENV-07 starts.
- **Still preventing independent adventure development:**
  - no typed portals or destination graph (NAV-ENGINE-02 and 04);
  - ER-10 carry and ER-11 mechanisms;
  - layout authoring (LAI-0805);
  - library fields in scene manifests (R3).
- **Game Engine maintenance mode:** achievable after the exit gaps in section A close. Engine-core P0s are already clear.
- **Asset Engine maintenance mode:** achievable in code. In practice it depends on deployment verification and the licence gate.
- **Owner decisions:** see the list at the end.
- **Owner QA:**
  - #293 browser QA;
  - AI-16 and AI-17;
  - the NAV QA 01 retest;
  - about 25 GE and scoring cards;
  - Asset W2 checks and ENV-01 to 06;
  - T287 feel QA.

### E. Integration report

- **Base:** `main` `5c53ef9a`.
- **New PRs from this review:**
  - #295 T108, docs;
  - AI-04 and T74 PRs, linked on their cards once open.
- **Open P0 navigation PRs and recommended merge order:**
  - order: NAV-04 (PR to open, rebase onto `main`), #290, #285, #286, #288, #289 (with 03b and the LAI 02 union), #291, #292 (retarget to `main`), #234 last;
  - regenerate `content/exported/*` and `tests/golden/director-content.json` after each merge, never hand-resolve them.
- **CI today:**
  - #285, #288, #290, #291 green and clean;
  - #286 fails Prettier plus `test_adventure_launch.py::test_quests_stay_island_owned_and_are_still_offered_in_the_3d_area`;
  - #289 fails Prettier;
  - #234 conflicts with `main`.
- **No integration candidate branch** was cut. It should follow NAV-04's PR.
- **Risks:**
  - navigation hotspot files shared by five PRs;
  - AP-05 #263 overlaps `discovery.py` and `serializers.py`;
  - deployed infrastructure is unverified;
  - a long owner QA queue.

### Owner decisions (consolidated)

1. **Assign NAV-ENGINE-04** (LAI-17 conflict) and confirm the reassignment of AI-06 (to LAI 10) and AI-18 (to LAI 16).
2. **Manual release window for JMP-14 and T108.** The service must be stopped briefly so LAI-11 and LAI-12 can take their next cards.
3. **Navigation:**
   - open the NAV-04 and NAV-05 PRs;
   - authorize the #288 force-push;
   - the North Pole exit target;
   - FP-P0-D, which gates #234;
   - a card to protect BRIDGE_REPAIRED;
   - Bolt's Workshop 3D.
4. **Game Engine:**
   - ratify ADR-059/060/063/077/078;
   - the JMP-04 sinking barrel;
   - the ER-10/11 scope ruling, and ADRs for ER-12/13;
   - an owner for GE-076;
   - Engine 1.0 freeze;
   - LAI-0805.
5. **Asset Engine:**
   - authorize the dev deploy and live checks (LAI-1002/1004, LAMBDA-011, AM-16);
   - texture art direction;
   - the licence gate for models and audio;
   - `feather` and `npc-pip-pirate`;
   - asset budgets (#226);
   - new tools (gltfpack, toktx, basisu);
   - commissions: Snappy, music, Ember, avatars.
6. **AI Engine:**
   - accept AI-16, AI-17 and AI-05/05b;
   - the cache;
   - live Bedrock (T68);
   - a second provider (needs privacy and terms review);
   - enable the Adventure Engine;
   - whether the Director honours the parent's adaptive switch;
   - ADR-049.

### Stale Trello records found (to correct, not archived)

- **AI cards:**
  - AI-02B (fM5U9ciJ) sits in Complete although its own comment says none of its work was done;
  - AI-02 was moved to Complete before #284 merged;
  - AI-05 still says "draft #293" (merged);
  - AI-00 is an epic sitting in Ready.
- **Game Engine cards:**
  - TR2-01 (omgOyIHK) description says Backlog while the card is in Complete;
  - GE-001 (ty0bjwmu) blockers are stale;
  - JMP-01d/e/f are three Blocked cards for one scope;
  - two cards are labelled "LAI-JMP-01e";
  - JMP-01b sits in Ready but cannot start.
- **Navigation cards:**
  - NAV-02, NAV-05 and NAV-08 sit in Ready although their work exists;
  - LAI-2202 duplicates NAV-01;
  - LAI-2201 points at the stale #126.
- **Asset cards:**
  - SsLOvIfC and u2QXpcEM have stale status YAML;
  - BgiQDaKv says the closure report is not yet on `main`, but it is.
