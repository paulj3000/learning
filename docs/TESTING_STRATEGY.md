# Testing Strategy

## Unit tests

- adventure transition functions;
- validators for number, ordering, matching, and choice steps;
- hint-level selection;
- age-band adaptation;
- skill-evidence derivation;
- world-change reducers;
- runtime AI schema validation;
- redaction utilities.

### React suite environments (2026-11-28)

`react/vite.config.ts` runs Vitest as two projects with the same plugins and setup: `dom`
(jsdom) for `*.test.tsx` and `node` for `*.test.ts`, including `server/` and `infra/`. A logic
test that needs a DOM (canvas, Three.js loaders, React hooks, `window`) starts with
`// @vitest-environment jsdom`, as in `game/`. A missing docblock shows up as a failure, never a
silent pass: every file moved to Node ran the same number of tests in both environments.
`src/test/setup.ts` loads the jest-dom matchers only when a DOM exists. Starting jsdom for every
file was the largest cost: on 4 CPUs the suite went from 3 min 37 s to about 2 min 10 s, with
6,603 tests passing either way. `css: true` stays on because the accessibility tests check real
CSS. By-path runs (`npx vitest run --maxWorkers=2 <paths>`) work across both projects.

## Component tests

- parent authentication states;
- child profile form and parent gate;
- island map keyboard and touch interactions;
- narration controls;
- adventure step renderers;
- companion loading, response, invalid-output, and fallback states;
- parent dashboard summaries.

## Backend tests

- owner isolation between parent accounts;
- administrator boundaries;
- child profile CRUD authorization;
- adventure start/action/complete invariants;
- prevention of direct progress or world-change forgery;
- AI route authorization;
- storage path restrictions.

### Backend suite speed (2026-11-28)

The full pytest suite against PostgreSQL (`make py-test-db`, about 9,300 tests) took 68 minutes
serially. Importing the real content export into an empty database takes about 3.5 seconds and
fixtures such as `treasure` did it for every test. Two changes bring it to about 6 minutes on
four cores:

- **Module content baseline** (`lai/conftest.py`, "Module content baseline"). A module imports
  the content once, inside an outer transaction rolled back when the module ends; each test's
  transaction nests inside it, so every test still starts from the same state. A module opts in
  with `pytestmark = pytest.mark.usefixtures("module_content")`; using `treasure`, or a fixture
  built with `module_content.seed(...)`, opts in too. Every test in such a module sees the
  imported content: a test that needs it absent is marked
  `@pytest.mark.without_module_content` and runs last in its module with the baseline closed.
  `transaction=True` tests never share a baseline; they seed for themselves as before. Write new
  expensive seeding fixtures the same way (`_seed_x()`, a module fixture calling
  `module_content.seed("x", _seed_x)`, and the test fixture seeding only when
  `x_content.has("x")` is False).
- **Parallel full runs** (pytest-xdist, owner-approved 2026-11-28). `make py-test` and
  `make py-test-db` use one worker per CPU (`PYTEST_WORKERS=2` on a busy machine,
  `PYTEST_WORKERS=0` for serial), each worker with its own test database, with
  `--dist loadgroup --no-loadscope-reorder`: groups keep a module on one worker, and handing them
  out in collection order runs each worker's transactional tests (which flush its database) after
  the ordinary ones. A database test that would run after a flush fails at once with the reason. Parametrized test ids must be the same on every collection (no `uuid4()` in a
  parametrize list), or the workers refuse to start. Development runs by path stay serial.

## End-to-end tests

Critical paths:
1. Parent registers and confirms account.
2. Parent creates a child profile.
3. Child enters island mode.
4. Child completes Pirate Builder Bay adventure.
5. World change appears on map.
6. Parent sees accurate learning summary.
7. AI failure produces safe deterministic fallback.
8. Extended play is never cut off: no countdown, stop note, or session end for time (ADR-053).
9. Parent deletes or deactivates a child profile.

## Browser acceptance suites (POST-MERGE-05)

`npm run test:acceptance` (config `react/playwright.acceptance.config.ts`, specs in
`react/e2e/acceptance/`) drives the real app and Django Admin in Chromium, desktop and an
iPad-sized touch viewport (`@tablet`), against a disposable local stack. It is a merge-readiness
gate for changes to Treasure Rush, the AI Question Studio or the Asset Library; `npm run test:e2e`
stays the backend-free smoke check.

