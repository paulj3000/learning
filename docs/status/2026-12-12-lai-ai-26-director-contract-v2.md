## LAI-AI-26: bounded director decision contract v2 beside v1 (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review and coordinator acknowledgement (shared API
contract hotspot). LAI-10, branch `feature/LAI-AI-26-director-contract-v2`, baseline `main`
`8c888709`. Trello `d4J17l8z`. Slice D1 of `docs/engineering/ai-director-readiness.md` (#348).

- **Contract.** A v2 `lai.adventure-decision` is v1 plus two bounded, presentation-only fields:
  - `pacing`: `STEADY`, `GENTLER`, `PAUSE` or null. Calmer or the same, never faster.
  - `hintOffer`: `{componentId}` or null, a reference to an authored `HINT_OFFER` component,
    never words or answers.

  `DISABLED` carries neither. Closed keys, and no field that could carry points, rewards,
  unlocks, progress, mastery, quest state, physics or timers.
- **Files:**
  - `game/src/contracts/adventureDirectorV2.ts`, exported from `game/src/contracts/index.ts`;
  - `lai/apps/ai/adventure/contracts_v2.py`;
  - shared vectors in `tests/contracts/adventure-director-v2.json` (6 valid, 23 invalid);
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
