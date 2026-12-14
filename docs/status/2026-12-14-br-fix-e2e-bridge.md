# BR-FIX: Welcome Harbor bridge browser regression, and why CI missed BR19/BR20

- P0, owner directive 2026-12-14 (Trello KEcFgIgI). LAI-15: independent QA and regression.
  Manager: the LAI 01-08 session.
- Branch: `test/BR-FIX-e2e-bridge`, in the `lai15-brfix` worktree. Baseline: `86865e2f` (main).
- Gate reached: Development Complete for the test. Not Owner Accepted, and not merged.

## Why CI missed it

1. **No CI job plays an adventure against Django in a browser.**
   - The `e2e` job runs `npm run test:e2e`, which covers only `react/e2e/*.spec.ts`:
     - the route smoke tests on an unconfigured build;
     - the Firepeak scenarios, all `test.fixme`.

     On the last RC that was 7 passed and 11 skipped.
   - `playwright.config.ts` ignores `acceptance/**`. The Django-backed acceptance suite
     (`react/e2e/acceptance`, 17 specs) runs only by hand, at merge readiness.
   - No acceptance spec played a harbor bridge adventure to its end:
     - `integration.spec.ts` launches the cove's bridge adventure and checks only that the URL
       leaves the cove;
     - `treasure-rush.spec.ts` and `firepeak.spec.ts` cross other bridges, in region play;
     - `chatty-ai.spec.ts` stubs a hint.

     No spec returned to `/explore/welcome-harbor` after an adventure.
2. **The runner tests never served a finished session with no step.**
   - Every `DjangoAdventureRunner.test.tsx` fixture ends on an authored COMPLETE step (`done`).
   - Five exported adventures end on a transition to an unauthored `complete`:
     - the Sprout and Explorer bridges;
     - `breakfast-at-the-cove`, `the-morning-care-round` and `the-cove-care-plan`.
   - `adventureInvariants.test.ts` whitelists `complete` as a valid `nextStepId`, so the content
     contract allowed what the runner could not render.
3. **The server test stops at COMPLETED.**
   - `test_tide_gate_bridge.py` plays the Explorer bridge to COMPLETED through the answers API.
     It never reads the step afterwards.
   - `read_current_step` serves `step: null` for a COMPLETED session whose closing step is not an
     authored COMPLETE step (`game_sessions/services.py`).
   - Each layer was tested on its own. Nothing tested the contract between them.
4. **`loadWorldSnapshot` was tested only all-or-nothing.**
   - In `ThreeLocationWorldView.test.tsx`, when `getWorldState` rejects, the tests check that the
     region still opens and that the backpack copy shows. When `listAllWorldChanges` rejects,
     they check that the region fails closed.
   - No test failed one unrelated read while the world changes held a key, then checked the gated
     scenery.
   - BR-FIX-16 below shows the mechanism on main: a failed backpack (`rewards/`) read alone hides
     the mended deck and closes the crossing.
5. **On main, with every read healthy, BR20 does not reproduce.**
   - The Pathfinder control and BR-FIX-12 pass on `86865e2f`: the deck shows and the child
     crosses.
   - So the owner's broken deck after the repair is consistent with one start-up read failing in
     their environment (F2). Which read failed there is still open (LAI-09 and LAI-12).

## The regression

`react/e2e/acceptance/br-fix-harbor-bridge.spec.ts` plays the real bridge in the 3D harbor
against the local seeded Django:

- **Sprout:** `three-planks-for-the-bridge`.
- **Pathfinder:** `repair-the-moonlight-bridge`. It ends on an authored COMPLETE step, so it is
  the control.
- **Explorer:** `the-tide-gate-calculation`.

The child answers on screen, and the test walks with W only; Space (jump) is never pressed. One
failed read is injected with `page.route`.

| ID | What it checks |
|---|---|
| 01 | A new child finds the bridge broken, and the gap stops the walk |
| 02 | The walk-up offers this band's adventure, with `returnTo` set to the harbor |
| 04 | Right answers advance, and Django records the band's keys once |
| 05 | The last answer ends on "Adventure complete!", never the could-not-open alert |
| 07 | "Back to Welcome Harbor" returns to the mended deck |
| 08 | The child walks across the deck with no jump |
| 09 | A refresh keeps the deck. Reopening starts a calm replay (Django starts a new session), and the keys are unchanged |
| 11 | After leaving and coming back, the deck is still there and the walk-up offers the crossing |
| 12 | A child who mended the bridge before the fix finds it mended on the first visit |
| 13 | A sibling's harbor stays broken |
| 16 | A failed `rewards/` read keeps the deck; after it recovers, the deck stays |
| 17 | The band journeys also run on the tablet project (`@tablet`) |
| 18 | The harbor's entities are unchanged, no other world change is written, and the bay sign replaces the bridge sign |

### Results

Local acceptance harness, own database `lai_e2e_lai15`, ports 8775 and 5185:

- **Main `86865e2f` plus this spec (`fe0f7874`), desktop:** 4 passed, 5 failed.
  - Sprout and Explorer journeys: fail at BR-FIX-05.
  - BR-FIX-05/07 Sprout and Explorer: both steps fail. No finish, and no way back.
  - BR-FIX-16: fails, because the deck is drawn broken.
  - Passed: Pathfinder, BR-FIX-12 Sprout and Explorer, BR-FIX-13.
- **Plus #480 only, desktop:** 05/07 and the Explorer journey pass; BR-FIX-16 still fails.
- **Plus all four fix branches:** 12 passed, 0 failed (9 desktop and 3 tablet). The branches were
  #480 `704f32eb`, `fix/BR20-world-snapshot-resilience` `63a5f153`, #481 `4008f284` and #482
  `2fc740f8`.

### How to run it

- `LAI_E2E_POSTGRES_DB` is new and optional in `tests/e2e/django_server.py`. It must still start
  with `lai_e2e`, so parallel agents can keep their own copy.
- Run: `npx playwright test -c playwright.acceptance.config.ts e2e/acceptance/br-fix-harbor-bridge.spec.ts`
  from `react/`.

## Not done here

- The acceptance suite is still not part of GitHub CI. Adding a CI job for it is the owner's call.
- No app code was changed.
- The owner's retest of BR19 and BR20 is still needed.
