# Firepeak 2.0 engine requirements

- **Status:** Proposed (dependency planning only). LAI 04 owns every engine decision and assigns ER ids; questions are batched through LAI 05 so Crocodile Creek work is not interrupted.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-020, ADR-059 (no physics dependency), ADR-078 (Proposed, rolling movers)
- **Related tickets:** #134 (TR2-01, LAI 04); Firepeak 2.0 epic, FP2-05 (see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 4); Trello #235 (GE-073F falling rocks, crumbling stone, weather), #224 (GE-073)
- **Canonical sources:** [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md), `docs/REALM_REDESIGN_ROADMAP.md` section 5 (LAI 05, PR #165), [firepeak/REALM_ENGINE_REQUIREMENTS.md](firepeak/REALM_ENGINE_REQUIREMENTS.md), `docs/NORTH_POLE_2_ENGINE_REQUIREMENTS.md` (PR #170)

## 1. Audit summary

The shipped Heart of Firepeak already runs on the engine bridge: one checkpoint list, lava
`gameplay.hazards` (lava drawn as a shader plane), telegraphed falling rocks (4 s calm, 2 s warn,
0.5 s fall), a forge steam push (WIND force with `inactiveWhenSignalId` and `neverPushIntoHazard`),
a crumbling platform, signal platforms (bridge and lift), a moving shuttle and recovery copy
(`firepeak_heart_layout.py` `engine_bridge()`). Its own engine document lists remaining gaps: ice
friction (since built), respawn presentation, hazard bus events, looping positional audio, an ASH
weather kind (reserved) and terrain height (ground is flat; slopes are stair stacks).

Treasure Rush 2.0 items on `main` reused here: ER-01 to ER-09 (see the North Pole document, section
1, for PR numbers).

## 2. Requirements

### 2.1 Reused ER items

| ER | Capability | Firepeak 2.0 use | Needed by |
|---|---|---|---|
| ER-01 | Target commits | Every interaction (press, bump, bounce, land) | Slice |
| ER-02 | Breakables | Rock walls, lava-tube entrances, crystal pockets | Slice |
| ER-03 | Rolling telegraphed movers | Rolling rocks on slopes | Slice |
| ER-04 | Zone abilities | Pumice Boots; the Scanner's "deep scan" in caves | Slice (boots), Phase 3 (scan) |
| ER-05 | Jump cut | Opt-in feel | Slice |
| ER-06 | Platforming settings | Every course | Slice (host wiring shared with the creek) |
| ER-07 | Instanced pickups | Ember Samples | Slice |
| ER-08 | Camera recentre | Mountain Rescue, the cliff path | Phase 4 |
| ER-09 | Nearest recovery | Glow-flow, water, falls | Slice |
| ER-10 | Carry and deposit | Forge moulds, carried slabs, the tuning key | Phase 4 |
| ER-11 | Rotating mechanisms | Crystal mirrors in the caverns | Phase 3 (fallback exists) |
| ER-13 | Guided rail vehicles | Lava Tube Run, the forge rail-car shortcut | Phase 6 |
| ER-14 | Multi-phase encounters | The Heart finale | Phase 5 |
| ER-16 | Platform budget | Basecamp hub, Mountain Rescue | Phase 4 |

ER-12 (swings and rope bridges) is **not** needed: Firepeak uses fixed plank bridges and lifts.

### 2.2 Candidate new needs (LAI 04 decides; framed as extensions where possible)

| Candidate | Capability | Why | Priority | Proposed shape | Acceptance |
|---|---|---|---|---|---|
| FP-N1 | Environmental scanning | The expedition's signature tool: hold Scan to reveal hidden marks, tracks and specimen details nearby | M | A presentation-only reveal: entities flagged `scanReveal` become visible or highlighted within a radius while the scan input is held, emitting `EntityScanned` (presentation, never evidence); could be an ER-04 zone ability | Reveals only authored targets; never grades; works by touch, keyboard and gamepad; an accessible "scan all nearby" button; reduced motion has no sweep animation |
| FP-N2 | Cycling force volumes | Geysers and steam vents that puff on a rhythm, as lifts or pushes | L | An option on existing external force volumes: the ER-03 REST, TELEGRAPH, ACTIVE cycle (telegraph at least 1.5 s) applied to a force volume | Always telegraphs; Relaxed lengthens the cycle or makes lifts always on; never pushes into a hazard (`neverPushIntoHazard` kept) |
| FP-N3 | Light beams between mechanisms | Crystal mirrors that carry a visible beam to a receiver (signal chains made visible) | L | An ER-11 extension: a rotating mechanism's orientation sets a signal, and a beam visual is drawn between linked emitter, mirrors and receiver | The beam matches the signal state; colour always paired with a symbol; a static fallback (PRESS snaps) exists |

Ash slowing (speed multiplier) and wind on ledges use the existing `environment.volumes` surface
and WIND force: no new item.

## 3. Event contract additions

Only FP-N1's `EntityScanned` (presentation; it may add a Field Journal entry through the existing
discovery path, never a graded submission). Everything else uses the TR2 events and existing
signals.

## 4. Collision

Axis-aligned boxes only; no rotated boxes, slopes or one-way platforms (the designs use stair
stacks and terraces, as the shipped Heart does). Terrain height would help Mountain Rescue but is
not required (B2, GE-L14).

## 5. Movement and camera

No realm-specific movement (ADR-020). Camera recentre (ER-08) opt-in on Mountain Rescue and the
cliff path; off for Sprouts and under reduced motion. Caverns use dark lighting with crystal point
lights (existing lighting), never so dark that the route is unclear.

## 6. Input

Touch, keyboard and gamepad as today. The Scanner uses one extra input (hold) with an accessible
"scan nearby" button. Sprouts (if FP2-O4): guided tap-to-walk on hazard-free accessible routes;
engine-bridge hazards are not on the guided grid, so each Sprout-enabled course keeps hazards off
those routes entirely, and adds a `manifestWalkability` / `unreachableTargets` test.

## 7. Dependencies

```mermaid
flowchart LR
    CC[Crocodile Creek accepted] --> S[FP2 slice: Lava River Crossing]
    ER01[ER-01 + #164] --> S
    ER06[ER-06 host wiring] --> S
    S --> T[Expedition Trail]
    N1[FP-N1 scanning] -.optional.-> T
    ER11[ER-11 rotation] --> C[Crystal Caverns]
    N3[FP-N3 beams] -.optional.-> C
    N2[FP-N2 cycling vents] -.optional.-> F[Ancient Forge]
    ER10[ER-10 carry] --> F
    ER16[ER-16 budget] --> HUB[Basecamp hub]
    ER14[ER-14 phases] --> H[Heart finale]
    ER13[ER-13 rails] --> B[Lava Tube Run bonus]
```

## 8. Ownership

| Owner | Items |
|---|---|
| LAI 04 | Every ER and candidate decision; engine code and tests |
| LAI 03 | Firepeak content, seeds, layouts, puzzle content, walkability tests; never edits engine files |
| LAI 01 | The shared puzzle layer, reused unchanged |
| LAI 05 | Batching and the cross-realm register |

Overlap with North Pole 2.0: FP-N2 and North Pole's NP-N3 are both ER-03 extensions (a cycle on
a force volume; a harmless contact mode); FP-N3 and North Pole's observatory mirrors share ER-11.
