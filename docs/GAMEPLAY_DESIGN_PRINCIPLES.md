# Gameplay Design Principles: a video game that teaches

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented. This document is not a Mandatory standard: whether it becomes Guidance for other Realms is open decision O-11. The [adventure standards](adventures/README.md) still apply.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-005, ADR-011, ADR-013, ADR-020, ADR-053, ADR-059, ADR-063 (all existing; this document proposes none)
- **Related tickets:** Trello #285 (Treasure Rush 2.0), TR2-00 to TR2-09; GitHub #102, #112, #128
- **Canonical sources:** [CLAUDE.md](../CLAUDE.md) sections 1, 4 and 13; [adventure standard](adventures/adventure-standard.md); [jumping standard](adventures/jumping-standard.md); [scoring standard](adventures/scoring-standard.md); [accessibility standard](adventures/accessibility-standard.md)

This document records the owner's 2026-11-28 direction for Learning Adventure Island's gameplay and
turns it into principles a designer can check a level against. Treasure Rush 2.0
([TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md)) is the first game built to it.
Other Realms adopt it only after the Crocodile Creek vertical slice proves it (owner direction: LAI
02 and LAI 03 are not asked to redesign now).

It does not replace any Mandatory policy. Where a principle here needs a standard to change, the
conflict is listed in "Conflicts with current standards" below for the owner to decide.

## 1. The core statement

> Learning Adventure Island is a video game that teaches, not educational software disguised as a
> video game.

A child should want to play a course even if it taught nothing. The learning is part of how the
course is played (which stone you jump to, which crate you carry, which plate you press), not a
question box placed in front of the fun.

## 2. Principles

| # | Principle | What it means in a level | How to check it |
|---|---|---|---|
| P1 | **Movement is fun on its own** | Running, jumping and landing feel responsive and forgiving before any learning is added | A tester enjoys the course with every learning interaction switched off |
| P2 | **Learn by doing, not by answering** | The answer is an action in the world: land on it, carry it, press it, ring it, light it | No mandatory modal quiz; a learning choice is made with the same controls as play |
| P3 | **The world answers back** | A correct action visibly changes the world (a bridge rises, water drains, a door opens) | Every learning interaction names its world change |
| P4 | **Introduce, practise, combine, reward** | Each mechanic is shown safely, then practised, then combined with another, then paid off | The course plan has the four beats for each mechanic |
| P5 | **Compact, dense spaces** | Small areas with something to do every few seconds; vertical interest over flat distance | No walk longer than about 10 seconds without something to see, collect or jump |
| P6 | **Many ways through** | A main route, at least one alternative route, an accessible route, and an optional secret | The course map shows each route; required progress is reachable on the accessible route |
| P7 | **Exploration is rewarded, never required** | Collectible trails, secrets and power-ups invite curiosity; finishing never needs them | Remove every optional item: the course is still completable |
| P8 | **Variety across consecutive challenges** | Two learning interactions in a row never use the same mechanic | The course plan lists the mechanic of each interaction in order |
| P9 | **Little reading** | Prompts are short, iconic and readable aloud; the world shows rather than tells | Sprouts can play from pictures and narration alone |
| P10 | **Characters guide, they do not follow** | Pip and others stand at story points, introduce, demonstrate, hint on request and celebrate | No companion-follow behaviour exists in the design |
| P11 | **Motor skill and learning are separate** | A missed jump is a movement event; only a deliberate learning action is graded | The evidence design never derives a wrong answer from a fall, a miss or a timeout |
| P12 | **Kind failure** | Falling costs seconds, not progress: a checkpoint is always near and nothing is lost | Every hazard has a nearby recovery point; no lives, no game over, no lost treasure |
| P13 | **Calm engagement** | No timers on required play, no streaks, no loot boxes, no leaderboards, no paid items | The scoring standard's prohibited list passes |
| P14 | **Original identity** | Inspired by the principles of classic platformers, never their characters, art, music, branding or layouts | Every asset and layout is original or licensed under ADR-028 |

## 3. Design references (principles only)

The owner named these as references for **general gameplay principles**. Nothing may be copied from
them: no characters, source code, artwork, music, distinctive level layouts, names or branding.

| Reference | Principles we borrow |
|---|---|
| Primary: the Super Mario series (Super Mario Bros., 64, Sunshine, 3D World, Odyssey, Bros. Wonder) | Responsive movement; jumping as the main verb; compact courses; vertical exploration; collectible trails; breakable blocks; springboards; moving platforms; secret areas; temporary abilities; environmental transformation; memorable finales; safe introduction of each mechanic |
| Secondary: Sonic the Hedgehog | Momentum and acceleration; alternative high and low routes; collectible trails that show the fast line; replayable courses |
| Secondary: Pitfall | Swinging vines; rolling logs; crocodile crossings; underground tunnels; hidden treasure; environmental obstacles |
| Secondary: Roblox adventure and obstacle-course games | Frequent checkpoints; forgiving recovery; moving platforms; short, replayable courses; gradually increasing challenge |

