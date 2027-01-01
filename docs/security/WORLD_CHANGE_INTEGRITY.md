# World change integrity

Scope: every path that writes a `WorldChange` or awards something from a client-submitted
completion assertion, audited on branch `feature/storykeeper-castle-completion` (see
`docs/regions/prep/storybook_integrity_prep.md` section B). Authorization stays as in CLAUDE.md
section 10: a parent reaches only their own children, deny by default.

## Why it matters

A Great Storybook page, a quest `BUILD` objective and a discovery requirement all match a world
change on its **key**. If a client could write any key, it could restore a page, finish a quest and
collect the seal without playing. The unique constraint is `(child, location_slug, change_key)`,
so the same key at another location is a second row that satisfied the key-only matchers.

## Findings and fixes

| # | Path | Finding | Fix |
|---|------|---------|-----|
| 1 | `POST children/{id}/world-changes/` (`progression/views.py`) | Any location, type and key matching a regex was accepted. `sourceSessionId` only had to be one of the child's own sessions (any template, any status) or a label such as `quest:x`. A client could forge `FIRST_STORY_TOLD` or `STUDIO_PAGE_MENDED`. | `progression/client_changes.py` plus the registry in `progression/protected_changes.py`. A protected key is accepted only with proof of play (below). |
| 2 | `PUT children/{id}/quests/{slug}/` (`quests/views.py`) | The client sent `completedStageIds` and `completedObjectiveIds`. The server only checked the shape, then recorded the stage and completion world changes, NPC memory flags and `QUEST_COMPLETED` rewards. A forged completion of `the-quiet-places` or a Great Storybook quest paid out the reward and `GREAT_STORYBOOK_RESTORED`. | `quests.services.claim_is_proven`: every newly claimed stage needs all its required, server-provable objectives complete (BUILD, FIND, CRAFT, COLLECT, SOLVE, TALK_TO, DISCOVER) and every newly claimed provable objective must hold. A stage's own authored changes count for later stages in the same save. Otherwise 409 and nothing is written. |
| 3 | Great Storybook page match (`regions/great_storybook.py`) | Matched on key only; `source.locationSlug` was never compared. | Pages match `(location, key)` through `world_change_pairs`; a legacy row with a blank location still counts. |
| 4 | `world_change_keys` (shared by quests, discoveries, the learning director, the island home) | Dropped the location, so a forged copy of a protected key at another location satisfied quest and discovery requirements. | `world_change_keys` now excludes a protected key recorded at a location other than its own (`is_misplaced`). The director and island home use it instead of raw key queries. Unprotected keys and blank-location legacy rows behave as before. |
| 5 | Cap and insert race in the POST | The 1000-row cap was checked, then the row written, without a lock. | The whole write runs in `transaction.atomic()` after locking the child row; the unique constraint still makes a replay return the one row (`created=False`). |
| 6 | Step adventure runner (`game_sessions/services.py`) | Reviewed. Sessions complete only through the graded answers route; no client view calls `complete_session`. `_apply_world_change_step`, rewards and quest refresh run in the answer transaction and are idempotent. | No change. |
| 7 | Region play (`play.py`: chests, pickups, puzzles), castle rooms, discoveries, story chapters | Reviewed. All server-graded, locked and idempotent. Castle secret rooms need the recorded discovery. Story completion needs every embedded adventure completed. | No change. Their keys are now protected against the generic POST (castle rooms, quest and discovery keys). |
| 8 | Story artifacts (`education/views.py`) | Saves narration for the child's own session; grants nothing. It does not require the session to be completed. | No change (no reward or world change). Listed as a low risk. |
| 9 | `POST world-changes/` with a region play key (TR2-06 P0, #135, 2026-11-28) | Row 7 was incomplete: region play keys live in Django's region tables, not the content export, so the registry never listed them. The generic POST accepted every 3D Area chest, puzzle and pickup key (Treasure Cove's chests, stage puzzles and Old Brass Key; Pirate's Leap's chest, riddle, shell and feather) with any type and source. Verified on PostgreSQL against `main` `622e8ada`: forged keys showed all five cove chests open and all eleven stage puzzles solved, which also unlocks the encounters after them (`required_world_change_key`, `requiresChangeKeys`). A forged `COLLECTIBLE_FOUND` row of an authored pickup key became a scoring `PICKUP_COLLECTED` fact and proof in `scoring.realms.proven_change_keys`. Not exposed: no item or reward rule was granted (`grant_world_change_rewards` pays protected keys only; chest and pickup rules are granted by `play.py` alone), and Pip's quest stayed active after talking to Pip. A child who forged a chest key loses that chest's reward, since the chest then reads as open. | `client_changes.is_region_play_key`: the generic write refuses (400 `protected_change_key`) any key that an `AreaPuzzle`, a non-REPLAY `TreasureChest` or a pickup `WorldObjectPlacement` records, at any location and with any source. It is read from the region rows on each write, so a new course's chests and doubloons are covered as soon as they are seeded, in any status. Tests: `progression/tests/test_region_play_keys.py`. |

## Protected keys

Derived in `protected_changes.registry()` from trusted data, never hand-listed:

- every `WORLD_CHANGE` source key of the Great Storybook pages (`great_storybook_pages.json`);
- every key the quests, stories and discoveries of the verified content export record, which
  includes `GREAT_STORYBOOK_RESTORED*` (and any `GREAT_STORYBOOK_RESTORED...` name by prefix);
- the castle rooms (`castle-room:<id>`, `castle_rooms.json`).

- by name, `PROTECTED_ADVENTURE_KEYS`: the harbour bridge's `BRIDGE_REPAIRED` and `TIDE_GATE_SET`
  (LAI-NAV-09, owner D13, 2026-12-08), written only by their bridge-repair adventures
  (three-planks-for-the-bridge, repair-the-moonlight-bridge, the-tide-gate-calculation). The 3D
  Beat the Tide trial's browser write is retired (LAI 04). Existing rows are kept and keep counting.
  `UNREWARDED_KEYS` (owner D15) keeps their WORLD_CHANGE reward rule (the spiral shell) unpaid.
- by name, `PROTECTED_ADVENTURE_KEYS`: the Clockwork Harbor lighthouse's
  `CLOCKWORK_LIGHTHOUSE_FIXED` (owner OD-41, 2026-12-14), written only by the three dark-lighthouse
  adventures (`the-dark-lighthouse-counting`, `-groups` and `-two-step`, step
  `the-lighthouse-turns`). light-the-harbor's stages match it, so before OD-41 a forged POST
  finished that quest. No client flow posts it. Existing rows are kept and keep counting. It has no
  WORLD_CHANGE reward rule, so protecting it pays nothing. Tests:
  `progression/tests/test_lighthouse_key.py`.

Region play keys are refused separately (finding 9), because they are Django content, not export
content: `client_changes.is_region_play_key` reads the region rows. Only `game_sessions.play`
records them, when it grades the play; nothing may write one through the generic POST.

**Residual risk (finding 9):** rows a client may already have forged before the fix stay where they
are. A forged row cannot be told apart from a real one by its source alone (the generic POST took
the child's own session id). A read-only audit (region play keys with no matching correct
`PuzzleAttempt` or `ChallengeAttempt`, or pickup rows whose source is not a REGION session) is an
owner decision; nothing is changed or deleted.

Each carries its location, change type and producers: an adventure template slug with the step that
writes the change, a story slug, or a server-only label.

## 3D Areas gated by a protected key

A 3D Area's entry (`GET regions/{id}/`, a new `POST regions/{id}/session/`) is refused until its
Place's `unlockRequirement` and any region prerequisite hold (LAI-NAV-06,
`game_sessions.discovery.region_entry_open`). Where that key is protected, the client cannot open
the Area by writing it:

