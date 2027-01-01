# MLI-07: Phase 1 vertical-slice tests (real backend)

Status: Development Complete candidate, draft PR into `main`. Tests only: no `lai/` or `react/`
code changed, no flag, no migration, no dependency. Owner QA and merge are the owner's.

## What changed

One new test file, `lai/apps/personal_island/tests/test_vertical_slice.py`, 16 tests (one is
parametrized over three age bands). Real Postgres, the real content export, the real seeded island
definitions and the real Treasure Cove play API. No mocked eligibility, no monkeypatching.

| Step | Test |
|---|---|
| Enter the island, five landmarks undeveloped | `test_a_child_enters_the_island_and_sees_five_undeveloped_landmarks` |
| Accepting or part-playing the quest earns nothing; choosing is refused (409) | `test_accepting_and_part_playing_the_quest_does_not_make_the_lighthouse_ready` |
| A forged POST of the protected key is refused (400 `protected_change_key`) | `test_a_forged_completion_is_refused_and_earns_nothing` |
| Finishing Pip's quest through the API: server writes the COMPLETED quest and the world change, lighthouse `ready` with three looks, four other slots undeveloped | `test_finishing_pips_quest_through_the_api_...` |
| Choose with a revision, idempotent retry (QA08), stale revision 409 | `test_choosing_a_look_builds_...` |
| Persistence on a new client and request (QA07); a child's own session sees the same island | `test_the_choice_persists_...`, `test_the_childs_own_session_sees_the_same_island` |
| Replay adds nothing: one world change, one choice, no scoring entries | `test_a_replay_adds_nothing_and_keeps_the_choice` |
| Cosmetic reset keeps the quest and world change (QA10) | `test_the_appearance_reset_keeps_...` |
| Choosing and resetting award nothing and change no other record | `test_choosing_and_resetting_award_nothing_...` |
| Sibling and other-family isolation | `test_a_sibling_and_another_family_...` |
| All three age bands, full slice | `test_the_whole_slice_works_for_every_age_band` |
| Flag off: the game is unchanged, the island answers 404, turning it on later shows the earned lighthouse ready | `test_with_the_island_flag_off_...` |
| The island rule, quest and key still agree | `test_the_quest_id_and_key_the_slice_relies_on_are_the_real_ones` |

## Checks actually run

- `pytest apps/personal_island/tests/test_vertical_slice.py` (own DB `lai_ge102`, `LAI_REQUIRE_POSTGRES=1`): 16 passed.
- `pytest apps/personal_island apps/core/tests/test_seed_all.py`: 197 passed.
- `ruff check` and `ruff format --check` on `apps/personal_island`: clean.
- Mutants, both killed: eligibility always true (7 failed), the appearance reset deleting the row (1 failed).

## Not run, not covered

- The full backend suite, the frontend, browsers, Playwright and CI: not run.
- Anything that needs a browser, a device or WebGL (QA03, QA12, the on-screen parts of QA02 to QA07):
  the owner's QA, still UNVERIFIED.
- The caretaker intro and animals (deferred out of Phase 1), the production lighthouse model (the
  owner supplies it; the D5 placeholder is a pending reference, never a drawn model here).
- Cross-device persistence: a new client and a child's session only, not a second device.
- The quest-clear erasure (D6) has its own tests in `test_quest_clear_hook.py` and is not repeated.

No XP, levels, coins, streaks or scoring are added or tested as added; the test asserts the island
adds none.

## Follow-up (LAI-14 finding on #703): isolation with an eligible sibling

LAI-14 found two mutants that survived the slice file alone (the snapshot's selections read through
`.all()`, and the choose row lookup without `child=child`); only the wider `personal_island` suite
caught them. The isolation test now makes the sibling eligible (cove finished, nothing chosen) and
checks it reads `ready` with no choice at revision 0 while the first child is `built` at revision 1,
and that the sibling's own first write starts at revision 0. A new test pins the stored rule on the
published lighthouse looks to the real quest and key constants. Run: slice file 16 passed;
`apps/personal_island` 168 passed; ruff clean; both mutants now fail the slice file (1 failed each).
Not run: the full backend suite, the frontend, browsers and CI.
