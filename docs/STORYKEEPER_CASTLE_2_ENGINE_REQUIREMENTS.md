# Storykeeper Castle 2.0: shared engine requirements (LAI 04 handoff)

- **Status:** Proposed. Requirements only, batched to LAI 04 through LAI 05 after the Crocodile Creek items (realm redesign roadmap, section 1). Nothing here asks LAI 04 to start work now. Reconciled 2026-12-01: the garden slice's increment 1 needs no new engine work (CR-4 is met by `label` plus `answerMarks`, see below).
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30 (against `main` `d17b530f`)
- **Related ADRs:** ADR-020, ADR-056, ADR-059, ADR-063, ADR-073, ADR-076 (Proposed), ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** SC-R13-03 (this handoff); TR2 ER-01 to ER-16 (GitHub #134, Trello #287); GE-076; LAI-2104S; SC-JMP-04, SC-JMP-05, SC-JMP-06
- **Canonical sources:** [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md) (the ER register; new ids are numbered there by LAI 04); [jumping standard](adventures/jumping-standard.md); [game engine docs](engineering/game-engine/README.md); [regions/storykeeper_castle_engine_integration.md](regions/storykeeper_castle_engine_integration.md)

Rules: one engine (Three.js), no physics library, no castle names in `game/`, `game/` imports only
`three`, the engine emits typed events and never grades (ADR-020). LAI 02 does not edit engine
files LAI 04 owns. Every new behaviour is opt-in per location, so the shipped castle and every
other realm are unchanged.

## 1. How the castle runs today

| Piece | State | Source |
|---|---|---|
| Location | `runtime/locations/storykeeperCastle.location.ts` on `@lai/game-engine` (GE-072) | Castle engine integration doc |
| Locomotion | Run 4.8, sprint 5.6 m/s; optional 0.9 m jump, no double jump | `castleEngineProfile.ts` |
| Camera | Third-person indoor, capped at 2.95 m, boom collision | Location capabilities |
| Checkpoints | Five, on the engine bridge `gameplay.checkpoints` | Manifest |
| Platforms | `allowEnginePlatforms: false`: the castle pads stay on the live `three/platforms` runtime until GE-076 | Manifest |
| Answers | Pads submit the open card step through `submitAnswer` (0.7 s dwell); HUD equivalence tested | `usePadAnswers.tsx`, `castleHudEquivalence.test.tsx` |
| Puzzles | No Django `AreaPuzzle` (no `WorldRegion`) | ADR-033 |

**Castle 2.0 does not change this location.** New wings are new locations on the engine bridge,
like Crocodile Creek, so they get every merged ER component without touching the castle's pads.

Documentation inconsistency found (for LAI 04, not changed here):
`docs/engineering/game-engine/gameplay-ui-contract.md` line 93 says the castle has "no jump or
sprint", but the castle manifest enables an optional 0.9 m jump and a 5.6 m/s sprint.

## 2. Reuse of the shared register (ER-01 to ER-16)

States are from the realm redesign roadmap register (LAI 05, PR #165) on 2026-11-30.

| Id | Capability | State | Castle 2.0 use | First needed |
|---|---|---|---|---|
| ER-01 | Target commits: land, bounce, head bump | Merged; bridge head bump in PR #164 | Letter Leap stones, word blocks, page plates (with PRESS), every wing | Slice |
| ER-02 | Breakables | Merged | Ink barrels (slice secret), sealing-wax plugs, sand glyph tiles | Slice |
| ER-03 | Rolling telegraphed movers | Merged; ADR-078 Proposed | Not planned for the castle (K4: nothing chases). Possibly a slow rolling book cart in the Clockwork Library, optional | Not needed |
| ER-04 | Zone-scoped abilities, no timer | Merged | Dandelion Puff (slice); Quill Glide (decision CD-15); Lantern Light (CR-6) | Slice |
| ER-05 | Jump cut | Merged | Wings with optional platforming | Slice |
| ER-06 | Platforming settings per child | Merged; host wiring open | Every wing (Relaxed, Standard, Challenge) | Slice |
| ER-07 | Instanced pickups | Merged | Lost Letters (about 20 per wing) | Slice |
| ER-08 | Camera recentre | Merged; owner QA of the feel | Terraces, Clock Tower, Star Stair | Slice |
| ER-09 | Water entry, nearest recovery | Merged | Garden pond; Coral Reading Room | Slice |
| ER-10 | Carry and deposit on the avatar | Not started | Wordsmith Workshop word blocks; Mixed-Up Market signs; Word Shelves (`SORT_ITEMS`) | Phase 3 |
| ER-11 | Rotating mechanisms | Not started | Clockwork Library bookcases, clock hands, telescope rings, rune doors | Phase 3 |
| ER-12 | Scripted swings and swaying bridges | Not started | Not needed | Not needed |
| ER-13 | Guided vehicles on rails | Not started | The Story Express world (bonus, after release) | After release |
| ER-14 | Multi-phase encounters (content) | Not started | The Riddle Vault finale | Phase 6 |
| ER-15 | Short scripted camera moves | Not started; not approved | Optional, skippable reveals (the Ink Clock restarting); never required | Phase 4, optional |
| ER-16 | Platform budget per Area | Not started | Clock Tower and Star Stair are vertical; measure before asking for more than 64 | Phase 4 |

The slice needs **only merged items** (ER-01, 02, 04 to 09), so it does not divert LAI 04 from
Crocodile Creek.

## 3. New needs (candidates for LAI 04 to number)

These are not in the register. They are listed as castle candidates CR-1 to CR-8 for LAI 04 to
accept, merge into an existing ER item, or number as the next ER ids. Priority: **S** = slice,
**L** = later wings.

| Candidate | Capability | Why | Priority | Proposed shape (LAI 04 decides) | Acceptance |
|---|---|---|---|---|---|
| CR-1 | Interactive bookshelves: sliding and turning shelf units that carry colliders, reveal doors and act as lifts | Clockwork Library; secret shelf doors in several wings | L | Probably an extension of ER-11 (rotating mechanisms) plus existing world-state platforms: a shelf unit with discrete states (closed, turned 90 degrees, slid open), collider sets per state, a `MechanismRotated` or `MechanismMoved` event; axis-aligned results only | Tests: colliders follow the state; a child standing in the swept space is moved to a safe point, never trapped |
| CR-2 | Scripted encounters: an NPC walks a short authored path, plays clips and stops at a mark | The Inkling sighting; Mo Bramble and Tilly Tock demonstrations | S (one short walk in the slice) | An NPC Manager placement option or an engine path mover for a non-colliding character: waypoints, speed, clip per segment, an end mark; skippable; never moves the camera; emits `EncounterStarted` and `EncounterEnded` | Tests: deterministic path; the player is never blocked; skip ends at the mark |
| CR-3 | Environmental transformation on a world change: a region's materials and props change state (grey ink to colour, bare beds to bloom) | Every restored page; the finale | S (the garden bloom) | A presentation-only state swap keyed by a world-change signal: material preset swaps and existing state-pair props (`flower-patch-bare` / `-bloomed`), with a fade; reduced motion uses an instant or slow fade | Tests: the swap follows the signal; no collider change unless authored |
| CR-4 | Readable glyph faces on learning targets: a letter, word or short phrase drawn on a stone, plate or block | Every literacy interaction. **Reconciled 2026-12-01:** `main` already draws a target's answer label on its face through `scene.answerMarks` (Crocodile Creek v2, #128), and LAI 06 confirms `label` is enough, with no glyph field. What is left is readability at 6 m on a tablet (playtest) and LAI 06's optional Sprouts `picture` | S | **Not engine code:** the puzzle layer (React Three, LAI 01) draws the option's `label` as a large, high-contrast face on its target, with a symbol fallback; LAI 06 confirms a `glyph` field or reuse of `label` | Tests: every option's face matches its label; readable at 6 m on a tablet; read aloud on focus |
| CR-5 | Wing doors: a door in the castle that opens a wing's Place and returns to the same door | Every wing and story world | S | **Not a new door system.** Reuse the engine's existing `gameplay.portals` (`game/src/components/portals.ts`: `PortalRequested {portalId, targetAreaId}`) and the region-play host handling built once for the Crocodile Creek trail portal (LAI 01: navigate to `locationWorldPath(childId, targetAreaId)`). Castle-specific parts: the castle location opts into `gameplay.portals` behind the 2.0 flag, and the return portal lands at the door's spawn. The creek portal itself waits on the owner's cove v11 decision | Tests: enter and leave return to the same door in 3D; no Phaser fallback; no change to `portals.ts` expected (any change goes to LAI 04 first) |
| CR-6 | Reveal ability: inside a zone, hidden props and footprints become visible | Lantern Light in the Undercroft | L | A presentation ability on ER-04 (no movement change): toggles visibility of tagged props in the zone | Tests: visible only inside the zone; nothing required is hidden |
| CR-7 | Indoor vertical camera: tight spiral stairs and shafts | Clock Tower, Star Stair | L | ER-08 recentre plus ceiling-aware boom in narrow vertical spaces; the castle's 2.95 m cap is per room | Owner QA of the feel |
| CR-8 | Bubble lifts: a slow vertical ride that starts when the child steps on | Coral Reading Room | L | Likely existing moving platforms with a "start on rider" trigger; confirm no new capability is needed | Confirmation only |

Not requested: physics, ropes and swings (ER-12), combat, chase AI, darkness mechanics.

## 4. Event contract additions (proposed)

Presentation events only; React reads them, Django never sees them.

| Event | Payload | From |
|---|---|---|
| `MechanismMoved` (or ER-11's `MechanismRotated`) | `mechanismId`, `state` | CR-1 |
| `EncounterStarted`, `EncounterEnded` | `encounterId` | CR-2 |
| `RegionTransformed` | `regionId`, `state` | CR-3 |

Gameplay claims that reach Django stay as they are (`learning.answer.submitted` with `hintsUsed`,
`collectible.collected`, `course.checkpoint.reached`, `course.completed`,
`exploration.discovery.found`).

## 5. Collision requirements

- Required routes have walls or railings on every edge higher than 0.5 m.
- Learning targets are ordinary platforms or props with an entity id; plates and stones have tops
  at least 0.8 m wide (Challenge 0.6 m).
- Word blocks sit 2.2 m above a walkable floor (a 0.9 m hop reaches them; the action button works
  from below).
- Turning shelves never close on the child (CR-1).
- Water is a hazard volume with recovery, never a solid.

## 6. Movement and camera

- The castle profile (run 4.8, sprint 5.6, jump 0.9 m) stays for the hub. Wings may use a slightly
  bouncier profile (jump 1.1 m, jump cut on), tuned in playtest; nothing changes for existing
  realms.
- Third-person by default with recentre assist (ER-08); first-person available.
- Reduced motion: no landing dip, no FOV change, slower platforms, transformations fade.
- Sprouts: guided tap-to-move; every wing keeps its walking routes authored so the reachability
  check can verify them.

## 7. Input

Existing keyboard, touch and gamepad. The action button commits on every learning target (the
accessible route). No new input is needed.

## 8. Dependencies

```mermaid
flowchart LR
    CC[Crocodile Creek accepted] --> P1[Phase 1]
    ER01[ER-01 + PR #164 head bump] --> SLICE[Garden slice]
    ER02[ER-02] --> SLICE
    ER04[ER-04] --> SLICE
    ER06[ER-06 host wiring] --> SLICE
    ER07[ER-07] --> SLICE
    ER08[ER-08] --> SLICE
    ER09[ER-09] --> SLICE
    CR2[CR-2 scripted walk] -.-> SLICE
    CR3[CR-3 transformation] --> SLICE
    CR4[CR-4 glyph faces, LAI 01] --> SLICE
    CREEK[Creek trail-portal handling, waits on cove v11] --> CR5
    CR5[CR-5 wing door = gameplay.portals reuse] --> SLICE
    ER10[ER-10 carry] --> P3[Phase 3 wings]
    ER11[ER-11 + CR-1] --> P3
    CR7[CR-7] --> P4[Phase 4 towers]
    ER16[ER-16] --> P4
    ER14[ER-14] --> P6[Phase 6 finale]
    CR6[CR-6] --> P6
```

CR-2 is dotted: the slice can ship the Inkling sighting as a static appearance and disappearance
if CR-2 is not ready.

## 9. Ownership

| Area | Owner |
|---|---|
| ER and CR implementation, interfaces, engine tests | LAI 04 |
| Glyph faces in the puzzle layer (CR-4) | LAI 01 (puzzle layer owner) with LAI 02 |
| Wing seeds, layouts, content, NPC content, door hooks | LAI 02 |
| Grading, evidence, skills, settings storage | LAI 06 |
| Models, animation, audio | LAI 07 |
| Integration, portal clearance, batching questions | LAI 05 |
