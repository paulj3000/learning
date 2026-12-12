# ENGINE-COMPLETION-MATRIX (four-engine completion, LAI 09–16)

- **Status:** Working document, agent manager for LAI 09–16. Started 2026-12-12 on `main` `8c888709`
  (CI green). It is updated as the agents verify their rows.
- **Master card:** ENG-V1-00 (Trello `m0zje5c0`). Workstream cards: Navigation `TQhTRsNP` and
  `sicxnDVb`, AI `z2TPMDBl`, Game `ty0bjwmu`, Assets `z61Oe83W` and `qK4N7L6e`, cross-engine
  contract `Z4jzDxOL`.
- **Evidence:** open PRs and conflict checks against `8c888709` (local `git merge-tree`), Trello
  card lists, and the code layout on `main`. Rows marked *verify* are being confirmed by the owning
  agent in its Phase 1 audit. Nothing here is owner accepted.

## Engine status (updated 2026-12-12, `main` `59c022bd`)

Owner decisions OD-1 to OD-14 are recorded in
[owner-decisions-2026-12-12-four-engine.md](owner-decisions-2026-12-12-four-engine.md). CI states
below are the three required jobs on each PR head; nothing here is owner accepted.

| Engine | Lead / integration | Current status | Blockers | Next action |
|---|---|---|---|---|
| Navigation | LAI-12 / LAI-15 | Validator #302, world graph #359 and asset nav metadata #300 merged (Owner QA open). Open and green: #313, #314, #318, #323, #325, #326, #327, #328, #397, #398. #376 fails only on the pre-#391 flake; #378 green | Owner merge authorization for the stack | LAI-12 starts NAV-ENGINE-04 under the OD-2 waiver and finishes #398; LAI-15 swaps guidance bands in #378 (OD-12) |
| AI | LAI-09 / LAI-10 | Green: #304, #354, #365, #392, #393, #394, #402. #402 approved by OD-3 with conditions | AI-08 waits for AI-07, AI-17, AI-18, T295 and Crocodile Creek acceptance (OD-5); live Bedrock is an infrastructure gate | LAI-09 meets the OD-3 conditions and fixes #393 input-only; LAI-10 writes the AI-08 blocker map and puts pacing behind an off flag (OD-11) |
| Game | LAI-11 / LAI-14 | #352 merged. Green: #306, #315, #369, #386, #388. #399 has conflicts. #384 and #400 fail only on the pre-#391 flake | D-GE-4 deferred to after release (OD-4) | LAI-11 documents duplicated hosting code and opens post-release tickets, then lands #399; LAI-14 moves boulder 1 (OD-14) |
| Asset | LAI-13 / LAI-16 | #385 and #390 merged. Green: #381, #383, #389, #395, #396. #401 and #403 fail only on the pre-#391 flake | D20 licence evidence is mandatory before release (OD-7) | LAI-13 runs the #277 read-only audit, makes #381 warnings only and writes the D21 standard; LAI-16 adds coconut regression tests (OD-13) |

## Matrix