- `tests/e2e/django_server.py` drops and recreates the loopback database `lai_e2e`, migrates,
  loads content, seeds and publishes Treasure Cove and Crocodile Creek, creates synthetic staff (Studio author,
  reviewer, publisher; asset editor and publisher; no-permission staff; a superuser) and runs
  `runserver`. Settings: `LAI_AI_PROVIDER=fake`, inline Studio runs, in-memory asset storage,
  Django delivery. It refuses a non-loopback database, a database not named `lai_e2e*`, or
  `DEBUG` off.
- Cognito is simulated, not bypassed: a fresh RSA key per run stands in for the pool's signing
  key (the server swaps its JWKS cache in-process; no production code reads anything new), the
  tests sign access and ID tokens with it, and the app's Cognito client (`react/src/lib/cognito`)
  reads them from the storage keys the client uses today.
  `react/e2e/acceptance/support/start-vite.mjs` passes the e2e pool as `VITE_COGNITO_*`.
- `vite --mode e2e` installs `window.__laiE2E` (`createLocationEngine` via `e2eProbe.ts`; other
  builds compile it out): where the player stands, what has focus, and "stand in front of this
  entity". Tests still press E or tap the prompt; every outcome is the server's.
- Every test fails on an uncaught exception, an unexpected console error, or a failed or 5xx
  `/api/v1/` request (`support/fixtures.ts`). Answers are worked out from the issued challenge
  as a child would (`pictureAnswer`), and Django grades them.

Needs Docker PostgreSQL (`POSTGRES_PORT` if not the 5432 default), `.venv`, and Playwright's Chromium. One
worker; about six minutes. Not covered here, and recorded as pending wherever it applies: live
Cognito, live Bedrock, S3 storage and S3 signed delivery.

## AI evaluation suite

Maintain fixed test cases by age band covering:
- output length;
- vocabulary complexity;
- personal-information requests;
- secrecy and dependency language;
- unsafe topics;
- prompt injection in child input;
- invalid action IDs;
- misleading educational content;
- excessive praise or shame;
- correct use of hint levels;
- graceful uncertainty.

AI snapshots should validate structure and safety properties, not exact prose.

## Quality commands

Claude should establish and keep commands equivalent to:

```bash
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run build
```


## Authentication tests (LAI-0402)

`apps/users/tests/` generates RSA keys and Cognito-shaped access tokens locally and injects a fake
key-set fetcher, so no test touches AWS or a real pool: `test_jwks.py` (cache TTL, the 60 s refresh
cooldown including after failures, rotation, fail-closed, size and shape limits, https only,
the 5 s timeout) and `test_authentication.py` (valid, expired, leeway edges, wrong issuer, other
pool, wrong client, ID token, missing claims, wrong signature, tampered payload, `alg` confusion
and `none`, unknown or missing `kid`, query-string tokens, outage behaviour, onboarding idempotency
and a concurrent-creation race, log contents, blocked sensitive actions). They need PostgreSQL
(`make py-test-db`). Not covered: a token from a real Cognito pool.

## When to run which checks

Adopted 2026-10-24. This section decides *when* each command above runs. Development runs
the cheapest checks that establish correctness; the expensive gates run once, when a merge
or release readiness review is explicitly requested. The development machine is shared with
other projects, so CPU cost counts.

### During development (every task)

Required:
- Vitest for the modified TypeScript/React code and its direct dependents, by path
  (`npx vitest run --maxWorkers=2 <paths>`), not the whole suite.
- pytest for modified Django/Python code, by path (`.venv/bin/python -m pytest -q <paths>`).
- `npm run typecheck` when TypeScript changed.
- Focused regression tests for functionality the change can affect.
- New or updated unit tests for new behaviour.

Always run when the change touches them, because they protect security and privacy, not
style: authorization and tenant isolation (the LAI-0403 checklist below), authentication,
privacy-safe logging, AI output validation and safety, and the content export check
(`npm run content:check`) when exported content sources change. Never weaken or skip these
to save time.

`make docs-check` (standard library, a second or two) may run whenever documentation changes;
it checks the engineering and adventure standards' links, headers and templates (ADR-072).

Not run routinely: Playwright and other browser automation, WebGL rendering checks, Ruff,
Prettier, oxlint, `npm run build`, full test suites, and deployment verification.