| 3D Area | Key | Producer |
|---|---|---|
| `firepeak-heart` | `FIREPEAK_VOLCANO_AWAKENED` | server only, quest `the-volcano-awakens` |
| `bolts-workshop` (D1, bundled scene) | `ROBOT_RESCUE_COMPLETE` at `robot-repair-reef` | story `robot-rescue` |

Tests: `game_sessions/tests/test_navigation_unlock_gates.py`, `regions/tests/test_bolts_workshop_gate.py`.

The same secret Place's Place-scoped routes are gated as well (LAI-NAV-D1-F1): its NPC list,
NPC interactions (start, choose, advance, end, hint) and Place audio manifest answer `404` until
the child's own world changes meet the Place's `unlockRequirement` (`discovery.place_open_to`).
A sibling's unlock does not count. This rule has no band check: the Place is open to every band
that `islands/` shows it to.

The same holds for the child-wide NPC routes (REV-05 P3-3). The NPC catalog and the
`npcDialogueNode` speech lookup leave out a character whose every placement is in a Place or 3D
Area the child may not enter yet (`npcs/reach.py`).

## Accepting a protected key from the client

| Producer | Required proof |
|----------|----------------|
| Adventure (page keys) | `sourceSessionId` is the child's own COMPLETED `AdventureSession` of a registered producer template, whose action trail answered or left the producing step. |
| Story (`THE_CASTLES_SECRET_DOOR_COMPLETE`) | `sourceSessionId` is the child's own completed `StoryProgress` id for a producing story. |
| Quest, discovery, castle room | Never; Django writes them. |

