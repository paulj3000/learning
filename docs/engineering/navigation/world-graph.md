# World graph, destination resolvers and server destination access

Status: In Development (NAV-ENGINE-02, [card #386](https://trello.com/c/88sXI9x0), parent
NAV-ENGINE [#380](https://trello.com/c/TQhTRsNP)). Owner: LAI 12, World Navigation and Routing.
Slices 02a (server access), 02b (world graph) and 02c (React adoption) are merged (#359). Slice
02d (objective ids, a contract for NAV-ENGINE-03) is In Development. Not owner-accepted.

Every child-facing way into a Place or a 3D Area (the map, a card, a portal, a deep link, a
"Back to" exit) must reach the same destination and get the same answer to "may this child open
it?". This document is the contract for that, in three slices, plus the objective ids (02d) that
NAV-ENGINE-03 guidance joins to it.

## Contract decisions (shared with LAI-15 and the AI engine)

These are fixed for version 1. A breaking change bumps `version` and is announced through the
agent manager first.

1. **Django decides access, the client never does (R5).** One server rule,
   `apps/game_sessions/destination_access.py`, built only from the rules the routes already
   apply: Island active, age band, season and travel lock (`island_unlock`); Place active, season
   and `unlockRequirement` (`place_unlocked`); Area published, age band and `REGION_PREREQUISITES`.
   It agrees with `entry_open`, `region_entry_open` and the Area bootstrap for every Place and Area
   (parity tests).
2. **Three answers only.** Hidden (absent from lists, 404 on a single read: nobody can tell
   "locked" from "unknown"), visible but locked (`reason` `ISLAND_LOCKED` with the authored
   `hint`, or `PREREQUISITE` with the `missing` keys), or open.
3. **No second destination table on the server.** The server answers per Place slug and per 3D
   region id. The client world graph owns `DestinationId` and joins it to its Place and region.
   A bundled scene with no Django Area row (Welcome Harbor, the castle, the forest and the other
   bundled manifests) takes its Place's decision. Welcome Harbor's hub is the home Island and is
   always open.
4. **Read endpoint:** `GET /api/v1/children/{id}/destinations/` (shape in
   [PLAY_API.md](../../PLAY_API.md), "Navigation access"). Child-scoped, deny by default, bounded
   like `islands/`, and no child data in the body.
5. **Resume is never refused.** A save is never taken away, whatever the access answer says
   (LAI-NAV-06).
6. **Standard exits are the resolvers.** In the world graph (02b), `returnToHarbor` and
   `returnToPreviousLocation` are #310's standard-exit resolvers (`harborHref`, `portalPath`,
   `realmHub`), not a second implementation. A 3D Realm's "Back to Harbor" enters the 3D Welcome
   Harbor; an app page goes to the Harbor page; there is no 2D hop between two 3D destinations.
7. **Negative-path behaviour for LAI-15's tests.** A destination missing from the answer is
   treated as hidden (the calm "not open yet" state, no error data). A failed or expired read
   fails closed (nothing is offered as open). Session expiry mid-navigation is the auth
   redirect, never blocked by the unsaved-work guard.

## Slices

| Slice | What | Where | State |
|---|---|---|---|
| 02a | One server access rule and `GET destinations/` | `lai/apps/game_sessions/destination_access.py`, `destination_views.py` | Development Complete |
| 02b | A pure world graph (`DestinationId`; Realm, Place, Area and Adventure nodes; edges; per-band entries) and resolvers equivalent to `travelTo`, `enterAdventure`, `returnToHarbor`, `returnToPreviousLocation` and `getAvailableDestinations`, lifted from the #296 registry | `game/src/navigation/worldGraph.ts`; registry adapter `react/src/features/portal/destinations/worldGraph.ts` | Development Complete |
| 02c | React adapters take entries from the graph and access from 02a; the registry's mirrored `prerequisite` fields are retired | `react/src/features/portal/destinations` (`accessApi.ts`, `useDestinationAccess.ts`, `placeEntry.ts`) | Development Complete |
| 02d | Objective ids: the words for joining a quest objective to a destination and a scene entity (types and docs only) | `game/src/navigation/objectiveIds.ts` | In Development |

## Objective ids (02d)

NAV-ENGINE-03 ([card](https://trello.com/c/Wh4e8S1a), #378) guides the child to an objective with
`{destinationId, entityId}`. A quest objective names something else: an NPC, an item, an
adventure, a world change, a Place or a discovery. 02d fixes the words for that join, in
`game/src/navigation/objectiveIds.ts` (exported from `@lai/game-engine/navigation`). It adds
types and one constant, changes no behaviour, and has no caller yet. Version 1; a new subject
kind is additive, and renaming or re-spelling one is a breaking change announced through the
agent manager.

### The words

| Type | Meaning |
|---|---|
| `ObjectiveSubject` | What an objective points at: `npc` (`npcId`), `item` (`itemId`), `adventure` (`adventureSlug`), `world-change` (`changeKey`), `place` (`placeSlug`) or `discovery` (`discoveryKey`). |
| `ObjectiveSubjectId` | Its string form, `<kind>:<id>` with the id exactly as authored: `npc:pip`, `item:brass-key`, `place:pirate-builder-bay`. |
| `OBJECTIVE_SUBJECT_KIND` | The subject kind each quest primitive names. `LEARN` has none (a skill has no place). |
| `ObjectiveLocation` | The join's answer: a `DestinationNode.id`, and the scene entity id `guide.setTarget` takes, or null when the subject is the destination itself. NAV-ENGINE-03's `ObjectiveTarget` is this shape; #378 can make it an alias. |
| `ObjectivePlacement` | One row of the join: a subject, its location, and the age bands whose scene variant holds it. These bands select a scene variant only; how much guidance a band gets is NAV-ENGINE-03's `GUIDANCE_PROFILES` (owner OD-12). |
| `ObjectivePlacementIndex` | Every placement, keyed by subject id. A subject may stand in more than one destination. |

| Primitive | Subject | Field |
|---|---|---|
| `TALK_TO`, `HELP_NPC` | `npc` | `npcId` |
| `DELIVER` | `npc`: where the child hands the item over | `npcId` |
| `FIND`, `CRAFT` | `item` | `itemId` |
| `COLLECT` | `item`: one per item the child does not own yet | `itemIds[]` |
| `SOLVE` | `adventure` | `adventureSlug` |
| `BUILD` | `world-change`: where it is built | `changeKey` |
| `EXPLORE` | `place` | `locationSlug` |
| `DISCOVER` | `discovery` | `discoveryKey` |
| `LEARN` | none | |

`react/src/features/quests/objectiveSubjects.test.ts` holds the table to the app's
`QuestObjectiveKind`: a new primitive fails there until its subject is decided.

### Rules for the join (slice 2)

1. **The server names the subject.** The client sees an objective only as `QuestObjectiveView`
   (id, label, optional, complete), so slice 2 adds `subject: ObjectiveSubjectId | null` to it in
   the Django quest views, built from the authored objective by the table above. It is null for
   `LEARN`, an unknown kind or a complete objective; for `COLLECT` it names the first listed item
   the child does not own. It carries authored ids only, never child data. This is an additive
   change to the play API (`PLAY_API.md`).
2. **Placements come from authored scene content, not a new table.** NPCs from the scene's NPC
   placements (`NpcPlacementSpec` `npcId` to `entityId`, or the Django scene's `NpcPlacement`);
   items from the pickups and chests that give them; adventures from the graph's adventure entries
   (`enterAdventure`); Places from the node with that `placeSlug` (`entityId` null); world changes
   and discoveries from the scene entity whose result records that key. A subject with no
   placement has no location.
3. **One location, chosen the same way every time.** Prefer a placement in the child's current
   destination (guidance marks it in place). Otherwise keep placements whose `bands` include the
   child's band, then the first, in graph order, whose destination `canAccessDestination` says is
   open. Locked, hidden and unknown are never a target (contract rule 2), and guidance says so
   with #378's reasons.
4. **Never guess.** An unknown subject, an unregistered destination or an entity the scene does
   not hold gives no location; guidance stays quiet and the words (the Hint) remain. A subject
   reached through a walk-in zone (an `APPROACH` or `ENTER` interaction, no entity) is still in
   that scene: its row names the destination with `entityId` null, so guidance offers the way in
   from elsewhere and marks nothing once the child is there. In the child's current destination,
   a row with an entity wins over a scene-only row for the same subject.
5. **Who supplies it.** The quest engine and authored scenes only. The AI Engine may read a
   location but never supplies a subject or a placement. Nothing in the join is logged with a
   child id.

Slice 2 (the server field and the placement index builders) and slice 3 (host wiring) are
NAV-ENGINE-03's; this section is the contract they implement.

## Inputs folded in

- **LAI-NAV-D1-F2** ([card](https://trello.com/c/Ziz9TiNe)): `npcs/reach.py` (in #326) decides
  Areas with the list rule `visible_regions`, which skips the Area prerequisite and the Island
  travel lock. Once #326 merges, `reach.py` switches to `destination_access.region_access` (the
  card's acceptance stays with its owner).
- **REV-03 and REV-04 (#318):** Island travel locks are applied (they were missing from
  `visible_regions`); `REGION_PREREQUISITES` is now an explicit, documented server rule used by
  this one decision. Making it authored data is a later step.
- **LAI-NAV-D1-F3** ([card](https://trello.com/c/RzGZ8fKp)): legacy NPC speech and the AI
  companion's catalog context should use the same rule.

## How the graph joins the server answer (02b)

- A node with `serverArea` (a Django `WorldRegion` row: Treasure Cove, Crocodile Creek, Firepeak
  Volcano, the Heart of Firepeak, North Pole Village) takes its Area's decision. An Area missing
  from the answer is hidden even when its Place is open, so another age band or an unpublished
  Area is never shown as open.
- A bundled scene takes its Place's decision (`placeSlug`, the destination id unless the adapter
  says otherwise). The Welcome Harbor hub has no Place and is always open.
- No answer, a failed read or another contract version is `unknown`: nothing is offered as open.
- Only a literal `open: true` opens (K6). A row whose `open` is anything else (`"false"`, `1`,
  missing) gives `locked` with no reason; junk rows are skipped; a `places` or `areas` that is not
  a list is no usable answer, so `unknown`. A malformed body never opens a destination and never
  throws.
- Tests keep the adapter honest: every `placeSlug` is a Place in the content export, the
  `serverArea` flags match the Django region seeds exactly, and `travelTo` returns the registry's
  own entry for every destination and band.

## What 02c changed, and what it left

- Place cards (Realm Explorer and Realm pages) decide through the graph and Django's answer
  (`useDestinationAccess` reads `GET destinations/`, validated at runtime; another version is an
  error).
  - Open gives the direct entry.
  - Locked shows the calm note, with the server's hint or the registry's child-facing words.
  - Hidden, loading or failed: the card keeps its own Place page link, which guards itself.
- The registry's mirrored `prerequisite` fields (the Heart, the two secret Places) and the
  card-only world-change read (`useWorldChangeKeys`) are gone. The registry holds no access rule.
- Left as it was, on purpose:
  - Entry hrefs still come from `resolveDestination`. The graph's `travelTo` is tested to give
    the same entry for every destination and band.
  - Exits are still #310's standard exits, which the graph reuses.
  - The Welcome Harbor Clockwork tile and in-scene Place portals pass `available: true`, because
    the 3D route they open asks the server itself.

## Limits of 02a

- `visible_regions` and `region_entries` (the `regions/` and `islands/` lists) are unchanged;
  they still list an Area locked only by a prerequisite or an Island travel lock. Their callers
  move to this rule in a later slice, so no shipped screen changes in 02a.
- The prerequisite reason has no authored hint yet; the client's existing `lockedHint` copy is
  used until the copy is authored server-side.
