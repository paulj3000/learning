## S3 ticket status dashboard (2026-12-06, `claude/s3-ticket-status-dashboard-2y7113`); Development Complete, NOT owner accepted

- New internal operations tool in `tools/ticket-status-dashboard/`: a static Svelte 5 + Vite site
  that lists every ticket the WSL orchestrator publishes to S3 (`status/index.json`), with status
  groups, search, sort, a stale flag, auto-refresh and a per-ticket detail page.
- `publisher/s3_status.py` is a helper for `orchestrator.py` (outside this repository) that writes
  the index and per-ticket documents with `Cache-Control: no-cache`.
- Standalone package outside the root npm workspaces: no change to `react/`, `game/`, Django or
  infra. Svelte was requested by the owner for this tool only; it is not a product dependency.
- Tests: `npx vitest run` (25 passed), `svelte-check` (0 errors), `vite build` (ok, no sample data
  in `dist/`), publisher `pytest` (5 passed).
- Deferred: browser screenshot check (declined in this session), and any S3/CloudFront setup or
  deploy, which is owner-run (no live AWS calls made).
