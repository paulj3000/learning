# Reference adventure: design

- **Status:** Proposed (ENG-QA-01, rewritten by LAI-11 under QA-STAB-01, 2026-12-16). Design only.
  No code. Not owner-accepted.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-16
- **Baseline:** `main` at `5d1653fa`
- **Replaces:** the reference adventure in PR #301 (`347b5c78`, baseline `5c53ef9a`)
- **Companion:** [cross-engine-contracts.md](cross-engine-contracts.md). Row ids such as GD6, NV3
  or CP1 point to its section 3, and G-numbers to its section 7.

## 1. Purpose and rules

The reference adventure is a small, non-production adventure that proves the engines (Game,
Navigation, AI, Asset, the Adventure Lifecycle and Django) work together through published
interfaces only. It is an integration test, not a child-facing release. Building it is out of
scope for ENG-QA-01.

1. Use only interfaces marked **existing** in the contract matrix, or ones a dependency card has
   published since. No private imports and none of the reach-ins in its section 4.
2. Django decides every outcome: correctness, progress, unlocks and rewards. The engine sends play
   actions and claims only (ADR-012, CLAUDE.md section 19).
3. Every jump has an accessible non-jump route. No timers. A fall costs nothing
   ([jumping standard](../../adventures/jumping-standard.md)).
4. AI is optional. Every AI moment has an authored fallback, and the adventure is fully playable
   with AI disabled.
5. Never shown to children. It needs a non-production destination flag, which does not exist yet
   (step 1).
6. Pathfinders first, so guided walk is off. A Sprouts pass adds guided walk (N2) later.

## 2. Shape

The 3D Welcome Harbor hub, and one small reference destination with two Areas joined by a bridge.
`ref-destination` is a working name, not an id.

```text
Welcome Harbor hub --(1 enter)--> Area A: landing, NPC, challenge, checkpoint
                                     |
                              (8 unlock, 9 bridge)
                                     v
                                  Area B: objective, portal back --(12)--> hub
```

## 3. The 13 steps

| # | Step | Interfaces (matrix rows) | Mark | Missing capability and card |
|---|---|---|---|---|
| 1 | Enter a registered destination | `DESTINATIONS` (N5), `destinations/` access (NV3, NV5), the entry gate (LC1 to LC4), region layout (GD4), region session (GD8) | existing, N5 partial | A non-production destination flag: no card; the owner assigns one. One destination source (G7, NAV-ENGINE-02) |
| 2 | Load an approved asset set | Asset resolve and delivery (GA2, GA3), publication gate (GA4), collision profiles (GA6) | existing, GA4 partial | A named asset set per destination (GA5, G13; LAI 07, #300) |
| 3 | Walk and jump | Shared controller and live runtime (Game Engine row in section 2), walkability (N2, N3), graph validation proving no jump-only required route (NV2) | existing, N3 partial | None for Pathfinders |
| 4 | Talk to an NPC | NPC Manager (GA10), NPC talk play action (GD3) | existing | None. The engine port is fake only (G5); the host path is used |
| 5 | Navigate to an objective | Objective guidance (N4) | partial | NAV-ENGINE-03 slices 2 and 3 (G8, Wh4e8S1a) |
| 6 | Complete a challenge | Chest challenge or puzzle solve (GD3), puzzle registry (DJ6) | existing | None |
| 7 | Server-confirmed progression update | Play action verdict, world changes as signals (GD3, GD6) | existing | None. Claims are validated, not stored (GD2, G15) |
| 8 | Unlock a route | `requiresSignalId` and manifest requirements (N8), Area prerequisites (NV4) | existing | A scene that unlocks mid-visit is not rebuilt (G4, KEcFgIgI, PR #484) |
| 9 | Cross a bridge or portal | Typed portals (NV7), arrival (NV8) | partial | `PortalRequested` from the engine is not forwarded (N7, G6, NAV-ENGINE-04 j1KPzXEV) |
| 10 | Context-aware AI help | NPC hint (AI4), companion turns (AI5), the turn pipeline and fallbacks (AI11) | existing | Objective and reachability context is flagged off (AI7, G10) |
| 11 | Recover at a checkpoint | Safe spawn (CP1), checkpoint saver (CP2), engine recovery (GD6) | existing | None |
| 12 | Return to the hub | Standard exits (N6), portals and arrival (NV7, NV8) | existing | None |
| 13 | Resume saved progress | Entry Continue (LC2, LC3), place checkpoint (S1), safe spawn (CP1) | partial | Continue ignores the attempt's own checkpoint and the client never saves one (CP3, LC6, G1, X9DxI47t) |

## 4. What it would prove, and what blocks building it

- Steps 3, 4, 6, 7, 10, 11 and 12 can run on published interfaces today.
- Steps 1, 2, 5, 8, 9 and 13 need the gaps named in the table. The hardest blocker is step 1: a
  destination that is never shown to children.
- The order to unblock it **(inferred)**: the non-production flag (step 1), then the attempt
  checkpoint (step 13), then mid-visit rebuild (step 8). Steps 2, 5 and 9 improve it, but it can
  run without them.
