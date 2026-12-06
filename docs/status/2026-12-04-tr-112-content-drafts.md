# #112 authored content drafts (route, sort, share, map pieces)

Status: Development Complete (not merged, not owner accepted). Data and docs only.
Branch: `docs/tr-112-content-drafts` from `origin/main` (`bc37052f`). Agent: LAI 01.
GitHub #112, Trello #260.

## Change

- `lai/apps/regions/content_drafts/treasure_rush_112.json` holds four puzzle bodies, one for each
  kind: `NAVIGATE_ROUTE` `MAP`, `SORT_ITEMS` `BINS`, `SHARE_ITEMS` `BASKETS` and
  `ORDER_SEQUENCE` `MAP_PIECES`. Each has Sprouts, Pathfinders and Explorers parameters. They
  are not seeded or placed.
- `lai/apps/regions/tests/test_treasure_rush_112_drafts.py`: every body passes
  `puzzles.body_problems`, every answer key grades right and a wrong answer grades wrong, and the
  copy has no em dashes.
- `docs/regions/treasure-rush-112-content.md`: the content table and design choices. It links LAI
  04's engine rows (PR #241, "Puzzle-scene kinds" and ER-10) instead of restating them.

No runtime, seed or migration change.

## Results

- `test_treasure_rush_112_drafts.py`: 10 passed (no database needed); ruff check and format clean.
- Prettier is clean, and `make docs-check` passed.

## Dependencies

- The scenes wait on LAI 04's rows in PR #241.
- Where the puzzles go waits on the owner's PBB-1 decision or a Treasure Rush course.
