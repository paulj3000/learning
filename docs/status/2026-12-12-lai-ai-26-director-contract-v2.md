## LAI-AI-26: bounded director decision contract v2 beside v1 (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review and coordinator acknowledgement (shared API
contract hotspot). LAI-10, branch `feature/LAI-AI-26-director-contract-v2`, baseline `main`
`8c888709`. Trello `d4J17l8z`. Slice D1 of `docs/engineering/ai-director-readiness.md` (#348).

- **Contract.** A v2 `lai.adventure-decision` is v1 plus two bounded, presentation-only fields:
  - `pacing`: `STEADY`, `GENTLER`, `SUPPORT_IN_PLACE` or null. Calmer or the same, never faster.
    `SUPPORT_IN_PLACE` slows the activity down and offers calm support where the child is. No
    value may end, pause, time-limit or suggest leaving play (ADR-053). The contract says so, and
    tests pin it. (Renamed from `PAUSE` on 2026-12-12 at the manager's ADR-053 check, so the name
    cannot invite a "take a break" prompt.)
  - `hintOffer`: `{componentId}` or null, a reference to an authored `HINT_OFFER` component,
    never words or answers.

  `DISABLED` carries neither. Closed keys, and no field that could carry points, rewards,
  unlocks, progress, mastery, quest state, physics or timers.
- **Files:**
  - `game/src/contracts/adventureDirectorV2.ts`, exported from `game/src/contracts/index.ts`;
  - `lai/apps/ai/adventure/contracts_v2.py`;
  - shared vectors in `tests/contracts/adventure-director-v2.json` (6 valid, 27 invalid);
  - tests in `game/src/contracts/adventureDirectorV2.test.ts` and
    `lai/apps/ai/tests/test_adventure_contracts_v2.py`.
- **Shared fields** are checked by running the v1 validator on the v1 subset, so v1 and v2 cannot
  drift on what they share. Both test suites also prove that v1 refuses every v2 decision, so no
  v1 host can receive one by accident.
- **v1 is unchanged.** No route, view, model, migration, flag or behaviour changed, nothing
  produces or consumes v2, and there are no model calls.
- **Checks:**
  - `pytest -q apps/ai/tests/test_adventure_contracts_v2.py apps/ai/tests/test_adventure_contracts.py`:
    92 passed.
  - `npx vitest run --maxWorkers=2 src/contracts` (in `game/`): 133 passed.
  - `tsc` for `game/` and `npm run typecheck` for `react/`: passed.
  - `ruff format` and `ruff check` on the new Python, and Prettier on the new TypeScript and
    JSON: clean.
- **Owner decision OD-11 (2026-12-12):** the v2 contract change is approved, including
  deterministic pacing and the term "support in place"
  (`docs/engineering/owner-decisions-2026-12-12-four-engine.md`). This is the owner
  acknowledgement a shared contract change needs before it merges. Merging still needs the
  owner's separate authorization. Pacing ships behind `LAI_AI_ADVENTURE_PACING_ENABLED`, default
  off (#365).
- **Fix after LAI-09's review (2026-12-13):** the v2 validators reused v1's issues but dropped
  every "is required" whose path was not a top-level key. That also dropped nested paths, so
  Python v2 accepted a component with no `npcId` or no `cue`, while TypeScript rejected it with a
  type message instead. Both now drop only a top-level `V1_KEYS` path, which the v2 key check
  already reports. Two invalid vectors (`component missing npcId`, `component missing cue`) pin
  the path and the message `is required` in both languages. With the old filter, the two vectors
  fail in pytest and in Vitest. Checks: pytest `test_adventure_contracts_v2`,
  `test_adventure_contracts`, `test_adventure_components` and
  `game_sessions/tests/test_adventure_director_api` 195 passed; Vitest `game/src/contracts` 141
  passed; `tsc` for `game/` clean; `ruff` and Prettier clean on the changed files.
