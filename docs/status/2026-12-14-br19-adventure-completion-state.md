# BR19/BR20: a finished adventure showed "We could not open this adventure right now."

- Owner directive 2026-12-14, P0. Done by LAI-10 standing in for LAI-04 (Shared Runtime and
  Frontend Integration). Manager: the LAI 01-08 session.
- Branch: `fix/BR19-adventure-completion-state`, in the `lai-10-ai-adventure-integration` worktree
- Baseline: `86865e2f` (main)
- Gate reached: Development Complete. Not Owner Accepted, and not merged.

## Root cause

Five exported adventures end on a transition to a step id with no authored step, `complete`:
`three-planks-for-the-bridge` (Sprout bridge), `the-tide-gate-calculation` (Explorer bridge),
`breakfast-at-the-cove`, `the-morning-care-round` and `the-cove-care-plan`.

1. When the last answer lands, the server completes the session.
2. `read_current_step` then serves the COMPLETED session with `step: null`. It serves a closing
   step only when that step is an authored COMPLETE step (`game_sessions/services.py`).
3. `DjangoAdventureRunner` rendered the error whenever `!state.currentStep`, so a successful
   finish showed "We could not open this adventure right now."
4. The same screen came back on every reopen, because `start` resumes the finished session,
   which still has no step.

The server had already recorded the world change. The owner's database has `BRIDGE_REPAIRED`
and `TIDE_GATE_SET`, which fits this.

The classic runner (`useAdventureSession`) had a worse form of the same defect. It used
`getStep`, which throws on an unknown step id, so the page threw while rendering. Today only
co-op play uses that runner.

## Fix (shared runner, not bridge-specific)

- **`useDjangoAdventureSession`:** a verdict whose session is COMPLETED is a success. If the
  `getStep` after it fails, the hook keeps the verdict's session with no step, so the completion
  still shows. Before, it showed "try again" and lost the finish.
- **`DjangoAdventureRunner`:** the error shows only when start fails (`loadState === 'error'`) or
  when an ACTIVE session has no step. A COMPLETED session with no step shows the new
  `AdventureCompleteCard`, which has:
  - "Adventure complete!";
  - an authored line ("You did it! What you did here is now part of the island."), with no em
    dash, readable aloud;
  - the server's authored reward messages, when this client saw the finishing answer;
  - the `backToMapHref`/`backToMapLabel` link.

  An already-finished session returned by `start` shows the same card. `onComplete` fires once.
- **`useAdventureSession` and `AdventureRunner` (classic):** an unknown step id now means "no
  step", not a throw. A COMPLETED session with no step shows the same card.
- **`AdventurePage`:** when there is no `returnTo`, the finish link names its place, for example
  "Back to Pirate Builder Bay" (`exitPlaceForPath`, the same words as the top bar), instead of
  "Back to the map". A launch from a 3D Area keeps its own label: the Welcome Harbor bridge
  passes `returnTo=/island/<child>/explore/welcome-harbor`, so it says "Back to Welcome Harbor".

## Other consumers checked

| Consumer | Same pattern? | Affected? |
|---|---|---|
| `DjangoAdventureRunner` (all solo play) | yes | fixed |
| `AdventureRunner` (classic, co-op only) | yes, and it threw | fixed |
| `CastleSecretDoorStory`, `CastlePaintedWordsSession`, `CastleTaleSession` | `loadState === 'error' \|\| !currentStep` over `useAdventureSession` | No longer throw (hook fix). Their adventures all end on an authored COMPLETE step, so they never reach no-step-on-COMPLETED. Not changed. |

## Return to the harbor (item 4)

- The finish link navigates to `/island/<child>/explore/welcome-harbor` (`LocationWorldPage`).
- That page mounts `ThreeLocationWorldView key={regionId}` fresh, and its mount effect calls
  `loadWorldSnapshot`, so the world is re-read on return.
- I did not edit `ThreeLocationWorldView.tsx` (LAI-12). The manager's lead F2 still stands: its
  `Promise.all` empties the snapshot when any one of its reads fails, which would show the bridge
  broken again. That is for LAI-12.

## Evidence

- **Before** (test-only commit `e7d8dba8` on `86865e2f`): three new `DjangoAdventureRunner` tests
  fail with `role="alert"` "We could not open this adventure right now."
  - after the last answer;
  - when the session is already finished;
  - when the `getStep` after the finish fails.

  The new classic-runner test also fails against `86865e2f`'s `AdventureRunner.tsx`.
- **After:** Vitest over `src/features/adventures/`, `src/routes/AdventurePage.test.tsx`,
  `castleTale/` and `tutor/reachability.test.ts` gave 43 files and 520 tests passed.
  `npm run typecheck` passed, and Prettier is clean.
- Updated tests: in `AdventurePage.test.tsx`, three place-return cases now expect
  "Back to Pirate Builder Bay" instead of "Back to the map". That is the intended label change.

## Not done here

- No server change (`lai/` is LAI-09's).
- No Playwright or browser run; those wait for merge readiness.
- Owner retest of BR19 and BR20 is needed.
- Deploy path: frontend only, through the S3/CloudFront site deploy, only with owner approval.