Responses: a missing, labelled or wrong-location source is 400 `protected_change_key`; an unknown
session or another child's or family's session is 404 (identical to unknown); the wrong template is
400 `wrong_producer`; a session not completed is 400 `session_not_completed`; a completed session
that never reached the step is 400 `step_not_reached`. The stored type is the registered one, and
the row's source is the verified session. Rows written by server paths (empty source, `quest:`
labels) and existing legacy rows are untouched and keep working. Unprotected keys behave as before.

The payload for legitimate play is unchanged: adventures, stories, quests and discoveries never
called the generic POST, so no client change was needed.

## Reward rules on world changes (SC-R07-01)

`WORLD_CHANGE` reward rules are paid on the server only by `inventory.services.grant_world_change_rewards`,
which two Django paths call after they record the change themselves: the graded adventure runner's
WORLD_CHANGE step (`game_sessions.services._apply_world_change_step`) and a story's completion
(`progression.stories.complete_chapter`). The helper pays only a **protected** key recorded at its
registered location, so a key the client could write, or a protected key at another place, pays
nothing. The generic `POST world-changes/` never calls it. Each rule fires once per child
(`GrantedRule`). The castle keepsake rules (`reward-three-clues-lens` on
`SECRET_DOOR_CLUES_COLLECTED`, `reward-secret-door-key` on `THE_CASTLES_SECRET_DOOR_COMPLETE`) are
the first such rules; `reward-bridge-world-change` (`BRIDGE_REPAIRED`, unprotected) is still not paid
by the server, as before. A child who recorded a keepsake key before this change receives the item the
next time the server path runs for them (a replayed adventure step); a finished story is not
replayed, so earlier finishers are covered by the owner-run backfill below.
Tests: `lai/apps/inventory/tests/test_castle_keepsakes.py`.

## Castle keepsake backfill (WS-E, owner-approved, NOT yet run on real data)

`python manage.py backfill_castle_keepsakes` (dry run, the default) and `... --apply` (code:
`lai/apps/inventory/backfill.py`). It grants through the existing `grant_reward_rule`, so
`GrantedRule` and the inventory unique constraints keep it idempotent. Output is counts only per
rule (eligible, granted, already had); no names or ids.

Evidence (read only from rows Django writes; a world-change row alone is never evidence):

| Rule | Evidence |
|------|----------|
| `reward-secret-door-key` | A completed `StoryProgress` of a producing story (`the-castles-secret-door`). A `THE_CASTLES_SECRET_DOOR_COMPLETE` row at any location, blank or right, does not qualify without it, so a forged or misplaced copy earns nothing. A story label naming another child's progress earns nothing. |
| `reward-three-clues-lens` | The child's COMPLETED adventure session of the producer template whose action trail reached the producing step (the proof the client POST demands). That session is recorded as the grant source. |
| `reward-painted-words-brush` | The child's COMPLETED adventure session of `the-painted-words`. |

