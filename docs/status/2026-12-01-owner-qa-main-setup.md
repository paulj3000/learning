## LAI 05: Owner QA on `main`, setup and update (2026-12-01, `main` `d17b530f`)

Status: Instructions for the owner's QA baseline. Local development only: synthetic content and
test parent accounts, no real children, no deployed environment.

- **What `main` is today:** `d17b530f` (PR #161). The last CI run on `main` was green. The EC2
  workflow ran its tests only; nothing is deployed. Crocodile Creek on `main` is increments 1 and 2;
  the full creek is the integration candidate `integration/2026-12-01-crocodile-creek`, set up the
  same way (its acceptance package is
  `docs/status/2026-11-30-tr2-09-creek-acceptance-package.md` on that branch).
- **Keep QA apart from agent work:** use a checkout or worktree of your own that no agent uses,
  for example `git worktree add ../learning-qa origin/main --detach`. Never QA in an agent's
  worktree; agents switch branches there.
- **First setup** (once; the full guide is `docs/TREASURE_RUSH_LOCAL_DEV.md`):
  1. `cp .env.sample .env`, then set `COGNITO_REGION`, `COGNITO_USER_POOL_ID` and
     `COGNITO_ALLOWED_CLIENT_IDS` (the existing pool, a **test** parent account).
  2. `make py-install`, `npm ci`, `make up`, `make migrate`.
  3. Content, from `lai/` with `../.venv/bin/python manage.py`: `load_content`, then each
     `seed_*` and `publish_*` pair you want to test (`seed_treasure_rush` and
     `publish_treasure_rush`; `seed_crocodile_creek` and `publish_crocodile_creek`;
     `seed_north_pole`, `seed_firepeak` and their `publish_*`), `seed_npc_pip --publish` and the
     other `seed_npc_*` commands. Seeds are create-only and upgrade an older layout.
  4. Optional: `make createsuper` for Django Admin.
  5. Run `make runserver` and `make web` in two terminals; open http://localhost:5183.
- **Updating to a new `main`** (after each merge the owner authorizes):
  1. `git fetch origin && git checkout --detach origin/main`, and note the SHA (`git rev-parse
     --short HEAD`) in your QA notes.
  2. `npm ci` when `package-lock.json` changed; `make py-install` when `requirements*.txt` changed.
  3. `make migrate`, then rerun the `seed_*` and `publish_*` commands for the areas under test
     (safe to repeat: they report what changed).
  4. Restart `make runserver` and `make web`; hard-reload the browser.
- **If something looks wrong:** a 401 on every request means the Cognito values in `.env`; an
  empty realm means its `publish_*` command was not run; "too many clients" from PostgreSQL in a
  long browser run is fixed by PR #214 (test server only). Report the `main` SHA, the page, the
  viewport and the steps; LAI 05 classifies it (regression, outdated test, environment, or test
  reliability) on GitHub.
- **Browser acceptance on `main` (optional, developer-run):** `cd react && npx playwright test -c
  playwright.acceptance.config.ts e2e/acceptance/<spec>`, with the `POSTGRES_*` variables for a
  local PostgreSQL. It uses its own `lai_e2e` database. On `d17b530f`, `realm-explorer.spec.ts`,
  `p0-navigation.spec.ts` and `treasure-rush.spec.ts` fail on outdated expectations (GitHub #198);
  PRs #212 and #205 fix them (test-only), and are not yet merged.
- **Accepted baselines to preserve:** Storykeeper Castle 1.0 (owner-accepted; GitHub #99 closed).
  Realm redesign work lands behind its own PRs and does not change the Castle or Treasure Cove
  without an owner decision.
