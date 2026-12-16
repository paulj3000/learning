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
  - ADR-088 (reserved for LAI-11) extends ADR-082 (Accepted, OD-31): the `PuzzleRules` registry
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

## The initial library (mechanics that already ship)

| Mechanic | Directive mechanic | Subject | Skill codes | Jump routes |
|---|---|---|---|---|
| `step:number-input` | Counting | MATHEMATICS | `counting-sets` | None |
| `challenge:COUNT` | Counting | MATHEMATICS | `counting-sets` | None |
| `challenge:ADD` | Addition | MATHEMATICS | `addition-within-ten` | None |
| `challenge:SUBTRACT` | Subtraction | MATHEMATICS | `subtraction-within-ten` | None |
| `step:matching` | Matching | LOGIC | `classification` | None |
| `step:ordering` | Number sequencing | LOGIC | `sequencing` | None |
| `puzzle:ORDER_SEQUENCE` | Number sequencing | LOGIC | `sequencing` | LAND, BOUNCE, BUMP |
| `puzzle:SORT_ITEMS` | Classification and sorting | LOGIC | `classification` | None |

The skill codes are the curriculum codes that shipped content records as
`learning_objective_code`. A configured puzzle can name its own `skill`, and the outcome record
carries the configured content's codes.

## The v0 functions

| Function | Returns |
|---|---|
| `registry()` | Every `MechanicDefinition`, sorted by id |
| `definition(mechanic_id)` | One definition, or `UnknownMechanic` |
| `register(definition, grader)` | The registration interface (below) |
| `check_answer(mechanic_id, config, submission)` | `MechanicOutcome(mechanic_id, outcome)` |
| `outcome_record(outcome, …)` | The `lai.mechanic-outcome` v0 server record (below) |

**Rules:**
- **Flag:** `registry`, `definition` and `check_answer` raise `MechanicsDisabled` while the flag
  is off. Registration does not, because it happens at import time.
- **Checking answers:** `check_answer` grades on the server with the existing grader. `outcome` is
  one of `correct`, `incorrect`, `partial` or `not_applicable`, and only the outcomes the
  definition declares. A malformed answer or config raises `InvalidAnswer`: it is refused, never
  graded as wrong.
- **What leaves the registry:** an outcome carries no answer, config or child data. A definition is
  JSON-safe through `as_dict()`. It never holds a grader or an answer; it names the config paths
  that do (`configSchema.secretFields`), so a client view can withhold them.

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
builder refuses anything else. No production code calls it yet: wiring it into the play
orchestrator touches `game_sessions` and comes in a later slice, with LAI-10.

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
  - the other `PuzzleRules` kinds;
  - `challenge:MULTIPLY`, which is served only from Question Studio revisions.
  Each needs a grader that exists, or an owner-approved new one.
- **Not wired yet:**
  - the outcome record into the play orchestrator;
  - the `secretFields` enforcement in client views.
- **Earlier EML drafts:** #340 (EML-01), #337 (EML-07), #343 (EML-03) and #344 (EML-04) stay
  open. This registry supersedes none of them.