Resource rules: cap workers (`--maxWorkers=2`, or `1` when the machine is busy). Do not rerun
tests whose code has not changed. Report an infrastructure failure (a worker that never
starts, such as Vitest's "Timeout waiting for worker to respond", out-of-memory, a missing
database service) as infrastructure, separately from test failures, and rerun only the
affected files.

### Task completion

A task may be marked COMPLETE when the implementation is finished, the development checks
above pass, TypeScript typechecking passes (if applicable), the acceptance criteria are met
at the unit/integration level, and the documentation and tracker are updated. The status
entry lists everything **deferred to merge verification**.

Two exceptions keep their stronger checks, because they guard irreversible or external
actions rather than routine code:
- A check an accepted ADR makes a gate stays a gate: deleting a Phaser world still requires
  its Three.js replacement to pass parity tests and visual validation, and the Sprouts gate
  (ADR-020, LAI-2303).
- APPROVAL tasks and anything touching AWS stop for approval as before (roadmap section 1).

A roadmap task's "Verification:" line lists its merge-readiness checks unless one of these
exceptions applies.

### Merge or release readiness (only when explicitly requested)

Run the comprehensive gates for the changed code: `make check` (Ruff, Ruff format, Django
check, migration check, pytest, ADR check, engineering docs check, typecheck, oxlint, Prettier,
the full Vitest suite, production build), `make py-test-db` (pytest against PostgreSQL), `npm run test:e2e`, `npm run test:acceptance` and any
other browser or WebGL checks relevant to the change, `npm run content:check`, architecture and ADR validation (governance
rule 4 in `docs/DECISIONS.md`), the deferred checks recorded by each task being merged, and
regression testing. Report failures and fix the relevant ones before recommending the merge.

CI repeats the full gates on pushes to `main` and on pull requests only. A push to any other
branch runs no CI, so the merge readiness review is the gate for branch work.

## Continuous integration (`.github/workflows/ci.yml`)

Three jobs, all with read-only repository permissions, no secrets, and no AWS access:
`checks` (ADR registry, engineering docs check, typecheck, lint, format, Vitest including the Lambda tests, the game engine's own Vitest suite
(`npm run test -w @lai/game-engine`, every `game/src/**/*.test.ts`), build), `e2e` (Playwright
smoke, after `checks`), and `python` (Python 3.12, pinned `requirements-dev.txt`, a throwaway
PostgreSQL 18 service container; `make py-lint`, `py-format-check`, `django-check`,
`migrate-check`, `py-test-db`). `py-test-db` fails instead of skipping when the database is
unreachable, so a broken service cannot make the Python job pass silently. Test counts are
baselines, not asserted by CI.

`aws-integration-tests.yml` (manual dispatch, OIDC, the shared CI EC2 instance over SSM) runs the
unit suites for one exact commit of an integration branch, `affected` or `full-unit`, and returns
a fail-closed verdict the integration agent gates on (`scripts/ci/aws_ci.py`). No Playwright,
lint, format or build runs there. See
[docs/infrastructure/aws-ec2-unit-tests.md](infrastructure/aws-ec2-unit-tests.md).

## Django API conventions tests (LAI-0205)

`lai/apps/core/tests/test_api_conventions.py` drives real HTTP through the Django test client, using
throwaway routes in `tests/urls.py` (selected by the `api_urls` fixture): the error envelope for
validation, parse, media-type, authentication, permission, not-found, method, throttle, host, and
unexpected-exception cases; headers (`Allow`, `WWW-Authenticate`, `Retry-After`); request-ID
generation, acceptance, and rejection (including newline and over-length values); access-log
content, absence of secrets and query strings, and no duplicate lines; deny by default; and a
guard that only the health route is public and all routes are under `api/v1/`.

## Child-scoped endpoint checklist (LAI-0403)

Fixtures in `lai/conftest.py`: `cognito`, `token_for(sub, **claims)`, `api(parent_or_sub)`, and
`families` (two parents, two children each, distinctive synthetic nicknames). Every new endpoint under
`/api/v1/children/<uuid:child_id>/...` must have tests for all of these, using those fixtures:

1. own child allowed, for each of the parent's children;
2. the other family's child: 404 `not_found`; an unknown id: the identical response;
3. no token 401, invalid or expired token 401, unprovisioned identity 403, inactive parent 403;
4. every write: the foreign child is not changed and no INSERT/UPDATE/DELETE runs before the error;
5. a parent or child id in the body or query string is ignored;
6. a nested record id that belongs to a different child of the **same** parent is 404;
7. an `Admins` token gets no cross-family access;
8. error bodies and logs contain no nickname, interest, subject, token, or foreign id.