Guarantees: one transaction per child under the child row lock; a child with a `GrantedRule` for the
rule, or who already owns every item it gives (from any path), is skipped; strictly per child
(`for_child` queries); never deletes or edits any record. Tests:
`inventory/tests/test_castle_keepsake_backfill.py`, `progression/tests/test_world_change_audit.py`,
`progression/tests/test_castle_keepsake_backfill_concurrency.py`.

## Bridge repair back-fill (LAI-NAV-09, owner D14, NOT run on any deployed database)

`python manage.py backfill_bridge_repairs` (dry run, the default), `--apply`, and `--rollback`
(code: `lai/apps/progression/bridge_backfill.py`). It records `BRIDGE_REPAIRED` at
`pirate-builder-bay` for a child who has no such row. Output is counts only; no names or ids.

Evidence, read only from rows Django writes, never from a world change alone or from Beat the
Tide:
- **`adventure` (recommended)**: a COMPLETED session of a registered producer whose action trail
  reached the producing step.
- **`tide-gate-before-two-stage`**: a COMPLETED Tide Gate session from before #286 `aedba2a5`,
  which never reached `bridge-mended` and recorded `TIDE_GATE_SET` only. It is reported, and is
  recorded only with `--include-legacy-tide-gate`. The owner decides at `--apply` time.

Guarantees:
- **Safe to repeat**: it works per child under the child lock, and the row is unique on (child,
  place, key).
- **No side effects**: it grants no reward, ledger entry, quest or seasonal row, and it never edits
  or deletes an existing row.
- **Exact rollback**: it marks each row it writes with `payload.backfill = "LAI-NAV-09"` and the
  evidence session. `--rollback --apply` removes exactly those rows.

Running `--apply` on a deployed database needs a separate owner authorization at a chosen window.

## Endpoint audit: child-scoped writes (`api/v1/children/<id>/...`, WS-E)

Every route sits behind `ChildScopedAPIView` (the parent's own child, otherwise 404 identical to an
unknown id). `test_world_change_audit.py::test_every_child_write_route_has_been_audited` freezes the
list of write routes, so a new one fails until it is reviewed and added here. None lets a child
write an arbitrary protected key, award a rule, or complete a session.

