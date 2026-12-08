# Mechanic descriptor contract (EML-02)

- **Status:** Proposed, LAI 01. Implements the descriptor part of ADR-082 (Proposed). Owner
  decisions D1 and D2 (2026-12-08). Not owner-accepted.
- **Code:** `lai/apps/regions/puzzles.py`: `PuzzleRules`, `RULES`, `describe(kind)` and
  `describe_all()`.
- **Tests:** `lai/apps/regions/tests/test_mechanic_descriptors.py`, plus the entity map tests in
  `test_interactive_puzzle_kinds.py`.

A mechanic kind is a `PuzzleKind` value. Its descriptor is declared beside its validator and
grader in `RULES`. It describes what the code already does. Grading, evidence, rewards and the
bootstrap never read it. Today the only code that reads it is the authoring entity check (below).

## Shape of `describe(kind)`

JSON-safe data. It never carries a grader, an answer or authored content. Field names follow
EML-19 section 6.1 (LAI 04), as reviewed by LAI-17 on #342.

| Field | Type | Meaning |
|---|---|---|
| `kind` | string | The `PuzzleKind` value, never renamed |
| `descriptorVersion` | semver string | Version of this descriptor format, `1.0.0`. A new optional field is a minor bump; a renamed or removed field is a major one |
| `configSchemaVersion` | integer | Version of the band parameter shape the kind reads; 1 for every kind today |
| `submissionSchema` | object | The closed submission shape, in the `apps.core.content_schema` subset (`additionalProperties: false`). The grader refuses any key outside its `properties`, and both read one constant per kind. It states shape only; the grader still decides validity against the band parameters |
| `grading` | `"server"` | Correctness is decided by the server grader only |
| `skillRule` | `required` / `optional` / `none` | Whether band parameters must, may or never name a `skill` |
| `evidence` | `skill` / `accomplishment` | Whether a graded submission can record `SkillEvidence` |
| `variants` | boolean | Whether band parameters carry replay `variants` (1 to 8) |
| `presentations` | string[] | Allowed `presentation` values (quiz-style kinds) |
| `commitMethods` | string[] | `PANEL`, the equal-credit button route every kind must have (ADR-076), plus the gameplay commits the client supports (`LAND`, `BOUNCE`, `BUMP` for the choice kinds). Analytics only, as for `commitMethod` |
| `engineCapabilities` | string[] | Engine capabilities a gameplay commit needs: `gameplay.targets`, tied by a test to `TARGET_COMMITS_CAPABILITY_ID` in `game/src/components/targetCommits.ts` |
| `entitySlots` | `{key, shape: list \| map}[]` | Band keys that bind objects to the puzzle's own placements, separate from asset slots |
| `assetSlots` | `{role: {count}}` | Asset role to the number of approved assets that fill it. Empty for every kind until the asset slot vocabulary exists (#300); constraints join `count` then, as a minor bump |
| `secretFields` | string[] | Band config paths the bootstrap must withhold. Empty for every kind today, and must be enforced before generated puzzles (owner D5) |
| `ageBands` | string[] | Bands the kind accepts parameters for |

On the panel route (LAI-17 N5): COLLECT_OBJECT has the discovery panel's pick-up button
(`DiscoveryPanel`), and RETURN_TO_NPC has the return action button (`returnActionLabel`).
NAVIGATE_ROUTE, SORT_ITEMS and SHARE_ITEMS are graded on the server but have no client yet (#112).
For them `PANEL` is the route the contract requires of that client, not one that exists today.

Learning objectives are not on the kind. They belong to a configured puzzle (NAV-ENGINE-02).
The per-kind declarative `configSchema` (ADR-082 decision 4) is EML-03, which is stacked on this PR.

## Derived sets

`SKILL_KINDS`, `OPTIONAL_SKILL_KINDS`, `EVIDENCE_KINDS` and `PRESENTATIONS` are now derived from
the descriptors. The tests pin them to the exact sets the module listed before, so evidence and
practice behaviour do not change. `game_sessions.play.PRACTICE_KINDS` still reads `SKILL_KINDS`.

## Body: optional `configSchemaVersion`

A puzzle revision body may carry `configSchemaVersion`. When it is absent, it is read as 1, so
every stored body, pinned revision and content id stays valid. Any value other than the kind's
version, including `1.0` or `true`, is refused when a revision is validated:
`$.configSchemaVersion: must be 1 (the version KIND reads)`.

## Authoring check: SORT and SHARE entity maps

Authoring validation is now stricter for SORT_ITEMS and SHARE_ITEMS (LAI-17 N1).
`authoring_kinds._apply_puzzle` checks each kind's declared `entitySlots` against the puzzle's
seed `entity_ids`. This adds `binEntities` (SORT_ITEMS) and `containerEntities` (SHARE_ITEMS),
which were format-checked only (EML-01, section 2.2).
- No shipped puzzle uses these kinds; they exist only in the unseeded #112 drafts.
- Every shipped body still validates: the realm seed and content suites pass.

## Not built yet

A change of a kind's band shape will bump its `configSchemaVersion` and add a pure upgrade, so a
pinned older revision still grades. Today no kind has a second version and no upgrade exists.

## Config schema (EML-03, descriptor 1.1.0)

`describe(kind)["configSchema"]` (also `config_schema(kind)`) is ADR-082 decision 4, in the shape
agreed by LAI 01 and LAI 02 (EML-01 section 9.2, EML-07 section 7):

```json
{"kind": "SORT_ITEMS", "version": 1, "bands": {"SPROUT": {}, "PATHFINDER": {}, "EXPLORER": {}}}
```

- Each band's value is the schema of that band's `parameters` in the `apps.core.content_schema`
  subset. Every band reads the same shape today.
- It is a schema document, not a stored body: bodies keep `ageBands`, and no data moves.
- **What it states:** types, enums (presentation, subject, symbol), whole-number ranges, text
  lengths (prompt 200, explanation 240, label 60), required settings, and closed band and variant
  objects.
- **What stays in `band_problems`:**
  - list lengths and slug patterns, which the subset cannot express;
  - cross-field rules: solvability, an answer that must be an option, sums, and entity maps that
    must match entries.
- **A body must pass both.** `body_problems` runs the kind's `band_problems` first, so existing
  messages are unchanged. Only when a band passes them does it check the band against the schema,
  reporting at `$.ageBands.BAND...`.
- **Never stricter than the rules:** a schema must not refuse anything `band_problems` accepts.
  `test_mechanic_config_schemas.py` checks this against every band of every puzzle the five realm
  seeds create, and every #112 draft band.
- **Admin form:** `area-puzzle` still has `schema_definition=None`, so the form infers its schema
  from the body. Choosing `config_schema(kind)` in `kind_schema` (EML-07 G1) is a LAI 02 editor
  change and is not part of this PR.
