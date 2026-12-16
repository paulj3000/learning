# NGE-00 EML (LAI-11): mechanic registry, contract `eml.v0`

Status: **Implementation complete for this slice.** Not reviewed, integrated or owner-accepted.
Status levels are kept separate (NGE-00).
- Coordination: NGE-00 (https://trello.com/c/NPrs5uVP).
- Epic: LAI-EML (https://trello.com/c/jDa4MPEm, GitHub #332).

**Setup**
- Baseline: `main` `f0b9f4a5`.
- Branch: `feature/educational-mechanics-library`.
- Worktree: `lai-11-eml`.
- Database: `lai_lai11_nge` (these tests use no database).
- Flag: `LAI_EML_ENABLED`, off by default. It is read with `getattr`, so the shared settings
  file is not changed before contract v0.

## What changed

- `lai/apps/regions/mechanics.py` (new): the registry, the registration interface, the standard
  definition (all 15 fields of directive section 7) and server-side `check_answer` through the
  existing graders. Initial set: counting, matching, ordering (adventure step kinds), plus
  ORDER_SEQUENCE and SORT_ITEMS (puzzle kinds).
- `lai/apps/regions/tests/test_mechanics_library.py` (new).
- `docs/eml/mechanic-library.md` (new).

No existing file is changed: no grader, model, migration, API, engine or content.

## Self-audit (Step 1, at `f0b9f4a5`)

- **Real:**
  - ADR-082 is Accepted (OD-31).
  - The EML-02 descriptor is merged (#342).
  - 10 `PuzzleRules` kinds have server graders.
  - The EML-19 and EML-13 audits are merged (#339, #338).
- **Approved but unfinished** (Phase 1 approved by the owner on 2026-12-08; paused on 12-11 by
  ENG-V1-00):
  - #343 (EML-03, configSchema);
  - #344 (EML-04, idempotency).
  - #340 and #337 are docs drafts. All four stay open.
- **Duplicated:** three server graders.
  - `PuzzleRules`;
  - `adventures.engine.validate_step_answer`;
  - `education.challenges.grade_answer`.
  The registry describes them instead of adding a fourth.
- **Missing:**
  - outcome events (they wait for contract v0 and ADR-083);
  - secretFields enforcement;
  - asset slots;
  - a client registry;
  - most of the directive's mechanic list.

## Tests (local, by path)

| Run | Result |
|---|---|
| `apps/regions/tests/test_mechanics_library.py` | 72 passed |
| `test_mechanic_descriptors.py`, `test_interactive_puzzle_kinds.py`, `tests/golden/test_adventure_engine_python.py` | 212 passed |
| ruff check and ruff format | clean |

The library tests include parity with every `validateStepAnswer` golden vector for the three step
kinds.

Mutants (each reverted):

| Mutant | Result |
|---|---|
| M1: the `PANEL` rule dropped | 5 fail |
| M2: the step answer shape check dropped | 2 fail |
| M3: a puzzle answer is always correct | 1 fails |
| M4: the flag ignored | 4 fail |
| M5: every route marked optional, `PANEL` included | 5 fail |

**Deferred to CI or merge readiness:** full suites, lint over the whole repository, the build.

## Open

- **Waiting for contract v0 (LAI-14):** the outcome event shape, and the flag's entry in settings.
- **Jumping:** done, following the owner's ruling of 2026-12-16 (PR #529). Jump routes are
  declared optional, with `PANEL` as the non-jump equivalent.
- **Next slices:**
  - the chest challenge family;
  - number recognition and addition (the chest graders exist);
  - more `PuzzleRules` kinds.

## Revision 2: contract v0 (LAI-14, draft #532, head `535bd848`)

The module now follows contract v0 section 5.3:
- **Functions:** `registry()`, `definition(id)`, `register(definition, grader)` and
  `check_answer`.
- **Definition:** `MechanicDefinition` holds the §7 fields under the contract's names.
- **Outcome record:** `outcome_record` builds the `lai.mechanic-outcome` v0 server record. No
  production code calls it yet.
- **Graders:** all three are wrapped, now including `education.challenges.grade_answer` (COUNT,
  ADD, SUBTRACT). Ordering uses the skill code `sequencing`, which is what shipped content
  records.
- **Fake:** `mechanics_testing.FakeRegistry`, checked with the real registry against
  `tests/contracts/eml-v0.json`.
- **Docs fixed** (LAI-14's notes):
  - `EML-19-engine-audit.md`: ten graded kinds, not nine;
  - `mechanic-descriptor.md`: names the quest plan validator as a second reader.
- **Not changed:** `puzzles.describe` and its `descriptorVersion` (1.0.0). The definition is a
  separate object built from it, so the EML-02 descriptor needs no bump. If contract v0 wants the
  §7 fields inside `describe()`, that is a minor bump to 1.1.0 in a later commit.

### Tests (local, by path)

| Run | Result |
|---|---|
| `test_mechanics_library.py` and `test_mechanics_contract.py` | 145 passed |
| `test_mechanic_descriptors.py`, `test_interactive_puzzle_kinds.py`, `test_puzzle_kinds.py`, `apps/education/tests/test_challenges.py`, `tests/golden/test_adventure_engine_python.py` | 324 passed |
| ruff check and ruff format; Prettier on the docs and the vector file | clean |

Mutants (each reverted):

| Mutant | Result |
|---|---|
| M1: the `PANEL` rule dropped | 1 fails |
| M2: the step answer shape check dropped | 3 fail |
| M3: a puzzle answer is always correct | 4 fail |
| M4: the flag ignored | 3 fail |
| M5: the chest grader bypassed (answer compared directly) | 8 fail |
| M6: the non-jump equivalent check dropped | 3 fail |
| M7: the support-level ceiling dropped | 1 fails |
| M8: `occurredAt` not normalised to UTC | 1 fails |
| M9: the fake drifts (drops a mechanic) | 8 fail |

## Revision 3: every graded kind registered; skill codes pinned (#532 at `e641d1af`)

- **All 19 kinds are registered:** all 10 `PuzzleRules` kinds; the step kinds `number-input`,
  `choice`, `ordering`, `matching`, `short-response` and `creative-choice`; and the chest kinds
  COUNT, ADD and SUBTRACT. There is still no new grader.
- **Skill codes:**
  - they are catalog `LearningObjective` codes, pinned by a test;
  - they may be empty only for kinds with no skill evidence (`puzzles.EVIDENCE_KINDS`), and
    `register` refuses an empty list for any other kind.
- **Jumping:** `PLACE_PLATFORMS` has no jump commit in the code, so none is declared.
  `CHOOSE_ANSWER` and `ORDER_SEQUENCE` carry the jump routes, each with `PANEL` as its non-jump
  equivalent.
- **Draft ADR:** appended to `docs/DECISIONS.md` as a placeholder, Proposed (now ADR-088, revision 5). #532 adds its registry
  row as its reserved number (on `main` through #534). It records that registering the step and challenge kinds amends ADR-082
  decision 7 in name and interface only, which is for the owner to accept.
- **Vectors:** `tests/contracts/eml-v0.json` covers all 19 mechanics.

### Tests (local, by path)

| Run | Result |
|---|---|
| `test_mechanics_library.py` and `test_mechanics_contract.py` | 206 passed |
| `test_mechanic_descriptors`, `test_interactive_puzzle_kinds`, `test_puzzle_kinds`, `test_puzzles`, `education/tests/test_challenges`, `tests/golden/test_adventure_engine_python` | 354 passed |
| ruff, Prettier, and `scripts/check-adrs.ts` | clean or passed |

Mutants (each reverted):

| Mutant | Result |
|---|---|
| Empty codes allowed for evidence kinds | 1 fails |
| Every puzzle kind treated as recording evidence | The import fails, so collection errors |
| A puzzle answer is always correct | 16 fail |
| The non-jump equivalent check dropped | 3 fail |
| The chest grader bypassed | 8 fail |

## Revision 4: `challenge:MULTIPLY` and the directive coverage map

The owner decided N1 (accepted), N4 (approved) and N6 (approved for Phase 3, moved by LAI-14) on
2026-12-16. N10 was still open at this revision; see revision 6.
- `challenge:MULTIPLY` is registered, making 20 mechanics. Question Studio revisions already serve
  it, graded by the same `grade_answer`, so there is no new grader. Its bands follow the
  revision's grade.
- `docs/eml/mechanic-library.md` maps the directive's 17 mechanics and 10 gameplay integrations to
  the registered mechanics. Gaps that need an owner-approved new grader:
  - memory;
  - spelling;
  - colour recognition, which has no objective code;
  - letter recognition, which is partial;
  - obstacle courses, which are not graded.
- The draft ADR status records N1, N4 and the pending N10.
- The 9 step and chest entries (10 with MULTIPLY) stay flag-only until N10. Nothing outside the
  registry imports the library.

Tests (local, by path): `test_mechanics_library.py` and `test_mechanics_contract.py`, 215
passed.

## Revision 5: `main` merged; the ADR is numbered ADR-088

- `origin/main` at `6282817f` (#534, which reserves ADR-086 to ADR-090) is merged in. The merge was
  clean.
- The draft ADR is now `ADR-088`. Its heading matches the registry title, and the registry row is
  Proposed and names this branch and PR #530.
- #531 (ADR-086) adds its own section; whichever PR merges second keeps both, in number order.

## Revision 6: owner decision N10 approved (2026-12-16)

- **The decision:** the owner approved N10, as relayed by the manager. The EML registry may register
  the existing step grader and chest grader. This amends ADR-082 decision 7 through ADR-088.
- **What changed:** the ADR-088 status, its Consequences and its registry row record this. The
  graders are unchanged, and the rest of ADR-088 stays Proposed.
- **The restriction is lifted:** the 10 step and chest entries are no longer held until N10. Like
  every EML entry, they sit behind `LAI_EML_ENABLED`, off by default.
- **No code change:** no grader, content or route changed. The registry code never had an N10-only
  gate, so only documentation changed.
