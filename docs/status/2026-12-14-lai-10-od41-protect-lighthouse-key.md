## OD-41: protect CLOCKWORK_LIGHTHOUSE_FIXED (2026-12-14)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-od41-protect-lighthouse-key`, from `main` `5322c8e1`. Owner decision OD-41
(recorded at `c53019d5` on `claude/happy-hopper-nfj7c3`). This is PR 1 of 2 for OD-39 and merges
first. Not owner accepted.

- **Why:** OD-39 replaces light-the-harbor's SOLVE with a BUILD on this key. A read-only check
  (2026-12-14) found the server records the key itself, in the graded runner's WORLD_CHANGE step,
  but the generic `POST world-changes/` also accepted it with no proof. A forged row already
  finished the quest through its branches and its final BUILD.
- **Change:**
  - `progression/protected_changes.PROTECTED_ADVENTURE_KEYS` adds `CLOCKWORK_LIGHTHOUSE_FIXED`.
    The registry derives its producers from the export: the three dark-lighthouse adventures, step
    `the-lighthouse-turns`, at `clockwork-harbor`.
  - The module docstring and `docs/security/WORLD_CHANGE_INTEGRITY.md` say so.
  - No client flow posts the key, so nothing legitimate is refused.
- **Behaviour now:**
  - A forged POST, or one with a label source or at another place, gets 400 `protected_change_key`.
  - An unfinished session gets 400, and another adventure's session gets 400 `wrong_producer`.
  - A completed variant session proves it: the server's own row is returned.
  - Existing rows are kept and keep counting, including blank-location legacy rows.
  - A row at another location no longer counts (`is_misplaced`). No producer writes one there.
  - No reward: the key has no WORLD_CHANGE reward rule, and playing grants none.
- **Tests:**
  - `progression/tests/test_lighthouse_key.py`, 14 tests:
    - the registry and producers;
    - forged and labelled writes, writes at another place, an unfinished session and the wrong
      producer;
    - each of the three variants records it once on the server, a replay included, and it counts;
    - a completed session proves it;
    - existing and blank-location rows count;
    - no reward rule exists, and playing pays none.
  - It uses a new shared helper, `progression/tests/adventure_play.py`, which plays an exported
    adventure through HTTP with each step's authored correct answer.
  - Three existing tests used this key as their example of an unprotected key. They now use
    `WAGGLE_DANCE_DISCOVERED`, which is unprotected and has no reward or quest use:
    - `test_protected_world_changes.test_unprotected_keys_are_unaffected_by_location_matching`;
    - `test_region_play_keys.test_an_ordinary_runtime_key_is_still_accepted`;
    - `test_castle_keepsakes.test_an_unprotected_key_pays_nothing_here`.
- **Results:**
  - `apps/progression`, `game_sessions`, `quests`, `inventory`, `regions` and `education`: 2503
    passed and 2 skipped. The 3 failures were the example-key tests above; after the swap, those
    files and the new file gave 87 passed.
  - Vacuity: with main's `protected_changes.py`, 6 tests fail: the registry and the forgery
    refusals. The 8 legitimate-play, existing-row and reward tests pass either way, as they should.
  - `ruff` and docs-check are clean.
- **Deploy path:** ships with the code. There is no content import, migration or data change.
  Existing rows are untouched. No AWS call.
