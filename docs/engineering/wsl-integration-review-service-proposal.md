# WSL integration-review service (LAI-17): proposal

- **Status:** Proposal, not approved. Nothing here is installed or enabled.
- **Owner:** project owner
- **Author:** LAI-17 (integration and review manager), 2026-12-05
- **Related:** `~/Coding/lai-wsl-orchestrator/orchestrator.py` (the dispatcher),
  [integration-policy.md](integration-policy.md), [security-policy.md](security-policy.md),
  [trello-workflow.md](trello-workflow.md)

## 1. Why

The first six dispatched jobs (2026-12-05) all ended in REVIEW, and none could be accepted
automatically:

1. **Workers cannot test.** Headless `claude -p --permission-mode acceptEdits` refused pytest and
   py_compile, and no worktree had `node_modules`, a Python venv or a PostgreSQL. Five of six
   reports said BLOCKED for this reason alone.
2. **An interrupted job leaves no report.** `--output-format json` writes only at exit, so the
   job killed at a service restart left a 0-byte log.
3. **Release is coupled to the dispatcher lock.** `orchestrator.py release` takes the lock that
   the running service holds, so a manual release needs `sudo systemctl stop`.
4. **Worker permissions come from the repository's `.claude/settings.json`.** That file is
   written for interactive owner sessions: it allows `git push *`, `npm install *`, `aws` reads
   and `Read(~/.aws/**)`, and until 2026-12-05 it held a test-account credential. The
   dispatcher's prompt forbids those actions, but a prompt is not a sandbox.

## 2. Goals

A durable review queue processed one job at a time, with exclusive access to the reviewed
worktree. It handles structured reports, targeted tests, GitHub PRs, Trello updates, safe
release, recovery, credential isolation, owner gates, audit history, systemd management and
graceful restart. It never merges, deploys, calls AWS or marks owner acceptance.

## 3. Design

### 3.1 Components

```text
lai-wsl-orchestrator.service (existing, unchanged safety rules)
   │ job -> REVIEW
   ▼
review.sqlite3 (new, owned by the review service; orchestrator DB is read-only to it)
   ▼
lai-integration-review.service (new, one worker, systemd, User=pdimitriu)
   ├─ worktree lease (flock per worktree + orchestrator safe_worktree checks)
   ├─ snapshot  -> per-ticket branch commit (UNVERIFIED until tests pass)
   ├─ tests     -> isolated runner (venv + PostgreSQL 18 container/cluster, serial, nice/ionice)
   ├─ reviewer  -> headless Claude with a locked-down settings file, read-only tools + test cmds
   ├─ github    -> push branch, open/update DRAFT PR (fine-grained token, contents+PR only)
   ├─ trello    -> comment + list move by rule table (scoped token, this board only)
   └─ release   -> orchestrator "release" over a control socket (no service stop needed)
```

### 3.2 Durable queue and audit

`review.sqlite3` holds `reviews(card, agent, job_detail, state, attempt, branch, commit, pr,
verdict, tests_json, created, updated)` and an append-only `events(review, at, actor, kind,
detail)` table. State machine:

`QUEUED -> LEASED -> SNAPSHOTTED -> TESTED -> REVIEWED -> PUBLISHED -> AWAITING_OWNER | RELEASED`,
with `HELD` (needs a human) reachable from every state. Transitions are written before the side
effect they authorize (outbox style), so a restart re-runs the step idempotently: pushing the same
commit, finding the existing PR by head branch, and de-duplicating Trello comments with a marker
line `lai17-review:<card>:<attempt>`.

### 3.3 Exclusive worktree access

- One review at a time (`CAP=1`).
- Before touching a worktree: take `flock` on `<worktree>/.git` lease file, confirm the
  orchestrator has no running process for that agent (job state REVIEW and no live PID in its
  process group), and refuse if a tmux session for the agent exists.
- The dispatcher already refuses a dirty worktree, so the lease plus REVIEW state is sufficient
  to prevent a new dispatch mid-review.

### 3.4 Structured implementation reports

