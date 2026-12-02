# Firepeak 2.0 implementation plan

- **Status:** Approved in part (owner, 2026-12-01). The story, the slice, the new characters, the new objectives and stand-in playtests are approved (section 6). Phase 1 (the slice) may start now on capabilities already on `main`, in parallel with North Pole's slice on a separate branch. Pieces that need open TR2 pull requests are staged (section 10). Phases 2 to 6 still need owner approval.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-073, ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** GitHub #179 (Firepeak 2.0 epic), #180 (FP2-02 slice), #100 (shipped entry, owner playtest), #168 (North Pole 2.0), #133 to #137 (Treasure Rush 2.0); Trello #328 (epic), #329 (FP2-00), #330 (FP2-02), #13 (Firepeak subproject), #200 (FPV-24), #250, #281, #285, #313
- **Canonical sources:** [FIREPEAK_2_GAME_DESIGN.md](FIREPEAK_2_GAME_DESIGN.md), `docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md` (PR #170) (the sibling plan), [TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md)

## 1. Baseline

- `main` at `d17b530f` (2026-11-30).
- The shipped Firepeak: *The Volcano Awakens* (`firepeak-volcano`, owner-playtested 2026-11-01)
  and *The Heart of Firepeak* (`firepeak-heart`, ADR-073; FPV-24 owner QA never run); all models
  stand-ins, all audio missing; GitHub #100 open for the owner's playtest.
- Treasure Rush 2.0 ER-01 to ER-09 merged; Crocodile Creek not accepted.

## 2. Architecture (unchanged)

The same as North Pole 2.0 (`docs/NORTH_POLE_2_IMPLEMENTATION_PLAN.md` in PR #170,
section 2): Django-authored Places and Areas seeded and published like Crocodile Creek and the
Heart (`firepeak_heart_seed.py`, `firepeak_heart_publish.py`), the engine bridge, the shared
puzzle layer, LAI 06's assessment and LAI 07's pipelines. No new catalog, loader, progress model,
renderer or physics library.

## 3. Capability matrix

The full per-item matrix, with the slice's fallback for each open item, is
[FIREPEAK_2_DEPENDENCY_MATRIX.md](FIREPEAK_2_DEPENDENCY_MATRIX.md).

| Capability | State | Source |
|---|---|---|
| Lava hazard, telegraphed falling rocks, steam force, crumbling stone, signal bridge and lift, moving shuttle | Implemented (main), shipped Heart | `firepeak_heart_layout.py` |
| Engine events for land, bounce and head bump; breakables, rolling movers, zone abilities, settings data, instanced pickups, nearest recovery | Implemented (main), TR2 | ER-01 to ER-09 |
| Puzzle commit by LAND (choice and order puzzles) | Implemented (main) | #161 (`gameplayCommits.ts`) |
| Puzzle commit by BOUNCE and BUMP | Pending merge | #166, #164 |
| Puzzle commit by PRESS (floor plates) | Not yet built | Stepping onto the plate is a LAND until it exists |
| Settings at runtime | Proposed (host wiring) | ER-06 follow-up |
| Carry, rotation, rails, phases, budget | Proposed | ER-10, ER-11, ER-13, ER-14, ER-16 |
| Scanning, cycling force volumes, light beams | Candidate | FP-N1, FP-N2, FP-N3 ([FIREPEAK_2_ENGINE_REQUIREMENTS.md](FIREPEAK_2_ENGINE_REQUIREMENTS.md)) |

## 4. Ticket reconciliation

### 4.1 New tickets (created 2026-11-30)

| Id | Ticket | GitHub | Trello |
|---|---|---|---|
| FP2 epic | Firepeak 2.0: The Firepeak Expedition | #179 | #328 |
| FP2-00 | Design and repository audit | #179 (design PR) | #329 |
| FP2-01 | Basecamp: Place-list entry, then the hub | #179 checklist | #328 checklist |
| FP2-02 | Vertical slice: Lava River Crossing | #180 | #330 |
| FP2-03 | Subsequent adventures | Child issues per phase | #328 checklist |
| FP2-04 | Integration and regression testing | LAI 05 | #328 checklist |
| FP2-05 | Shared engine dependencies | LAI 04 via LAI 05 | #328 checklist |
| FP2-06 | Learning and scoring integration | LAI 06 | #328 checklist |
| FP2-07 | Asset and audio requirements | LAI 07 | #328 checklist |
| FP2-08 | Owner acceptance | Owner | #328 checklist |
| FP2-09 | Future expansion and polish | Later | #328 checklist |

### 4.2 Existing tickets (preserved)

| Ticket | Relationship |
|---|---|
| Trello #13 Firepeak subproject, #200 FPV-24 owner QA | The shipped Places' gates; unchanged |
| GitHub #100 / entry QA F-E1 to F-E7 | Unchanged; owner playtest |
| Trello #224 GE-073, #235 GE-073F | Complete or development complete; 2.0 builds on their engine work |
| Trello #248 FPV-D10 | Evidence path reused |
| FPV-22 Storykeeper integration (owner decisions pending) | Unchanged; a 2.0 storybook page is a later polish item, only after FPV-22 is decided |
| [FIREPEAK_FUTURE_ADVENTURES.md](firepeak/FIREPEAK_FUTURE_ADVENTURES.md) six specs | Mapped into the 2.0 catalog ([FIREPEAK_2_GAME_DESIGN.md](FIREPEAK_2_GAME_DESIGN.md) section 7), not duplicated |
| Trello #281 LAI-ENV-09 | Shipped environment art; 2.0 reuses its materials |
| Trello #250 Realm Stars | Tam Okafor and Dr. Mira Sol go through it |
| Stale docs found in the audit | `FIREPEAK_AUDIO_INVENTORY.md` (cues now wired) and the roadmap's missing Firepeak mention: reported, not edited here (they belong to the shipped realm's owners) |