| Area | Existing (evidence) | Missing or to verify | Known bugs | PRs / cards | Owner | Depends on | Acceptance tests | Done when |
|---|---|---|---|---|---|---|---|---|
| Nav: shared exits and harbor routing | `harborHref`, `portalPath`, standard exits (#310, #311 merged); Option A harbor rule | One harbor exit per scene, 3D→3D without 2D hop, *verify* across all realms | — | #312, #322, #291, #292; `LfqK8nos`, `sicxnDVb` | LAI-12 / LAI-15 | Reviews | Route matrix #297; per-realm exit tests | Every realm uses the shared exit; matrix green |
| Nav: unsaved-work guard, Back/Forward | Guard and AuthContext bypass (#310); history guard on POP | Review of #313 findings, #323, #325, #328 | P3 nits `2XaTwNaV` | #313, #323, #325, #328; `3FExoZBM` | LAI-12 | REV-09, REV-10 | Guard, POP, auth-bypass, full-screen tests | Stack reviewed and merged |
| Nav: server destination gates | `visible_region(s)`, `npcs/reach.py` (#326) | Bolt's Workshop gate and 3D adapter | — | #318, #326, #327; REV-07, REV-08b | LAI-12 | Reviews | Django gate and client adapter tests | Merged with reviews |
| Nav: graph, resolver, portals, spawn | `game/src/navigation` (reachability, walk grid, path search) | Graph validator (#302); world graph and server resolver (NAV-ENGINE-02); typed portals and spawn bindings (NAV-ENGINE-04) | — | #302; `88sXI9x0`, `j1KPzXEV` | LAI-12 | #302 | Validator over every shipped scene; resolver tests | Validator in CI; resolver used by exits |
| Nav: guidance | GE #221 next-activity guide merged (#234) | Objective waypoints NAV-ENGINE-03 | — | `Wh4e8S1a` | LAI-15 | NAV-ENGINE-02 | Guidance tests per age band | Merged |
| Nav: negative paths | — | Missing realm definition, session expiry mid-navigation, invalid destination recovery | — | — | LAI-15 | — | New negative-path tests | Tests merged |
| AI: providers and gateway | `providers/` (bedrock, fake, mock, routing, registry), `services/circuit.py`, `pipeline.py` | Timeouts and retry policy coverage *verify* | Limiter clock flake | #317, #304 | LAI-09 | — | Provider failure, timeout, malformed output tests | #317/#304 merged; gaps closed |
| AI: safety and moderation | `services/safety.py`, `content_safety.py`, `fallbacks.py` | Adversarial suite (AI-18); safety gate evidence (ORCH-Q01) | — | `pXCvAn86`, `sNbHKrd8` | LAI-09 | — | Adversarial and jailbreak test set | Suite merged, evidence on card |
| AI: cost and usage | `services/costs.py`, `usage.py`, `limits.py`, `cost_settings.py` | Configurable limits end to end *verify* | — | #304 | LAI-09 | — | Limit and accounting tests | Verified |
| AI: question workflows | AI Question Studio and durable queue (Owner QA) | Link to published pipeline *verify* | — | `nz6LLF8g`, `oQylx6yH` | LAI-10 | — | — | Verified |
| AI: adaptive and director | #298 merged (chest challenges by mastery); `adventure_director.py`, `castle_director.py`; #309 selectors doc | Bounded director (AI-06), quest generation (AI-07) | — | #309; `r3I0iK5q`, `jGSNwmiy`, `BqoDrMEf` | LAI-10 | AI-03/04/05 | Director tests with fallback | Bounded director merged |
| AI: realm integration | `npc_hint.py`, `companion.py` | Chest hint presentation (AI-22), Treasure Rush pilot (AI-08), Castle/Firepeak/North Pole (AI-09/10/11) | — | `uQqztzKr`, `wdpMbxTK`, `3H9hiE48`, `wM97u8lK`, `HgVLqDCR` | LAI-10 | — | Playable with provider down | Pilot merged |
| Game: movement, jump, physics | `game/src/movement`, `physics`; GE-020–028 in Owner QA | Standard jumping in every adventure *verify* | — | `xkAWBWWt` | LAI-11 | — | Movement regression | Verified across realms |
| Game: camera | `game/src/camera` (rig, assist, follower) | Obstruction and clipping handling *verify* | — | `euOhHwqG` | LAI-11 | — | Camera collision tests | Implemented |
| Game: mechanisms | — | Rotate and slide (#315, conflict), carry and deposit (#306) | — | #315, #306 | LAI-11 | — | Mechanism tests | Merged |
| Game: browser defects | — | 19 desktop/touch failures on main; Pip panel over full-screen exit | GE-090-D7, D8 | `VD4zv7WN`, `IsLxipfg` | LAI-11 | — | Browser acceptance | Fixed |
| Game: realm adoption | Treasure Rush and Pirate's Leap migrated (GE-070, 071 in Owner QA) | Other realms bypassing the engine *verify*; legacy retirement GE-076 | — | `BWJzdJeg` | LAI-14 | Audit | Cross-realm fixtures | Bypasses migrated |
| Asset: registry and validation | `lai/apps/assets` (licences, collision, formats, glTF prep, dependencies) | Single source of truth across TS and Django *verify* (`KdBDwiPC`) | — | `u2QXpcEM`, `SsLOvIfC` | LAI-13 | — | Registry and validator tests | Verified |
| Asset: nav metadata | — | ASSET-NAV-01 contract and validator | — | #300 | LAI-13 | — | Validator tests | Merged |
| Asset: licensing | `licences.py` | Report-only licence gate (ASSET-LIC-02); feather replacement (ASSET-LIC-01) | — | #307; `Xc4iqdAu`, `Z6QahwoI` | LAI-13 | — | Licence report tests | Gate merged |
| Asset: loading, cache, disposal | `react/src/features/assets/assetService.ts` | Cache and GPU disposal on realm transition *verify* | — | — | LAI-13 / LAI-16 | — | Load and dispose tests | Verified |
| Asset: realm adoption | — | Hardcoded paths, missing and oversized assets, animation maps *verify* | 16 Treasure Rush audio files missing (`dXwiNvVq`) | — | LAI-16 | Audit | Missing-asset report, path tests | Report and fixes merged |

## Critical path to OWNER QA READY (OD priority order)

P0:
1. NAV-ENGINE-04 typed portals and checkpoint recovery (LAI-12, under the OD-2 waiver).
2. Child-safety contract changes: #402 under the OD-3 conditions, and the #393 input-only fix (LAI-09, reviewed by LAI-10).
3. AI-08 blockers resolved, without bypass (LAI-10).
4. The #277 licence audit and the missing D20 evidence (LAI-13). Assets that cannot be verified do not ship.
5. Required-route accessibility: boulder 1 (LAI-14) and #399 stairs and reach (LAI-11).
6. Four-engine integration and regression run on a combined candidate (LAI-15 with LAI-14).

P1:
- Realm AI card handover (done on Trello).
- D21 skeleton standard.
- #381 warnings only.
- Guidance band swap.
- Coconut validation.
- Deterministic parent reports.
- Pacing behind a disabled flag.

Post-release:
- D-GE-4 migrations and duplicate-hosting removal.
- Enforceable asset budgets.
- AI parent reporting.
- Advanced retargeting.
- Expanded Director.

Infrastructure gates (live Bedrock and Guardrail, AWS dev delivery) are outside agent authority and
stay with the owner. Merges, deploys and production flags need separate owner authorization.
