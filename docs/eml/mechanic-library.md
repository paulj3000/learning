# Educational Mechanics Library: registry and standard definition (NGE-00, LAI-11)

- **Status:** Proposed, LAI-11. Behind `LAI_EML_ENABLED`, which is off by default. Nothing in
  the product calls the library yet, so the release does not depend on it (directive section 16).
  Not owner-accepted.
- **Code:** `lai/apps/regions/mechanics.py`.
- **Tests:** `lai/apps/regions/tests/test_mechanics_library.py`.
- **Builds on:**
  - ADR-082 (Accepted, OD-31): the `PuzzleRules` registry is the library.
  - The EML-02 descriptor (`docs/eml/mechanic-descriptor.md`).
- **Directive:** NGE-00 section 7
  (`docs/engineering/NGE-00-owner-directive-2026-12-16.md`, on `claude/happy-hopper-nfj7c3`).

## What it is

One read-only registry over the graders that already exist. It adds no grader, model, content
or engine code. It has two families today:

| Family | Kinds come from | Grader |
|---|---|---|
| `puzzle` | `regions.puzzles.RULES` (`PuzzleKind`) | `puzzles.grade` |
| `step` | `adventures.engine` presentation kinds | `engine.validate_step_answer` |

A mechanic id is `<family>:<kind>`. The kind is never renamed, so content ids and pinned
revisions stay valid.

`education/challenges.grade_answer` (chest challenges, fed by the Question Studio) is a third
grader. It is not registered yet. Wrapping it is the next family, and it adds no new grader.

## The initial library (small on purpose)

These mechanics already ship:

| Mechanic | Skill family | Subject |
|---|---|---|
| `step:number-input` | counting | MATHEMATICS |
| `step:matching` | matching | LOGIC |
| `step:ordering` | ordering | LOGIC |
| `puzzle:ORDER_SEQUENCE` | ordering | LOGIC |
| `puzzle:SORT_ITEMS` | sorting | LOGIC |

## Registration interface

`mechanics.register(Mechanic(...))` adds a mechanic at import time. It refuses, with
`RegistrationError`:
- an unknown family;
- a duplicate id (a kind is registered once, never replaced);
- a puzzle kind with no `PuzzleRules` entry;
- a step kind the step engine does not grade;
- a mechanic without the `PANEL` commit (the accessible, equal-credit route, ADR-076);
- an unknown skill family, or none;
- an unknown subject, or an empty objective.

To add a mechanic, add its grader in its own module first (a `PuzzleRules` entry, for example),
then make one `register` call. No engine, movement, collision, NPC, scoring or asset-loading
code changes.

## Reading the library

Every entry point raises `MechanicsDisabled` while the flag is off:

| Entry point | Returns |
|---|---|
| `mechanic_ids()` | The sorted mechanic ids |
| `describe(id)` | The mechanic's descriptor (see below) |
| `describe_all(skill_family=None)` | Every descriptor, optionally for one skill family |
| `check_answer(id, config, submission)` | A `MechanicOutcome(mechanic_id, outcome)` |

`describe(id)` returns the family's own descriptor, plus `definition`. For a puzzle, the family
descriptor is the EML-02 one, unchanged.

`check_answer` grades on the server with the existing grader. `outcome` is one of `correct`,
`incorrect`, `partial` or `not_applicable`. A malformed answer raises `InvalidAnswer`: it is
refused, never graded as wrong.

The outcome carries no answer, config or child data. Every descriptor is JSON-safe and never
carries a grader, an answer or authored content. The step kinds name the fields that hold their
answer in `secretFields`, so a client view can withhold them.

## The standard definition (directive section 7)

`describe(id)["definition"]` has the fifteen fields, in the directive's order:

| Field | Source |
|---|---|
| `id` | The mechanic id |
| `version` | The mechanic's version (`1.0.0`) |
| `ageRanges` | The age bands it accepts |
| `subject` | A `puzzles.SUBJECTS` value |
| `objective` | Child-safe text |
| `requiredSkills` | Its skill families |
| `difficultyLevels` | The age bands, and what sets difficulty (band parameters, or one adventure per band) |
| `parameters` | `submissionSchema`, `entitySlots`, `variants`; `configSchema` is `null` until EML-03 (#343) |
| `requiredAssets` | `assetSlots` (empty until the asset slot vocabulary, #300) |
| `requiredInteractions` | Every route (`routes`), which ones are `required` (always `PANEL`), `jumpSupported` and `engineCapabilities`. A jump route is `optional` and names its `nonJumpEquivalent` |
| `completionConditions` | When it counts as complete |
| `scoringIntegration` | The existing path: `PuzzleAttempt`/`SkillEvidence`/`PUZZLE_SOLVED`, or `AdventureAction`/`ANSWER_CORRECT` |
| `hintSupport` | Band `hints`, or the step `hintPolicy` levels 0 to 5 |
| `accessibility` | The `PANEL` equal-credit route, no time limit, and motor skill never decides mastery |
| `outcomeReporting` | The outcomes and what an outcome carries; `event` is `null` (below) |

## Jumping (owner decision, 2026-12-16)

Jumping is a standard capability, not mandatory everywhere. The docs are in PR #529
(`jumping-standard.md`, `adventure-standard.md`); this branch does not edit them. The library
supports jump-based challenges and non-jump alternatives:
- The jump commits `LAND`, `BOUNCE` and `BUMP` (`mechanics.JUMP_COMMITS`) come only from the
  shared Game Engine controller (ADR-063): `game/src/components/targetCommits.ts`, capability
  `gameplay.targets`. The library has no physics or movement of its own.
- Each jump route is `optional` and declares `nonJumpEquivalent: "PANEL"`. `PANEL` is the one
  required route, with equal credit. So a selector can always choose a non-jump route, and
  movement difficulty never blocks an objective.

## Not built yet (and why)

- **Outcome events:** the event shape waits for the NGE shared contract v0 (LAI-14) and ADR-083,
  which is Proposed. Until then the library emits nothing.
- **Not yet in the library:**
  - the other directive mechanics (number recognition, shapes, colours, patterns, memory,
    letters, phonics, spelling, vocabulary, comprehension, spatial reasoning);
  - the chest challenge family;
  - the other `PuzzleRules` kinds.
  Each needs a grader that exists, or an owner-approved new one.
- **Earlier EML drafts:** #340 (EML-01), #337 (EML-07), #343 (EML-03) and #344 (EML-04) stay
  open. This registry supersedes none of them.
