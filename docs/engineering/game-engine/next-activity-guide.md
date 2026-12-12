# Next-activity guidance (GitHub #221)

Status: Development Complete on `feature/GE-221-next-activity-guide`, rebased onto `main` `aabbdaa0`
(after #296) on 2026-12-08 under owner decision D-NAV-2. Not merged, not owner-accepted; it merges
last in the P0 sequence, with its own authorization. Proposed by LAI 03 from the Firepeak P0 guidance work (#100). The owner's
2026-12-04 brief asks that children get clear guidance toward their next activity.

## What the child sees

- **A soft marker** over the next thing to do: a glowing ring on the ground around it and a small
  chevron floating above, pointing down.
- **An edge arrow** on the stage, pointing toward it while it is off screen. It is compact, sits
  on the edge (never over the middle of the play area) and never takes a tap.
- **A pulse** when the next step changes, for example after a puzzle is solved or a world change
  opens the way (the basalt bridge appears). The ring swells and brightens for 3 seconds.
- **Under reduced motion:** no bob and no swell; a pulse only brightens the marker. The arrow has
  no motion of its own.
- The Hint button still says the same thing in words (`areaStepHint`), so the arrow is hidden from
  screen readers (`aria-hidden`): words are the accessible route.

## Who decides what

The engine never decides progression and never grades. The **host** chooses the entity:

| Layer | Does |
|---|---|
| Engine (`engine.guide`) | `setTarget(entityId \| null)` marks a focus target or a scenery item by id (false and hidden for an unknown one); `pulse(seconds?)`; `bearing()` for the HUD. The marker is made on first use, never raycast, with no collider; it follows a moving entity and is freed with the scene |
| View (`ThreeLocationWorldView`) | Passes a `guide` to companions only when the manifest opts in (`guidance.nextActivity`) and the engine is up; draws `GuideArrow` while a target is marked and nothing is open |
| Region play (`RegionPlayCompanion`) | Marks `nextAreaStep(...).entityId`: the first puzzle neither solved nor locked, at the entity its hint names. Pulses when that changes; clears on unmount |

## Opt-in

- **Source manifest:** `guidance: { nextActivity: true }`.
- **Django scene:** `scene.guidance.nextActivity: true`. LAI 03 turns it on in the Firepeak seed
  and LAI 01 in Treasure Rush when they want it.

Without it, nothing changes: no marker, no arrow, no new scene objects.

## Navigation Engine (D-NAV-2, 2026-12-08)

Guidance keeps no target table of its own. What the child is guided toward comes from one of the
shared sources, never a private list:

- **Inside a scene** (this change): the host's progression state, `nextAreaStep(...)`, which reads
  the server's puzzle answer; the engine only draws the entity it is given.
- **Between places**: destinations and their exits come from the destination registry (#296,
  `portal/destinations`) and the standard exits (LAI-NAV-16, `standardExits`). Guidance never
  invents a route or a harbor target.
- **Reachability**: `@lai/game-engine/navigation` (walk grid, `isReachable`) is the one path model;
  NAV-ENGINE-03 (LAI 15) builds objectives and guidance on the `guide` host prop here
  (`setTarget`, `pulse`) and on that module, with NAV-ENGINE-01's graph validator (#302).

## Not in this change

- **Prompts at a closed gate** ("Solve the stone numbers to build a bridge") are content: the zone
  `enterMessage` already says them. LAI 03 authors the words.
- **Other hosts** (the castle's companion, Treasure Rush quests outside 3D Area puzzles) can call
  the same `guide` prop when they opt in. Only region play's 3D Area puzzles are wired here.

## Tests

- `runtime/visual/guideMarker.test.ts`:
  - it shows, follows and hides;
  - it pulses, and only brightens under reduced motion;
  - the bearing reports on screen, to the side and behind;
  - it is never raycast;
  - it is disposed.
- `GuideArrow.test.tsx`: the edge position, aria-hidden, and hidden on screen or with no target.
- `runtime/guide.engine.test.ts`:
  - nothing is added until a host guides;
  - it marks, pulses and reports a bearing;
  - an unknown id is refused;
  - nothing happens after dispose.
- `region-play/areaStepHint.test.ts`: `entityId` is the labelled entity, else the first, else none.
- `regionPlay/RegionPlayCompanion.guide.test.tsx`:
  - it marks the next puzzle's entity, with no pulse for the first mark, and clears on unmount;
  - it does nothing without a guide;
  - the Django `scene.guidance` opt-in reaches the manifest.
