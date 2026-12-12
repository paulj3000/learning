# Objective waypoints and guidance profiles (NAV-ENGINE-03)

Status: In Development. Slice 1 is Development Complete; slices 2 and 3 are not started
([card](https://trello.com/c/Wh4e8S1a), parent NAV-ENGINE). Owner: LAI 15. Not owner-accepted.

Builds on the world graph ([world-graph.md](world-graph.md)) and #234's `guide` host prop
([next-activity-guide.md](../game-engine/next-activity-guide.md)). Rebuilds neither.

## Slice 1: pure engine (`game/src/navigation/objectiveGuidance.ts`)

- **`navigateToObjective(graph, target, context)`**, for a verified `ObjectiveTarget`
  (`destinationId`, `entityId`), returns one of three answers:
  - `mark`: the child is in that destination, so the host calls `guide.setTarget(entityId)`.
    Access is not asked again, because the child is already there and a resume is never refused.
  - `travel`: the destination is elsewhere and Django says open. This is the band's own entry,
    from `travelTo`.
  - `none`, with a reason: guidance is off, there is no objective, the destination is
    unregistered, locked, hidden or unknown, or there is nothing to mark. A locked or hidden
    destination is never a target.
- **`GUIDANCE_PROFILES`** and **`guidanceFor(band, preference)`**: one central table, never per
  Realm. Sprout is frequent (marker and pulse), Explorer moderate (marker, no pulse), Pathfinder
  optional (marker only when asked for). An unknown band gets the least intrusive profile. A
  preference of `off` always wins; `on` always shows the marker. No timers or limits.
  - **To confirm:** the card says "Sprout frequent, Explorer moderate, Pathfinder optional". The
    table keeps that as written. If the middle and oldest bands are meant the other way round,
    it is a one-line change.

## Not yet (needs a dependency)

- **Slice 2: the objective join.** Server quest and objective state map to `ObjectiveTarget`.
  Quest objectives name an NPC, an adventure, an item or a Place, not a destination and entity.
  This join is the "NAV-ENGINE-02 objective ids" dependency, owned by LAI 12, and is not in
  NAV-ENGINE-02a, 02b or 02c. The AI Engine may read the result but never supplies a target.
- **Slice 3: host wiring.** The view passes `mark` to `guide.setTarget`, and app pages show
  `travel` as a calm "go there" through the standard exits. The preference is stored in the
  child's settings. Desktop and touch parity and an accessibility check (words stay the
  accessible route, as in #234), then Owner QA. This also closes #220 outside region play.
