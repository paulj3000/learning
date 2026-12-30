# Educational Mechanics Library: contract `eml.v0` (NGE-00, LAI-11)

- **Status:** Proposed, LAI-11. Behind `LAI_EML_ENABLED`, which is off by default. Nothing in
  the product calls the library yet, so the release does not depend on it (directive section 16).
  Not owner-accepted.
- **Code:**
  - `lai/apps/regions/mechanics.py`: the registry;
  - `lai/apps/regions/mechanics_testing.py`: `FakeRegistry`.
- **Tests:**
  - `lai/apps/regions/tests/test_mechanics_library.py`;
  - `lai/apps/regions/tests/test_mechanics_contract.py`, which runs `tests/contracts/eml-v0.json`
    against the real registry and the fake.
- **Contract:** NGE contract v0, sections 5.3 and 6
  (`docs/engineering/integration/next-generation-engines.md`, LAI-14, draft #532).
- **Directive:** NGE-00 section 7.
- **Decisions:**
  - ADR-088 (Proposed, `docs/DECISIONS.md`) extends ADR-082 (Accepted, OD-31): the `PuzzleRules` registry
    is the library.
  - The EML-02 descriptor (`docs/eml/mechanic-descriptor.md`) is unchanged.

## What it is

One registry over the three server graders that already exist. It adds no grader, model,
migration, API, engine or content.

| Family | Kinds | Grader | Config it reads |
|---|---|---|---|
| `puzzle` | `PuzzleKind` (`regions.puzzles.RULES`) | `puzzles.grade` | A band's parameters |
| `step` | Adventure step presentation kinds | `adventures.engine.validate_step_answer` | The step record |
| `challenge` | Chest math operations | `education.challenges.grade_answer` | `challenge_config(MathChallenge)` |

A mechanic id is `<family>:<kind>`. The kind is never renamed, so content ids and pinned
revisions stay valid.

## The library: every kind the server already grades

Contract v0 section 5.3: every kind already graded is registered, and there is no new grader.

| Mechanic | Subject | Skill codes | Outcomes | Jump routes |
|---|---|---|---|---|
| `puzzle:OBSERVE_FEATURES` | LOGIC | None (no evidence) | correct, incorrect | None |
| `puzzle:PLACE_PLATFORMS` | MATHEMATICS | `comparing-lengths` | correct, incorrect | None (see below) |
| `puzzle:VALVE_SEQUENCE` | LOGIC | `cause-and-effect` | correct, incorrect | None |
| `puzzle:COLLECT_OBJECT` | LOGIC | None (no evidence) | correct, incorrect | None |
| `puzzle:RETURN_TO_NPC` | LOGIC | None (no evidence) | correct, incorrect | None |
| `puzzle:CHOOSE_ANSWER` | LOGIC | `patterns`, `comparing-and-ordering-numbers`, `multiplication-facts` | correct, incorrect | LAND, BOUNCE, BUMP |
| `puzzle:ORDER_SEQUENCE` | LOGIC | `sequencing`, `patterns`, `subtraction-within-ten` | correct, incorrect | LAND, BOUNCE, BUMP |
| `puzzle:NAVIGATE_ROUTE` | MATHEMATICS | `position-and-direction` | correct, incorrect | None |
| `puzzle:SORT_ITEMS` | LOGIC | `classification` | correct, incorrect | None |
| `puzzle:SHARE_ITEMS` | MATHEMATICS | `equal-sharing` | correct, incorrect | None |
| `step:number-input` | MATHEMATICS | `counting-sets`, `addition-within-ten`, `measurement` | correct, incorrect | None |
| `step:choice` | LOGIC | `phonemic-awareness`, `cause-and-effect`, `counting-sets`, `following-instructions` | correct, incorrect | None |
| `step:ordering` | LOGIC | `sequencing`, `comparing-lengths`, `measurement` | correct, incorrect | None |
| `step:matching` | LOGIC | `classification` | correct, partial, incorrect | None |
| `step:short-response` | LITERACY | `reading-comprehension` | correct, incorrect | None |
| `step:creative-choice` | LITERACY | `creative-storytelling` | not_applicable | None |
| `challenge:COUNT` | MATHEMATICS | `counting-sets` | correct, incorrect | None |
| `challenge:ADD` | MATHEMATICS | `addition-within-ten` | correct, incorrect | None |
| `challenge:SUBTRACT` | MATHEMATICS | `subtraction-within-ten` | correct, incorrect | None |
| `challenge:MULTIPLY` | MATHEMATICS | `multiplication-facts` | correct, incorrect | None |

**Skill codes**
- They are catalog `LearningObjective` codes (`content/exported/adventures.json`), the value
  `SkillProgress.learning_objective_code` stores; a test pins every code to that list.
- A kind lists the codes shipped content uses it for, most used first: adventure step
  `objectiveIds`, and puzzle band `skill`. Where nothing ships yet (`step:matching`,
  `step:short-response`, `puzzle:PLACE_PLATFORMS`), it lists the code its rules are built for.
- They are empty only for a kind that records no skill evidence. That is a puzzle kind outside
  `puzzles.EVIDENCE_KINDS`: OBSERVE_FEATURES, COLLECT_OBJECT and RETURN_TO_NPC.
- A configured puzzle or step names its own codes, and the outcome record carries those.

**Jump routes**
- Only `CHOOSE_ANSWER` and `ORDER_SEQUENCE` have jump commits in the code: `QUIZ_COMMITS`, through
  `targetCommits.ts`.
- `PLACE_PLATFORMS` is not a jump commit. The child carries stones with the action button and
  submits in the crossing panel (EML-13, `AreaPuzzleLayer.tsx`). The library does not invent a
  jump route the code does not have.

`challenge:MULTIPLY` is served only from published Question Studio revisions. Each revision becomes the
same `MathChallenge` and is graded by the same `grade_answer`. The revision's grade decides the
band (`question_studio.taxonomy.GRADE_BANDS`), so the definition declares every band.

## Coverage of the directive (section 7)

This maps each directive item to the registered mechanics that serve it today, through their
existing graders. A gap needs a grader that does not exist yet, which means an owner-approved
new mechanic. The library adds none.

**Required educational mechanics**

| Directive mechanic | Registered mechanics | Status |
|---|---|---|
| Counting | `step:number-input`, `challenge:COUNT` | Served |
| Number recognition | `step:choice`, `puzzle:CHOOSE_ANSWER`, configured with `number-recognition` | Served through a configured choice |
| Addition and subtraction | `challenge:ADD`, `challenge:SUBTRACT`, `step:number-input` | Served |
| Number sequencing | `puzzle:ORDER_SEQUENCE`, `step:ordering` | Served |
| Shape recognition | `puzzle:CHOOSE_ANSWER`, configured with `shapes-and-geometry` | Served through a configured choice |
| Colour recognition | `puzzle:CHOOSE_ANSWER`, `step:choice` could carry it | Gap: no catalog objective code |
| Object classification and sorting | `puzzle:SORT_ITEMS`, `step:matching` | Served |
| Pattern recognition | `puzzle:CHOOSE_ANSWER`, `puzzle:ORDER_SEQUENCE` (`patterns`) | Served |
| Memory challenges | None | Gap: no grader |
| Matching activities | `step:matching` | Served (no shipped content yet) |
| Letter recognition | `step:choice` (`phonemic-awareness`) | Partial: no letter objective code |
| Phonics | `step:choice` (`phonemic-awareness`) | Served |
| Spelling | None | Gap: no grader, and no free text by design |
| Vocabulary | `step:choice`, `step:creative-choice` (`vocabulary`) | Served through a configured choice |
| Reading comprehension | `step:short-response`, `puzzle:CHOOSE_ANSWER` (`reading-comprehension`) | Served |
| Spatial reasoning | `puzzle:NAVIGATE_ROUTE` (`position-and-direction`), `puzzle:PLACE_PLATFORMS` | Served |
| Basic problem-solving | `puzzle:VALVE_SEQUENCE`, `puzzle:SHARE_ITEMS` | Served |

**Required gameplay integrations**

| Directive integration | Registered mechanics | Route |
|---|---|---|
| Jumping between platforms | `puzzle:CHOOSE_ANSWER`, `puzzle:ORDER_SEQUENCE` | `LAND`, `BOUNCE` or `BUMP`, each optional with `PANEL` |
| Collecting appropriate objects | `puzzle:COLLECT_OBJECT` | `PANEL` (the discovery pick-up) |
| Selecting correct paths | `puzzle:NAVIGATE_ROUTE` | `PANEL` (no client yet, #112) |
| Opening treasure chests | `challenge:*` | `PANEL` |
| Repairing structures | `puzzle:PLACE_PLATFORMS` | Carry and place, then submit with `PANEL` |
| Activating switches | `puzzle:ORDER_SEQUENCE` (`SWITCHES`), `puzzle:VALVE_SEQUENCE` | Jump optional on ORDER_SEQUENCE; otherwise `PANEL` |
| Navigating obstacle courses | None graded | Gap: `course.*` events are movement, not graded learning |
| Interacting with NPCs | `puzzle:RETURN_TO_NPC` | `PANEL` (the return action) |
| Solving environmental puzzles | `puzzle:OBSERVE_FEATURES`, `puzzle:VALVE_SEQUENCE` | `PANEL` |
| Completing multi-stage challenges | The `step:*` sequence of an adventure; puzzles chained by `requiresChangeKeys` | Per stage |

## The v0 functions

| Function | Returns |
|---|---|
| `registry()` | Every `MechanicDefinition`, sorted by id |
| `definition(mechanic_id)` | One definition, or `UnknownMechanic` |
| `register(definition, grader, config_check=None)` | The registration interface (below) |
| `check_answer(mechanic_id, config, submission)` | `MechanicOutcome(mechanic_id, outcome)` |
| `config_problems(mechanic_id, config, band=None)` | Why an authored config cannot be served; `[]` when valid |
| `submission_problems(mechanic_id, submission)` | Why a submission does not fit `submissionSchema`; `[]` when it fits |
| `audit()` | Every registered definition re-checked, the jumping standard included; `[]` when sound |
| `subscribe(consumer)` | Adds an in-process consumer of outcome records (below) |
| `outcome_record(outcome, …)` | The `lai.mechanic-outcome` v0 server record (below) |

**Rules:**
- **Flag:** every read raises `MechanicsDisabled` while the flag is off. Registration does not,
  because it happens at import time; nothing registers at runtime yet, and a runtime caller would
  first gate it on the flag.
- **Refused reads are `LookupError`s:** `MechanicsDisabled` and `UnknownMechanic` both are, so a
  caller (DAD's plan validator) reads either as "not registered" and refuses the mechanic.
- **Checking answers:** `check_answer` grades on the server with the existing grader. `outcome` is
  one of `correct`, `incorrect`, `partial` or `not_applicable`, and only the outcomes the
  definition declares. A malformed answer or config raises `InvalidAnswer`: it is refused, never
  graded as wrong. For a step, that includes the engine's own `EngineError`, and the `KeyError`
  or `TypeError` it raises on a step record missing its answer fields: `step_grader` turns all
  three into `InvalidAnswer`, so a broken config never reaches the caller as a crash.
- **What leaves the registry:** an outcome carries no answer, config or child data. A definition is
  JSON-safe through `as_dict()`. It never holds a grader or an answer; it names the config paths
  that do (`configSchema.secretFields`), so a client view can withhold them.

## Standard configuration, inputs and outputs

Every definition's `configSchema` has the same keys:

| Key | Meaning |
|---|---|
| `configSchemaVersion` | The config shape's version (puzzles: the ADR-082 `configSchemaVersion`) |
| `config` | What a config is: a puzzle band's parameters, an adventure step record, or a served chest challenge |
| `configCheck` | Which existing validator decides |
| `submissionSchema` | The submission's shape, in the `apps.core.content_schema` subset |
| `secretFields` | Config paths a client view must withhold |

The checks reuse the existing validators; none is copied:
- **Puzzle:** the kind's `PuzzleRules.band_problems`.
- **Step:** the content schema's `$defs/adventureStep`, which the export and the Django Admin
  revisions already use, plus the step's kind.
- **Chest challenge:** the operation, the exact arithmetic (the Question Studio `compute`; COUNT's
  answer is its one operand), and that a choice challenge offers its answer.

The inputs and outputs:
- **In:** a config and a submission.
- **Out:** a `MechanicOutcome`, or `InvalidAnswer` for a refused submission, never a wrong grade.

Grading stays on the server with the existing graders. Authoring stays in Django Admin and the
existing revision model (ADR-047); the library adds no authoring surface. DAD reads only
`registry()` and `definition()`; assembly validates configs (LAI-12, 2026-12-17).

## The standard definition (directive section 7)

`definition(id).as_dict()` has these fields, in the directive's order:

| Field | Content |
|---|---|
| `mechanicId` | `<family>:<kind>` |
| `mechanicVersion` | semver, `1.0.0` today |
| `ageBands` | The bands the grader accepts (chest skills: their `SKILL_RULES` bands) |
| `subject` | A `puzzles.SUBJECTS` value |
| `objective` | Child-safe text |
| `skillCodes` | Curriculum codes |
| `difficultyLevels` | The bands, and what sets difficulty: band parameters, one adventure per band, or `BAND_LIMITS` |
| `configSchema` | The config and submission shape, plus `secretFields`. Puzzles carry the EML-02 descriptor fields; `bandSchema` is `null` until EML-03 (#343) |
| `requiredAssets` | `assetSlots` (empty until the asset slot vocabulary, #300) |
| `requiredInteractions` | `routes`, which ones are `required` (always `PANEL`), `jumpSupported` and `engineCapabilities` |
| `completion` | When it counts as complete |
| `scoring` | The existing path: `PuzzleAttempt`/`SkillEvidence`/`PUZZLE_SOLVED`, `AdventureAction`/`ANSWER_CORRECT`, or the chest attempt/`LEARNING_CHALLENGE` |
| `hints` | Band `hints`, the step `hintPolicy` levels 0 to 5, or the chest's authored support |
| `accessibility` | The `PANEL` equal-credit route, no time limit, and motor skill never decides mastery |
| `outcomeReporting` | `lai.mechanic-outcome` v0, and the outcomes this mechanic reports |

## Registration interface

`register(definition, grader)` adds a mechanic. To add one, write its grader in its own module
first, then make one `register` call. No engine, movement, collision, NPC, scoring or
asset-loading code changes.

It refuses, with `RegistrationError`:
- a duplicate id (a kind is registered once and never replaced);
- an id that is not `<family>:<kind>` with a known family;
- a kind with no existing grader in its family;
- an invalid semver, unknown age bands, an unknown subject or an empty objective;
- missing or non-code skill codes;
- no non-jump `PANEL` route;
- a jump route without a declared non-jump equivalent;
- unknown outcomes;
- a missing completion, scoring or hints description;
- a grader that is not callable.

## Jumping (owner decision, 2026-12-16)

Jumping is a standard capability, not mandatory everywhere. The docs are in PR #529
(`jumping-standard.md`, `adventure-standard.md`); this branch does not edit them. The library
supports jump-based challenges and non-jump alternatives:
- The jump commits `LAND`, `BOUNCE` and `BUMP` (`mechanics.JUMP_COMMITS`) come only from the
  shared Game Engine controller (ADR-063): `game/src/components/targetCommits.ts`, capability
  `gameplay.targets`. A test ties the set to `TargetCommitVia`. The library has no physics or
  movement of its own.
- Each jump route is `optional` and declares `nonJumpEquivalent: "PANEL"`. `PANEL` is the one
  required route, with equal credit. So a selector can always choose a non-jump route, and
  movement difficulty never blocks an objective.
- **Enforced at registration** (`jump_standard_problems`, and `audit()` for the whole registry):
  - a jump commit must be declared as an optional jump route;
  - a jump route must be a shared-controller commit;
  - a jump route must name a declared, approved non-jump alternative
    (`APPROVED_NON_JUMP_ROUTES`, today `PANEL`);
  - a puzzle's routes must be exactly the commits the engine offers for its kind, so a jump
    route cannot be hidden.
- Today the jump-based mechanics are `puzzle:CHOOSE_ANSWER` and `puzzle:ORDER_SEQUENCE`.

## Outcome record `lai.mechanic-outcome` v0

`outcome_record(...)` builds the server record that the play orchestrator hands, in process, to
ALE after the server grades. It is not a client event: it does not extend `lai.gameplay-event` v1
and does not need ADR-083.

| Field | Value |
|---|---|
| `contract`, `version` | `lai.mechanic-outcome`, `0` |
| `mechanicId`, `mechanicVersion` | From the definition |
| `outcome` | The `check_answer` outcome |
| `skillCodes` | The configured content's curriculum codes |
| `supportLevel` | An integer from 0 to 5 |
| `attemptRef` | The server's attempt id (`[A-Za-z0-9_-]`, at most 64 characters) |
| `occurredAt` | UTC, whole seconds, ending in `Z` |

There is no child id (the attempt is already child-scoped), no answer and no free text. The
builder refuses anything else.

### Delivery from the play orchestrator

One call per server grading path, in slots agreed with LAI-10 (owner of `game_sessions`):

| Path | Slot | `attemptRef` |
|---|---|---|
| `play.solve_puzzle` | `report_puzzle_attempt`, after `record_puzzle_evidence` | `puzzle-<PuzzleAttempt id>` |
| `play.submit_chest_answer` | `report_chest_attempt`, after `record_attempt_evidence` | `chest-<ChallengeAttempt id>` |
| `services.submit_answer` | `report_step_action`, after `record_step_evidence` | `step-<AdventureAction id>` |

- **Same as the evidence:** each record is built from the persisted row and carries what the
  evidence got.
  - The skill codes are the codes the evidence wrote:
    - for a puzzle, the evidence row's own code and support level, read back from the row;
    - for a chest, the challenge's skill;
    - for a step, the objectives that are catalog codes (none for `not_applicable`).
  - The support level is the grader's own value.
  - Practice (REPLAY) chests emit a record, as they record evidence.
- **Exactly once:** the replay paths (solved puzzle, answered chest, repeated `request_id`)
  return before the slot. Delivery runs after commit, so a rolled-back attempt emits nothing, and
  it drops an `attemptRef` it has already delivered. Consumers dedupe on `attemptRef`.
- **Never in the way:** the flag is checked first. The build runs in a savepoint, so even a
  failed database query in it rolls back only itself, never the answer (LAI-10 review R1). A build or consumer failure is logged as a
  code (`eml.outcome.build_failed`, `eml.outcome.consumer_failed`), with no child id or answer,
  and never reaches gameplay. With the flag off, responses and rows are unchanged (tested per
  path).
- **Consumers:** ALE subscribes itself (`subscribe`, in its `AppConfig.ready`) and reads the
  record read-only. A step kind the library does not register (a narrative step) emits nothing.

## `FakeRegistry` (contract v0 section 6)

`apps.regions.mechanics_testing.FakeRegistry` is the real `Registry` class, without the flag or
the module's global instance, preloaded with the same initial library. So it cannot drift from the
real port, and `tests/contracts/eml-v0.json` runs against both.

Two test-only extras:
- `script(mechanic_id, outcome)` fixes the verdict for a mechanic, refusing an outcome that the
  mechanic never reports;
- `calls` records `(mechanic_id, outcome)` for each check, with no answer.

## Not built yet

- **Not yet in the library:**
  - the other directive mechanics (number recognition, shapes, colours, patterns, memory,
    letters, phonics, spelling, vocabulary, comprehension, spatial reasoning);
  Each needs a grader that exists, or an owner-approved new one.
- **Not wired yet:** the `secretFields` enforcement in client views.
- **Earlier EML drafts:** #340 (EML-01), #337 (EML-07), #343 (EML-03) and #344 (EML-04) stay
  open. This registry supersedes none of them.
