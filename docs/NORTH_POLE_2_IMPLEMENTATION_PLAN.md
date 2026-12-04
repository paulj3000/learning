# North Pole 2.0 implementation plan

- **Status:** Approved in part (owner, 2026-12-01). The story, the slice, the new characters, the new objectives and stand-in playtests are approved (section 6). Phase 1 (the slice) is authorized to start on capabilities already on `main`, before Crocodile Creek acceptance; pieces that need open TR2 pull requests are staged (section 10). Phases 2 to 6 still need owner approval.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-073, ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed), ADR-080, ADR-081
- **Related tickets:** GitHub #168 (North Pole 2.0 epic), #169 (NP2-02 slice), #98 (shipped entry, owner playtest), #133 to #137 (Treasure Rush 2.0); Trello #313 (epic), #314 (NP2-00), #315 (NP2-02), #60 (SEA-04), #250, #281, #285
- **Canonical sources:** [NORTH_POLE_2_GAME_DESIGN.md](NORTH_POLE_2_GAME_DESIGN.md), [TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), [development workflow](engineering/development-workflow.md), [definition of done](engineering/definition-of-done.md)

## 1. Baseline

- `main` at `d17b530f` (2026-11-30).
- The shipped North Pole: `north-pole-village`, *The Missing Christmas Star*, 27 puzzles, 9 quests;
  unit tested, never browser-tested or owner-accepted; all models stand-ins, all audio missing
  (audit: [NORTH_POLE_2_GAME_DESIGN.md](NORTH_POLE_2_GAME_DESIGN.md) section 1.1).
- Treasure Rush 2.0 engine items ER-01 to ER-09 merged; Crocodile Creek increments merged, not
  accepted.
