## NGE-00 Phase 1: audit, shared contract v0 and dependency map (2026-12-16)

- **Status:** Development Complete (documentation only). Not merged, not owner-accepted. This pull
  request is not to be merged as a whole; the owner may take the ADR registry rows as a
  registry-only merge (decision N2).
- **Agent:** LAI-14 (architecture, integration and code review)
- **Card:** NGE-00 (https://trello.com/c/NPrs5uVP)
- **Branch:** `docs/NGE-00-audit-contracts`
- **Worktree:** `learning-worktrees/lai-14-nge`
- **Baseline:** `main` `f0b9f4a5` (the owner QA baseline, owner decision 2026-12-16)

### What changed

- New `docs/engineering/integration/next-generation-engines.md`: the verified audit of ALE, WSE, EML
  and DAD; owner decisions that bind; layers and dependency direction; v0 ports; mocks; flags and
  production independence; migration owners; build order; the Phase 4 reference adventure; ADR
  numbers; owner decisions needed.
- `docs/engineering/integration/cross-engine-contracts.md`: re-baselined to `f0b9f4a5`. Rows GA4,
  NV6, AI2, G13 and G20 updated for #504, #493, #506 and #495; link to the new page.
- `docs/DECISIONS.md`: ADR-086 to ADR-090 added as `Reserved` rows.

### Inputs

- Self-audits from LAI-09 (ALE) and LAI-11 (EML), and LAI-12's DAD self-audit (also posted on NGE-00),
  merged into section 3. LAI-10's WSE self-audit is pending (session disconnected); section 3.2 is
  LAI-14's own reading.
- A read-only sweep of imports, migrations, flags, routes and documents on `f0b9f4a5`. The two
  load-bearing findings (the `education` and `game_sessions` import cycle; `adaptive_enabled` not
  read by three recommenders) were re-checked by hand.
- The owner directive, verbatim on `claude/happy-hopper-nfj7c3` (`b50e1aa0`), and the owner decisions
  of 2026-12-16 (QA baseline, jumping; documentation in PR #529, which this branch references and
  does not edit).

### Checks run

- `scripts/check-adrs.ts`: passed (84 decisions, 89 registry rows).
- `scripts/check_engineering_docs.py`: passed (104 governed documents, 877 relative links).
- Prettier on the three changed documents: clean.
- No code changed, so no unit tests apply. Nothing deployed; no AWS calls; no database touched.

### Remaining

- LAI-10's WSE self-audit, to confirm or correct section 3.2.
- Owner decisions N1 to N9 (section 10 of the new page).
- Trello: results on NGE-00; per-system cards reused, not duplicated.
