# Mechanic descriptor contract (EML-02)

- **Status:** Proposed, LAI 01. Implements the descriptor part of the registry ADR, registered as
  Proposed in PR #341. Owner decisions D1 and D2 (2026-12-08). Not owner-accepted.
- **Code:** `lai/apps/regions/puzzles.py`: `PuzzleRules`, `RULES`, `describe(kind)` and
  `describe_all()`.
- **Tests:** `lai/apps/regions/tests/test_mechanic_descriptors.py`, plus the entity map tests in
  `test_interactive_puzzle_kinds.py`.

A mechanic kind is a `PuzzleKind` value. Its descriptor is declared beside its validator and
grader in `RULES`. It describes what the code already does. Grading, evidence, rewards and the
bootstrap never read it. Today the only code that reads it is the authoring entity check (below).

## Shape of `describe(kind)`

JSON-safe data. It never carries a grader, an answer or authored content.

| Field | Type | Meaning |
|---|---|---|
| `kind` | string | The `PuzzleKind` value, never renamed |
| `configSchemaVersion` | integer | Version of the band parameter shape the kind reads; 1 for every kind today |
| `submissionKeys` | string[] | The closed key set of a submission. The grader refuses any other key, and the grader and the descriptor share one constant |
| `skill` | `required` / `optional` / `none` | Whether band parameters must, may or never name a `skill` |
| `evidence` | `skill` / `accomplishment` | Whether a graded submission can record `SkillEvidence` |
| `variants` | boolean | Whether band parameters carry replay `variants` (1 to 8) |
| `presentations` | string[] | Allowed `presentation` values (quiz-style kinds) |
| `commitMethods` | string[] | `PANEL` (the equal-credit route, every kind), plus the gameplay commits the client supports (`LAND`, `BOUNCE`, `BUMP` for the choice kinds). Analytics only, as for `commitMethod` (ADR-076) |
| `engineCapabilities` | string[] | Engine capabilities a gameplay commit needs (`gameplay.targets`) |
| `entitySlots` | `{key, shape: list \| map}[]` | Band keys that bind objects to the puzzle's own placements |
| `assetSlots` | string[] | Empty until the asset slot vocabulary exists (#300) |
| `secretFields` | string[] | Band config paths the bootstrap must withhold. Empty for every kind today, and must be enforced before generated puzzles (owner D5) |
| `ageBands` | string[] | Bands the kind accepts parameters for |

Learning objectives are not on the kind. They belong to a configured puzzle (NAV-ENGINE-02).

## Derived sets

`SKILL_KINDS`, `OPTIONAL_SKILL_KINDS`, `EVIDENCE_KINDS` and `PRESENTATIONS` are now derived from
the descriptors. The tests pin them to the exact sets the module listed before, so evidence and
practice behaviour do not change. `game_sessions.play.PRACTICE_KINDS` still reads `SKILL_KINDS`.

## Body: optional `configSchemaVersion`

A puzzle revision body may carry `configSchemaVersion`. When it is absent, it is read as 1, so
every stored body, pinned revision and content id stays valid. Any value other than the kind's
version is refused when a revision is validated:
`$.configSchemaVersion: must be 1 (the version KIND reads)`.

## Authoring check: SORT and SHARE entity maps

`authoring_kinds._apply_puzzle` checks each kind's declared `entitySlots` against the puzzle's
seed `entity_ids`. This adds `binEntities` (SORT_ITEMS) and `containerEntities` (SHARE_ITEMS),
which were format-checked only (EML-01, section 2.2).
- No shipped puzzle uses these kinds; they exist only in the unseeded #112 drafts.
- Every shipped body still validates: the realm seed and content suites pass.