## 5. Phases and sequence

| Phase | Scope | Entry gate | Exit gate | Estimate (two-week sprints, LAI 03) |
|---|---|---|---|---|
| 0 | Design, audit, tickets (this PR) | Owner authorization | D1; D2 | This round |
| 1 | FP2-02 Lava River Crossing | D2; Crocodile Creek accepted; North Pole slice started or accepted (FP2-O9); #164 merged | Owner playtest | 2 |
| 2 | Expedition Trail; Place-list entries | Slice accepted; FP-N1 decision (fallback exists) | Owner playtest | 2 |
| 3 | Crystal Cavern Expedition; Volcano Research Station | ER-11; FP-N3 decision | Owner playtest | 3 |
| 4 | Ancient Forge; Mountain Rescue; the Basecamp hub (FP2-O7) | ER-10; ER-16 | Owner playtest | 4 |
| 5 | Heart of Firepeak finale | ER-14 | Owner playtest | 2 |
| 6 | Bonus content, polish, integration, acceptance | Phases 1 to 5 accepted | Owner acceptance | 2 |

Total about 15 sprints of LAI 03 content work, plus waits on shared items. Agent estimates, not
commitments. Because LAI 03 leads both realms, the two realms' slices are sequenced, not run in
parallel: North Pole first (owner priority), then Firepeak (FP2-O9).

## 6. Owner decisions

