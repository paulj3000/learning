## LAI 02 SC-R12: Castle 1.0 regression journeys and the ready-to-run owner playthrough (Trello #171; 2026-12-04, `test/sc-r12-castle1-regression`, `main` `bc37052f`)

Status: Development Complete. Tests and docs only; no castle behaviour changed. Not merged.

- **Journeys:** `lai/apps/game_sessions/tests/test_castle1_journey.py` has four tests that play
  one child per band through the castle client's routes:
  - the Storybook quest is accepted, the pages come back, the quest completes, and the seal and
    keepsakes are granted once;
  - rooms are recorded in order and the secret room waits for the nook;
  - replay changes nothing;
  - siblings and other families are isolated.

  Answers are built from the exported adventures, so a content regression fails here.
- **Finding, not a defect:** a story chapter does not move quests forward on the server; an
  adventure completion does. The Explorer quest completes when the client saves its projection
  (`PUT quests/<slug>/`), and the server checks each claim. The test covers both, including an
  early claim being refused.
- **Owner checklist:** `docs/regions/storykeeper_castle_acceptance.md` §4.6 is the single ordered
  playthrough, with setup verified on a fresh PostgreSQL 18 database at `bc37052f`. Section 4.0
  now runs `seed_speech_voices` before `seed_castle_speech_lines`. It records the current known
  limits: no castle audio files, NPC stand-in models, ranks off, and the castle caption check at
  phone size after D8.
- **Checks:**
  - pytest of the new file on PostgreSQL 18: 4 passed;
  - ruff check and format are clean;
  - Prettier and the docs check are clean.

  CI runs the broad suites.
- **Remaining:** the owner playthrough (§4.6). D-1 and D-2 stay on SC-R11-F.
