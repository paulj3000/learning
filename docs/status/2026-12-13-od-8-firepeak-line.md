# OD-8 follow-up: Firepeak's map line in the animation standard

- **Ticket:** OD-8 follow-up (manager, 2026-12-13). Docs only.
- **Branch / worktree:** `docs/OD-8-firepeak-line`, `../lai-13-od8-firepeak-line`.
- **Baseline:** `main` `810d3ba0` (#411 merged).
- **Change:** `docs/adventures/character-animation-standard.md` section 1 no longer says that
  `seed_npc_firepeak` does not limit its animation map. #415 (`ddc0bb5e`) made it limit the map
  to the model's clips. #411's
  `test_firepeak_seed_limits_the_map_so_a_talkless_model_publishes` covers that. The refusal
  still applies to a model that loses `Talk` after seeding.
- **Checks:** `check_engineering_docs.py` and Prettier on the two files. No code changes, so no
  tests to run.
- **State:** Development Complete. Owner QA and merge are the owner's.
