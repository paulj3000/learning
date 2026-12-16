## LAI-ADV-LIFECYCLE-01c: checkpoints, safe Continue and attempt vs world state (LAI-11, Game Engine)

Status: Development Complete. Branch `feature/LAI-ADV-LIFECYCLE-01c-checkpoints` off `origin/main`
`dfdbbb4c`. Trello: X9DxI47t (parent 6ASLHv4W). Not owner-accepted.

### Audit (checkpoint path at dfdbbb4c)

- **Place checkpoint.** `WorldState.last_checkpoint_id` is one value per child for the whole
  island.
  - It is written by `PATCH world-state/` from `discovery/api.ts` `saveCheckpoint`.
  - The client sends only source-authored ids (`KNOWN_CHECKPOINT_IDS`). The server checks the
    format with a regex, not against authored ids.
  - Published regions (Treasure Rush, Firepeak, North Pole) never save theirs.
- **Saving.** The view sent one fire-and-forget PATCH per checkpoint (zone, course or portal
  arrival). A failure was swallowed, so a network drop lost the child's place.
- **Spawn.** `resolveSpawnCheckpoint` took the saved id whenever it was in the region, and the
  engine placed the child there unchecked (`createLocationEngine`). Only teleports were checked.
- **Region sessions (TR-5).** `AdventureSession` with kind REGION holds status and pins only: no
  score, objectives, items, scene state or checkpoint.
  - React never calls pause, complete or abandon; a resume is a fresh start call.
  - Everything visible is rebuilt from persistent `WorldChange` rows, owned items and
    `QuestProgress`. Treasure Rush has no score.
- **Claims.** Gameplay claims are never persisted (there is no Django route).
- **Engine visit state.** The engine's per-visit state (course checkpoints reached, collectibles)
  is memory only; `alreadyReached` and `alreadyCollected` are never filled.
- **Visit checkpoints.** ADR-077 visit checkpoints are React state only (`visitCheckpointId`).
- **Arrival.** NAV-ENGINE-04b arrival is `resolveArrival`: the portal anchor, then the saved
  checkpoint, then the first.
- **Resets.** There is no restart or start-over anywhere. `clearWorldState` is a parent retention
  delete, and it would wipe discoveries if gameplay ever called it.

### What this changes (shared host only; no region code)

- **Safe Continue** (`safeSpawn.ts`, wired into `createLocationEngine`). The requested checkpoint
  is checked against the scene as built for this world state. The child starts at the region's
  entry when the checkpoint is:
  - unknown (`UNKNOWN_CHECKPOINT`);
  - covered by a collider (`BLOCKED`);
  - reachable from the entry only through a wall or a closed gate (`UNREACHABLE`; jumpable low
    obstacles do not count, gates are never jumpable).

  An entry that is itself covered is nudged to the nearest clear spot. Another region's saved id
  is an ordinary first visit and is not flagged. A portal arrival (`startIsPortalArrival`) needs a
  clear footing but no walking route, because the portal put the child there (LAI-12 review). Every
  return anchor in every source location also passes the route check with no world keys. The engine exposes `engine.spawn`, emits
  `SpawnFellBack` once after `ready`, and never clears or rewrites the saved id.
  - A real case: `pirate-builder-bay:cove`. An Explorer can reach it through the tide trial, which
    opens the crossing for that visit only and records no world change (D13). Without
    `BRIDGE_REPAIRED`, the next visit now starts at the bay dock, not across a locked crossing.