- Sprouts guided movement B1 merged (PR #129); B2 waits for GE-L14.

## 2. Architecture (unchanged)

North Pole 2.0 uses the existing architecture only:

| Layer | Used as-is |
|---|---|
| Content | Django-authored Places, Areas, puzzles, pickups, reward rules (`lai/apps/regions`), seeded and published like Crocodile Creek (`crocodile_creek_seed.py`, `crocodile_creek_publish.py`) |
| Engine | `@lai/game-engine` through the location engine bridge (`engineBridge` scene data); no realm code in `game/` |
| Puzzle layer | The shared React puzzle layer and `gameplayCommits.ts` (LAI 01) |
| Assessment | `regions/puzzles.py grade()`, `education.record_puzzle_evidence`, `inventory.GrantedRule`, `progression.WorldChange` (LAI 06) |
| Assets and audio | Asset Library and Sound Manager (LAI 07) |

No new catalog, loader, progress model, renderer or physics library (ADR-033, ADR-020, ADR-059).

## 3. Capability matrix

The full per-item matrix, with the slice's fallback for each open item, is
[NORTH_POLE_2_DEPENDENCY_MATRIX.md](NORTH_POLE_2_DEPENDENCY_MATRIX.md).

| Capability | State | Source |
|---|---|---|
| Conveyors, springs, turntables, lifts, plates, levers, signal bridges | Implemented (main) | Engine platform and trigger components |
| Engine events for land, bounce and head bump; breakables, zone abilities, settings data, instanced pickups, nearest recovery | Implemented (main), TR2 | ER-01 to ER-09 |
| Puzzle commit by LAND (choice and order puzzles) | Implemented (main) | #161 (`gameplayCommits.ts`) |
| Puzzle commit by BOUNCE and BUMP | Pending merge | #166 (pattern pads, grotto bells), #164 (bridge head bump) |
| Puzzle commit by PRESS (floor plates) | Not yet built | Uses the action button (ACTION) until it exists |
| Platforming setting reaching the engine at runtime | Proposed (host wiring) | ER-06 follow-up, shared with the creek |
| Carry, rotation, rails, phases, budget | Proposed | ER-10, ER-11, ER-13, ER-14, ER-16 |
| Skating response, slides, harmless path movers, lane steering | Candidate (not registered) | NP-N1, NP-N2, NP-N3, NP-N5 ([NORTH_POLE_2_ENGINE_REQUIREMENTS.md](NORTH_POLE_2_ENGINE_REQUIREMENTS.md)) |

## 4. Ticket reconciliation

### 4.1 New tickets (created 2026-11-30)

| Id | Ticket | GitHub | Trello |
|---|---|---|---|
| NP2 epic | North Pole 2.0: The Aurora Engine | #168 | #313 |
| NP2-00 | Design and repository audit | #168 (design PR) | #314 |
| NP2-01 | Hub: portals, then the 2.0 hub | On #168 (checklist) | #313 checklist |
| NP2-02 | Vertical slice: The Great Toy Workshop | #169 | #315 |
| NP2-03 | Subsequent adventures | Child issues per phase, when approved | #313 checklist |
| NP2-04 | Integration and regression testing | LAI 05 | #313 checklist |
| NP2-05 | Shared engine dependencies | LAI 04 via LAI 05 | #313 checklist |
| NP2-06 | Learning and scoring integration | LAI 06 | #313 checklist |
| NP2-07 | Asset and audio requirements | LAI 07 | #313 checklist |
| NP2-08 | Owner acceptance | Owner | #313 checklist |
| NP2-09 | Future expansion and polish | Later | #313 checklist |

Child cards for NP2-01 and NP2-03 to NP2-09 are created when their phase is approved, so the
board does not fill with unauthorized work.

### 4.2 Existing tickets (preserved, not duplicated)

| Ticket | Relationship |
|---|---|
| Trello #60 SEA-04 (owner QA) and the North Pole owner QA checklist | The shipped realm's gate; unchanged. 2.0 does not touch it |
| GitHub #98 / Trello #254 (entry) | Fixed by PR #107; stays open for the owner's playtest; unchanged |
| Trello #248 FPV-D10 (SkillEvidence) | Merged; 2.0 reuses the evidence path |
| Trello #225 GE-074 (engine migration) | Complete; 2.0 builds on it |
| Trello #281 LAI-ENV-09 (environment rollout, LAI 03) | The shipped realm's environment art; 2.0 reuses its materials rather than duplicating them |
| Trello #244, #246, #247 (asset intake) | 2.0 reuses whatever they deliver |
| Trello #250 Realm Stars epic | Juno, Kip and Captain Vega are North Pole's proposed stars; character approval goes through it |
| Trello #56 SEA-00 Seasonal Adventures | 2.0 keeps the `christmas` seasonal event (ADR-081); no new seasonal framework |
| Shipped-realm gaps (fragment count display, `/quests` listing, gem pickups, wrong `altNavLabel`) | Belong to the shipped realm; owner QA decides; not in 2.0's scope |

## 5. Phases and sequence

| Phase | Scope | Entry gate | Exit gate | Estimate (two-week sprints, LAI 03) |
|---|---|---|---|---|
| 0 | Design, audit, tickets (this PR) | Owner authorization (2026-11-30) | D1; owner approval D2 | Done in this round |
| 1 | NP2-02 The Great Toy Workshop: seed, layout, publish, content, walkability test, docs | D2; Crocodile Creek accepted; ER-01 #164 merged | Owner playtest of the slice | 2 |
| 2 | NP2-01 portals from the shipped village (NP2-O6); Reindeer Rescue; Present Delivery | Slice accepted | Owner playtest | 3 |
| 3 | Candy Cane Express; Frozen Lake Expedition | ER-13 decision (NP2-O5); NP-N1 decision | Owner playtest | 3 |
| 4 | Gingerbread Builder; Snowball Summit; the 2.0 hub (NP2-O7) | ER-10; ER-16 | Owner playtest | 4 |
| 5 | Northern Lights Mystery; The Great Sleigh Adventure | ER-11 (or fallback), ER-13, ER-14, NP-N5 | Owner playtest | 3 |
| 6 | Bonus content, polish, full integration and acceptance | Phases 1 to 5 accepted | Owner acceptance (A1) | 2 |

Total: about 17 sprints of LAI 03 content work, not counting waits on shared engine items. These
are agent estimates, not commitments; engine, assessment and asset work is estimated by LAI 04,
LAI 06 and LAI 07.

```mermaid
flowchart LR
    P0[0 Design] --> P1[1 Toy Workshop]
    CC[Creek accepted] --> P1
    P1 --> P2[2 Portals, Reindeer, Presents]
    P2 --> P3[3 Express, Lake]
    P3 --> P4[4 Gingerbread, Summit, Hub]
    P4 --> P5[5 Northern Lights, Sleigh]
    P5 --> P6[6 Polish, acceptance]
```

## 6. Owner decisions

| # | Decision | Recommendation | Owner decision |
|---|---|---|---|
| NP2-O1 | Do the gameplay principles apply to North Pole (TR2 open decision O-11)? | Yes, as Guidance for redesigned realms | Open |
| NP2-O2 | Approve the story (*The Aurora Engine*) and the slice choice (The Great Toy Workshop) | Approve | Approved 2026-12-01 |
| NP2-O3 | Approve the new stars Juno Sparkwright, Kip and Captain Marisol Vega (names, looks, voices), through the Realm Stars epic | Approve names now; looks at asset time | Names approved 2026-12-01; looks and voices at asset time |
| NP2-O4 | Add catalog objectives `states-of-matter` and `light-and-colour` | Approve, or use the fallbacks in the learning design | Approved 2026-12-01 (with FP2-O5) |
| NP2-O5 | Candy Cane Express ride: wait for ER-13, or ship the planning half first with a viewing-bridge ride | Ship the planning half first | Open (Phase 3) |
| NP2-O6 | Village layout version 6: portals from the shipped village to 2.0 courses | Approve at Phase 2, not for the slice | Open (Phase 2) |
| NP2-O7 | Replace `north-pole-village` with the 2.0 hub (Option B) at Phase 4, under LAI 06's Phase 3 rule | Decide after Phase 2 | Open |
| NP2-O8 | Keep *The Missing Christmas Star* playable after the 2.0 hub, or retire it | Keep as an "earlier story" | Open |
| NP2-O9 | May the slice be playtested on stand-in models, with real models later? | Yes, stand-ins for the first playtest | Approved 2026-12-01 |

The owner also authorized, on 2026-12-01, starting the slice now on capabilities already on
`main` rather than waiting for Crocodile Creek acceptance. The decisions were given in the LAI 03
session; no agent records acceptance.

## 7. Blockers and risks

| Risk | Effect | Mitigation |
|---|---|---|
| Crocodile Creek not yet accepted | Phase 1 cannot start | Keep design current; no runtime work |
| ER-06 host wiring open | Settings not live in a course | Shared fix with the creek (LAI 04, LAI 06) |
| Slides (NP-N2) need slopes or a ride path | Reindeer Rescue's best moment | Fallback: CONVEYOR chutes on flat ground |
| Per-Area platform budget (64) | Large courses or the hub exceed it | Courses sized for the budget; ER-16 for the hub |
| Character approval delays | Stars can't be modelled | Stand-in figures; names approved first |
| Seasonal timing | A December slice is tempting before acceptance | No date pressure: the realm is YEAR_ROUND by default |
| The shipped realm still lacks owner QA | Confusion between 1.0 and 2.0 gates | Separate tickets; 2.0 never edits shipped Areas |

## 8. Integration (LAI 05)

- Each phase merges to a feature branch, then an integration branch with the full gates
  (Django on PostgreSQL, Vitest, typecheck, lint, build, browser acceptance), then `main` only
  with owner authorization.
- Hotspots shared with other agents: `lai/apps/regions` seeds and publish commands (one file
  per Area, no shared edits), the realm's Place list, the shared puzzle layer (read-only for LAI
  03), `content/exported` and golden files (regenerated, never hand-merged).
