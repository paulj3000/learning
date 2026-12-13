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
  Realm. Owner decision OD-12 (2026-12-12): Sprout is frequent (marker and pulse), Pathfinder
  moderate (marker, no pulse), Explorer optional (marker only when asked for). Guidance stays
  supportive, non-punitive and accessible in every band. An unknown band gets the least intrusive
  profile. A preference of `off` always wins; `on` always shows the marker. No timers or limits.
- **Guidance never moves anyone (LAI-14 review of #378).** These answers are suggestions only.
  The host never follows a `travel` answer by itself; only the child's own action (a door, a
  portal, a map button) changes destination. A `mark` only sets the marker: it never turns or
  moves the camera, and it never walks or teleports the child.

## Slice 2: the objective join (NAV-ENGINE-03b)

Built on NAV-ENGINE-02d (#398), following its five rules in `world-graph.md`, "Objective ids".

- **Server:** each quest objective in the play API carries an additive `subject`
  (`<kind>:<id>`, authored ids only), built by `objective_subject` in `lai/apps/quests/engine.py`.
  It is null for a complete objective, `LEARN`, an unknown kind or a missing id. `COLLECT` names
  the first listed item the child does not own yet. `docs/PLAY_API.md` documents it.
- **Client parse:** `QuestObjectiveView.subject`. An absent or malformed value is null, never an
  error, so an older server keeps working.
- **Engine (`objectiveJoin.ts`):** `createPlacementIndex` drops a row outside the graph;
  `resolveObjectiveLocation` applies rule 3 (here first, then band, then graph order, open only);
  `guideToObjective` runs preference, join and `navigateToObjective` in that order. `ObjectiveTarget`
  is now an alias of 02d's `ObjectiveLocation`.
- **Placements (`objectivePlacements.ts`):** read from what scenes already author: NPC placements,
  scene interactions (`TALK_TO`, `DISCOVER`, `START_ADVENTURE`), collectibles that record a world
  change, Places (graph nodes), and a Django Area's own NPCs and launch points from its bootstrap.
  An interaction on a walk-in zone names its scene with no entity, because the guide marks
  entities and scenery only.
- **Coverage on main content:** 11 of the 18 NPC, discovery, adventure, item and Place subjects
  resolve. None of the 71 world-change subjects does: they are made by adventures and Django
  puzzles, which author no placement. Those stay quiet (rule 4); the HUD words and Hint remain.

## Slice 3: host wiring (NAV-ENGINE-03c)

- **Where:** every 3D scene that opts in to guidance (`guidance.nextActivity`, today the Django
  Areas that set it). Region play marks the next quest objective's own entity when it stands in
  this Area (the slice 2 join), else #221's next unsolved, unlocked puzzle, exactly as before
  (`features/region-play/objectiveGuide.ts`).
- **Band and preference:** `guidanceFor(band, preference)` decides whether anything is marked and
  whether a new mark pulses (OD-12: Sprouts marker and pulse; Pathfinders marker; Explorers only
  when they ask). This changes #221 on purpose: an Explorer no longer sees the marker by default,
  and only Sprouts get the pulse.
- **Preference setting:** the 3D view's Settings menu has "Show the way to my next goal" (Usual for
  me, Always show, Do not show), saved on this device per child like the camera and sprint choices
  (`game/src/navigation/guidancePreference.ts`, key `lai:guidance:<childId>`). "Usual" stores
  nothing, so a later profile change reaches the child. A server-side, parent-managed setting
  would be a schema change and is not assumed.
- **Accessibility:** the setting is a labelled radio group, reachable by keyboard and touch in the
  same menu as the other settings. The marker and the edge arrow stay visual extras (the arrow is
  hidden from screen readers); the HUD cue and the Hint say the same in words. The marker never
  moves the child, has no collider and respects reduced motion (#234).
- **Desktop and touch:** one code path. The marker is drawn by the engine and takes no input; the
  setting lives in the shared gameplay menu. Real-device checks are in the Owner QA package.

## Not yet

- **App pages:** showing a `travel` result as a calm "go there" on the Realm and Place pages.
- **Source scenes:** the bundled harbor, bay, forest and castle scenes do not opt in to guidance
  yet. Opting one in is a manifest change for its owner, after Owner QA of the Areas.
- **World-change placements.** Django puzzles and chests could name the world change they record
  (an additive bootstrap field), which would cover most of the 71. That is a contract change for
  LAI-12 and the manager, not assumed here.
