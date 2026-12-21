# LAI-12 DAD Phase 4: the Treasure Cove reference (2026-12-17)

Manager's Phase 4 assignment; §12.5 items 7, 8, 10 and M3 (LAI-14). Branch
`feature/dad-phase4-treasure-cove` from `integration/nge-phase3` (`0a379938` merged in).
Status: **Development Complete** for this slice; not integrated, not owner accepted, not merged.
Flags stay off. Existing Treasure Cove layout and content only: no new assets, no realm changes.

## What DAD does in the Cove

`apps/quests/dad/cove.py` `select_challenge(child, region_id)`, served at
`GET children/<id>/dad/next/?region=<id>` (the W-6 route):

- The Area must be open for the child (`wse.v0` unlocks); else `AREA_NOT_OPEN`.
- Pip's stage puzzles (when published), then chests, in authored order. Each must be not yet
  solved or opened and not locked by `wse.v0` `region_state`, have content for the child's band,
  and use a registered EML mechanic (`puzzle:<kind>`, or `challenge:<operation>` per N10) that
  serves the band and needs no jump. Replay chests are never named.
- ALE's `startingHintLevel` is carried only when ALE answers from the ENGINE for that skill
  (objectives only, no mechanics, per LAI-09). Adaptive play never reorders the story.
- Nothing left: `NO_ELIGIBLE_CHALLENGE` with `AREA_IN_PROGRESS` (waiting on a step DAD does not
  name, such as the brass key), `AREA_COMPLETE`, `MECHANICS_UNAVAILABLE` (EML off) or
  `REGION_STATE_UNAVAILABLE`; `next` is `select_next` (the next adventure).
- DAD names; it never opens a session, issues, grades or writes. Play goes through the existing
  routes, server-graded, recording one `SkillEvidence` per graded answer.

## Hand-offs agreed

- **LAI-10 (lifecycle):** the region visit, its checkpoint and Start Over stay WSE's. DAD must
  not import `game_sessions.play` (the write path). The chest and puzzle state comes from a new
  `wse.v0` read, `region_state(child, region_id)` (chests with open and lockReason, puzzles with
  solved and locked), which LAI-10 is adding through LAI-14. **Until it lands, DAD names no Cove
  challenge** (`REGION_STATE_UNAVAILABLE`); the tests use a test-only stand-in built from the
  same rules.
- **LAI-09 (evidence):** a chest answer gives one CHALLENGE `SkillEvidence` row and updates
  mastery; three consecutive misses give hint level 1. A new Pathfinder's addition is LOCKED in
  ALE (`NO_CANDIDATE`), so no hint until there is evidence (#543 pins it).

## Tests actually run (`POSTGRES_DB=lai_lai12_nge`)

`apps/quests/tests/` (all), `education/tests/test_director.py`, `test_ale.py`,
`ai/tests/test_prompts.py`, `test_director_model_choice.py`, `users/tests/test_child_session_routes.py`,
`test_child_session_isolation_sweep.py`, `test_route_isolation_sweep.py`,
`game_sessions/tests/test_treasure_cove_stages.py`, `test_play_api.py`: **769 passed**; ruff clean.

`test_dad_treasure_cove.py` (21): M0 to M3; each band's own mechanic; EML off; Area closed; no or
malformed region state; a chest played through the existing routes then DAD moves on; playing to
the end hands on to a startable, in-band adventure; Pip's 11 stages named in story order with
the key pickup as `AREA_IN_PROGRESS` and then `AREA_COMPLETE`; Sprout misses give hint 1;
§12.5 item 7 (band), 8 (PANEL, graded once, repeat idempotent, no timer), 10 (next startable).
Mutant: ignoring the locks fails 3.

## Not done

- `wse.v0` `region_state` itself (LAI-10, via LAI-14); then the stand-in goes.
- Client wiring (asking `dad/next/?region=` from the Cove); LAI-14's note: once per visit.