- Regression scope: the shipped North Pole (`north_pole_*` tests, `northPole*` Vitest),
  Crocodile Creek, and the content export.

## 9. Handoffs

| To | Request | When |
|---|---|---|
| LAI 04 | NP-N1, NP-N2, NP-N3, NP-N5; confirm reuse of ER items | After creek items, batched by LAI 05 |
| LAI 06 | NP2-L1 to NP2-L4 | After creek items |
| LAI 07 | The asset matrix; character art after NP2-O3 | After creek items |
| LAI 05 | Cross-realm matrix rows for North Pole 2.0 | Now (design paths and ticket numbers sent) |
| LAI 01 | None required: the puzzle layer is reused unchanged | Informational |

## 10. Sprint plan (Phase 1, authorized 2026-12-01)

| Sprint | Work | Evidence |
|---|---|---|
| 1 | Place, Area, seed and publish commands; layout S1 to S4 with stand-ins; checkpoints; bow trails; walkability test | Django tests by path on PostgreSQL; layout tests; Vitest by path |
| 2 | The four interactions with existing kinds and commit methods; reward chest; world change; settings table; docs; status file | Puzzle and grant tests; content export and golden checks; owner playtest prepared |

Commit methods are staged by what `main` has (section 3):

| Interaction | Designed | On `main` now | Upgrade when |
|---|---|---|---|
| L1 `np2-ws-counter` (CHOOSE_ANSWER) | LAND | LAND | Already final |
| L2 `np2-ws-sort` (SORT_ITEMS) | PRESS plates, Run lever | CHOOSE_ANSWER "which chute?" (`classification`) by ACTION at three chute markers: the client has no SORT_ITEMS panel on `main`, so a SORT_ITEMS puzzle would be unplayable | A client SORT_ITEMS panel (puzzle layer) and a PRESS commit; the move needs a new puzzle id |
| L3 `np2-ws-pattern` (ORDER_SEQUENCE) | BOUNCE pads | LAND on the pads (the same step buffer) | #166 merges |
| L4 `np2-ws-build` (ORDER_SEQUENCE) | BUMP blocks | Press buttons under the blocks (ACTION), the designed accessible route | #164 and #166 merge |

The answers, grading, rewards and world change are the same before and after an upgrade; only
`commitMethod` (analytics) and the play action change. The slice never ships a commit that
`main` cannot honour.

Further staging found while building the slice (2026-12-01):

- ORDER_SEQUENCE puzzles submit when the last item is chosen; the Stamp and Test drive levers come
  with a lever-submit step in the puzzle layer.
- Spring Boots are omitted until the ER-04 bridge override (#167); the rafters keep a spring and a
  lift.
- Iced crates are decor until the ER-02 bridge views (#185); toys riding the belts need NP-N3.
- Gift bows are collected with the action button until touch pickup (#181) and the HUD count
  (#184) land.
- The "go back" link keeps its default; `copy.altNavRegionId` needs #194, #195 and the copy
  validator's support.
- The engine walkability helper is flat-ground only, so the slice also proves its no-jump route
  with a height-aware walk test in Python.
