# EML-07: Content authoring audit (LAI 02)

- **Epic:** LAI-EML, GitHub #332, Trello https://trello.com/c/jDa4MPEm. Phase 0.
- **Ticket:** GitHub #333, Trello https://trello.com/c/bX7a8Td0.
- **Agent:** LAI 02 (Educational Mechanics Studio and content authoring).
- **Baseline:** main `7bb72bde`. All file and line references are to that commit.
- **Kind:** read-only audit. This document is the only change: no code, admin, model or migration changed.
- **Status:** Development Complete (draft PR). Not merged. No owner acceptance.

## 1. Summary

Django already has most of what an Educational Mechanics Studio needs: a generic, schema-driven
editor, versioned revisions with review and rollback, per-role permissions, and server-side
graders for ten puzzle kinds. The studio should therefore extend the existing ADR-047 authoring
system and not add a second editor.

Five findings shape the studio:

1. **Puzzle parameters have no declarative schema.** `area-puzzle` is a registered authoring kind,
   but its schema is `None`. The editor infers fields from the current body, so it cannot offer
   enums, ranges or fields that are missing from the body. The rules exist only as imperative Python
   validators in `lai/apps/regions/puzzles.py`. This is the main gap. The fix is a declarative
   per-kind config schema, which LAI 01 owns (EML-01). The editor would consume it.
2. **There are two kinds of "mechanic" today.** One is the `AreaPuzzle` registry (regions, 3D
   Areas). The other is the Adventure Engine steps (`presentation` kinds CHOICE, ORDERING and so on,
   exported to the catalog). Every Storykeeper Castle literacy mechanic is an adventure step, not an
   `AreaPuzzle`. The registry must cover both, or say which one is canonical.
3. **Puzzles cannot be created in Admin.** Puzzles are seeded from code. Admin can only version an
   existing puzzle's parameters. Three kinds (NAVIGATE_ROUTE, SORT_ITEMS, SHARE_ITEMS) have graders
   but no seeded puzzle and no client panel.
4. **Preview is text only.** There is no rendered or playable preview of a puzzle or a step.
5. **Some validation leaks.** `publish_puzzles` does not re-validate. Two entity-map keys are
   never cross-checked. Age-band text limits never apply to puzzle text. See section 5.

## 2. Classification key

- **Merged:** implemented and merged on `7bb72bde`.
- **Open PR:** in an open PR, not merged.
- **Partial:** merged, but with a stated limit.
- **Design only:** documented, with no code.
- **Not implemented:** no code or design found.
- **Owner QA required:** merged, but no owner acceptance was found.

## 3. Capability matrix

