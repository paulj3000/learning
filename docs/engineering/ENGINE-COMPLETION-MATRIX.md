# ENGINE-COMPLETION-MATRIX (four-engine completion, LAI 09–16)

- **Status:** Working document, agent manager for LAI 09–16. Started 2026-12-12 on `main` `8c888709`
  (CI green). It is updated as the agents verify their rows.
- **Master card:** ENG-V1-00 (Trello `m0zje5c0`). Workstream cards: Navigation `TQhTRsNP` and
  `sicxnDVb`, AI `z2TPMDBl`, Game `ty0bjwmu`, Assets `z61Oe83W` and `qK4N7L6e`, cross-engine
  contract `Z4jzDxOL`.
- **Evidence:** open PRs and conflict checks against `8c888709` (local `git merge-tree`), Trello
  card lists, and the code layout on `main`. Rows marked *verify* are being confirmed by the owning
  agent in its Phase 1 audit. Nothing here is owner accepted.

## Engine status

| Engine | Lead / integration | Current status | Blockers | Next action |
|---|---|---|---|---|
| Navigation | LAI-12 / LAI-15 | A large P0 stack is open and green in a local candidate (#312, #322, #313→#323→#328/#325, #314, #291/#292, #324→#320, #318→#326→#327); #289 and #331 merged. Graph validator #302 open. World graph NAV-ENGINE-02 and portals NAV-ENGINE-04 in Backlog | Five LAI 12 reviews owed (REV-07, 08b, 09, 10, 11); owner merge authorization | LAI-12 clears the reviews and fixes findings; then NAV-ENGINE-02 |
| AI | LAI-09 / LAI-10 | Django AI app on `main` with providers (Bedrock, fake, mock, routing, registry), circuit breaker, costs, usage, limits, safety, fallbacks, response cache; #298 adaptive challenges merged | Live Bedrock and Guardrail acceptance is an infrastructure gate (`de7xXiw5`, Blocked); AI-06 director waits on AI-03/04/05 | LAI-09 lands #317 and #304, then AI-18 safety and adversarial tests; LAI-10 lands AI-22 chest hints and the AI-08 pilot |
| Game | LAI-11 / LAI-14 | `@lai/game-engine` in `game/src` (movement, physics, camera, character, animation, components, navigation helpers, SDK, stabilization); many GE cards in Owner QA | #315 conflicts (docs only); GE-090-D7 19 browser failures on main (P1); GE-076 legacy retirement Blocked | LAI-11 finishes #315 and #306, camera obstruction, D7; LAI-14 audits realm adoption and builds cross-realm fixtures |
| Asset | LAI-13 / LAI-16 | Django `assets` app (registry, licences, collision profiles, formats, glTF prep, delivery, dependencies) and `react/src/features/assets`; #300 nav metadata, #307 licence quarantine open | AM-16 deployed delivery acceptance Blocked (infrastructure); ASSET-LIC-01 Blocked on a replacement asset | LAI-13 lands #300, ASSET-LIC-02 report-only licence gate, loading and disposal audit; LAI-16 audits realm asset use and leaks |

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

## Critical path to OWNER QA READY

1. LAI-12 reviews REV-07, 08b, 09, 10, 11, then owner merge of the navigation stack.
2. LAI-09 AI safety and adversarial suite, and the provider gaps.
3. LAI-11 GE-090-D7 browser failures and the #315/#306 mechanisms.
4. LAI-13 #300 and the licence gate.
5. A final integration candidate, with browser and gameplay smoke tests.

Infrastructure gates (live Bedrock and Guardrail, AWS dev delivery) are outside agent authority and
stay with the owner.