| # | Decision | Recommendation | Owner decision |
|---|---|---|---|
| FP2-O1 | Apply the gameplay principles to Firepeak (TR2 O-11) | Yes, as Guidance | Open |
| FP2-O2 | Approve the story (*The Firepeak Expedition*, retelling the Heart) and the slice choice (Lava River Crossing over Crystal Cavern) | Approve | Approved 2026-12-01 |
| FP2-O3 | Approve new characters Tam Okafor and Dr. Mira Sol, Kindle at story points only in 2.0, and Professor Ember's cameo | Approve names now; looks at asset time | Names approved 2026-12-01; looks at asset time |
| FP2-O4 | Include Sprouts in 2.0 Firepeak courses with hazard-free accessible routes (the shipped Heart keeps refusing Sprouts) | Approve for courses that pass a walkability test | Open |
| FP2-O5 | Add catalog objectives `data-and-graphs` and `materials-and-properties` (one decision with NP2-O4) | Approve, or use the fallbacks | Approved 2026-12-01 (with NP2-O4) |
| FP2-O6 | Add FP-N1 environmental scanning as a shared capability (LAI 04 designs it) | Approve in principle; the fallback is tap-to-inspect | Open |
| FP2-O7 | Build the Basecamp hub as a new Area with portals (Phase 4) | Decide after Phase 2 | Open |
| FP2-O8 | Keep the shipped Heart of Firepeak and The Volcano Awakens playable after 2.0, or retire them | Keep as earlier expeditions | Open |
| FP2-O9 | Sequence: Firepeak's slice starts only after North Pole's slice is in playtest | Approve | Superseded 2026-12-01: both slices proceed in parallel on separate branches |

The decisions above were given by the owner in the LAI 03 session on 2026-12-01; no agent
records acceptance.

## 7. Blockers and risks

| Risk | Mitigation |
|---|---|
| Crocodile Creek not accepted | No runtime work; keep design current |
| Sprouts and hazards: engine-bridge hazards are not on the guided grid | Hazard-free accessible routes, a walkability test per course, owner decision FP2-O4 |
| Lava could feel frightening | Glow-flow art direction, kind recovery copy, owner check in the playtest (section F) |
| The shipped Heart is still unaccepted (FPV-24) | Separate tickets; 2.0 never edits the shipped Places |
| Scanner scope creep | Presentation-only, never graded; a fallback exists |
| One agent for two realms | Sequenced slices (FP2-O9) |

## 8. Integration (LAI 05)

As North Pole 2.0: feature branch, then integration branch with full gates, then `main` only with
owner authorization. Regression scope: the shipped Firepeak (`test_firepeak*.py`,
`test_heart_of_firepeak_security.py`, `firepeak*` Vitest), Crocodile Creek, North Pole 2.0, the
content export.

## 9. Handoffs

| To | Request | When |
|---|---|---|
| LAI 04 | FP-N1, FP-N2 (ER-03 cycle on force volumes), FP-N3 (ER-11 beams); confirm reuse | After creek items, batched by LAI 05 |
| LAI 06 | FP2-L1 to FP2-L4 | After creek items |
| LAI 07 | The asset matrix; character art after FP2-O3; the stale audio-inventory note | After creek items |
| LAI 05 | Matrix rows, paths and ticket numbers | Now |

## 10. Sprint plan (Phase 1, authorized 2026-12-01)

| Sprint | Work | Evidence |
|---|---|---|
| 1 | Place, Area, seed and publish; S1 to S4 layout with stand-ins; hazards and recovery; rolling-rock lanes; checkpoints; Ember Samples; walkability test (hazard-free accessible route) | Django tests on PostgreSQL by path; layout tests; Vitest by path |
| 2 | Four interactions on existing kinds and commit methods; chest; Fire Crystal; world change; settings table; docs; status file | Puzzle and grant tests; Heart security tests still green; content export and golden checks; owner playtest prepared |

Commit methods are staged by what `main` has (section 3):

| Interaction | Designed | On `main` now | Upgrade when |
|---|---|---|---|
| L1 `fp2-river-slab` (CHOOSE_ANSWER) | PRESS the slab's plate | LAND on the plate (stepping on it) | A PRESS commit exists (LAI 04) |
| L2 `fp2-river-valves` (VALVE_SEQUENCE) | BUMP the valve wheels, PRESS Open | The VALVE_SEQUENCE panel at the Open lever (ACTION) | #164 and #166 merge, and a bump step for valves |
| L3 `fp2-river-samples` (CHOOSE_ANSWER) | BOUNCE on the sample | LAND on the sample pad | #166 merges |
| L4 `fp2-river-stones` (ORDER_SEQUENCE) | LAND per stone | LAND | Already final |

Answers, grading, rewards and the world change are the same before and after an upgrade; only
`commitMethod` (analytics) and the play action change.