- **Checkpoint persistence** (`checkpointSaver.ts`, wired into the view's three save sites).
  - One saver per child, shared across scenes, so the newest checkpoint wins.
  - An idle saver sends at once; checkpoints reached while a save is in flight collapse into one
    save of the newest (an optional quiet time is configurable).
  - A failed save retries at 1, 2, 4 and 8 s, then every 15 s, and immediately on `online`, but
    only a transient failure (network, 5xx, or any error without `retryable: false`). A refusal
    (400, 401, 403, 404, 409) is sent once and dropped, and waiters are told it was not stored
    (LAI-12 and LAI-15 review). The saver reads `retryable` by shape: the runtime may not import
    the API client. A 401 after sign-out therefore ends any retry.
  - The AP-04 exit save flushes the saver and waits for it. Only authored ids are sent.
  - `pending()` resolves `true` only once the newest checkpoint is stored, so the portal
    arrival's `from` is dropped only after a save has landed, never on a give-up (LAI-12's
    review). A view test pins it: the first save fails and `from` stays, then the retry lands and
    `from` goes.
- **Spawn precedence** (`chooseStartCheckpoint`, agreed with LAI-12 for the 01b gate):
  - 'continue': the attempt's checkpoint, then this visit's, then the portal arrival, then the
    saved place;
  - 'start': unchanged from today's order;
  - 'start-over' and 'play-again': the entry.
- **Attempt vs world state.** A 3D scene is built from persistent world state only, so Start Over
  and Play Again reset nothing persistent. A replayed bridge starts at the entry with the bridge
  mended and the crossing open. Tests pin that the spawn never changes what is built, in every
  source location.

### Tests

- New and changed tests:
  - `checkpointSaver.test.ts`: 18 (7 for refusal and transient retry);
  - `safeSpawn.test.ts`: 5;
  - `safeSpawn.engine.test.ts`: 35, covering portal arrivals (trusted route, every return anchor
    with no keys), every authored checkpoint in every source location,
    the cove, BLOCKED, UNKNOWN, another region, a covered entry, the bridge replay and "spawn
    never changes geometry".
  - `ThreeLocationWorldView.test.tsx`: 1 new (retry, then drop `from`), and the castle arrival
    test asserts `startIsPortalArrival`.
  - `src/test/crossRealm/sourceCheckpoints.engine.test.ts` (LAI-14-XRV-02, LAI-14 told): mounts
    with the world fully along. `pirate-builder-bay:cove` with no keys now correctly falls back,
    which `safeSpawn.engine.test.ts` pins. This was CI run 49345634880's one failure.
    At LAI-14's request it also mounts every saved checkpoint with no world progress. Each one
    must place the child on itself, except an explicit, reasoned list (today only the cove), which
    falls back to the entry with UNREACHABLE. A new unreachable checkpoint fails there.
  - `testing/worldStates.ts` (shared `everyWorldChangeKey`, `NO_PROGRESS`, `worldWith`) and its
    test: 4. It walks the manifest for any `*ChangeKey` and `*ChangeKeys` field, so
    `completedChangeKey`, `forgeChangeKey` and `storyToldChangeKey` are no longer missed.
- Mutation checks:
  - putting back the one-shot arrival save fails the view retry test;
  - removing the route check fails the cove test;
  - removing the footprint check fails BLOCKED;
  - retrying refusals fails 6 saver tests;
  - ignoring `arrivedByPortal` fails the arrival test;
  - the view never flagging an arrival fails the castle test;
  - dropping the cove from the allowed list fails the cross-realm no-progress case.
- By path, src/test, island-map, region-play, game-engine, portal, discovery and routes: 404
  files, 4811 passed. `tsc -b` and
  Prettier are clean.
- Deferred to merge readiness: full lint and suites, browser/WebGL and Playwright (LAI-15, 01d).

### Open (outside 01c, for the owner or other cards)

- **Published-region checkpoints.** Should they be saved? The client refuses them today, so
  Continue in Treasure Rush, Firepeak and North Pole relies on the bridge resume or the default
  spawn. Safe spawn would validate them.
- **Attempt-scoped scene checkpoint.** It needs a per-session field from LAI-09's lifecycle body
  (`checkpointId`). Until then, Continue uses the place checkpoint.
- **Server-side id check.** The server should check saved ids against the authored list, not
  only the format.
- **The `clearWorldState` hazard.** It must never be wired to a gameplay restart.
