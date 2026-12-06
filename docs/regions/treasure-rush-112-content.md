# Treasure Rush: authored content for the interactive puzzle scenes (#112)

- **Status:** Draft content, ready for scenes. Not seeded, not placed in any Area, not owner-reviewed.
- **Owner:** LAI 01 (content); scenes LAI 01 over LAI 04's engine work.
- **Last reviewed:** 2026-12-04
- **Related tickets:** GitHub #112, Trello #260; engine side in PR #241
- **Data:** `lai/apps/regions/content_drafts/treasure_rush_112.json`, checked by
  `lai/apps/regions/tests/test_treasure_rush_112_drafts.py`

GitHub #112 asks for Treasure Rush 3D scenes for four graded kinds that Django has already validated
and scored since #111: `NAVIGATE_ROUTE`, `SORT_ITEMS`, `SHARE_ITEMS`, and `ORDER_SEQUENCE` with
`MAP_PIECES`. There are no scenes yet. This file and its data are the content half: one puzzle per
kind, with parameters for every age band, written to the existing contracts in
`lai/apps/regions/puzzles.py`.

## Engine dependency

The engine needs are not restated here. They are LAI 04's row "Puzzle-scene kinds" in
`docs/engineering/game-engine/engine-initiative-requirements.md` (PR #241), with carry and deposit
in row ER-10 of the same table. In short, the scenes are mostly adventure code in the region-play
puzzle layer, over ER-01 target commits and `SOCKETS` puzzles. Whatever new commit kind they need
is LAI 04's. Until those land, the scenes are blocked, and this content waits for them.

## The four puzzles

Every band has two variants for replay, except the map pieces, which have one. Each band has two
hints. No variant has a time limit, and hints never reduce a reward. A movement alone never grades.

| Puzzle | Kind and presentation | Sprouts | Pathfinders | Explorers |
|---|---|---|---|---|
| `tr-tide-map-route`: Pip's tide map | `NAVIGATE_ROUTE` `MAP`, position and direction | 3×3, no rocks, 2 steps, up to 4 moves | 4×4, 3 rocks, up to 8 moves | 5×5, 5 or 6 rocks, up to 10 moves |
| `tr-sort-cargo`: Pip's muddled cargo | `SORT_ITEMS` `BINS`, classification | 2 bins, 4 items, picture symbols (shells and stones; stars and hearts) | 3 bins, 6 items (by shape; fruit, tools and treasure) | 3 bins, 8 items, life science (sea, land, both; floats, sinks, rolls) |
| `tr-share-coconuts`: coconuts for the crew | `SHARE_ITEMS` `BASKETS`, equal sharing | 4 or 6 into 2 baskets | 9 or 12 into 3 | 16 or 20 into 4 |
| `tr-map-pieces-order`: put Pip's map together | `ORDER_SEQUENCE` `MAP_PIECES` | Counting sets: 1, 2 and 3 stars | Sequencing: beach, grove, river, cave | Ordering numbers: 5 distances from 8 to 55 steps |

The world change keys are `TREASURE_RUSH_TIDE_MAP_WALKED`, `TREASURE_RUSH_CARGO_SORTED`,
`TREASURE_RUSH_COCONUTS_SHARED` and `TREASURE_RUSH_MAP_PIECES_ORDERED`. None has a reward rule:
rewards and quest placement are decided when the scenes are placed.

Each puzzle names the scene objects it needs through its entity maps:
- `tr-cargo-bin-*` and `tr-cargo-item-*`;
- `tr-share-basket-*`;
- `tr-map-piece-slot-*`.

The ids stay the same across variants, so one scene serves every replay. The route has no entity
map, because it is a floor grid.

## Design choices

- **Coconuts, not doubloons.** Doubloons are a "found N of M" record and are never spent or moved
  (TR2-06), so sharing uses coconuts.
- **The accessible route.** Every kind has a no-jump way to answer:
  - the route can be walked tile by tile, or planned on the map panel;
  - items and coconuts are carried with the action button, or placed from the panel (the same
    submission);
  - map pieces are pressed in order.
- **Sprouts.** Picture-led labels and symbols. One step per decision, at most 4 items.
- **Copy.** Readable aloud, with no em dashes. Every prompt is within the 200-character limit
  (tested).

## What the test checks

`test_treasure_rush_112_drafts.py` runs without a database:
- every body passes `puzzles.body_problems`;
- every band of every kind is present;
- for every variant, the answer key grades right, and a plainly wrong answer (an empty route,
  everything in one bin, everything in one basket, the reverse order) grades wrong;
- the copy has no em dashes.

## Next steps

1. Owner review of the content: the topics, the numbers per band, and Explorers sorting by life
   science.
2. When LAI 04's rows land, LAI 01 builds the scenes in the puzzle layer and seeds these bodies into
   an Area. Where they go depends on Pirate Builder Bay decision PBB-1 (sort, share and route are
   jobs J2, J4 and J5 there) or a Treasure Rush course.
