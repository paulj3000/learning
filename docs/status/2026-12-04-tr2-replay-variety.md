# Replay variety: more authored variants for the Creek and the Cove

Status: Development Complete (not merged, not owner accepted). Content and tests only.
Branch: `feature/tr2-replay-variety` from `origin/main` (`dd5c425a`). Agent: LAI 01.
Trello: TR2-02 (#288). LAI 06 reviewed the variant list (approved with four changes, all applied).

## Change

New variants are appended to the existing puzzles' age bands, using the existing kinds, skills,
entity ids, rewards and world-change keys. Old variant ids and their order are unchanged (the
client rotates by index). The skill codes are all ones these puzzles already use. Nothing is
added to #245's drafts.

| Puzzle | Before (S/P/E) | After (S/P/E) |
|---|---|---|
| Creek L1 number stones | 3/3/4 | 5/5/5 |
| Creek L2 pattern pads | 3/3/3 | 5/5/5 |
| Creek L3 grotto bells | 3/3/3 | 5/5/5 |
| Cove stage 1, the treasure map | 3/3/4 | 4/4/5 |
| Cove stage 2, Crocodile Creek | 3/4/4 | 5/5/5 |
| Cove stage 3, the supply dock | 3/4/4 | 5/5/5 |
| Cove stage 4, the forgotten cave | 2/3/3 | 3/4/4 |
| Cove stage 5, Pip's lost treasure | 2/3/3 | 3/4/4 |

- **Answer position:** it varies by rotating the stones and bells (`dealt`) and by the choice
  answer letters.
- **Exception: the map stage.** Its answer is always the grove sign, because the world fixes where
  the X is, so the map is exempt from answer rotation. LAI 06 accepted this; a replay of a solved
  stage records nothing.
- **The cave and the finale** add fewer variants, because their runes and journey are fixed. Each
  new order there has exactly one solution.
- **Copy:** new Sprout prompts are at most 12 words. There are no em dashes, and every label is at
  most 60 characters.

The snapshots `treasure_cove_stages.json` and `crocodile_creek_scene.json` were regenerated with
`write_snapshot()`.

`test_crocodile_creek_content.py` now requires 5 to `MAX_VARIANTS` variants per band, unique ids,
and more than one distinct answer per band (before, it pinned 2 to 4).

**Existing environments, before owner QA:** rerunning `seed_treasure_rush`, `seed_crocodile_creek`
or the publish commands does **not** bring in the new variants. Seeding is create-only (ADR-047),
and a puzzle that already exists keeps its published body. To see the new variants:
- **Fresh database (simplest for local QA):** recreate the local development database, then run the
  README setup, the seed commands and the publish commands as in the TR2-02 checklist. This loses
  local test children's progress, and needs no change to shared environments.
- **Existing database:** in Django Admin, edit each changed puzzle (the three Creek puzzles and the
  five Cove stages), paste the new body, and publish a revision.

No data migration or "refresh unedited seed content" upgrade is included. That would change what
an existing environment serves, so it needs an owner decision first.

## Results (by path, `main` `dd5c425a` plus this branch)

- Django on PostgreSQL 18: 243 passed. That covers:
  - the Creek content, learning, play and layout tests;
  - the Cove stages content and play tests;
  - the interactive kinds;
  - `puzzle_skill_report` through the Creek learning and Cove content tests.
- Vitest: 944 passed (content export, `region-play`, `regionPlay`).
- Ruff check and format are clean.