| # | Capability | Status | Evidence |
|---|---|---|---|
| C1 | Versioned revisions (ADR-047) | Merged | `lai/apps/catalog/models.py:142-256`, `authoring.py` |
| C2 | Import never overwrites admin edits | Merged | `lai/apps/catalog/importer.py:481-528` |
| C3 | Schema-driven structured editor | Partial | `lai/apps/catalog/authoring_forms.py` |
| C4 | Draft, submit, review, publish, rollback | Merged | `authoring.py:343-586`, `authoring_admin.py:165-390` |
| C5 | Content preview | Partial | `authoring_admin.py:328-349` |
| C6 | Content permissions and groups | Merged | `models.py:214-218`, `ensure_content_roles.py` |
| C7 | Content export schema v4 and `presentation` | Merged | `content/schema/content.schema.json`, `react/src/features/content-export/` |
| C8 | Area and AreaPuzzle admin | Partial | `lai/apps/regions/admin.py:105-349` |
| C9 | Puzzle kinds as authoring kinds | Partial | `lai/apps/regions/authoring_kinds.py:159-195` |
| C10 | Puzzle registry and graders (`PuzzleRules`) | Merged (10 kinds) | `lai/apps/regions/puzzles.py:645-662` |
| C11 | Declarative per-kind config schema | Not implemented | `schema_definition=None` at `authoring_kinds.py:166,176,188` |
| C12 | Creating a puzzle in Admin | Not implemented | `has_add_permission` is False (`regions/admin.py:327`) |
| C13 | Client support for route, sort and share | Not implemented; GH #112 open | `react/src/features/region-play/areaPuzzles.ts:306-366` |
| C14 | Question Studio | Merged (separate lifecycle) | `lai/apps/question_studio/`, ADR-046 |
| C15 | Question Studio adaptive selection | Open PR (#298, draft) | `question_studio/adaptive.py`, `selection.py` |
| C16 | Castle literacy mechanics as adventure steps | Merged | section 6 |
| C17 | Interactive or 3D preview | Not implemented | none found |
| C18 | Mechanic config editor (the studio) | Design only (epic #332, Phase 4) | none |

Owner QA: authoring (C1 to C6) was accepted through ADR-047 (accepted 2026-11-01). This audit
found no owner QA record for the area-puzzle editing path itself (C8, C9). Treat it as **Owner QA
required** before the studio builds on it.

## 4. What exists, by area

### 4.1 Versioned revisions and publication (ADR-047)

- **Decision:** `docs/DECISIONS.md:3408-3594`. Accepted 2026-11-01 (line 3428). The implementation
  notes add the SUBMITTED and REJECTED statuses, optional independent approval and the
  `edit_content_json` permission. Impact doc: `docs/platform/DJANGO_CONTENT_AUTHORING.md`.
- **Models** (`lai/apps/catalog/models.py`):
  - `ContentAuthority` EXPORT/DJANGO (88-96). `RevisionOrigin` IMPORT/SEED/ADMIN/ROLLBACK
    (108-112). `RevisionStatus` DRAFT, SUBMITTED, REJECTED, PUBLISHED, SUPERSEDED, DISCARDED
    (99-105). Allowed status changes are a table (120-139).
  - `ContentRevision` (142-256): a generic FK to the record, `kind`, `record_key`, `number`,
    `body` (JSON in the export's shape), `based_on`, `validation_report`, and who and when for each
    step. One PUBLISHED per record is a database constraint (219-236).
  - Immutable once past draft, and never deleted (242-256).
  - The `Authorable` mixin adds `authority` and `published_revision` (259-278). It is used by
    the catalog records (World, Location, Adventure, AdventureStep, Quest, Story,
    LearningObjective, NpcDefinition, CollectibleSet, ItemDefinition, RewardRule), by
    `WorldRegion` and by `AreaPuzzle`.
- **Service** `lai/apps/catalog/authoring.py`, the only writer of revisions (1-19):
  - Each kind registers a `Kind` dataclass (122-163). Kinds live in several apps: the catalog
    (803-835), regions (`area-copy`, `area-puzzle`, `castle-event`), education (`challenge-spec`,
    `education/authoring_kinds.py:54`) and assets (`material`, `assets/materials.py:283-298`).
  - `create_draft` 343, `update_draft` 399 (re-validates on every save), `discard` 411,
    `submit` 428, `withdraw` 457, `reject` 470 (a reason, at most 300 characters), `reopen` 492,
    `publish` 505 and `_publish` 524-554, `rollback` 558-586.
  - "Use the exported version": `use_exported_version` 363-396.
  - Sessions pin a revision, so a publish during a session never changes its grading:
    `pin`/`body_for` 637-662, and for puzzles `game_sessions/play.py:845-851`.
  - Every step writes a `LogEntry` (107-119).
- **Gap:** `docs/DATA_MODEL.md` does not document `ContentRevision`, `Authorable` or
  `authority` (one mention at line 759).

### 4.2 Import (`load_content`)

- `lai/apps/catalog/management/commands/load_content.py`: `--path`, `--dry-run`, `--force`
  (20-33). It verifies the manifest first (37) and prints one line per conflict (49-58).
- `lai/apps/catalog/importer.py`:
  - `read_export` (112-183) checks each file's sha256, the digest and the schema version, then
    re-validates against the JSON Schema.
  - `import_content` (748-784) runs in one transaction under an advisory lock.
  - `_upsert` (481-528) never overwrites a Django-owned row. A different body is a conflict, kept as
    an IMPORT draft (`record_import_draft`, 317-340) and reported. Nothing is deleted.
- **Limits:**
  - Import covers only `AUTHORABLE_MODELS` (466-478), the catalog kinds. **Regions, puzzles,
    challenge specs and castle events never come through the export.** They are seeded from Python
    (`lai/apps/regions/seeding.py:21-48`).
  - A dry run with an unchanged digest and no `--force` returns "unchanged" before planning
    (765-768).

### 4.3 The structured editor

`lai/apps/catalog/authoring_forms.py` is one generic editor for every kind (docstring 1-15).

- **Schema source:** `kind_schema` (123-135) reads `$defs[kind.schema_definition]` from
  `content/schema/content.schema.json`. A kind with no schema definition gets a schema **inferred
  from its current body** (`infer`, 108-120). An array's items are inferred from the first element,
  and an empty object becomes a JSON box.
- **Fields:** `rows_for`/`_render` (219-405) produce rows for heading, text, textarea, number,
  checkbox, select, multiselect, lines and json. Each row has a JSON path such as
  `$.presentation.scene.kind`. Discriminated `oneOf` unions on `kind` or `type` become a choice
  (158-166, 385-405). Repeatable rows can be added, removed and moved (705-733).
- **Hard-coded hints:** reference selectors come from the field-name map `REFERENCE_KINDS`
  (33-50), and long text from the `LONG_TEXT` set (51-64).
- **Round trip:** `read_body` (524-586) keeps every part of the body the form does not show, and
  never adds an optional object the body never had.
- **Validation** (`authoring.validate`, 247-266): the id is fixed, then the JSON Schema, then
  `copy_problems` (227-244: age-band length limits 160/320/600, no em dash, no markup or URLs,
  content safety), then the kind's own checks. Problems attach to the matching row.
- **Raw JSON:** only with `catalog.edit_content_json` (`authoring_admin.py:100-116`).
- **Tests:** `lai/apps/catalog/tests/test_authoring_forms.py` (23 tests), including
  `test_every_authorable_kind_renders_and_round_trips_its_current_body` (314),
  `test_every_record_of_the_real_export_round_trips_unchanged` (329) and
  `test_a_kind_without_a_schema_is_edited_through_its_current_shape` (211).
- **Stale doc:** `authoring_admin.py:12-13` still calls the JSON body "the first stage".

### 4.4 Draft, review, publish and preview

- **Flow:** draft, then submit (the body freezes), then publish or reject (with a reason), then
  reopen or discard. Independent approval is the setting `LAI_CONTENT_INDEPENDENT_APPROVAL`, off by
  default (`authoring.py:91-93`). When it is on, the submitter cannot publish their own version
  (481-482, 516-520). A rollback skips re-approval (561-563).
- **Admin routes** (`lai/apps/catalog/authoring_admin.py:165-193`): `new-draft`, `use-export`,
  `<uuid>/edit/` (the editor), `<uuid>/preview/`, `<uuid>/act/<action>/` (POST only: publish,
  restore, discard, submit, withdraw, reopen, reject; 351-390).
- **Every authorable admin page** gets a version summary and an "Edit content" button through
  `AuthoredContentAdminMixin` (413-506), used in the catalog, regions, education and assets admins.
- **Preview:** `preview_view` (328-349) lists child-readable text, filtered by age band
  (`preview_lines`, `authoring_forms.py:765-785`). The editor shows a "what changes" diff
  (`changed_paths`, 788).
- **Limits:**
  - The preview is text only, with no scene or game.
  - It filters bands only when `ageBands` is a list (776-778). A puzzle's `ageBands` is a dict
    keyed by band, so **a puzzle preview shows every band's text**.
  - It drops keys ending in `Id`/`Ids`/`Slug` (781).
- **Tests:** `test_authoring_admin.py` (18), `test_publication_safety.py` (33) and
  `test_authoring.py` in `lai/apps/catalog/tests/`.

### 4.5 Permissions and groups (for LAI 08)

- **Permissions:** `edit_content_draft`, `publish_content`, `edit_content_json` on
  `ContentRevision.Meta` (`models.py:214-218`). Constants at `authoring.py:66-68`.
- **Enforcement:** the service checks for itself that the user is active and staff and has the
  permission (`_require`, `authoring.py:96-104`). The admin checks `can_edit`, `can_edit_json` and
  `can_publish` (`authoring_admin.py:36-45`). Viewing needs staff (`admin_access.py:28-45`).
  Delete is closed (`CONTENT_AUTHORING_CUTOVER = False`; `has_delete_permission` returns False).
- **Groups:** `manage.py ensure_content_roles`
  (`lai/apps/catalog/management/commands/ensure_content_roles.py:19-29`):
  - "Content editors": view and edit;
  - "Content publishers": also publish;
  - "Content developers": also raw JSON.
  
  It is idempotent (tested). No data migration creates the groups.
- **Question Studio has its own groups:** Question authors, reviewers, publishers and Pool
  managers (`question_studio/management/commands/ensure_studio_roles.py:26-60`).
- **Puzzle publish action:** `publish_puzzles` is staff-only (tested in
  `game_sessions/tests/test_heart_of_firepeak_security.py:178-195`). It checks only that a published
  revision exists, and does not check a content permission.

### 4.6 Content export schema v4 and `presentation`

- **Versions:** `SCHEMA_VERSION = 4` (`react/src/features/content-export/types.ts:26`, changelog
  15-25). The JSON Schema has `"x-schemaVersion": 4` (`content.schema.json:3379`). The importer
  accepts versions 2, 3 and 4 (`importer.py:58`) and refuses any other.
- **`presentation`** (`react/src/features/content-export/schema.ts:67-86`): a union tagged by `kind`
  with narrative, number-input, choice, ordering, matching, short-response, creative-choice,
  reflection, world-change and complete.
  - It holds the prompt and the answer keys (`correctValue`, `correctOptionId`, `correctOrder`,
    `acceptedOptionIds`).
  - The optional display-only `scene` (56-65) has one kind, `bridge`.
  - Every object is closed.
- **Validated on both sides:** the TypeScript validator, and Python through
  `lai/apps/core/content_schema.py` (which supports a subset of keywords and raises on any other).
  A test checks that the committed JSON equals the TypeScript schema (`contentExport.test.ts:77-80`).
- **Answers never reach the client:** `adventures/public.py:31-64` strips them. Tests:
  `test_schema_v4.py:75,107`.

### 4.7 Area and AreaPuzzle admin, and the puzzle registry

- **`AreaAdmin`** (`lai/apps/regions/admin.py:105-207`):
  - Every field is read-only. Only the launch points are editable (inline, 72-102).
  - Layouts stay authored in code until LAI-0805 (8-11).
  - Its actions are publish (runs `area_problems()`) and retire. Add and delete are off.
- **`AreaPuzzleAdmin`** (292-349):
  - Every field is read-only, `kind`, `entity_ids` and `parameters` included.
  - Parameters change only through "Edit content" (a content revision).
  - Add and delete are off. There is no puzzle inline on the Area page.
- **Authoring kinds** (`lai/apps/regions/authoring_kinds.py:159-195`): `area-copy`, `area-puzzle`
  and `castle-event`, each with `schema_definition=None`.
  - Puzzle body (`_puzzle_body`, 75-84): `puzzleId, kind, title, requiresChangeKeys,
    worldChangeKey, rewardRuleId, ageBands`. `ageBands` holds the per-band parameters.
  - `_apply_puzzle` (87-141) checks:
    - the reward rule exists;
    - the world change key is unique and is not a replay chest's;
    - the entity ids in `stones`, `slots` and `valves`, and in `optionEntities` and
      `itemEntities`, are placements of this puzzle;
    - `npcEntityId` is also a placement.
- **Registry** (`lai/apps/regions/models.py:554-567`): `PuzzleKind` is closed by a check
  constraint. Its docstring says a new kind is a code change, with its schema and grader in
  `puzzles.py` and its scene in the client. There are ten kinds: the nine in the epic plus
  **RETURN_TO_NPC**.
- **Rules** (`lai/apps/regions/puzzles.py`):
  - **Registry shape:** `PuzzleRules(band_problems, grade)` (645-648); the registry is `RULES`
    (651-662).
  - **Shared checks:** at most 4 hints; `hintAfterAttempts` 1 to 5; unknown keys refused (90-105).
    Item ids are slugs with labels (59-77).
  - **Quiz kinds** (CHOOSE_ANSWER, ORDER_SEQUENCE, NAVIGATE_ROUTE, SORT_ITEMS, SHARE_ITEMS):
    `presentation` and `subject` enums and a `skill` slug; 1 to 8 variants (319-343).
  - **Per-kind limits:** for example 2 to 4 options, 2 to 6 ordered items, a grid of at most 6 by 6
    with at most 12 moves, 2 to 4 bins with 2 to 8 items, totals of at most 20. There are
    solvability checks for platforms, valves and routes. All limits are Python constants.
  - **Grading:** every kind grades exactly on the server. COLLECT_OBJECT and RETURN_TO_NPC have
    no answer (`_no_answer`).
- **Models:**
  - `AreaPuzzle` (`regions/models.py:570-636`): `kind`, `entity_ids`, `parameters` (JSONField),
    `status`, and the `Authorable` fields.
  - `PuzzleAttempt` (`game_sessions/models.py:529-580`): pins its `revision` (PROTECT).
  - `SkillEvidence` (`education/models.py:112-164`): `puzzle_attempt` one-to-one.
- **Content:** seed code only (`seeding.seed_puzzle`; firepeak, firepeak heart, crocodile creek,
  pips treasure and north pole seeds). NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS appear only in
  `lai/apps/regions/content_drafts/treasure_rush_112.json`, marked "DRAFT ... Not seeded, not
  placed in any Area".
- **Client:**
  - `react/src/features/region-play/areaPuzzles.ts:306-366` (`parsePuzzleParams`) handles five
    kinds and returns `null` for the rest (`default`, 364-365).
  - `AreaPuzzleLayer.tsx` and `AreaPuzzlePanels.tsx` provide panels for six kinds.
  - Route, sort and share have no client (GH #112).
- **Tests** (all in `lai/apps/regions/tests/`):
  - `test_puzzles.py` (rules, solving, idempotency, child scoping, publish pinning, authoring);
  - `test_puzzle_kinds.py` (choose and order);
  - `test_interactive_puzzle_kinds.py` (route, sort, share and hint-supported evidence);
  - `test_treasure_rush_112_drafts.py`;
  - `test_hierarchy.py`.
  
  No test drives the structured editor or the preview with an area-puzzle body.

### 4.8 Question Studio

- **Where:** a separate app, `lai/apps/question_studio/` (installed at
  `lai/config/settings/base.py:53`). ADR-046 Accepted (`docs/DECISIONS.md:3375`). Design:
  `docs/AI_QUESTION_STUDIO.md`. Nothing is deployed.
- **Lifecycle:** its own, not a `ContentRevision` kind (`docs/DECISIONS.md:3423-3428`). Questions
  move DRAFT, NEEDS_REVIEW, APPROVED, REJECTED, PUBLISHED (`models.py:22-27`), and a
  `QuestionRevision` (335) is immutable once published.
- **What it authors:** AI-drafted or hand-written questions for Treasure Rush chests (`Question`
  174, `QuestionPool` 416, `GenerationBatch` 82). Play picks a question at run time
  (`game_sessions/play.py:44,303`).
- **Workflow and tests:** `workflow.py` (edit 98, submit 155, approve 166, reject 177, publish
  197, retire 282). About 167 tests in `lai/apps/question_studio/tests/`.
- **Open:** #298 (draft) adds mastery-based question choice (`adaptive.py`, `selection.py`).
- **For EML:** the studio has a second review lifecycle and a second set of groups. A mechanic
  that asks questions (CHOOSE_ANSWER from a pool) should **reference a Question Studio pool, not
  copy its questions**. This needs an owner decision (Q3).

## 5. Gaps

| # | Gap | Effect | Proposed owner |
|---|---|---|---|
| G1 | No declarative config schema for any puzzle kind | The editor guesses fields from the body: no enums, ranges or missing optional fields; a new puzzle has no form | LAI 01 (schema, EML-01) + LAI 02 (editor) |
| G2 | Two mechanic systems: `AreaPuzzle` kinds and adventure step kinds | The registry and studio must cover both, or one must wrap the other | LAI 01 (registry), owner decision |
| G3 | A puzzle cannot be created in Admin (seed only) | No admin can configure a new mechanic instance (epic DoD 9) | LAI 02, after G1 |
| G4 | `publish_puzzles` does not re-validate or check `publish_content` | A staff user can publish without the content permission | LAI 02 with LAI 08 |
| G5 | `binEntities` and `containerEntities` are not cross-checked (`authoring_kinds.py:16`) | A sort or share puzzle can name an entity that is not in its Area | LAI 01 (registry) |
| G6 | Age-band text limits and the preview band filter ignore dict-keyed `ageBands` | Sprout puzzle text is checked against 600 characters, not 160; the puzzle preview shows every band | LAI 02 |
| G7 | Puzzle `skill` is checked only as a slug | An unknown objective is found only at play time (logged and skipped) | LAI 01 |
| G8 | Hint and `discoveryMessage` text has no per-kind cap | Only the generic child-text checks apply | LAI 01 |
| G9 | Route, sort and share have graders but no client and no seeded puzzle | They cannot be played or previewed | GH #112, LAI 03 / LAI 04 (EML Phase 2) |
| G10 | Preview is text only | Authors cannot see the mechanic as a child would | LAI 02 + LAI 04 (later phase) |
| G11 | Regions and puzzles are outside the export and `load_content` | Puzzle content moves between environments only by seed code | Owner decision (Q4) |
| G12 | Castle Writing Room rules are hard-coded in TypeScript and Python | `sentence-3`, `write-the-story` and `MAX_TILES = 8` appear in `writingRoomStories.ts:37-41` and `lai/apps/education/written_story.py:38-46` | LAI 02 (EML-12) |
| G13 | Creative steps never write SkillEvidence | Writing Room and story-choice objectives are tagged but never evidenced (`education/services.py:64-98`) | Owner decision (Q5) |
| G14 | `docs/DATA_MODEL.md` lacks the ADR-047 records | Documentation gap | LAI 02 (docs) |

## 6. Storykeeper Castle mechanics for reuse (EML-12 groundwork)

**No castle literacy mechanic uses `AreaPuzzle`.** Each is an Adventure Engine step:

- Content is a TypeScript `AdventureDefinition`, exported to `AdventureStep`.
- The server grades: `adventures/engine.py:81-133`. CHOICE compares `correctOptionId`, and
  ORDERING needs the exact `correctOrder`. CREATIVE_CHOICE is `NOT_APPLICABLE`.
- Evidence comes from `record_step_evidence`, which skips not-applicable steps
  (`education/services.py:64-98`).
- The 3D room never decides correctness. World entities map to option ids
  (`react/src/features/island-map/three/castleChoiceBindings.ts`), and the room submits through the
  same `submitAnswer` as the card (`CastleTaleSession.tsx:36-52,174-200`).

| Mechanic | Band | Content | Correctness | EML fit | What to extract |
|---|---|---|---|---|---|
| Painted Words (rhyme, onset, odd one out, syllable count) | Pathfinder | Word bank + question schemas + 2 sets (`paintedWordsBank.ts:15-152`), built into steps (`thePaintedWords.ts:56-166`) | Server CHOICE and NUMBER_INPUT | CHOOSE_ANSWER generated from a bank | The bank-to-steps builder; the jump-pad answer adapter (`castlePlatformAnswers.ts`) as an input method. The most data-driven castle mechanic |
| Order the story beats (Tale; Quill's Picture Story) | Pathfinder; Sprout | `theStorykeepersTale.ts:110-138`; `quillsPictureStory.ts:108-132` | Server ORDERING | ORDER_SEQUENCE | The "seated entities to order" adapter (lectern) |
| Order the clues (secret door, chapter 1) | Explorer | `castlesSecretDoorAdventures.ts:78-95`; logic `castleLibraryClues.ts` (reuses the lectern) | Server ORDERING | ORDER_SEQUENCE + "collect, then arrange" | The collect step; no dedicated test for `castleLibraryClues.ts` |
| Comprehension and vocabulary checks | Pathfinder, Explorer | Inline in the adventures (`theStorykeepersTale.ts:81-109`; `castlesSecretDoorAdventures.ts:48-75,254-280`) | Server CHOICE, 5-rung hints | CHOOSE_ANSWER | Little to extract |
| Story element picks (hero, setting, animal, place) | Pathfinder, Sprout | `theStorykeepersTale.ts:37-68`; `quillsPictureStory.ts:68-101` | None (creative) | STORY_BUILDER slot pick | A "no correct answer" mode, which `PuzzleRules` lacks |
| Writing Room picks | Sprout | `writingRoomStories.ts:61-129` | None; the server composes the text (`written_story.py:99-157`) | STORY_BUILDER | Band rules into parameters (G12) |
| Writing Room sentences from tiles | Pathfinder | `writingRoomStories.ts:131-206` | Server checks structure only (count, membership, order) | WORD_CONSTRUCTOR seed | Step ids and `MAX_TILES` into parameters; a target-sentence grader would be new |
| Writing Room paragraph with a starter | Explorer | `writingRoomStories.ts:208-263` | None; server safety screening (`written_story.py:52-85`) | Free-text STORY_BUILDER | Keep its own safety gate. It is the only place child-written text reaches the castle |
| Secret door prediction and reflection | Explorer | Story Engine (`story/content/theCastlesSecretDoor.ts:20-125`) | None (sets a flag); reflection evidence (`progression/stories.py:191-216`) | Story Engine, not EML | Nothing; the steps inside are covered above |

Castle tests: `thePaintedWords.test.ts`, `CastlePaintedWordsSession.test.tsx`,
`castleBindingLectern.test.ts`, `castleChoiceBindings.test.ts`, `castleHudEquivalence.test.tsx`,
`theStorykeepersTale.test.ts`, `libraryArcAdventures.test.ts`, `writingRoomModel.test.ts`,
`WritingRoomActivity.test.tsx`, `lai/apps/education/tests/test_written_story_api.py`.

**Recommendation for EML-12:** the castle's graded mechanics map onto CHOOSE_ANSWER and
ORDER_SEQUENCE without new grading. The reusable parts are the input adapters (pads, lectern, clue
wall), which LAI 04 owns as engine integration, and the Painted Words bank builder. STORY_BUILDER
and WORD_CONSTRUCTOR need a "no correct answer" or "structure only" grading mode. That is a
registry decision for LAI 01 and the owner (Q5).

## 7. Proposal: a mechanic configuration editor in the existing admin

**Reuse, don't add.** The studio is the existing ADR-047 editor with a real schema per mechanic.
No new editor, revision table, permission set or publish flow.

1. **The schema comes from the registry (LAI 01).** Each mechanic publishes a declarative config
   schema (JSON Schema, in the subset `apps/core/content_schema.py` supports, with enums, ranges
   and per-band shape). The Python validator in `puzzles.py` stays for cross-field rules such as
   solvability and answer membership. The schema covers field shape.
2. **The authoring kind points at it.** Set `schema_definition` on `area-puzzle` per puzzle kind.
   This needs a small extension in `kind_schema`, so that the schema is chosen by the body's
   `kind`, not only per authoring kind. The editor then renders real fields: selects for enums,
   number limits, and every optional field even when the current body lacks it.
3. **Admin creation.** Add a "New puzzle" flow: choose the Area, the mechanic and the entity ids
   from the Area's placements (as `LaunchPointForm` already does), then start a draft with a
   schema-generated empty body. Publishing goes through `authoring.publish`, so it is validated,
   versioned and reviewable. G4 is fixed in the same change.
4. **Preview.** First, fix the band filter for dict-keyed `ageBands` (G6) and add a per-band text
   preview. Later, an interactive preview reuses the client panels (LAI 04, behind the same staff
   gate) and never records evidence.
5. **Adventure steps.** If the owner makes EML cover adventure steps (Q1), the same editor already
   handles them: `presentation` is a discriminated union in the export schema.
6. **Permissions.** Reuse `edit_content_draft`, `publish_content` and the three content groups. No
   new groups unless LAI 08 asks for a mechanics-only role.

**Config schema shape to agree with LAI 01:** per mechanic, `{kind, version, bands: {SPROUT?,
PATHFINDER?, EXPLORER?: <band config>}}`, where the band config is the current per-band
`parameters` shape. This keeps every existing body valid, so saved progress, pinned revisions and
content ids are unchanged. LAI 01 decides the final shape. The editor consumes it.

## 8. Questions for the owner

1. **Q1, scope of a mechanic.** Should EML mechanics cover both `AreaPuzzle` kinds and Adventure
   Engine steps (every castle literacy mechanic is a step), or only `AreaPuzzle`?
2. **Q2, admin creation.** May the studio let staff create a new puzzle instance in an existing
   Area (Phase 4), or does every new instance still start in seed code?
3. **Q3, Question Studio.** Should a question mechanic reference a Question Studio pool, keeping
   ADR-046's separate review lifecycle, or move questions into ADR-047 revisions?
4. **Q4, environments.** Should puzzle content join the export and `load_content` path, or stay
   seed-authored and edited in each environment?
5. **Q5, creative mechanics.** Should STORY_BUILDER-style mechanics, which have no right answer,
   record learning evidence (for example "completed with support"), or stay without evidence as
   today?

## 9. Coordination

- **LAI 01:** the registry and the config schema shape (section 7). G1, G2, G5, G7 and G8.
- **LAI 08:** permissions (section 4.5), G4, and whether a mechanics-only role is wanted.
- **LAI 03 and LAI 04:** client panels for route, sort and share (G9), the input adapters
  (section 6) and the interactive preview (G10).

## 10. Method and limits of this audit

- Read-only inspection of `7bb72bde`, with every cited claim checked in the source. Open PRs
  touching authoring were checked:
  - #327 changes one export test line against main;
  - #263 adds the `FeaturedArea` model and admin (not authoring);
  - #298 is the Question Studio adaptive work above.
- No tests, servers, migrations or live services were run. Owner QA status comes from
  `docs/DECISIONS.md` only.