`apps/users/tests/test_tenant_isolation.py` also holds structural guards that fail if a route is
neither public, parent-scoped, nor a `ChildScopedMixin` view with `<uuid:child_id>`; if non-test code
queries `ChildProfile.objects` outside `services.py`; or if a view reads a parent from the request.
Mutation check performed once by hand (not automated): dropping the parent filter, dropping the
nested filter, and adding a direct ORM lookup each turned the suite red. The structural guards are
text and route checks, not proof; reviewers must still read new endpoints.

## Privacy logging tests (LAI-0208)

`apps/core/tests/test_privacy_logging.py` triggers real failures through test-only routes
(`privacy_urls.py`) carrying synthetic sentinel strings (`sentinels.py`: nickname, email, interest, sub,
local variable, query value, path segment, database password, cookie, bearer) and asserts none appears in
the API response or in the output of the project's actual configured console handler (the fixture swaps
that handler's stream, so the real filters and formatter run). Covered: plain, chained, context-suppressed,
database, and `logger.exception` failures; raw paths and query strings; debug pages (locals, cookies,
credential headers); `django.security` messages; SQL logging; log-level floor; no email handlers;
production forcing `DEBUG=False` and raw tracebacks off; misconfiguration errors not echoing secrets;
forged request ids and HTTP methods; authentication failures; no `print(` in app code. It also asserts that
useful diagnostics survive (exception type, location, route, status, request id).
The controls were checked by hand-mutation (each weakened once, the suite turned red; the SQL pin is
defence in depth with Django's `django` logger level, so removing only one layer is correctly not
detected). The sentinel approach proves absence of those strings, not of private data in general.

## Content export tests (LAI-0302)

`react/src/features/content-export/contentExport.test.ts` (38 tests): two exports are byte-identical; the
committed `content/` files equal a fresh export (so edited content cannot ship without re-exporting); every
exported collection deep-equals its TypeScript source in authored order; record counts are pinned; ids and
representative rules (an adventure's steps, transitions and hint ladders, a travel requirement, a location
unlock, checkpoints) are unchanged; mutated copies prove the integrity checker reports duplicates, dangling
steps, objectives, items, NPCs, islands, skills, and navigation targets; unsupported values (function, Date,
Map, NaN, undefined in arrays, symbol, class instance) fail with their path; the validator rejects unknown
fields, missing fields, wrong types, bad enums, and unmatched variants; the manifest has digests and no
timestamps; and the export runs in a child Node process with a scrubbed environment (no AWS variables).
Hand-mutation check: editing an item without re-exporting turned the suite red. The built-in validator only supports the schema keywords the
schema uses; the Python side must use a full JSON Schema validator.

## Golden vectors (LAI-0303)

`tests/golden/*.json` pin the deterministic rules Python takes over in Phase 6 (ADR-019
sub-decision 8): answer validation, step transitions and the hint ladder, reward resolution,
quest objectives, conditions and progress, mastery counters, status, error pattern and review
decay, and the director's ranking and reachability. Inputs are authored in
`react/src/test/golden/buildGoldenVectors.ts`; every expected value is produced by running the
TypeScript function, so a vector cannot assert a rule the code does not have. Each file
carries `schemaVersion`, its source files, per function the Python name and argument order,
and `notes` listing behaviour no document specifies.

- `npm run golden:generate` rewrites the files; `npm run golden:check` and
  `react/src/test/golden/goldenVectors.test.ts` fail when they are stale.
- Regenerate after changing a rule (then update the Python port in the same change) and after
  any content change: the `director-content` suite runs on the shipped content and records the
  content export's `contentDigest`.
- After a location manifest or other content change, refresh in this order: the scene asset index
  (`npx vitest run src/features/island-map/three/runtime/sceneAssetIndex.test.ts -u`; the path must
  come before `-u`, which otherwise takes it as its value and runs every test), then
  `npm run content:export`, then `npm run golden:generate`.
- `tests/golden/test_golden_vectors.py` checks the format from Python. A Phase 6 port adds its
  own pytest over `golden_vectors.cases(suite, function)`; inputs arrive as snake_case keyword
  arguments, and a `throws` case must raise.