| Group | Routes (method) | Protection |
|-------|-----------------|------------|
| Profile and settings | `/` PATCH DELETE, `photo/`, `companion/`, `audio/settings/`, `gameplay-settings/` (TR2-06: the parent's platforming setting; grading, evidence and scoring never read it), `audio/speech/`, `ai/*`, `rewards/` DELETE, `quests/` DELETE, `npc-memory/` DELETE, `story-artifacts/` | No progression grant. Deletes only remove the child's own rows. Story artifacts store narration only. |
| Writing Room story (SC-final-B) | `story-artifacts/written/` POST | Only the child's own ACTIVE session of one of the three `castle-writing-room` templates for the child's band (else 404). Sprout and Pathfinder text is composed server-side from authored option labels; an Explorer paragraph passes `screen_untrusted_text` and the unkind-word screen or nothing is stored. Completes the session through `complete_session` (status only: no reward rule, world change, quest or mastery). One artifact per session (unique constraint). |
| Generic world change | `world-changes/` POST | `client_changes.record_client_world_change`: protected keys need proof of play, registered location and type; never pays rewards. |
| World state | `world-state/` PATCH DELETE | Only a known NPC id and a checkpoint id; no world change. |
| My Living Island (MLI-05, flag off) | `island/slots/<slot_id>/` PUT, `island/appearance/reset/` POST, `island/settings/` PUT (parent only, recent sign-in to turn on) | Does not write `WorldChange` (decision D2): the island writes only the child's cosmetic `ChildIslandSelection` and `ChildIslandSettings` (+ audit). Eligibility is a read-only check of the existing world change and quest records (`personal_island/eligibility.py`); a client cannot choose an option it has not earned. A real-database test pins that each route leaves the `WorldChange` rows unchanged. |
| Scoring (GE-100) | `scoring/` DELETE | A parent's privacy erasure: removes only the child's own scoring ledger and projection (no body, no grant, no world change; idempotent). Awards have no write route; they are derived on the server (`docs/scoring/TRUST_BOUNDARY.md`). |
| Adventure runner | `adventures/<slug>/session/`, `content/adventures/<slug>/start/`, `sessions/<id>/answers/`, `hints/` POST | Server-graded; completion, WORLD_CHANGE steps and rewards run only in the answer transaction. |
| Adventure attempts (LAI-ADV-LIFECYCLE-01a, ADR-085) | `adventures/<slug>/entry/` `start/`, `continue/`, `start-over/`, `play-again/`, `checkpoint/` POST | Attempt state only: opens an attempt through `start_or_resume_session` or sets one ABANDONED (kept, never deleted), and the checkpoint stores an authored id on the open attempt only (`stale_attempt` otherwise). No world change, reward, ledger entry, evidence, quest or `WorldState` write; another child is 404; a repeated `requestId` replays (`game_sessions/tests/test_adventure_lifecycle.py`). |
| Region play | `regions/<id>/session/`, `sessions/<id>/<action>/`, `chests/.../challenge/`, `attempts/<id>/answer/`, `puzzles/.../solve/`, `pickups/...`, `npcs/.../talk/`, launch points, `game-launches/` | Region sessions only (the `complete` action refuses an adventure session). Chests, puzzles and pickups are server-graded, locked and idempotent. |
| Castle | `castle/rooms/` POST, `castle/director/` POST | A room needs its recorded discovery; the Director writes only a display counter. |
| AI Adventure Engine (LAI-AI-02) | `adventure/director/` POST | Presentation only. The body is a closed `lai.adventure-signal` v1 (semantic ids, no text); a `sessionRef` must be one of the child's own sessions (else 404). Eligibility is computed on the server from authored components; the response is authored lines, an NPC id and a closed cue. Writes no gameplay row: only the AI pipeline's audit row, safety event and usage counters when a model is asked (`game_sessions/tests/test_adventure_director_api.py::test_a_decision_writes_no_gameplay_state`). |
| Learning preferences (LAI-AI-03) | `learning-profile/preferences/` PATCH DELETE | Parent-only (`ChildScopedAPIView`; no game-runtime cookie, so neither the game nor a child writes here): no token is 401, another family's child is 404. Closed fields and values (adaptive switch, preferred modality, pace); anything else is 400 and nothing is saved. Writes only the child's `LearningPreferences` row: no world change, evidence, mastery, score or reward. DELETE resets to the defaults. |
| Discoveries | `discoveries/` POST | Requirements recomputed from the child's own rows (misplaced keys excluded). |
| Stories | `stories/<slug>/start`, `flags`, `chapters/<id>/complete`, `reflections` | Choices must be offered; a chapter needs its embedded adventures completed; story completion records the key and pays its rule on the server. |
| Quests | `quests/<slug>/accept`, `quests/<slug>/` PUT | PUT proves every claimed stage (`claim_is_proven`); otherwise 409. |
| Child sign-in management (ADR-075) | `sign-in/` POST PATCH DELETE, `sign-in/password/`, `suspend/`, `resume/`, `sign-out-everywhere/` POST, `sign-in/devices/<id>/` DELETE, `sign-in/remember-me/` PUT, `consents/child-sign-in/` POST DELETE | Parent only: never on `CHILD_SESSION_ROUTES`, so a child session gets 401. Granting actions need recent parent authentication. No progression grant, no world change; they change only the child's sign-in, devices and the parent's consent. |
| Co-op | `coop-sessions/*` POST | Own children only; `complete` only changes the co-op session status, no world change or reward. |
| NPC dialogue | `npc-memory/<id>/dialogue/`, region and place `interactions/*` | Authored nodes; flags set by the server. |

Audit result: no new hole was found. Replay, wrong producer, wrong location, another family's child
and concurrent writes are each covered by a test.

Frozen write-route list (method and path after `children/<id>`):

- `DELETE /`
- `DELETE /ai/history/`
- `DELETE /consents/child-sign-in/`
- `DELETE /learning-profile/preferences/` (LAI-AI-03; audited by LAI-17 on 2026-12-05)
- `DELETE /npc-memory/`
- `DELETE /photo/`
- `DELETE /quests/`
- `DELETE /rewards/`
- `DELETE /scoring/`
- `DELETE /sign-in/`
- `DELETE /sign-in/devices/<uuid:device_id>/`
- `DELETE /story-artifacts/<uuid:artifact_id>/`
- `DELETE /world-state/`
- `PATCH /`
- `PATCH /audio/settings/`
- `PATCH /gameplay-settings/`
- `PATCH /learning-profile/preferences/` (LAI-AI-03; audited by LAI-17 on 2026-12-05)
- `PATCH /sign-in/`
- `PATCH /world-state/`
- `POST /adventure/director/` (LAI-AI-02; audited by LAI-17 on 2026-12-05)
- `POST /adventures/<slug:adventure_slug>/session/`
- `POST /adventures/<slug:slug>/entry/checkpoint/` (LAI-ADV-LIFECYCLE-01a, ADR-085)
- `POST /adventures/<slug:slug>/entry/continue/` (LAI-ADV-LIFECYCLE-01a, ADR-085)
- `POST /adventures/<slug:slug>/entry/play-again/` (LAI-ADV-LIFECYCLE-01a, ADR-085)
- `POST /adventures/<slug:slug>/entry/start-over/` (LAI-ADV-LIFECYCLE-01a, ADR-085)
- `POST /adventures/<slug:slug>/entry/start/` (LAI-ADV-LIFECYCLE-01a, ADR-085)
- `POST /ai/companion-turns/`
- `POST /ai/tutor-turns/`
- `POST /attempts/<uuid:attempt_id>/answer/`
- `POST /audio/speech/`
- `POST /castle/director/`
- `POST /castle/rooms/`
- `POST /consents/child-sign-in/`
- `POST /content/adventures/<slug:slug>/start/`
- `POST /coop-sessions/`
- `POST /coop-sessions/<uuid:coop_id>/complete/`
- `POST /coop-sessions/<uuid:coop_id>/presence/`
- `POST /coop-sessions/<uuid:coop_id>/slots/`
- `POST /discoveries/`
- `POST /game-launches/`
- `POST /island/appearance/reset/`
- `POST /npc-memory/<slug:npc_id>/dialogue/`
- `POST /places/<slug:place_slug>/npcs/<slug:npc_id>/interactions/`
- `POST /places/<slug:place_slug>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/advance/`
- `POST /places/<slug:place_slug>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/choose/`
- `POST /places/<slug:place_slug>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/end/`
- `POST /places/<slug:place_slug>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/hint/`
- `POST /quests/<slug:quest_id>/accept/`
- `POST /regions/<slug:region_id>/launch-points/<slug:launch_id>/start/`
- `POST /regions/<slug:region_id>/npcs/<slug:npc_id>/interactions/`
- `POST /regions/<slug:region_id>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/advance/`
- `POST /regions/<slug:region_id>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/choose/`
- `POST /regions/<slug:region_id>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/end/`
- `POST /regions/<slug:region_id>/npcs/<slug:npc_id>/interactions/<uuid:conversation_id>/hint/`
- `POST /regions/<slug:region_id>/session/`
- `POST /sessions/<uuid:session_id>/<slug:action>/`
- `POST /sessions/<uuid:session_id>/answers/`
- `POST /sessions/<uuid:session_id>/chests/<slug:entity_id>/challenge/`
- `POST /sessions/<uuid:session_id>/hints/`
- `POST /sessions/<uuid:session_id>/npcs/<slug:entity_id>/talk/`
- `POST /sessions/<uuid:session_id>/pickups/<slug:entity_id>/`
- `POST /sessions/<uuid:session_id>/puzzles/<slug:puzzle_id>/solve/`
- `POST /sign-in/`
- `POST /sign-in/password/`
- `POST /sign-in/resume/`
- `POST /sign-in/sign-out-everywhere/`
- `POST /sign-in/suspend/`
- `POST /stories/<slug:story_slug>/chapters/<slug:chapter_id>/complete/`
- `POST /stories/<slug:story_slug>/flags/`
- `POST /stories/<slug:story_slug>/reflections/`
- `POST /stories/<slug:story_slug>/start/`
- `POST /story-artifacts/`
- `POST /story-artifacts/written/`
- `POST /world-changes/`
- `PUT /companion/`
- `PUT /island/settings/`
- `PUT /island/slots/<slug:slot_id>/`
- `PUT /photo/`
- `PUT /quests/<slug:quest_slug>/`
- `PUT /sign-in/remember-me/`


## Residual risks (not fixed here)

- **Backfill is code only.** It has not been run on any real database; the owner runs the dry run first,
  reads the counts, then `--apply`. A key row written by a legacy import without a completed
  `StoryProgress` earns no key; list such children with the dry run (eligible vs already had) and decide
  separately.
- **A forged `StoryProgress` is not possible through the API** (no route sets `completed_at` without the
  chapter gate), but a database import could write one. The backfill trusts imported `StoryProgress`.

- **Adventure keys that are not page keys** stay forgeable by the generic POST unless they are
  named in `PROTECTED_ADVENTURE_KEYS`. The quest PUT proof counts them; they cannot restore a page.
  Named so far, and no longer forgeable: `BRIDGE_REPAIRED` and `TIDE_GATE_SET` (owner D13,
  LAI-NAV-09) and `CLOCKWORK_LIGHTHOUSE_FIXED` (owner OD-41, #474). Only their adventures record
  them, on the server; a forged POST is refused with 400 `protected_change_key` (section
  "Protected keys" above). An unprotected adventure key such as `WAGGLE_DANCE_DISCOVERED` is
  still accepted from the client.
- **Quest objectives the server cannot evaluate** (EXPLORE, HELP_NPC, DELIVER, relationship and skill
  goals) are still taken from the client PUT, as before. `helping-at-the-cove` has an EXPLORE stage.
  The server `refresh_quest` path never credits them.
- **Branch reachability** in the quest PUT is not checked; each claimed stage must be proven on its
  own objectives.
- **Client POST label sources** `exploration:`, `travel:` are not in the accepted label regex, so those
  posts are refused with `invalid_source` (pre-existing; failures are swallowed by the callers).
  Not changed here.
- **The client's local Storybook fallback** (`great-storybook/pages.ts isPageRestored`) still
  matches on key only. It is display only (the server read is authoritative and a forged
  protected key can no longer be written), so a pre-existing misplaced row could at most show a
  page offline that the server does not count.
- The registry reads the digest-verified content export file. After administrators edit content in
  Django (ADR-047) a new producer must also appear in the export to be registered.

## Tests

`lai/apps/progression/tests/test_protected_world_changes.py` (forged, wrong template, incomplete, not
reached, cross-child and cross-family, legacy rows, location match, idempotency),
`test_protected_world_changes_concurrency.py` (one row, one creation under four parallel writes),
`test_protected_changes_content.py` (every page source has a producer, keys unique across producers),
and `lai/apps/quests/tests/test_quest_state_api.py` (forged quest completion refused).
`react/src/features/island-map/three/runtime/clientWorldChangeKeys.test.ts` checks the other
direction: no key the island runtime posts (collectible pick-ups, tide trials) is protected, so
the server never refuses a change a child really made.

Merge note: `great_storybook.progress` reads `(location, key)` pairs, so the edition-1 seal check
(`GREAT_STORYBOOK_RESTORED`, SC-R04-08) tests the pairs through `is_misplaced`. Without that,
`test_great_storybook_editions.py` fails twice (a child who finished edition 1 lost
RESTORED_MORE_PAGES).