Change the worker invocation (orchestrator change, owner approval needed) to
`--output-format stream-json` so partial transcripts survive interruption, and require the final
message to end with a fenced `report` JSON block:
`{status: IMPLEMENTED|ALREADY_SATISFIED|PARTIAL|BLOCKED, files[], tests[{cmd, exit, summary}],
blockers[], owner_gates[], remaining[]}`. The review service validates it against a schema and
treats it as untrusted claims: every test is re-run, and every file is compared with `git status`.

### 3.5 Targeted tests in an isolated environment

- One shared venv (Python 3.12, `requirements-dev.txt`) and one `npm ci` cache outside the
  repository; each review runs in the agent's worktree with `node_modules` symlinked read-only
  or installed per worktree (gitignored).
- PostgreSQL 18 in a container (or a user-space cluster) with a throwaway database per review
  (`test_review_<card>`), dropped afterwards.
- Test selection: Python test files and Vitest files changed by the job, plus the suites the
  job's report names, plus suites that import the changed modules (by grep, capped). Serial,
  `nice -n 10`, `ionice -c3`, a wall-clock cap, and never two suites at once.
- Full lint, typecheck, build and Playwright stay on GitHub CI (draft PR), as the testing policy
  requires.

### 3.6 GitHub and Trello

- Draft PRs only, titled with the ticket id, body = completion-report template, test evidence
  copied from the runner (never from the agent's claims). Never merge.
- Trello list moves by a fixed rule table: tests green + CI green + verdict IMPLEMENTED or
  ALREADY_SATISFIED -> Development Complete; owner gate present -> stays, with comment; blocked
  -> Blocked. Never Owner Accepted or Complete. The orchestrator metadata block is never edited.

### 3.7 Safe release

Add a small authenticated control channel to the orchestrator (a UNIX socket in `ROOT`, mode
0600) that accepts `release <card>` and performs exactly today's checks (state REVIEW,
`safe_worktree`), so release no longer needs the service stopped. Interrupted jobs
(`interrupted…`, restart hold, launch failure) are released only with an owner approval record:
a Trello comment by the owner containing `LAI-17 release approved <card>`, or a local
`approvals/<card>` file the owner creates.

### 3.8 Credential isolation

- Three separate systemd credential files (`LoadCredential=`): Trello (board-scoped token),
  GitHub (fine-grained, this repository, contents + pull requests only), none for AWS.
- Workers and the reviewer get **no** credentials: environment filtered as today, plus
  `--settings /etc/lai/worker-settings.json` (a dedicated allowlist: read tools, edits within
  the job's paths, and the exact targeted test commands; deny `git push`, `npm install`, `aws`,
  `Read(~/.aws/**)`, `Read(.env*)`, network tools). The repository's interactive
  `.claude/settings.json` is not used by headless jobs.
- Logs pass through the existing `safe_error` redaction; the review log never includes
  environment dumps.

### 3.9 Owner approval gates

The service stops in `AWAITING_OWNER` and comments on the card for: interrupted-job release,
any change touching migrations, authorization or child data, ADR-dependent work, live AWS or
spending, and any `allowed_paths` correction. It never infers approval from an agent's report.

### 3.10 Operations

- `lai-integration-review.service`: `Type=simple`, `Restart=on-failure`, `KillSignal=SIGTERM`,
  `TimeoutStopSec=120`, `Nice=10`, `ProtectSystem=strict`, `ReadWritePaths=` the worktrees and
  its own directory, `NoNewPrivileges=yes`.
- SIGTERM finishes the current atomic step, records the state and exits; on start, `LEASED`
  reviews return to `QUEUED` with the attempt counter incremented, and a review with 3 failed
  attempts goes to `HELD`.
- `review-status.sh` mirrors `status.sh`.

## 4. Rollout (each step needs owner approval)

1. Provision the test environment (PostgreSQL 18, venv, node cache).
2. Dedicated worker settings file and `--settings` flag in the orchestrator.
3. `stream-json` logs and the structured report block.
4. The release control socket in the orchestrator.
5. The review service in dry-run mode (comments drafted to a local file, no pushes), one week.
6. Live mode with draft PRs and Trello comments; list moves last.

## 5. Out of scope

Merging, deploying, AWS access, editing the orchestrator database directly, auto-approving owner
gates, and running more than one review or test suite at a time.