## 4. The core gameplay loop

```mermaid
flowchart LR
    E[Explore the hub] --> C[Enter a course]
    C --> M[Run, jump and interact]
    M --> L[Solve through play]
    L --> W[The world changes]
    W --> R[Collect and celebrate]
    R --> U[New route unlocked]
    U --> E
    M -. optional .-> S[Secrets, trails, power-ups]
    S --> R
```

## 5. Motor difficulty and learning difficulty

Two independent dials:

| Dial | Values | Who sets it | What it changes |
|---|---|---|---|
| Learning band | Sprouts, Pathfinders, Explorers (existing) | Parent profile and demonstrated ability (existing) | The numbers, symbols, reading load and steps of each learning interaction |
| Platforming setting (proposed) | Relaxed, Standard, Challenge | Proposed: parent setting with an in-game choice; owner decision | Gap sizes, platform speeds, coyote and buffer windows, which optional routes show |

A Sprout may play Standard platforming; an Explorer may play Relaxed. Neither dial reads the other.
The full proposal is in [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md).

## 6. What a learning interaction must state

Every gameplay-integrated learning interaction in a design document lists:

1. The play action (land on, carry to, press, ring, light, rotate).
2. The learning objective (an existing catalog objective code).
3. The age-band variants (Sprouts, Pathfinders, Explorers).
4. What counts as a **deliberate submission** (the only thing graded) and what is only movement.
5. The world change on success.
6. The kind feedback on a wrong submission, and the hint ladder.
7. The accessible way to make the same submission without precise movement.
8. Replay behaviour (practice, nothing granted twice).

## 7. Conflicts with current standards (for the owner)

These principles go further than the adventure standards accepted on 2026-11-18. The owner decided
them on 2026-11-28 (after the table):

| # | Standard says | This direction says | Proposed resolution |
|---|---|---|---|
| C1 | [Jumping standard](adventures/jumping-standard.md) rule 3: required progress never needs a jump; jump routes lead to optional rewards | Every main adventure should introduce or use jumping; jumping is a primary mechanic | Keep rule 3 unchanged: jumping is the main and most fun route, and an accessible non-jump route always reaches the same required goals. No standard change needed |
| C2 | Jumping standard, "Educational jumping activities": answer by jumping and counting/sequencing pads are Proposed and need a new puzzle kind and owner approval | Learning through landing on stones, pressing plates and carrying cargo | Owner approves the gameplay-submission design in TREASURE_RUSH_2_LEARNING_DESIGN.md; LAI 06 specifies it; an ADR records it (Phase 1) |
| C3 | Jumping standard: tilting, seesaw, rolling and rope mechanics would need an unapproved physics dependency | Rolling logs, swinging vines, rope bridges | Build rolling logs as scripted (kinematic) telegraphed hazards and vines as scripted swings in the existing engine, with no physics dependency; owner confirms. True physics stays out |
| C4 | Accessibility standard: no jump assist exists; adding one is a proposal for the owner | Relaxed, Standard and Challenge platforming settings | Owner decision O-3 in the implementation plan; ADR in Phase 1 |
| C5 | Scoring standard: no coins or currency as the centre of play | About 20 collectible doubloons per course | Doubloons are a per-course "found 14 of 20" exploration record, never spent, never compared, never a score; owner confirms |

**Owner decisions, 2026-11-28:**

- **C1** is resolved as proposed: jumping is the main route, and rule 3 stands (a non-jump route always exists).
- **C2** is approved (O-4). Accidental collisions, missed jumps, falls, recoveries and incidental contact are never graded.
- **C3** is approved for scripted rolling logs, barrels and other telegraphed obstacles, with no physics dependency (O-6). LAI 04 coordinates the ADR-059 amendment or successor. Scripted swings are not yet decided (ER-12).
- **C4** is approved (O-3). Relaxed, Standard and Challenge, default Standard, parent-controlled.
- **C5** is approved (O-5). No COINS and no mandatory star goals.

## 8. Checklist for a level designer

- [ ] Fun with learning switched off (P1).
- [ ] Every learning interaction is an action in the world with a visible consequence (P2, P3).
- [ ] Four beats per mechanic (P4).
- [ ] Main, alternative, accessible and secret routes drawn on the course map (P6).
- [ ] Finishing needs no optional item (P7).
- [ ] No two consecutive interactions share a mechanic (P8).
- [ ] Readable aloud; picture-led for Sprouts (P9).
- [ ] No follower; characters at story points only (P10).
- [ ] Falls and misses are never graded (P11).
- [ ] A recovery point beside every hazard; nothing lost (P12).
- [ ] Prohibited mechanics absent (P13).
- [ ] Original or licensed assets and layout (P14).
