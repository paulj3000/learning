# North Pole 2.0 engine requirements

- **Status:** Proposed (dependency planning only). Nothing here is an engine change; LAI 04 owns every engine decision and assigns ER ids. Questions are batched through LAI 05 so Crocodile Creek work is not interrupted.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-020 (Three.js only), ADR-059 (no physics dependency), ADR-078 (Proposed, rolling movers)
- **Related tickets:** Treasure Rush 2.0 #134 (TR2-01, LAI 04); North Pole 2.0 epic, NP2-05 (see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 4); Trello #235 (GE-073F engine weather), #238 (GE-L14)
- **Canonical sources:** [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md) (the ER register), `docs/REALM_REDESIGN_ROADMAP.md` section 5 (LAI 05, PR #165), [engineering/game-engine/guided-movement.md](engineering/game-engine/guided-movement.md)

## 1. Audit summary

What the shipped North Pole already uses on the engine bridge (`north_pole_layout.py`
`engine_bridge()`): 11 checkpoints, a WATER hazard (the lake), lake ice with surface friction 0.3,
a snow surface (footsteps only), SNOW weather that follows the child, fog, an aurora sky ribbon,
a trampoline, vanishing thin ice, two moving platforms, signal-raised bridges and a one-time sleigh
platform. Note: the engine definition says the live runtime still runs the Area through region
play until the location engine bridge (GE-065) carries every component.

What Treasure Rush 2.0 added on `main` that North Pole 2.0 reuses: ER-01 target commits (PR #144;
bridge head bump #164 open), ER-02 breakables (#140), ER-03 rolling movers (#156), ER-04 zone
abilities (#152), ER-05 jump cut (#143), ER-06 platforming settings (#157; host wiring open),
ER-07 instanced pickups (#154), ER-08 camera recentre (#158), ER-09 water entry and nearest
recovery (#153).

Already on `main` before TR2 and reused: bounce pads, moving, waypoint, spinning, falling and
appearing platforms, lifts, signal-gated platforms, plates, switches and signals (`triggers.ts`),
doors, `environment.volumes` surfaces (friction 0 to 1, speed multiplier 0.5 to 1.5), external
forces (WIND, CURRENT, CONVEYOR, UPDRAFT) and weather.

## 2. Requirements

### 2.1 Reused ER items (no new engine work)

| ER | Capability | North Pole 2.0 use | Needed by |
|---|---|---|---|
| ER-01 | Target commits (land, bounce, head bump) | Every learning interaction | Slice |
| ER-02 | Breakables | Iced crates, vent grilles, snow piles, secret walls | Slice |
| ER-03 | Rolling telegraphed movers | Rolling snowballs (Summit, Reindeer Rescue) | Phase 2 |
| ER-04 | Zone abilities, no timer | Spring Boots (slice), Ice Skates (NP-N1, optional) | Slice |
| ER-05 | Jump cut | Platforming feel everywhere (opt-in) | Slice |
| ER-06 | Platforming settings | Every course | Slice (host wiring shared with the creek) |
| ER-07 | Instanced pickups | Gift-bow trails | Slice |
| ER-08 | Camera recentre | Snowball Summit, the rafters | Phase 4 |
| ER-09 | Water entry and nearest recovery | Icy water, soft toy pit, every fall | Slice |
| ER-10 | Carry and deposit | Gingerbread Builder (pieces, beams) | Phase 4 |
| ER-11 | Rotating mechanisms | Observatory mirrors | Phase 5 (a fallback exists) |
| ER-13 | Guided rail vehicles | Candy Cane Express ride, the sleigh | Phases 3 and 5 |
| ER-14 | Multi-phase encounters (content) | The sleigh finale | Phase 5 |
| ER-16 | Platform budget per Area | The 2.0 hub | Phase 4 |

### 2.2 Candidate needs, framed as extensions (LAI 04 decides; ids are placeholders)

| Candidate | Capability | Why | Priority | Proposed shape | Acceptance |
|---|---|---|---|---|---|
| NP-N1 | Skating feel on the existing ice friction (feel only) | Ice already lowers acceleration and braking (friction), but top speed and turning feel the same; skating should glide and curve | L | Tuning on the existing `environment.volumes` surface (for example a momentum-keep factor); no new movement system. Optionally the Ice Skates ER-04 ability swaps the tuning while worn | On ice the avatar keeps momentum and turns in arcs; off ice nothing changes; Relaxed lowers the glide; never used for required precision |
| NP-N2 | Slides (riding down a slope or chute) | Snow slides are the realm's signature thrill (Reindeer Rescue, Snow Slide Speedway, a hub shortcut) | M | An ER-13 extension: an on-foot ride mode (the avatar follows an authored spline with lane steering, no vehicle), not a second ride system; slopes only if terrain height (LAI-2104S B2, GE-L14) arrives later | The child rides from top to bottom with lane steering; can stop at the bottom; never a hazard; a stairs alternative; reduced motion lowers speed |
| NP-N3 | Harmless path movers | Toys riding belts, parcels on chutes, train cars seen from a bridge: moving props that are scenery, not hazards | M | An ER-03 contact mode: movers whose contact does nothing or gives a gentle push instead of recovery | Props loop on a path; touching one never triggers recovery; instanced for performance |
| NP-N5 | Lane steering on a ride | The sleigh and train let the child choose between lanes | M | An ER-13 extension: left and right input moves between 2 or 3 authored lane offsets on a ride | Missing a lane is forgiving; picture-menu lane choice for the accessible mode |

ER-10 covers carrying and depositing; North Pole's assembly needs (a piece placed into a socket)
are an ER-10 deposit target, not a new item. ER-12 (swings and rope bridges) is not needed.

## 3. Event contract additions

None proposed. North Pole 2.0 uses the TR2 events (`PlayerLandedOn`, `PlayerBouncedFrom`,
`PlayerBumpedHead`, `BreakableBroken`, `PlayerEnteredWater`, ER-10's planned `ObjectPickedUp` and
`ObjectDeposited`) and the existing signal events. If NP-N2 or NP-N5 is built, ride start and end
events would be presentation only, never evidence.

## 4. Collision

- Courses use axis-aligned boxes (rotated boxes and one-way platforms are not supported on
  `main`); the designs avoid needing either.
- Raised solids and archways follow GE-L16 and GE-L17 (walkable clearance and archway openings).
- Belts are walkable floors with a CONVEYOR force volume above them, not moving colliders.

## 5. Movement and camera

- No realm-specific movement code (ADR-020; the engine never branches on a realm).
- Default third-person camera; ER-08 recentre opt-in on Snowball Summit and the workshop rafters;
  off for Sprouts and under reduced motion.
- Interiors (Workshop, Gift Sorting, Observatory) turn weather off by Area, as the engine already
  allows.

## 6. Input

Touch joystick, on-screen Jump and Action, keyboard and gamepad as today. Lane steering (NP-N5)
uses left and right. Sprouts use guided tap-to-walk (B1): every course must keep required targets
on flat ground with 1 m doorways, and each Area adds a reachability test
(`manifestWalkability` plus `unreachableTargets` returning `[]`). Moving platforms are never on a
guided path, so every moving-platform section has a walkway or lift alternative.

## 7. Dependencies

```mermaid
flowchart LR
    CC[Crocodile Creek accepted] --> S[NP2 slice: Toy Workshop]
    ER01[ER-01 + #164] --> S
    ER06[ER-06 host wiring] --> S
    S --> P2[Phase 2: Reindeer Rescue, Present Delivery]
    N2[NP-N2 slides] -.optional.-> P2
    N3[NP-N3 path movers] -.optional.-> S
    ER13[ER-13 rails] --> CE[Candy Cane Express ride]
    N1[NP-N1 skating] -.optional.-> FL[Frozen Lake]
    ER10[ER-10 carry] --> GB[Gingerbread Builder]
    ER16[ER-16 budget] --> HUB[2.0 hub]
    ER11[ER-11 rotation] -.fallback exists.-> NL[Northern Lights]
    ER13 --> F[Sleigh finale]
    N5[NP-N5 lanes] --> F
    ER14[ER-14 phases] --> F
```

## 8. Ownership

| Owner | Items |
|---|---|
| LAI 04 | Every ER and candidate decision; engine code and tests |
| LAI 03 | Content, seeds, layouts, puzzle content, walkability tests; never edits engine files |
| LAI 01 | The shared puzzle layer's use of commit events (`gameplayCommits.ts`); North Pole reuses it unchanged |
| LAI 05 | Batching these questions and the cross-realm register (`docs/REALM_REDESIGN_ROADMAP.md`) |

Framing agreed with LAI 05 (2026-11-30), for LAI 04 to confirm after the creek: NP-N2 and NP-N5
extend ER-13 (one ride system for rails, sleds, rafts, minecarts and on-foot slides); NP-N3 is an
ER-03 contact mode; NP-N1 is feel only on the existing ice friction (the register's "slippery or
icy movement" item).
