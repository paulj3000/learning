# Ticket status dashboard

A static Svelte 5 + Vite site that lists every ticket the orchestrator
(`~/Coding/lai-wsl-orchestrator/orchestrator.py`) publishes to S3, with its status, agent,
branch, last update, and a detail page per ticket. It has no backend: S3 (optionally behind
CloudFront) serves the HTML and the orchestrator's JSON files.

This is an internal operations tool, not part of the product. It is a standalone package,
kept out of the root npm workspaces, so it adds no dependency to `react/` or `game/`.

## Bucket layout

```text
s3://<bucket>/<optional-prefix>/
├── index.html              <- dashboard build (dist/)
├── assets/…                <- dashboard build (dist/)
└── status/                 <- written by orchestrator.py, never by the site deploy
    ├── index.json          <- required: the list of tickets
    └── tickets/<ID>.json   <- optional per-ticket document (.json, .md, .txt or .log)
```

## Data contract (`status/index.json`)

```json
{
  "schema": 1,
  "generated_at": "2026-12-06T00:40:00Z",
  "source": "lai-wsl-orchestrator",
  "tickets": [
    {
      "id": "LAI-2201",
      "status": "REVIEW",
      "title": "Welcome Harbor 3D hub parity",
      "agent": "agent-3",
      "branch": "feature/LAI-2201-welcome-harbor-hub",
      "worktree": "…",
      "baseline_sha": "fd3d3974",
      "commit": "6d5852fa",
      "pr_url": "https://github.com/…/pull/126",
      "trello_url": "https://trello.com/c/…",
      "started_at": "2026-12-05T18:02:00Z",
      "updated_at": "2026-12-06T00:31:00Z",
      "summary": "Development Complete; waiting for integration review.",
      "detail_path": "tickets/LAI-2201.json",
      "history": [{ "at": "2026-12-05T18:02:00Z", "status": "RUNNING", "note": "Dispatched" }]
    }
  ]
}
```

Only `id` and `status` are required. The reader is lenient. It also accepts a bare array, a
`jobs` list, or an object keyed by ticket id, plus the aliases `card`/`ticket` for `id` and
`state` for `status`. Timestamps can be ISO 8601 or epoch seconds. Extra fields show under
"Raw index entry" on the ticket page.

Any status word works and is shown verbatim. Known words get a colour group
(see `CATEGORY_WORDS` in `src/lib/status.ts`):

| Group | Examples |
|---|---|
| Blocked | `BLOCKED`, `HELD`, `FAILED`, `INTERRUPTED…`, `PARTIAL` |
| Needs review | `REVIEW`, `PUBLISHED`, `AWAITING_OWNER`, `DEVELOPMENT_COMPLETE` |
| In progress | `RUNNING`, `DISPATCHED`, `LEASED`, `SNAPSHOTTED`, `TESTED`, `REVIEWED` |
| Queued | `QUEUED`, `PENDING`, `READY` |
| Done | `RELEASED`, `MERGED`, `IMPLEMENTED`, `ALREADY_SATISFIED`, `COMPLETE` |

An in-progress or queued ticket with no update for 24 hours gets a "stale" flag
(`VITE_STALE_HOURS` changes the threshold).

Safety rules in the reader: links render only when they are `http(s)`, `detail_path` must be a
relative path with no `..` (so the page fetches only from its own status folder), and all
documents render as plain text, never as HTML.

## Publishing from `orchestrator.py`

`publisher/s3_status.py` is a dependency-free helper (boto3 is imported only for a real upload).
Copy it next to the orchestrator and call it after each state change:

```python
from s3_status import publish_statuses

publish_statuses(
    "my-status-bucket",
    [{"id": job.card, "status": job.state, "agent": job.agent, "branch": job.branch,
      "updated_at": job.updated} for job in jobs],
    details={"LAI-2201": ("json", report_dict)},   # optional
    prefix="",                                      # or "dashboard/" if the site lives under a prefix
)
```

It uploads the detail documents first, then `status/index.json`, all with
`Cache-Control: no-cache`, so browsers and CloudFront always fetch fresh statuses. Run its tests
with `cd publisher && python3 -m pytest -q test_s3_status.py`.

Never publish secrets, tokens, environment dumps or child data. Pass text through the
orchestrator's `safe_error` redaction first.

## Develop

```bash
cd tools/ticket-status-dashboard
npm ci            # use the committed lockfile; `npm install` here trips over the root workspaces
npm run dev       # serves sample-data/status/ at /status/ (dev server only)
npm test          # unit tests for the data layer
npm run check     # svelte-check + TypeScript
npm run build     # -> dist/
```

`sample-data/` is never copied into `dist/`, so a deploy cannot overwrite real statuses.

Options:
- `?index=other/path.json` in the page URL reads a different index on the same origin.
- `VITE_STATUS_INDEX_URL` at build time points at an index in another bucket. That bucket then
  needs a CORS rule allowing `GET` from the dashboard's origin.

## Deploy (owner-run)

```bash
npm run build
aws s3 sync dist/ s3://<bucket>/<prefix>/ --delete --exclude "status/*"
```

`--exclude "status/*"` stops `--delete` from wiping the orchestrator's files.

For the bucket, the recommended setup is private, served through CloudFront with Origin Access
Control and some access restriction (for example CloudFront signed cookies, an IP allowlist with
AWS WAF, or a Lambda@Edge basic-auth check). Ticket statuses describe internal work, so do not
make the bucket public. Set `index.html` as the default root object. The site uses hash routes
(`#/ticket/LAI-2201`), so it needs no SPA error-page rewrite.
