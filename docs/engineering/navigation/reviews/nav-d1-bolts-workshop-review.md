# NAV-ENGINE-REV-03: owner decision D1, Bolt's Workshop server destination and unlock gate

- **Reviewer:** LAI 12 (Navigation Engine contract)
- **Ticket:** NAV-ENGINE-REV-03 (P0), pass 1 of 2. Pass 2 (LAI 04's client adapter) is a separate card.
- **Owner decision:** D1, option B (2026-12-08): a server-side destination record and a
  Django-enforced unlock before the 3D workshop is finished. No client-only lock.
- **Status:** Review only. Not merged, not owner-accepted. Nothing on the reviewed branch was
  changed. LAI-17 posts the findings on #318 and sends them to the Manager.

## Bolt's Workshop gate (#318 @ 82688d8a)

**Under review:** draft #318, `fix/LAI-NAV-D1-bolts-workshop-gate` @ `82688d8a`, base `main` @
`62d2ac00`. Diff `62d2ac00..82688d8a`, one commit, 9 files (+427/-2). Read with `git show`,
`git diff`, `git log` and `git grep` against the commit only. No checkout, no test run against the
branch. Every finding below comes from reading the code.

All `file:line` references are at `82688d8a` unless marked `@62d2ac00` (base) or `@9deb6040`
(#310, not yet on main).

### Verdict

**Changes requested: one blocking item (B1).** The core gate is correct. The bootstrap and a new
session are both refused for a locked child, resume cannot bypass the lock, and the key is
protected. But publishing the Area makes the secret Place visible through two child read routes
that do not apply the Place's `unlockRequirement`. There it is reported as `available: true`,
because of the new bundled-Area rule.

### Findings table

| # | Point | Result | Evidence (file:line) | Summary |
|---|---|---|---|---|
| 1a | Destination id and parent Place | **Pass** | `lai/apps/regions/bolts_workshop_seed.py:31-32,61-64`; `react/src/features/portal/destinations/destinations.ts:281-288`; `content/exported/locations.json` (`bolts-workshop`, `worldSlug: learning-adventure-island`) | `regionId` = Place slug = `bolts-workshop`, so `destinationForPlace` and `destinationForRegion` both resolve one future registry row. Parent Place is the existing secret Place on the home Realm (`realmSlug` = `learning-adventure-island`). |
| 1b | `realmHub` and #310 standard exits | **Pass** (nothing needed from the server) | `docs/engineering/game-engine/standard-exits.md:38-46,67` @9deb6040; `docs/NAVIGATION_DESTINATION_MATRIX.md:148` @8e2604e8 | Bolt's Workshop is a separate place in the home Realm, and the home hub is Welcome Harbor. Its exits are "Back to Welcome Harbor" (3D) and "Leave island". No `realmHub` flag, and nothing about exits needs to be on the server record. Note: #310 is not on `62d2ac00` yet. |
| 1c | NAV-ENGINE-02 world graph fit | **Concern** | `docs/engineering/navigation/graph-validation.md:47,55,77` @eeee2ba5; `bolts_workshop_seed.py:45,68-72` | The graph keys a scene by manifest `regionId` and spawns at the manifest's first authored checkpoint. `scene.bundledManifest` = `bolts-workshop` fits that id. But the Django default spawn `bw-door` at (0, 0, yaw 0) is a placeholder, and no manifest yet confirms that id or position: the 3D branch `feature/LAI-NAV-04B-bolts-workshop-3d` is not in the repository. The bootstrap returns this spawn (`serializers.py:315`). The adapter and the graph must agree on which spawn wins. |
| 1d | What the client adapter gets on 200 | **Pass, with notes** | `lai/apps/game_sessions/serializers.py:160-165,294-304` | The bootstrap passes `scene` through unchanged, so the adapter can check `region.scene.bundledManifest === 'bolts-workshop'` and `region.scene.copy.title === "Bolt's Workshop"` (R3 title). Not exposed: the lock reason. On 404 the adapter must show the calm locked card itself. Its `lockedHint` comes from the registry row (`destinations.ts:86-87`), because a secret Place is absent from `islands/` and the server returns no hint. |
| 2a | Locked child: bootstrap 404, new session 409 | **Pass** | `lai/apps/game_sessions/play_views.py:85-90`; `play.py:154-158`; `discovery.py:374-378,403-431`; tests `test_bolts_workshop_gate.py:138-146` | Both use `region_entry_open` → `entry_open` → `place_unlocked` on the Place's `unlockRequirement`. A refresh or a replayed request gets the same answer. |
| 2b | Another family's child | **Pass** | `ChildScopedAPIView` on `play_views.py:79,97`; test `:189-195` | 404 on both routes. No session is created. |
| 2c | Sibling of an unlocked child | **Pass** | test `:181-186`; `world_change_keys(child)` is per child | 404 / 409. |
| 2d | Wrong age band | **Pass (code), gap (test)** | `play_views.py:85-86`; `play.py:143-144`; `discovery.py:64-73`; seed leaves `age_bands` = `[]` (test `:79`) | Refused by `supports_band` and the Island's `supported_age_bands`. No Bolt's-specific test. Every band the Island serves, Sprouts included, is in scope for the Area: see 5c. |
| 2e | Draft, unpublished or retired Area | **Pass** | `play_state.published_region` (`play_views.py:84,103`); `discovery.py:55-58`; test `:128-135` | A DRAFT Area returns 404 to everyone, even with the key. RETIRED is covered by the same `status=PUBLISHED` filter but has no Bolt's test. |
| 2f | Missing unlock fails closed | **Pass** | `discovery.py:321-328`; test `:161-166` (key at the wrong place) | `place_unlocked` is false until the key exists. A protected key at the wrong place is dropped by `world_change_keys` (`protected_changes.is_misplaced`, `@62d2ac00 protected_changes.py:158`). Caveat: a Place whose `unlockRequirement` is missing or malformed is treated as **open** (`discovery.py:325-328`). That is safe today because the export carries the requirement and `test_bolts_workshop_gate.py:78` asserts it. An administrator who removes it opens the Area. That edit is an authorised one (ADR-047), not a bypass. |
| **2g** | **Child read routes: deny-by-default for a secret Place** | **Fail (blocking, B1)** | `native_views.py:36-39` (`GET regions/`), `native_views.py:42-60` (`GET regions/{id}/adventures/`), `discovery.py:64-85` (`visible_region(s)` checks only publication, Island and Place `active`, season and band, not `unlockRequirement`), `discovery.py:146-148` + `serializers.py:486-493` | Once the Area is PUBLISHED, a child **without** `ROBOT_RESCUE_COMPLETE` sees `bolts-workshop` in `GET regions/` with `available: true` and `lockedReason: null`. The new `is_bundled_area` rule sets `playable` = True, and `missing_prerequisites` only covers `REGION_PREREQUISITES`, not the Place lock. `GET regions/bolts-workshop/adventures/` answers 200 with the Area and the robot chapters. This breaks the secret-Place rule (`docs/PLAY_API.md:415-416`, "left out until its `changeKey` exists"), which only `islands/` applies (`discovery.py:496`). It also contradicts `docs/PLAY_API.md:106`: the bootstrap says 404 while the list says available. Not reachable before #318: no secret Place had a Django Area (`git grep` finds no `dragons-sanctuary` or `fossil-ridge-camp` Area seed). No test covers it. |
| 2h | Parent game-launch ticket | **Concern** (non-blocking) | `lai/apps/game_sessions/launch.py:56-71,93` | `create_launch` and `redeem_ticket` check only `visible_region`, so a parent can get a launch ticket for the locked workshop. The game then gets 404/409, so nothing is unlocked. But the issue/no-issue answer reveals the secret Area to the parent. Firepeak Heart already behaves this way. Fix it with B1 if that is cheap. |
| 3a | Resume cannot use a fabricated or another child's session | **Pass** | `play.py:127-134,146-158` (start/resume looks up by URL child + `region_id`; no client session id); `play.py:627-635` (`get_child_session` uses `for_child`); `play_views.py:110-128` | No input names a session on start or bootstrap. The open-session check is scoped to the authenticated child. Lifecycle actions on another child's session id return 404 (`SessionNotFound`). Resuming a COMPLETED or ABANDONED session is refused with 409 (`docs/PLAY_API.md:120-124`). |
| 3b | Resume matches #290 G1/G2 | **Pass, gap (test)** | `play_views.py:87-89`; `play.py:154-158`; `discovery.py:164-166` | An open (ACTIVE or PAUSED) session skips the gate, as G1/G2 require. The only way to have one while locked is a session started while unlocked, followed by losing the key (an owner reset) or an administrator adding the lock later. That is the intended "a save is never taken away" behaviour. No Bolt's test resumes while locked. |
| 4a | Seed create-only and idempotent (ADR-047) | **Pass, concern** | `bolts_workshop_seed.py:61-75`; test `:82-88` | The Area is created only when missing, and `record_seed_revision` runs only on create. An existing row's title, scene and status are never touched. **Concern:** the spawn `get_or_create` (`:68-72`) runs even when the Area already existed. (a) If an administrator replaced the default spawn with another checkpoint, a re-run raises an uncaught `IntegrityError` (`regions_spawn_one_default`, `regions/models.py:121-125`). The command rolls back, but it crashes and does not explain why. (b) If an administrator deleted `bw-door` and left no default, a re-run re-creates it as the default. (c) An Area an administrator already made under the Place with another `region_id` gives an uncaught `IntegrityError` (`regions_one_area_per_place`, `models.py:73`). `seed_firepeak_heart` uses the same pattern (`firepeak_heart_seed.py:113-117`). |
| 4b | Publish is dev-only | **Concern** (non-blocking) | `bolts_workshop_publish.py:1-6,20`; `treasure_rush_publish.py:42-56`; `config/settings/production.py:148-154`; `scripts/aws/native/render-env-native.sh:23` | It cannot run against **production** settings: production raises unless `LAI_ENVIRONMENT=dev`, and the env renderer refuses the flag from SSM. But it is not "DEBUG on and a loopback database" only, as the docstring and the command help say. With `LAI_DEV_BOOTSTRAP_PUBLISH=true LAI_ENVIRONMENT=dev`, it publishes on the **deployed AWS dev** database. The status note says "on a deployed database an administrator publishes", which is not the case on dev. The guard is the same as Firepeak's. The bootstrap script does not call it (`bootstrap-native.sh:92-93` runs `publish_treasure_rush` only). Area checks run first (`area_problems`, `publishing.py:22-44`). |
| 4c | No migration of existing data | **Pass** | diffstat: no `migrations/`; seed and publish are manual commands | Nothing runs on deploy. **Rollout note:** D1's server gate is not live in any environment until someone runs `seed_bolts_workshop` and an administrator publishes. Until then the bootstrap returns 404 for every child, so the adapter's "render only on 200" keeps the 3D workshop closed to everyone. That is safe, and the plan must say so. |
| 5a | `available` for bundled Areas: other Areas | **Pass** | `discovery.py:146-148,364-371`; `git grep bundledManifest` finds only the Bolt's seed | No other Area row has `bundledManifest`. Welcome Harbor, the Castle and Wonderwild are unchanged. `child_home.next_regions` still needs `chests_total > 0` (`discovery.py:247-251`), so Bolt's never appears as "next". |
| 5b | `bundledManifest` is an unvalidated truthy flag | **Concern** (non-blocking) | `discovery.py:370-371`; `publishing.py:43` (`scene_engine_bridge_problems` does not check it) | Any administrator scene edit that adds a truthy `bundledManifest` (even `"false"`) turns any Area `available` without content. It should equal the Area's own `region_id` and name a known bundled manifest. |
| 5c | NAV-05 route matrix | **Concern** | `NAVIGATION_DESTINATION_MATRIX.md:37,115` @8e2604e8 | The matrix row says "**no primary card** until the 3D workshop is verified; not registered" and "Django WorldRegion is a separate follow-up". #318 is that follow-up, so the row needs updating: Django Area, DRAFT, publish after LAI 04 is verified. Also `age_bands = []` makes the Area available to **Sprouts** too, and D-NAV-01-A / D-NAV-02-A send Sprouts to a card adventure unless an owner waiver says otherwise (as for Wonderwild and Fossil Ridge). The band entry needs an owner decision before LAI 04 registers the row. |
| 6a | `ROBOT_RESCUE_COMPLETE` protected and server-verified | **Pass** | `@62d2ac00 protected_changes.py:96-98,128-136`; `client_changes.py:108-116`; test `:121-125,148-158` | Derived from the `robot-rescue` story's `completionWorldChange` at `robot-repair-reef` (STORY producer). The generic POST accepts it **only** with a completed `StoryProgress` for that story (`_verify_story`), and the bare forged POST returns 400 (tested). |
| 6b | No duplicate award and no new economy rule | **Pass** | diff touches no reward, inventory, quest or economy code | The key is read, never written, by #318. No reward on entry. |
| 6c | Doc wording | **Nit** | `docs/status/2026-12-08-lai-nav-d1-bolts-workshop-gate.md:19` | "The key is protected and story-produced, so the generic POST refuses it." It refuses it *without proof*. With a completed robot-rescue `StoryProgress` it accepts it (by design). `WORLD_CHANGE_INTEGRITY.md:61` is accurate. |
| 7 | Test gaps | **Concern** | `lai/apps/regions/tests/test_bolts_workshop_gate.py` (15 tests) | See "Test gaps" below. The biggest gap is the B1 route. |

### Blocking

- **B1. A secret Place leaks through `GET regions/` and `GET regions/{id}/adventures/` and is
  reported `available: true` while locked** (finding 2g). It violates deny-by-default and
  `PLAY_API.md:415`, and it contradicts the bootstrap's 404. It only shows once the Area is
  published, but publishing is the purpose of the record, and the 3D adapter and Android both read
  these routes.

### Non-blocking (fix in #318 if cheap, otherwise file a follow-up)

- N1 (2h): the parent launch ticket can be issued for a locked Area.
- N2 (4a): seed spawn `get_or_create` on an existing, administrator-edited Area: an uncaught
  `IntegrityError`, or re-creating a deleted default.
- N3 (4b): make the publish docstring, command help and status note match the guard: local, or the
  AWS dev bootstrap flag; never production.
- N4 (5b): validate `bundledManifest` (equals `region_id`, is a known manifest) in
  `area_problems` / scene checks.
- N5 (1c): the placeholder spawn `bw-door` (0, 0, yaw 0). Agree with LAI 04 on whether the
  manifest authors `bw-door` or the adapter ignores the server spawn for a bundled Area.
- N6 (5c): update the NAV-05 matrix row, and get an owner decision on the Sprout entry.
- N7 (6c): status-note wording.
- N8 (4c): the rollout note that the gate is inert until seeded and published.

### Recommended fixes

1. **B1.** Apply the Place lock where an Area is listed or described, in one place:
   - Either filter `visible_regions(child)` and `visible_region(child, id)` with `place_unlocked`
     (matching `islands/`: a secret Place is absent and the adventures route returns 404),
   - or keep the Area listed but locked: extend `RegionEntry.missing_prerequisites` with the
     Place's `unlockRequirement` key when there is no open session, so `available` is false.

   The first matches `PLAY_API.md:415` and the bootstrap's 404, and is the recommended option.
   Keep an open session visible in `resume` either way (G1/G2). Add a test that a locked child's
   `GET regions/` omits `bolts-workshop` and `GET regions/bolts-workshop/adventures/` returns 404.
   Check that the robot chapters still start from the story (`keys_its_story_unlocks`,
   `discovery.py:381-400`).
2. **N1.** In `create_launch`, also require `region_entry_open(child, region)` or an open session.
   Otherwise answer as for an unknown Area.
3. **N2.** Create the spawn only on the same `was_created` branch as the Area (or skip it when the
   Area already has a default), and turn `IntegrityError` into `SeedPrerequisiteMissing` with a
   clear message.
4. **N3.** Change "Development only (DEBUG on and a loopback database)" to also name the
   `LAI_DEV_BOOTSTRAP_PUBLISH` + `LAI_ENVIRONMENT=dev` path, and add a test that
   `DEBUG=True` with a non-loopback host is refused when the flag is off.
5. **N4.** `is_bundled_area`: `scene.get("bundledManifest") == region.region_id`, and add an
   `area_problems` check against the known bundled manifest ids.

### Test gaps

Server (#318):

- B1: `GET regions/` and `GET regions/bolts-workshop/adventures/` for a locked child, and for an
  unlocked child (`available: true`).
- Resume while locked: open a session, remove the key (or re-lock the Place), then check that
  `GET regions/bolts-workshop/` returns 200 and `POST …/session/` returns 200 with the same
  `sessionId` (G1/G2).
- A COMPLETED or ABANDONED session while locked: a new start returns 409.
- Another child's or a made-up `sessionId` on `sessions/{id}/resume/` for Bolt's: 404. Generic
  tests cover this, but there is no Bolt's assertion.
- An Area for the wrong age band (set `age_bands` to exclude the child's band) gets 404/409, and a
  RETIRED Area gets 404.
- Unlock through the real path: a completed robot-rescue `StoryProgress` with the generic POST
  (with `progressId`) gives 201, then the bootstrap returns 200. An incomplete `StoryProgress`
  gives 400. The test today writes the key with `record_world_change` (`:52-56`).
- The 200 bootstrap body contract: `region.regionId`, `region.scene.bundledManifest`,
  `region.scene.copy.title == "Bolt's Workshop"`, `spawn.checkpointId == "bw-door"`, no chests,
  `session` null before start.
- Publish guard: `DEBUG=True` with a non-loopback DB host and the flag off is refused.
  `test_publish_passes_the_admin_area_checks` (`:110-118`) only exercises the flag bypass.
- Seed re-run after an administrator changed the default spawn (N2).
- A locked Island or season-hidden Place: covered by the shared
  `test_navigation_unlock_gates.py`, but there is no Bolt's assertion. Optional.

For the pass 2 client adapter (LAI 04):

- Render the bundled scene only after the bootstrap's 200. On 404 show the locked card, with no
  manifest load or asset fetch. On a network error, fail closed.
- The registry row `bolts-workshop`: `gate: 'server'`,
  `prerequisite: { worldChange: 'ROBOT_RESCUE_COMPLETE' }` and a `lockedHint` (like
  `dragons-sanctuary`, `destinations.ts:249-258`), `returnTo: HARBOR`, title exactly
  "Bolt's Workshop". `resolveDestination` returns `locked` when the Place is absent from
  `islands/`.
- Direct URL and refresh to `explore/bolts-workshop` while locked: no scene and no session POST.
- Standard exits from the scene (#310): "Back to Welcome Harbor" (3D) and "Leave island". The
  harbor path `bolts-workshop-path` and the exit `bolts-workshop-harbor-exit` resolve through
  `harborHref`.
- The NAV-ENGINE-01 graph validator includes the `bolts-workshop` manifest, and its spawn agrees
  with N5.
- The Phaser `/world/bolts-workshop` route stays client-gated until it is retired. Confirm that
  no primary card links to it (matrix `:115`).

### Out of scope / not verified

- LAI 04's 3D manifest: the branch is not in the repository.
- LAI 08's auth review.
- Running #318's tests: this review is read-only by ticket rule. The author reports 15 new tests
  and 116 related tests passing on PostgreSQL 18. I did not reproduce that.

## Pass 2: server rework (#318 @ 815dfe33)

- **Ticket:** NAV-ENGINE-REV-04 (P0). Pass 2 covers the server rework only. LAI 04's client adapter
  has no SHA yet, and LAI-17 queues it as a separate pass.
- **Owner decisions applied (2026-12-08, relayed by the Manager):** continue the #318 review. LAI 12
  verifies the Navigation Engine contract, destination identity, unlock requirements and future-realm
  compatibility. LAI 08's auth approval does not replace this review. **Sprouts, option (a):** the
  Area is restricted by band, and Sprouts keep today's route (ADR-008 not waived).
- **Under review:** #318, `fix/LAI-NAV-D1-bolts-workshop-gate` @ `815dfe33`. Rework diff
  `82688d8a..815dfe33` (one commit, 9 files, +253/-40). Full change `62d2ac00..815dfe33` (two
  commits, 12 files, +651/-13). Read with `git show`, `git diff`, `git log` and `git grep` against
  the commits only. No checkout, no edit and no test run against the branch. I did not re-verify the
  author's claim that it merges cleanly with main `942dcf2f`.
- All `file:line` references are at `815dfe33`. The test file is
  `lai/apps/regions/tests/test_bolts_workshop_gate.py` (written `test:` below).

### Verdict

**Changes requested: one narrow blocking item (B2).**

- **B1 is fixed for every Area-scoped route:** the list, home, islands, adventures, launch point,
  launch ticket and redemption, Area NPCs and Area audio. All of them go through
  `discovery.visible_region` / `visible_regions`, and those now apply the Place's `unlockRequirement`
  and the band.
- The bootstrap and session start keep their own LAI-NAV-06 gate (`region_entry_open` unless the
  child has an open session). That gate is equivalent for lock and band, so neither route leaks. They
  are still a second copy of the rule (P2-3).
- **Sprouts are refused on every Area-scoped route**, even when unlocked, and their existing Place
  route is unchanged.
- **B2:** one route outside the Area scope still reaches Area content without the choke point. The
  Place-scoped NPC interaction and hint routes (`places/bolts-workshop/npcs/{npc}/interactions/…`)
  accept an NPC placed *inside* the Area, with no Area, lock or band check. Today it is latent: no NPC
  is placed in the Area yet. But it is the route-bypass case the ticket calls blocking, and it opens
  the day an administrator places Bolt in the 3D workshop. The fix is about two lines.
- Every pass-1 concern is either addressed or explicitly deferred to a named owner.
- The resume rule matches #290 G1/G2: only the child's own open session reopens a locked Area.
- The destination pattern can be reused for other realms with no per-realm gate code. The caveats are
  listed in the future-realm section below.

### 1. B1: every child-reachable route to the Area

The choke point is `discovery.visible_region` (`discovery.py:80-98`). It denies unless the Area is
published under an active, non-seasonal Place and Island (`_visible_regions`, `:55-61`), the band fits
the Island and the Area (`:93-94`), and the child either passes `region_entry_open` (Island travel and
season, Place unlock, `REGION_PREREQUISITES`; `:404-408` → `entry_open` `:433-462`) or has their own
open REGION session (`_has_open_session`, `:74-77`) (`:95`). The list form is `visible_regions`
(`:101-113`): the band plus `place_unlocked` (`_sees`, `:64-71`), or the child's own open session.

| # | Route (child-reachable) | Gate at 815dfe33 | Evidence | Through the choke point? | Locked / Sprout / own open session |
|---|---|---|---|---|---|
| R1 | `GET children/{c}/regions/` | `visible_regions` | `native_views.py:36-39`; `discovery.py:101-113` | **Yes** | Omitted / omitted / listed. `test:285-289,307-317` |
| R2 | `GET …/home/` (`recentRegion`, `nextRegions`) | `visible_regions` | `discovery.py:264` | **Yes** (inherits R1) | Omitted. No Bolt's test |
| R3 | `GET …/islands/` (Place → `area`) | Place: `place_unlocked` (`discovery.py:526`); Area: `visible_regions` | `discovery.py:510-511` | **Yes** | Place and Area absent / Place listed with `area: null` / listed. `test:231-239,314-316` |
| R4 | `GET …/regions/{id}/adventures/` | `visible_region` | `native_views.py:42-47` | **Yes** | 404 / 404 / 200. `test:255-289` |
| R5 | `GET …/regions/{id}/` (bootstrap) | `published_region` + `supports_band` + (`has_open_region_session` or `region_entry_open`) | `play_views.py:79-94`; `play.py:127-134` | **No, parallel gate** (equivalent for lock and band; see P2-3) | 404 / 404 / 200. `test:154-162,285-317` |
| R6 | `POST …/regions/{id}/session/` (start or resume) | `start_or_resume_region_session`: `supports_band`, published, `region_entry_open` for a new session only | `play_views.py:97-106`; `play.py:136-160` | **No, parallel gate** (equivalent; P2-3) | 409 / 409 / 200 with the same session. `test:154-162,285-317` |
| R7 | `POST …/regions/{id}/launch-points/{l}/start/` | `visible_region(…, resuming=…)`, then `region_entry_open` unless an ACTIVE Adventure session exists | `adventure_launch.py:49-79` | **Yes**, with the `resuming` bypass (P2-4) | 404 / 404 / resumes the child's own Adventure. The Bolt's test only probes `x`, a launch id that does not exist (P2-7) |
| R8 | `POST …/game-launches/` (parent ticket) | `visible_region` | `launch.py:56-71` | **Yes** (pass-1 N1 fixed) | 404 / 404 / 201. `test:285-305` |
| R9 | `POST game-launches/redeem/` | `visible_region` re-checked on redemption | `launch.py:74-111` | **Yes** | 409 `launch_ticket_invalid` after a lock. `test:319-327` |
| R10 | Game cookie routes (`game-session/`, region routes with the runtime grant) | Grant bound to the ticket's `region_id`; each route re-checks its own gate | `runtime_auth.py:122-150` | **Yes** (by R5, R6, R11, R12, R14) | Cannot be issued (R8/R9). An issued cookie opens nothing new after a lock |
| R11 | `GET …/regions/{id}/npcs/`, plus the Area interaction, choose/advance/end and hint routes | `NpcScopedView.initial` → `visible_region` | `npcs/api.py:53-61`; `npcs/urls.py:53,55` | **Yes** | 404 `area_not_found` / 404 / 200. List only: `test:255-289` |
| R12 | `GET …/audio/manifests/regions/{id}/` | `visible_region` | `audio/views.py:70-90` | **Yes** | 404 / 404 / 200. `test:255-289` |
| R13 | Session lifecycle `POST …/sessions/{s}/{pause,resume,complete,abandon}/`, and chest, puzzle, pickup and NPC-talk routes by session id | `get_child_session` (`for_child`) + `_require_published_region` | `play.py:627-660,740-760` | **N/A: own session only** | 404 for another child's id. A child with no Bolt's session has no id to name (G1/G2) |
| **R14** | **`POST …/places/bolts-workshop/npcs/{npc}/interactions/`, plus `…/{conv}/{choose,advance,end}/` and `…/hint/`** | `NpcScopedView.initial` place branch: Place `active` and Island `active` only. `published_character` accepts any placement in the Place, **including one inside its Area** | `npcs/api.py:62-67,76-88`; `npcs/published.py:47-54` (with `area=None`, only the Place is filtered); `npcs/views_dialogue.py:98,119`; `npcs/views_ai.py:49`; `npcs/urls.py:54,56` | **No: bypass (B2)** | Locked child: **200**. Sprout: **200**. This holds for any NPC whose published placement has `area = "bolts-workshop"` (`npcs/publishing/snapshot.py:225`) |
| R15 | `GET …/places/bolts-workshop/npcs/` (Place scene) | Place branch. Area placements are filtered out | `npcs/runtime.py:114-115` | N/A (no Area content) | Lists only Place-level placements. The Place itself is not lock-checked (P2-6, pre-existing) |
| R16 | `GET …/audio/manifests/places/bolts-workshop/` | Place and Island `active` only | `audio/views.py:58-67` | N/A (Place scope, no Area in the chain) | Pre-existing Place-level gap (P2-6) |
| R17 | AI NPC context (`areaTitle`) | Published Area by Place, no child check | `ai/services/npc.py:95`; `npcs/ai.py:169-173` | N/A | Exposes only the Area title ("Bolt's Workshop" = the Place title), and only once the child already talks to that NPC. Negligible |
| R18 | Step-Adventure catalogue and start for the Place (robot chapters; the Sprout route) | LAI-NAV-06 G2 (`adventure_views.py:91`) | not in the diff | N/A (Place scope) | Unchanged by #318 |

**B1 result.** Every route that resolves the 3D Area by `region_id` (R1-R4, R7-R12) now goes through
`visible_region` / `visible_regions`. R5 and R6 apply an equivalent gate. R13 is reachable only with
the child's own session id. R14 is the only route that reaches Area content without any of these
gates (B2).

### 2. Sprouts (owner option a)

- **Band restriction.** The seed sets `age_bands = ["PATHFINDER", "EXPLORER"]`
  (`bolts_workshop_seed.py:41-43,73-79`), asserted at `test:79-80`. Every gate checks the band
  *before* the unlock or open-session exemption: `discovery.py:93-94` (R1-R4, R7-R12),
  `play_views.py:85-86` (R5), `play.py:143` (R6). So an unlocked Sprout is refused, and `resuming=True`
  does not lift the band (`discovery.py:89`).
- **Route walk.** `test_an_unlocked_sprout_never_gets_the_3d_workshop` (`test:307-317`) finishes
  robot-rescue as a Sprout and asserts `DENIED` on R1, R4, R5, R6, R7 (probe only), R8, R11 and R12.
  It then asserts that the Place is still listed with `area: null` (R3). It does **not** cover R2
  (only through R1), R7 with a real launch point, R9, R11's interaction routes or R14. For R14 the
  Sprout answer is 200 (B2).
- **Existing route.** Nothing in the diff touches the Place page, the step-Adventure routes
  (`adventure_views.py`), the robot chapters' story exemption (`keys_its_story_unlocks`) or the client.
  Before #318 no Area existed under this Place, so `islands/` gave every band `area: null`. A Sprout
  still gets exactly that. **Pass.**
- **One gap in the list (P2-5).** `visible_regions` keeps any Area with an open session, whatever the
  band (`discovery.py:113`). `visible_region` does not (`:93-94`). Only a child whose band changes
  after opening a session would see the difference: listed, but 404 on bootstrap. That is not a
  Sprout path (a Sprout can never open one here), so it is non-blocking.

### 3. Pass-1 concerns

| Pass 1 | Concern | Status at 815dfe33 | Evidence |
|---|---|---|---|
| B1 (2g) | Secret Area leaks in the list and adventures | **Fixed** (R1-R4) | `discovery.py:64-71,80-113`; `test:285-305` |
| N1 (2h) | Launch ticket for a locked Area | **Fixed**: issue 404, redemption refused after a lock | `launch.py:60,93`; `test:285-289,319-327` |
| N2 (4a) | Seed re-run: crash, or re-creating a deleted default spawn | **Fixed** for (a) and (b): the seed returns early once the Area exists. **(c) remains:** an administrator Area under the Place with another `region_id` still raises an uncaught `IntegrityError` (`regions_one_area_per_place`). Rare, rolls back, non-blocking | `bolts_workshop_seed.py:69-71`; `test:83-95` |
| N3 (4b) | Publish can reach the deployed AWS dev database | **Fixed**: `assert_local_database` needs `DEBUG` on *and* a loopback DB host. The AWS dev flag no longer opens it. Deployed hosts run `production` settings with `DEBUG = False` (`config/settings/production.py:23`), and the env renderer refuses `DEBUG` from SSM (`scripts/aws/native/render-env-native.sh:23`). Docstring and status note match | `bolts_workshop_publish.py:1-6,20-31`; `test:109-123` (includes DEBUG on with a non-loopback host) |
| N4 (5b) | `bundledManifest` is any truthy value | **Partly fixed**: it must equal `region_id`. **Deferred:** checking it against the known bundled-manifest ids in `area_problems` needs a manifest registry (NAV-ENGINE-02, §5) | `discovery.py:392-401`; `test:241-250` |
| N5 (1c) | Placeholder spawn `bw-door` | **Deferred to LAI 04's adapter** (author). The seed docstring records it | `bolts_workshop_seed.py:24` |
| N6 (5c) | NAV-05 matrix row and the Sprout entry | **Sprout entry decided (option a) and implemented. Row deferred to LAI 05** (author) | `bolts_workshop_seed.py:41-43` |
| N7 (6c) | Status-note wording | **Fixed** and accurate | `docs/status/2026-12-08-lai-nav-d1-bolts-workshop-gate.md:20-21` |
| N8 (4c) | Rollout note: inert until seeded and published | **Addressed** (seed docstring and status note: DRAFT, nothing changes until an administrator publishes). The plan should still say that the bootstrap returns 404 for every child until then | `bolts_workshop_seed.py:19-22`; status note `:6-13` |

### 4. Resume rule (#290 G1/G2)

#290 (`142a7deb`): G1 means a *new* 3D Area session, bootstrap or launch-point start needs the
Island, Place and band rules. G2 applies the same to a new step Adventure (with the story-chapter
exemption). In both cases an open (ACTIVE or PAUSED) session always resumes.

- **Only the child's own session counts.** `_has_open_session` filters `child=child`
  (`discovery.py:74-77`). So does `has_open_region_session` (`play.py:127-134`). The list's
  `open_ids` uses `child=child` (`discovery.py:106-110`). The launch-point `resuming` check uses
  `child=child` (`adventure_launch.py:53-59`). No route takes a session id from the client to decide
  the lock. The routes that do take a session id resolve it with `for_child` (`play.py:627-635`) and
  return 404 for anyone else's. A sibling's or another family's open session opens nothing.
  **Pass.**
- **A COMPLETED or ABANDONED session does not reopen.** `OPEN_STATUSES` only. `resume` is allowed
  only from PAUSED (`play.py:619-624`). **Pass.**
- **Launch-point resume fix** (`adventure_launch.py:49-79`, from the author's failing test
  `test_navigation_unlock_gates.py:196`). `resuming` is true only if *this child* has an ACTIVE
  `ADVENTURE` session for the Adventure behind *this* launch id in *this* region. Both conditions sit
  in one `filter()` call, so they join the same launch-point row. The band still applies.
  **Pass, one note (P2-4):** the exemption does not ask whether that session was started from the
  Area. A locked child who is mid-way through a robot chapter started from the story (G2 exemption)
  would get 200 from a Bolt's launch point for that chapter, if LAI 04 authors one. The response
  confirms the Area exists, but it opens no Area session, no bootstrap and no scene. It is the
  child's own session, so it meets G1/G2 as worded. Non-blocking.
- **Gap, seasonal or inactive while resuming (P2-2).** Since #318, Area NPCs (R11) and audio (R12)
  use `visible_region`. Its open-session exemption is checked *after* `_visible_regions()` has already
  dropped a seasonally hidden Place, or an Area whose Island went inactive. The bootstrap (R5) has no
  such filter. So a child resuming an open session in a `WINDOW_ONLY` Place after the window closes
  gets the scene (200), but its NPCs and audio now return 404. Before #318, NPCs and audio answered
  200. This does not affect Bolt's Workshop (home Island, no seasonal event). It does weaken
  "a save is never taken away" for seasonal realms. Non-blocking for #318. Fix it with P2-3.

### 5. Future-realm compatibility (server side)

**Can another realm reuse this pattern with no per-realm server code?** Yes for the gate. Partly for
the tooling.

| Element | Data or code | Reusable as is? |
|---|---|---|
| Secret Place (`source.unlockRequirement.changeKey`) | Content export / Admin (ADR-047) | Yes: `place_unlocked` (`discovery.py:349-356`) is generic |
| Django Area under that Place | `WorldRegion` row (seed or Admin) | Yes. At most one Area per Place (`regions_one_area_per_place`) |
| Band restriction | `WorldRegion.age_bands` | Yes: every gate applies `supports_band` |
| Choke point | `visible_region(s)` | Yes, no slugs in it. But see P2-3 (R5/R6 are a parallel copy) and P2-8 (the list ignores the Island travel rule) |
| Bootstrap gate | `RegionView` / `start_or_resume_region_session` | Yes, generic |
| Unlock key protection | Story `completionWorldChange` → protected key (pass 1, 6a) | Yes for story-produced keys. Quest keys use the existing server-only path |
| Bundled-manifest marker | `scene.bundledManifest == region_id` | Yes, generic (`discovery.py:392-401`). No registry of known manifests (N4) |
| Area-level prerequisite (an Area needs another one finished) | `REGION_PREREQUISITES` dict | **No: code** (`discovery.py:382-384`). Bolt's does not use it |
| Seed / publish | `bolts_workshop_seed.py`, `bolts_workshop_publish.py`, two management commands | **Per realm**: one copy per Area, as for Firepeak, the Heart, North Pole and Crocodile Creek. They are convenience only: an administrator can create and publish the Area in Admin with the same `area_problems` checks |

**Bolt-specific items (hard-coded):** `REGION_ID` / `PLACE_SLUG` `bolts-workshop`, `UNLOCK_KEY`
`ROBOT_RESCUE_COMPLETE` (used by the seed docstring and tests only; the gate reads the Place's
`source`), `TITLE`, `SPAWN_ID` `bw-door` (placeholder), `AGE_BANDS`
(`bolts_workshop_seed.py:36-43`); `seed_bolts_workshop` and `publish_bolts_workshop`.
`assert_local_database` (`bolts_workshop_publish.py:20-31`) is a stricter guard than the shared
`treasure_rush_publish.assert_development_environment`. It should become the shared guard for every
"bundled Area" publish, not a Bolt's copy. No Bolt's slug appears in `discovery.py`, `play*.py`,
`launch.py`, `npcs/api.py` or `audio/views.py`.

**Limits a future realm will hit (none affects Bolt's Workshop):**

- **P2-8: the list ignores Island locks.** `visible_regions` → `_sees` (`discovery.py:64-71`) checks
  the band and `place_unlocked`, but not `island_unlock` (`travelRequirement`) or the Island's
  seasonal visibility. An Area on a travel-locked Island (today Creature Care Cove,
  `content/exported/islands.json:204-210`, which has no Area) would be listed with `available: true`
  while R5 returns 404. That is B1's mismatch, one level up. This was pre-existing before #318 and is
  latent today. It must be fixed before any Area is created on a locked Island. Simplest fix: use
  `entry_open` (or the band plus `region_entry_open` minus `REGION_PREREQUISITES`) in `_sees`.
- `unlockRequirement` supports only a single `changeKey`. An "any of" or "all of" rule needs a schema
  change (Islands already have `anyOfChangeKeys`).
- A malformed or missing `unlockRequirement` reads as **open** (pass 1, 2f). Admin validation should
  reject a malformed one.

**Mapping onto NAV-ENGINE-02 (world graph and resolvers).** That card must provide:

1. **Destination identity = `region_id` = the manifest `regionId`.** For a 3D destination the
   registry row is keyed by the Place slug, and the Area is found through it (one Area per Place).
   Bolt's uses `region_id` = Place slug. A future realm may not, so the registry must store both and
   never derive one from the other.
2. **Lock state comes only from the server.** The resolver's `locked` state for a `gate: 'server'`
   row is "absent from `islands/`, or `area: null` for this band", never a client-side key check. The
   `lockedHint` lives on the registry row (the server does not return it, by design).
3. **One manifest registry.** It provides the "known bundled manifests" list that N4's
   `area_problems` check needs, and that `destinations()` in the NAV-ENGINE-01 graph validator should
   read instead of `AppRoutes.tsx` (`graph-validation.md:77` @eeee2ba5).
4. **Band-aware scenes.** The graph already models `<regionId>@<band>`. A band missing from
   `WorldRegion.age_bands` must resolve to the Place route (the Sprout case), not to a 3D scene. The
   registry needs a per-band fallback route.

**Mapping onto NAV-ENGINE-04 (portals and spawns).** That card must provide:

1. **Spawn authority.** Either the manifest's first authored checkpoint wins for a bundled Area (and
   the server's `SpawnPoint` is ignored), or the server spawn must name a manifest checkpoint. Today
   they can disagree: `bw-door` at (0, 0, yaw 0) is a placeholder (N5). A graph-validator rule should
   check that the server's default `checkpoint_id` exists in the manifest.
2. **Portals into a gated Area.** A portal (for example `bolts-workshop-path`) must resolve through
   the server-locked destination row and never through a direct `explore/{regionId}` navigation. A
   portal target never confers access: the bootstrap's 200 is the only door.
3. **Return portals.** These are the #310 standard exits ("Back to Welcome Harbor", "Leave island").
   Nothing about them is needed on the server record.

**What the client adapter pass (LAI 04) must check, server-side contract only:**

- Render only on R5 = 200 (and only after `scene.bundledManifest == regionId`). On 404, show the locked
  card. On any other error, fail closed. Do not POST R6 before R5 = 200.
- Treat `islands/` returning `area: null` (Sprout, or not unlocked) as "use the Place route". Never
  fall back to the Phaser or 3D route on the client.
- Fetch NPCs only through the Area route (R11), never the Place route (R14), for any NPC inside the
  scene.
- Spawn agreement with the server (N5, NAV-ENGINE-04 item 1).
- A launch point that LAI 04 authors inside the scene goes through R7. It must not offer a chapter
  that the story already offers outside the Area without an owner decision (P2-4).

### Findings (pass 2)

| # | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| **P2-1 (B2)** | The Place-scoped NPC interaction, action and hint routes accept an NPC placed inside the Area, with no Area, lock or band check. A locked child or a Sprout can talk to an NPC in Bolt's Workshop through `places/bolts-workshop/npcs/{npc}/interactions/` (and the hint route can call Bedrock). Latent until an administrator places an NPC in the Area. It contradicts the author's "NPCs inherit the choke point" and `PLAY_API.md:106`'s "every route … applies the same rule" | **Blocking** | `npcs/api.py:62-67,76-88`; `npcs/published.py:47-54`; `npcs/views_dialogue.py:98,119`; `npcs/views_ai.py:49`; contrast `npcs/runtime.py:114-115` | On the Place scope, accept only placements with `area is None` (in `published_character` and the `placementKey` check). This matches the Place scene. Test: an NPC placed in the Bolt's Area answers 404 on the Place interaction route for a locked child, an unlocked Sprout and an unlocked Pathfinder |
| P2-2 | The open-session exemption in `visible_region` is applied after the season and Island-active filter. A resumed session in a seasonally hidden Place keeps its scene (R5) but loses NPCs (R11) and audio (R12), which answered 200 before #318. Launch tickets (R8) were already refused there | Non-blocking (no effect on Bolt's) | `discovery.py:55-61,90-95`; `play_views.py:84-90` | Check the own open session against `published_region` plus the band before `_visible_regions` (as R5 does), or fold into P2-3 |
| P2-3 | "Single choke point" is two copies of one rule: R5 and R6 use `published_region` + `supports_band` + `region_entry_open`, not `visible_region`. The rule is equivalent today for lock and band, but it already diverges for seasonal and inactive Islands (P2-2) and for the World band with an open session. The docs (`PLAY_API.md:106`, `discovery.py:82-87`) say there is one | Non-blocking | `play_views.py:79-106`; `play.py:136-160`; `discovery.py:80-98` | Have R5 and R6 call `visible_region` (or one shared predicate), so NAV-ENGINE-02's resolver mirrors exactly one server rule |
| P2-4 | The launch-point `resuming` check exempts any ACTIVE Adventure session the child has for that launch point's Adventure, even one started outside the Area (a robot chapter started from the story). It confirms the Area exists to a locked child. Own session only, so it meets G1/G2 | Non-blocking | `adventure_launch.py:53-61` | Optional: require the session to have been started from this launch point or region. Or an owner note that this is intended |
| P2-5 | `visible_regions` keeps an Area with an open session whatever the band. `visible_region` refuses it. So a child whose band changes sees it listed, but R5 returns 404 | Non-blocking | `discovery.py:93-94` vs `:113` | Apply the band before `open_ids` in the list |
| P2-6 | The Place-scoped NPC scene (R15) and Place audio (R16) for a secret Place ignore `unlockRequirement`. Place level, not the Area. Pre-existing for every secret Place | Pre-existing, non-blocking | `npcs/api.py:62-67`; `audio/views.py:58-67` | Follow-up: apply `place_unlocked` on the Place scope (secret-Place deny-by-default) |
| P2-7 | Test gaps (below). The most important one is that the launch-point row of the route walk is vacuous: it probes a launch id `x` that does not exist, so it returns 404 for every child | Non-blocking | `test:255-305` | See "Pass 2 test gaps" below |
| P2-8 | `visible_regions` ignores Island travel locks and Island seasons, so an Area on a locked Island is listed as available while the bootstrap returns 404 | Pre-existing; future-realm must-fix | `discovery.py:64-71`; `islands.json:204-210` | Use `entry_open` in `_sees` (§5) |
| P2-9 | Seed case (c): an administrator-made Area under the Place with another `region_id` gives an uncaught `IntegrityError` | Non-blocking | `bolts_workshop_seed.py:69-79` | Also return early (or raise `SeedPrerequisiteMissing`) when the Place already has an Area |
| P2-10 | `PLAY_API.md:106` and the status note say that every route resolving one Area applies `visible_region`. Not true of R5, R6 or R14 | Nit | `docs/PLAY_API.md:106`; status note `:35-38` | Correct it together with P2-1 / P2-3 |

### Blocking

- **B2 (P2-1).** The Place-scoped NPC interaction and hint routes reach NPCs placed inside the Bolt's
  Area without the choke point: for a locked child, and for a Sprout even when unlocked. Fix it before
  any NPC placement in the Area is published. The fix is small and local to `npcs/api.py` and
  `npcs/views_dialogue.py`.

### Non-blocking

P2-2 to P2-10. P2-3 and P2-8 should be done before NAV-ENGINE-02 builds its resolver on the server
rule. P2-6 and P2-8 are pre-existing and can be follow-up cards.

### Pass 2 test gaps

- **R7, a real launch point:** publish a launch point in the Bolt's Area. Then check: locked → 404,
  unlocked Sprout → 404, unlocked Pathfinder → 201, and locked with the child's own ACTIVE Adventure
  session → 200 (P2-4 documented).
- **R14 (B2):** an NPC placed in the Area, for the Place interaction, action and hint routes. Each
  must return 404 for a locked child, a Sprout and an unlocked Pathfinder. And R11's interaction
  routes (not just the list) must return 404 when locked.
- **Resume after a lock, for Bolt's:** start a session unlocked, delete the key. Then: R1 lists it,
  R5 = 200, R6 = 200 with the same `sessionId`, R4, R11 and R12 = 200. A sibling still gets 404 on all
  of them. (Generic coverage exists at `test_navigation_unlock_gates.py:154-196`, but no Bolt's
  assertion.)
- **Session lifecycle (R13):** another child's `sessionId` on `sessions/{id}/resume/` → 404. A
  COMPLETED Bolt's session while locked: R6 returns 409.
- **Seasonal Place with an open session:** R11 and R12 should stay 200 (P2-2). This would fail today.
- **Home (R2):** `recentRegion` and `nextRegions` never name `bolts-workshop` for a locked child.
- **Unlock through the real path** (pass-1 gap, still open): a completed robot-rescue
  `StoryProgress` → generic POST 201 → R5 = 200. The tests still use a direct
  `record_world_change` (`test:51-56`).
- **The 200 bootstrap body contract** (pass-1 gap, still open): `regionId`,
  `scene.bundledManifest`, `scene.copy.title`, `spawn.checkpointId`.
- **Seed case (c)** (P2-9). **RETIRED Area → 404** (pass-1 gap, still open).

### Out of scope / not verified (pass 2)

- LAI 04's client adapter: no SHA yet. LAI-17 queues it as a separate pass.
- LAI 08's auth approval: noted, not relied on.
- The author's test runs ("2,393 passed, 1 failed, now fixed; 75 passed") and the clean merge with
  `942dcf2f`: not reproduced. This review is read-only by ticket rule. The full suite was not
  reported as re-run after the launch-point fix.
- The child asset resolver (`children/{c}/assets/`) is not region-scoped. Whether Bolt's 3D assets
  can be fetched before R5 = 200 is a client-adapter question.

## Pass 3: B2 and spawn delta (#318 @ 10853474)

- **Ticket:** NAV-ENGINE-REV-05 (P0), the delta pass after NAV-ENGINE-REV-04 (pass 2, #319 @
  `9b3bee5c`). LAI 04's client adapter is still a separate, later pass.
- **Under review:** #318, `fix/LAI-NAV-D1-bolts-workshop-gate` @ `10853474`. Delta `815dfe33..10853474`,
  two commits: `9f8b986d` (B2 fix and route-walk tests) and `10853474` (seed spawn). Read with
  `git show`, `git diff`, `git log` and `git grep` against the commits only. No checkout, no edit and
  no test run against the branch. I did not re-verify the clean merge with main `942dcf2f`, LAI-17's
  "493 passed" at `9f8b986d`, or the author's "158 passed".
- All `file:line` references are at `10853474`. `test:` means
  `lai/apps/regions/tests/test_bolts_workshop_gate.py`.

### Verdict

**Acceptable from the Navigation Engine side (server side): no blocking items remain.** Not merged, not
owner-accepted.

- **B2 (P2-1) is fixed on every Place-scope NPC route.** The list, interaction start,
  choose/advance/end and hint routes all decide reachability in `published_character`, and that
  now keeps only Place-level placements on a Place route.
- **No second lookup lets an Area-only NPC through.** Two secondary lookups still read the
  unfiltered Place list (P3-1, P3-2), but both run *after* `published_character` has returned 404
  for an Area-only NPC. So neither is a bypass. They matter only for an NPC placed both at Place
  level and inside the Area. Nits.
- **The route walk now covers the REV-04 gaps** for a real launch point, the Area NPC interaction,
  the Place NPC list and interaction, and Sprouts refused even when unlocked. The `place-npc-talk`
  row would fail in all three walk tests without the fix.
- **Spawn: create-only is kept, but the match is unverified.** The manifest checkpoint
  `bolts-workshop:door` is **not in the repository** at `10853474`, main `942dcf2f` or any ref
  (P3-4). The seed values are consistent with the author's description, and nothing else.
- **Nothing else changed.** The delta touches 4 files. P2-2 to P2-10 are unchanged.

### 1. B2: every Place-scope NPC route

The Place routes are registered at `npcs/urls.py:17,54,56` through `_interaction_routes`
(`:22-48`): `places/{p}/npcs/`, `…/{npc}/interactions/`, `…/{conv}/{choose,advance,end}/` and
`…/{conv}/hint/`. The Place branch of `NpcScopedView.initial` sets `Scope(place, area=None)` after an
`active` Place and Island check only (`npcs/api.py:62-68`).

**The fix** (`npcs/api.py:85-93`). `release.placements(place=…, area=None)` returns every placement
in the Place, Area placements included, because `area=None` means "no area filter"
(`npcs/published.py:47-54`). On a Place scope, the fix now keeps only `p.get("area") is None`
(`api.py:87-91`). This is the predicate `runtime.scene` uses (`npcs/runtime.py:114-115`). The snapshot
key is `area`, the key `published.py:52-53` and `runtime.py:115` already read, so the filter is not a
no-op. On an Area scope it is unchanged (`api.py:86`, `area=scope.area`).

| # | Place route | Lookup that decides reachability | Evidence | B2 |
|---|---|---|---|---|
| R15 | `GET places/{p}/npcs/` | `runtime.scene`, Place branch, `area is None` | `views_runtime.py:43-50`; `runtime.py:114-115` | Already filtered (unchanged) |
| R14a | `POST …/{npc}/interactions/` | `_character_and_release` → `published_character` | `views_dialogue.py:95-103,106-123` (`:98`, `:116`) | **Fixed** |
| R14b | `POST …/{conv}/{choose,advance,end}/` | same | `views_dialogue.py:126-135` (`:135` → `:98`) | **Fixed** |
| R14c | `GET`/`POST …/{conv}/hint/` | `_character` → `published_character` | `views_ai.py:48-54,66-82` (`:49`) | **Fixed** (and so is the Bedrock call behind it) |

A conversation id started on the Area route does not help on the Place route: the action and hint
views call `published_character` before they look at the conversation (`views_dialogue.py:135`,
`views_ai.py:67,77`). So a Place-scope request for an Area-only NPC is 404 `npc_not_found` before
any conversation state is read.

**Every other consumer of `release.placements(` and `published.current()`**
(`git grep` at `10853474`, non-test):

| Consumer | Scope | Bypass? |
|---|---|---|
| `npcs/api.py:72,86` | The fixed check | No: this is the choke point |
| `npcs/runtime.py:115,117` | Place and Area scenes | No: already filtered |
| `npcs/views_runtime.py:18` | Release for the catalog and scenes | No: scenes as above. Catalog: P3-3 |
| `npcs/views_dialogue.py:119` | `placementKey` check on interaction start | **Not a bypass** (P3-1): runs after `:98`, only narrows |
| `npcs/ai.py:153-158` | `place_context` (`ABOUT_HERE` titles) | **Not a bypass** (P3-2): reached only after `views_ai.py:49` |
| `npcs/castle_flavour.py:41` | Quill castle lines, fixed NPC, no Place or Area scope | N/A |
| `npcs/speech.py:94` (via `speech/services.py:156-175`) | Spoken authored node by reference | Not a Place route, no placement check at all (P3-3, pre-existing) |
| `ai/management/commands/ai_live_check.py:449` | Operator command | N/A (not a child route) |

**B2 result: fixed.** Each Place-scope interaction, action and hint route reaches an NPC only
through `published_character`, and that now applies the same Place-level rule as the Place scene. An
NPC placed only inside the Bolt's Area answers only on `regions/bolts-workshop/npcs/…`, which goes
through `discovery.visible_region` (`api.py:53-61`) and applies the Place unlock and the Area band.

### 2. Route-walk tests

`9f8b986d` adds the `furnished` fixture (`test:265-291`) and extends `region_routes`
(`test:294-321`), `DENIED` (`test:324-336`) and the three walk tests (`test:339-373`).

| REV-04 gap | Now | Evidence | Would it fail without the fix? |
|---|---|---|---|
| R7 probed a launch id `x` that does not exist (P2-7) | A real published `AdventureLaunchPoint` `bw-bench` in the Area, on an active Adventure moved to the Place for the test. The Adventure admits Pathfinders and Sprouts (`age_bands__contains`), so the Sprout 404 comes from the Area band, not from the Adventure | `test:273-286,309-311`; locked 404, unlocked 201, Sprout 404 (`:328,352,369`) | N/A (B1 row). It is no longer vacuous: unlocked gives **201** |
| R11's interaction route (not only the list) | `area-npc-talk` with a real NPC `bw-helper` placed in the Area (`make_placement(…, region=region)`) and published | `test:287-290,315`; 404 / 200 / 404 (`:332,356,369`) | N/A (B1 row). The unlocked 200 proves the NPC and dialogue work, so the Place 404 is not caused by a broken fixture |
| R14 (B2) | `place-npc-talk` for that NPC on `places/bolts-workshop/npcs/bw-helper/interactions/` | `test:302,319`; **404 for all three** (`:334,359,369`) | **Yes, all three.** Without `api.py:87-91`: the Place check passes (`bolts-workshop` is an active Place, `api.py:62-68`). The character has `age_bands = []` (`npcs/tests/helpers.py:89-107`), so it is eligible for every band (`published.py:93-95`). Its placement's `place` is the Area's Place (`helpers.py:120-132`), so it is in `placements(place=…)`. Start then answers 200, as `area-npc-talk` does for the unlocked Pathfinder. This matches the author's "200 for all three" |
| R15 | `place-npc-listed` (the NPC id is in the Place scene's `characters`) | `test:304,317-318`; `False` for all three | **No.** `runtime.py:115` already filtered it before the fix. It is a regression guard, not a test of B2 |
| Sprouts refused when unlocked | `test_an_unlocked_sprout_never_gets_the_3d_workshop` now uses `furnished`, finishes robot-rescue as a Sprout and asserts `DENIED` on every row, including `launch-point`, `area-npc-talk` and `place-npc-talk`. The Place is still listed with `area: null` | `test:364-373` | Yes, through `place-npc-talk` (200 without the fix) |

The unlocked-Pathfinder test now asserts the whole dict (`test:348-361`), not a filtered subset, so
a new row cannot be skipped silently. The locked test keeps `not sessions(child).exists()`
(`test:342`). So does the Sprout test (`test:370`).

**Still not covered (non-blocking, P3-5):** the Place **action** (`choose/advance/end`) and **hint**
routes for the Area NPC are not walked. They need a conversation id, which a Place start never
returns for that NPC. They go through the same `published_character` call (§1), so the code covers
them, but no assertion does. The other pass-2 test gaps are unchanged: P2-4's "locked with own ACTIVE
Adventure session → 200", resume after a lock, R13, the seasonal Place (P2-2), R2, the real unlock
path, the bootstrap body, seed case (c) and a RETIRED Area.

### 3. Spawn (`10853474`)

- **Change.** `SPAWN_ID` changes from `bw-door` to `door`, and
  `SPAWN = {"label": "the workshop door", "x": -8.5, "z": 0.0, "yaw": 1.5708}`
  (`bolts_workshop_seed.py:40-44`). The seed creates the spawn with `**SPAWN` (`:86-92`). The test
  asserts one default spawn, `str(spawn) == "bolts-workshop:door"`, and those four values
  (`test:83-86`). `yaw` 1.5708 is π/2 rounded (error 3.7 × 10⁻⁶ rad). `git grep bw-door` at
  `10853474` finds no remaining reference.
- **Manifest match: not verifiable in the repository.** `git grep "bolts-workshop:door"` at
  `10853474`, main `942dcf2f` and this branch's `HEAD` finds only the seed, its test and the status
  note. `git log --all -S "bolts-workshop:door"` returns only `10853474` itself. The only client
  `door` is a kit-piece asset id (`react/src/features/island-map/three/assets/manifest.ts:44`), not a
  checkpoint. LAI 04's bundled manifest for `bolts-workshop` is on no ref in this repository. The
  values (x -8.5, z 0, yaw π/2) match the author's description of it, and nothing more can be
  checked. The author's claim that the client ignores the server spawn for a bundled Area also needs
  the adapter, which is not here.
- **Create-only: kept.** The early return when the Area exists (`bolts_workshop_seed.py:73-76`) comes
  before any write, and the spawn is created only on the create path (`:77-92`).
  `test_the_seed_is_create_only_and_keeps_an_administrators_edits` is unchanged (`test:89-101`) and
  still asserts that an administrator's renamed and moved spawn survives a re-run. **Consequence
  (expected):** a database seeded at `815dfe33` or earlier keeps `bw-door` at (0, 0, yaw 0). A re-run
  does not move it. Only a fresh seed, or an administrator edit, gets `door`.
- **N5 / NAV-ENGINE-04 item 1.** The server spawn now *names* the claimed manifest checkpoint, which
  is the "server spawn must name a manifest checkpoint" option. Agreement is still to be confirmed
  in LAI 04's adapter pass, ideally by the graph-validator rule from §5 (the server's default
  `checkpoint_id` exists in the manifest).

### 4. Nothing else changed

`git diff --stat 815dfe33..10853474`: 4 files, +112/-24.

- `9f8b986d`: `lai/apps/npcs/api.py` (+5, the fix and comment only), the test file (+85/-16) and the
  status note (+15).
- `10853474`: `lai/apps/regions/bolts_workshop_seed.py` (+9/-8), the test file (+4) and the status
  note (+10).

There are no changes to `discovery.py`, `play*.py`, `launch.py`, `adventure_launch.py`,
`audio/views.py`, `npcs/views_dialogue.py`, `npcs/ai.py`, `npcs/runtime.py`, `npcs/published.py`,
migrations, the client or the docs under `docs/` other than the status note.

**Pass-2 items at `10853474`:**

| Item | Status |
|---|---|
| P2-1 (B2) | **Fixed** in `published_character`. The suggested `placementKey` filter was not applied: see P3-1 (not needed for B2) |
| P2-2, P2-3, P2-4, P2-5, P2-6, P2-8, P2-9 | Unchanged (no code in the delta touches them) |
| P2-7 | **Partly fixed:** R7, R11 interaction and R14 start are covered (§2). The rest is listed in P3-5 |
| P2-10 | Partly addressed. The status note now describes B2 (`docs/status/…-gate.md:53-65`). `docs/PLAY_API.md:106` is unchanged and still says every route applies `visible_region`. R5 and R6 still use the parallel gate. R14 no longer reaches the Area at all |
| §5 "Bolt-specific items" | `SPAWN_ID` is now `door` (no longer a placeholder by the author's account; unverified, §3) |

The status note's other claims are not verified here: the client writes reviewed and "158 passed"
(`docs/status/…-gate.md:63-76`). The client part belongs to LAI 04's adapter pass.

### Findings (pass 3)

| # | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| P3-1 | The `placementKey` check on interaction start still reads the unfiltered Place list. It runs after `published_character` and only narrows, and `placement_key` is not used after the check (`state.start` does not take it). So it is not a bypass. For an NPC placed both at Place level and in the Area, a Place route accepts the Area placement's key, which confirms that key exists | Nit | `npcs/views_dialogue.py:117-121` (after `:98`; `:122`) | Use the same Place-level filter. Better: one helper (`scope_placements(release, scope)`) used by `runtime.scene`, `published_character`, this check and P3-2, so the rule exists once |
| P3-2 | `ai.place_context` reads the unfiltered Place list. On a Place route, for an NPC placed both at Place level and in the Area, `ABOUT_HERE` can take the Area placement and add `areaTitle`. Same exposure as pass-2 R17 (negligible: the Bolt's Area title is the Place title) | Nit | `npcs/ai.py:153-158,169-174`; reached via `views_ai.py:49,79-80` | Same helper as P3-1 |
| P3-3 | Two NPC lookups have no scope at all and so ignore the Area gate: the child NPC catalog lists every band-eligible published character, whatever its placement, and a spoken `npcDialogueNode` reference voices any published node with a band check only. A locked child can learn that an Area NPC exists and hear an authored line if it names the node. Neither starts an interaction. Pre-existing, outside the Place routes and B2 | Pre-existing, non-blocking | `npcs/runtime.py:77-87`; `speech/services.py:156-175` → `npcs/speech.py:89-102` | Follow-up card: limit the catalog to characters placed in scopes the child can see, and require a node from the child's own conversation (or a visible scope) for `npcDialogueNode` |
| P3-4 | The manifest checkpoint `bolts-workshop:door` is not in the repository, so the spawn match cannot be verified. Create-only is kept | Non-blocking (the author says the client does not read the server spawn for a bundled Area) | §3; `bolts_workshop_seed.py:40-44,73-92`; `test:83-86,89-101` | Confirm in LAI 04's adapter pass. Add the graph-validator spawn rule (NAV-ENGINE-04 item 1) |
| P3-5 | Test gaps: the Place action and hint routes for an Area NPC are not walked. `place-npc-listed` passes with or without the fix. The other pass-2 gaps remain (§2) | Non-blocking | `test:294-373` | Optional: start a conversation on the Area route, then call the Place `advance/` and `hint/` with that id, and expect 404 |

### Blocking

None. B2 is fixed.

### Non-blocking

P3-1 to P3-5, plus P2-2 to P2-6 and P2-8 to P2-10 from pass 2 (unchanged). P2-3 and P2-8 should
still be done before NAV-ENGINE-02 builds its resolver on the server rule.

### Out of scope / not verified (pass 3)

- LAI 04's bundled manifest and client adapter: not in the repository (P3-4).
- Test runs: LAI-17's 493 passed at `9f8b986d` and the author's 158 passed were not reproduced.
  This review is read-only by ticket rule. No test result covers `10853474` itself (one added
  assertion block, `test:83-86`).
- The clean merge with main `942dcf2f`: not re-verified (only `git show`, `git diff` and `git log`
  were allowed).
- Merge, owner acceptance and posting on #318: LAI-17 and the owner.

---

## Pass 4: client adapter (#327 @ e5ba48b6, code 6a850b51)

- **Ticket:** NAV-ENGINE-REV-08b (P0), a re-run of NAV-ENGINE-REV-08, which produced no review. This
  is the client adapter pass that passes 1 to 3 deferred to (P3-4, §5 "What the client adapter
  pass must check").
- **Under review:** draft #327 (LAI 04), `feature/LAI-NAV-04B-bolts-workshop-3d`. Head `e5ba48b6`.
  Code `6a850b51`, one commit on #318 @ `10853474`. Its own delta `10853474..6a850b51` is 25 files,
  client and generated content only, with no `lai/` change.
- **Main:** I read it as merged with main. `e5ba48b6` already contains main `2db57c58` (#234, #289,
  #310, #331). I also checked current main `8c888709`: `git merge --no-commit origin/main` on a
  detached worktree at `e5ba48b6` was **clean**, and only `docs/PLAY_API.md` auto-merged. The extra
  main commits (#305, #298, #341) touch none of the files below. I did not re-review the generated
  `content/exported/manifest.json` or `tests/golden/director-content.json`.
- **Method:** read-only review (`git show`, `git diff`, `git log`, `git grep`, `git merge-tree`), plus
  targeted test runs on that temporary detached merge worktree, which has since been removed. Nothing
  was committed or pushed, and nothing was posted.
  - `cd react && npx vitest run` on 11 files: **10 files passed, 156 tests passed, 0 failed.** The
    files were `manifests/boltsWorkshop.test.ts`, `region-play/serverArea.test.ts`,
    `routes/IslandLocationPage.boltsWorkshop.test.tsx`, `runtime/locationManifestRepository.test.ts`,
    `runtime/navigationTarget.test.ts`, `manifests/castleWritingRoom.test.ts`,
    `multiplayer/devMultiplayerRepository.test.ts`, `test/phaserRetirement.test.ts`,
    `content-export/contentExport.test.ts`, `runtime/standardExitsInScenes.test.ts` and
    `region-play/lai03StandardExits.test.tsx`.
  - `region-play/lai03StandardExits.test.tsx` **could not load in this setup.** Vite refused
    `three/examples/jsm/libs/basis/basis_transcoder.js?url` ("Denied ID") because `node_modules` was
    symlinked from outside the worktree. This is an environment problem, not a test result.
    **Deferred to CI.**
  - `cd react && npx tsc -p tsconfig.app.json --noEmit`: exit 0.
  - I did not reproduce LAI 04's "349 files, 4085/4085" or the content, golden and full-suite gates.
    Django tests were not run, because there is no `lai/` delta.
- All `file:line` references are at `e5ba48b6` unless marked otherwise.

### Verdict

**Acceptable from the Navigation Engine side (client adapter): no blocking items.** Not merged, not
owner-accepted.

- **Server-gated render holds.** The bundled scene is served only through the per-child repository
  after `GET regions/bolts-workshop/` answers 200 naming this Area and this manifest. Nothing that
  belongs to the Area is mounted or fetched before that answer. No 200 is cached, and every failure
  stays closed with fixed child-safe text.
- **P3-4 is closed.** The checkpoint, the manifest and the #318 seed agree, and a test reads the seed
  file and would fail on a mismatch.
- **The navigation contract composes with main.** It uses #310's `harborHref` and the standard exits,
  and GE-077 3D-to-3D harbor return is kept. #234 `guidance` passes through untouched. There is no
  second destination table. There is no file overlap or merge conflict with #313, #323 or #322.
- **Owner decisions (a) and (b) hold.** No other Place's route changes.
- **The adapter is generic:** no Bolt-specific gating code. The remaining items are non-blocking
  (P4-1 to P4-7), and three of them should become NAV-ENGINE-02 or NAV-ENGINE-04 inputs.

### 1. Server-gated render

| Check | Result | Evidence |
|---|---|---|
| The scene mounts only after the bootstrap's 200 | **Pass** | `manifests/boltsWorkshop.ts:144` (`serverArea: true`). `regionManifestRepository.ts:176-177`: a server Area is resolved before the source list is consulted. `:120-138` (`fromServerArea`): `bootstrapFor` → `api.getRegion` → `GET regions/<id>/` (`api/play/playApi.ts:106-107`). Then `:124-132` requires `bootstrap.region.regionId === regionId` **and** `scene.bundledManifest === regionId`, or it throws `InvalidLocationManifestError` |
| The source path never serves it | **Pass** | `locationManifestRepository.ts:94` (`!manifest \|\| manifest.serverArea` → `LocationManifestNotFoundError`). This covers a build without Django and the dev multiplayer wrapper (`multiplayer/devMultiplayerRepository.ts:40-41`) |
| Nothing renders or loads Area data before the 200 | **Pass** | `ThreeLocationWorldView.tsx:368-402`: the world snapshot is read only after `getPublished` resolves (`:395`), and `WorldStage` / `createLocationEngine` need both `manifest` and `snapshot` (`:627-633`, `:850`). Assets: `regionAssetsFor` (`LocationWorldPage.tsx:57-60`) only builds a lazy resolver (`region-play/regionAssets.ts:43-52`, bundled models). NPC: Bolt's `TALK_TO` uses bundled NPC content (`NpcConversation.tsx:6-8`) only when the child opens it, and makes no Django Place or Area NPC call. Audio: none in the manifest. Session: `extensions: []` (`boltsWorkshop.ts:198`), so `RegionPlayCompanion` never POSTs `regions/<id>/session/` (R6). The page itself reads only the child profile, the avatar and the score feed (`LocationWorldPage.tsx:49-76`), which is child data, not Area data |
| No cached 200 | **Pass** | `fromServerArea` calls the API on every `getPublished`, and the only per-region state kept is `platformingRanges` (`regionManifestRepository.ts:133`). The view is keyed by `regionId` and reloads on mount (`ThreeLocationWorldView.tsx:368-402`). There is no `sessionStorage` or `localStorage` in `region-play/` or `api/play/` (`git grep`). Tested: `serverArea.test.ts:76-89` |
| 404 and other errors show child-safe states with no error data | **Pass** | `ThreeLocationWorldView.tsx:378-383` maps a 404 to `not-found` and anything else to `error`. `:610-625` show fixed text only ("This part of the island isn't open yet." / "...couldn't be loaded. Please try again later."), with the standard exits in child mode or a harbor link otherwise. Tested: `serverArea.test.ts:91-118` (404; conflict, forbidden, unauthenticated, unavailable, network) and `:120-129` (200 for another Area) |
| No client-only lock, and no band or unlock logic | **Pass** | `boltsWorkshop.test.ts:106-110` (`entryRequirements` undefined). The adapter reads no age band or world-change key. The 3D link on the Place page appears only when Django's `islands/` lists `area.available` (`IslandLocationPage.tsx:225-228`, `region-play/usePlaceArea.ts`). The Sprout exclusion is server data (`bolts_workshop_seed.py:47`, `AGE_BANDS = ("PATHFINDER", "EXPLORER")`). `IslandLocationPage.boltsWorkshop.test.tsx` (last case): the page follows the server alone |

Note: in a build without the Django API, a typed `explore/bolts-workshop` address shows "couldn't be
loaded", not "not open yet". `playApiFor` raises `disabled`, which is not `not_found`. It still fails
closed (P4-6).

### 2. Spawn (closes P3-4)

- **They agree.** `discovery/checkpoints.ts:431-440` (`bolts-workshop:door`, x -8.5, z 0, yaw π/2,
  label "the workshop door") is used by `boltsWorkshopRegion.ts:27` (`WORKSHOP_DOOR`) and
  `manifests/boltsWorkshop.ts:158-161`. The seed at `10853474` matches:
  `bolts_workshop_seed.py:43-44` (`SPAWN_ID = "door"`,
  `{"label": "the workshop door", "x": -8.5, "z": 0.0, "yaw": 1.5708}`).
- **A mismatch would fail.** `boltsWorkshop.test.ts:199-231` reads the seed file and asserts the
  region id, `"bundledManifest": REGION_ID`, the prefixed spawn id, the label, x, z and yaw (to four
  decimal places), and `resolveSpawnCheckpoint`. Caveat (P4-4): the values are read by regex at the
  first `"x":`/`"z":`/`"yaw":`/`"label":` match in the file, so a dict added above `SPAWN` could
  satisfy or break the test for the wrong reason.
- **Safe arrival and reachability are tested** (`boltsWorkshop.test.ts:152-197`). The door is on open
  floor by the 0.37 m body radius, outside the exit strip including the checkpoint trigger
  (`-8.5 - 1.5 > -10.8`, `boltsWorkshopRegion.ts:30-36`), and faces Bolt. A walk-only flood fill
  reaches Bolt, the spare parts and the exit. Every collider is solid to 2 m (no jump). Compared with
  #302's graph validator: this is a per-scene copy of the same reachability idea, not the shared
  validator (P4-5).
- **Spawn authority:** the client ignores `bootstrap.spawn` for a server Area and uses the manifest
  checkpoint (`regionManifestRepository.ts:120-138` never reads `spawn`). `serverArea.test.ts:39-45`
  even serves `yaw: 0` and still passes. This is the "manifest wins" option of NAV-ENGINE-04 item 1,
  but it is not written down, and a later Admin spawn edit would be silently ignored (P4-3).

### 3. Navigation contract (as merged with main)

| Item | Result | Evidence |
|---|---|---|
| #296 registry, no second destination table | **Pass, with a gap** | `SERVER_AREA_MANIFESTS` (`manifests/index.ts:46-47`) is a filter on the manifest list (layout only: no titles, entries, returns or locks), so it is not a second destination table. But Bolt's has **no `DESTINATIONS` row** (`portal/destinations/destinations.ts:22-36`). The way in is the ADR-041 Place/Area link (`IslandLocationPage.tsx:225-228`), and `exitPlaceForPath` finds no destination for `explore/bolts-workshop` (`standardExits.ts:199-201`). That matches the NAV-05 matrix's "not registered until the 3D workshop is verified" (pass 1, N6), but it means no `previous` "Back to Bolt's Workshop" and no registry-derived `realmSlug` (P4-2) |
| #310 `harborHref` / `portalPath` | **Pass** | The in-world exit `bolts-workshop-harbor-exit` → `NAVIGATE 'world'` (`worldObjects.ts:1035-1041`) → `threeNavigationHref` → `harborHref(childId, true)` (`navigationTarget.ts:54`) → the 3D harbor (`harborTarget.ts:11-18`). The top-bar harbor exit resolves the same way (`standardExits.ts:306-310`, with `inScene` true from `:199-201`). Both lead to one href, so there is one harbor exit. Tested: `standardExitsInScenes.test.ts` iterates every source manifest, Bolt's included |
| `realmHub` "Back to <Realm>" | **Pass (n/a today)** | Home Realm: `realmHubHref` returns null for `learning-adventure-island` (`standardExits.ts:264`). Also, with no registry row, `realmSlug` is null for this scene (`:201`), so even a non-home realm Area would get no Realm exit. That is a future-realm limit (P4-2) |
| Leave Island | **Pass** | Always added outside the Realms pages (`standardExits.ts:312-316`) |
| #234 `guidance` | **Pass** | `locationManifest.ts:849-854` sits alongside the new `serverArea` (`:816-824`). The merge adds the field cleanly. `fromServerArea` returns the bundled object unchanged (`regionManifestRepository.ts:137`), so `guidance` is never stripped. Bolt's does not opt in, so `guidanceOn` is false (`ThreeLocationWorldView.tsx:323`) |
| GE-077 3D-to-3D harbor return | **Pass** | As above. The `serverArea` filter (`navigationTarget.ts:26-33`) removes only Bolt's from the redirect set, and `welcome-harbor` stays in it |
| #313 / #323 exit guard and router | **Pass (no conflict)** | #313 @ `86fefabb` and #323 @ `6fa64c24` share no file with `10853474..6a850b51`, and `git merge-tree e5ba48b6 <ref>` is clean for both. The scene takes part through the shared view's `useExitParticipant` (`ThreeLocationWorldView.tsx:307-311`), so it inherits the guards with no code of its own |
| No 2D hop between 3D destinations | **Not yet** | The 3D Harbor door `bolts-workshop-path` → `locations/bolts-workshop` (`worldObjects.ts:322-328`), then the 2D Place page, then "Explore Bolt's Workshop" into 3D. This is intentional under (b) and while the row is unregistered (P4-1) |

### 4. Owner decisions

- **(b) Phaser walk-in stays for every band: Pass.** `IslandLocationPage.tsx:417-421` (unchanged by
  #327) keeps "Try exploring the workshop (new!)" → `/world/bolts-workshop`. `navigationTarget.ts:26-33`
  never rewrites a Phaser walk-in into the 3D page. This matches #322 @ `4f1e79bc`, which keeps this
  link as the one "TEMPORARY EXCEPTION to D2, Bolt's Workshop only" (its `IslandLocationPage.tsx`
  diff). `git merge-tree e5ba48b6 4f1e79bc` is clean. Tested: `IslandLocationPage.boltsWorkshop.test.tsx`
  (all bands), `navigationTarget.test.ts` (`world/bolts-workshop` stays Phaser).
- **(a) Sprouts keep today's route: Pass.** The client never offers Sprouts the 3D Area unless
  Django lists it. The server never does (seed bands). The page adds no band rule, and a typed URL
  gets the bootstrap's 404.
- **No other Place's route changes: Pass.** `6a850b51` does not touch `IslandLocationPage.tsx`,
  `placeEntry.ts` (`hidesLinkedArea` is still bay-only, `:81-83`), `destinations.ts` or
  `standardExits.ts`. #289 and #331's card entry is unaffected. The only effect on the redirect set is
  Bolt's (`navigationTarget.test.ts`, `locationManifestRepository.test.ts` and `phaserRetirement.test.ts`
  were adjusted only for it).

### 5. Future-realm assessment (client side)

**Can another realm reuse the adapter with no per-realm code?** Yes. The Bolt-specific parts are
data only.

| Element | Data or code | Reusable as is? |
|---|---|---|
| `serverArea: true` on a bundled manifest | Manifest data (`locationManifest.ts:816-824`) | Yes. `SERVER_AREA_MANIFESTS` (`manifests/index.ts:46-47`) and every guard key off the flag |
| Gate: 200 plus `regionId` plus `bundledManifest` | `fromServerArea` (`regionManifestRepository.ts:120-138`) | Yes. No slug in it (`git grep -i bolt` finds none in `regionManifestRepository.ts`, `regionRepositoryForChild.ts`, `locationManifestRepository.ts` or `ThreeLocationWorldView.tsx`, and only comments in `navigationTarget.ts:16,27`) |
| Locked and error states | `ThreeLocationWorldView.tsx:610-625` | Yes, generic |
| Redirect exclusion | `navigationTarget.ts:26-33` | Yes, flag-based |
| Spawn | Manifest checkpoint (`checkpoints.ts`) plus a per-scene seed-match test | Partly. The rule ("manifest wins, server must name it") is implicit, and the check is a per-scene regex test, not a validator (P4-3, P4-4) |
| Entry link | ADR-041 `usePlaceArea` on the Place page | Yes, but it is a 2D page (P4-1) |
| Registry row | None | **No.** A server Area must also get a `DESTINATIONS` row to get `previous` and `realm` exits (P4-2) |
| Django-authored Area content (bootstrap `npcs`, `objects`, `chests`) | Ignored for a bundled Area | **No.** `fromServerArea` uses only the gate. An administrator placing an NPC in the Area sees nothing in the scene (P4-7) |

**Bolt-specific code:** none in the adapter. Bolt-specific data: `manifests/boltsWorkshop.ts`,
`boltsWorkshopRegion.ts`, `BOLTS_WORKSHOP_CHECKPOINTS` and the shared `BOLTS_WORKSHOP_INTERACTIONS`.
The Phaser walk-in branch `IslandLocationPage.tsx:417-421` predates #327 and is #322's temporary
exception.

**NAV-ENGINE-02 (world graph and resolvers) needs:**
1. A `gate: 'server'` registry row for every `serverArea` manifest, with `scene.regionId` = manifest
   `regionId`. A graph check should fail if a `serverArea` manifest has no row (P4-2) once the
   walk-in exception ends.
2. Resolver edges into a server Area that are 3D to 3D (the Harbor door straight to
   `explore/<regionId>` for a child the server lists), with the Place page kept as the per-band
   fallback for Sprouts (P4-1). The client must never derive the lock itself.
3. Pass 2's §5 items 1 to 4 still stand. `SERVER_AREA_MANIFESTS` is the "known bundled manifests"
   list that pass 1's N4 server check can mirror.

**NAV-ENGINE-04 (portals and spawn bindings) needs:**
1. Spawn authority written as a rule: for a bundled server Area, the manifest checkpoint wins, and
   the server's default `SpawnPoint` must name a manifest checkpoint. The rule belongs in the
   shared graph validator, not only in per-scene regex tests (P4-3, P4-4).
2. Portals into a server Area resolve through the registry row and never confer access. #327
   already holds this: the bootstrap's 200 is the only way in.
3. Return portals use `harborHref`. #327 already holds this.

### 6. Assets

- **+1 checkpoint is consistent.** `content/exported/discoveries.json` adds `bolts-workshop:door`
  (x -8.5, z 0, yaw π/2), and the export counts go from 32 to 33 checkpoints (`manifest.json`). It is
  appended after every shipped region's checkpoints (`checkpoints.ts:452`), so no saved id changes
  meaning.
- **+1 asset set is consistent.** `content/derived/scene-asset-index.json` and `assets.json`
  `locationAssets` add `bolts-workshop: [signpost, crate, toolbox]` (8 to 9 sets). The asset count is
  unchanged at 114. All three are existing bundled models (`three/assets/manifest.ts:129,131,137`).
- **Licences are recorded.** All three are produced by `scripts/generate-world-assets.ts` (`toolbox`
  `:381`, `signpost` `:415`, `crate` `:445`; registered `:1956-1959`). `docs/ASSET_LICENCES.md:18-21`
  classifies those generated `.gltf` files as original to the project. No new binary or third-party
  asset is in the delta (`git diff --name-only` shows no `.glb`, `.gltf`, image or audio file).
  Bolt's real model (LAI 07) will need its own ledger entry when it lands.

### Findings (pass 4)

| # | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| P4-1 | 3D Harbor to 3D Workshop passes through the 2D Place page | Non-blocking (intended under (b)) | `worldObjects.ts:322-328`; `IslandLocationPage.tsx:225-228`; `navigationTarget.ts:26-33` | When the walk-in exception ends for Pathfinders and Explorers: point the door at the registry row so a child Django lists goes straight to `explore/bolts-workshop`, and keep the Place page for Sprouts. Track it on the NAV-05 matrix row |
| P4-2 | No `DESTINATIONS` row, so the scene has no `previous` ("Back to Bolt's Workshop") and no registry `realmSlug`. A non-home realm Area would also lose "Back to <Realm>" | Non-blocking | `destinations.ts:22-36`; `standardExits.ts:199-201,303` | Add a `gate: 'server'` row (`scene: { regionId: 'bolts-workshop', spawnId: 'bolts-workshop:door' }`, `returnTo` Welcome Harbor, `lockedHint`) in the change that registers the destination. Add a test that every `serverArea` manifest has a row |
| P4-3 | The server spawn is silently ignored for a bundled Area. Correct today, but implicit | Non-blocking | `regionManifestRepository.ts:120-138`; `serverArea.test.ts:39-45` (yaw 0 passes) | Write "manifest checkpoint wins; the server spawn must name it" in the `serverArea` doc comment (`locationManifest.ts:816-824`). Make the test fixture's spawn match the seed (yaw π/2). NAV-ENGINE-04 rule |
| P4-4 | The seed-match test parses Python by first-match regex | Nit | `boltsWorkshop.test.ts:205-223` | Anchor the regex to the `SPAWN = {...}` line, or export the seed values to a JSON fixture that both sides read |
| P4-5 | Reachability is a per-scene flood fill, not #302's shared validator | Non-blocking | `boltsWorkshop.test.ts:56-86,178-182` | Register the scene with the shared graph validator when NAV-ENGINE-02 lands |
| P4-6 | Stale comment, and a build without Django shows "couldn't be loaded" rather than "not open yet" | Nit | `navigationTarget.ts:15-16` ("a Phaser world with no 3D region yet such as ... Bolt's Workshop"); `regionManifestRepository.ts:103-112` | Update the comment. Optionally map `disabled` to `LocationManifestNotFoundError` |
| P4-7 | Django-authored Area content (bootstrap `npcs`, `objects`, `chests`) is not used for a bundled server Area | Non-blocking (none is authored today) | `regionManifestRepository.ts:120-138` | Document it as a limit of `serverArea`, or have Area checks refuse placements in a `bundledManifest` Area until the client merges them |

### Blocking

None.

### Non-blocking

P4-1 to P4-7. P4-1 and P4-2 should be done together, before the Phaser walk-in exception is removed
for Pathfinders and Explorers. P4-3 and P4-5 are NAV-ENGINE-04 and NAV-ENGINE-02 inputs. Pass 1 to 3
server items are unchanged by #327 (no `lai/` delta).

### Test gaps (pass 4)

- **No view-level test for a server Area.** `serverArea.test.ts` covers the repository. The view's
  mapping to the "not open yet" and "couldn't be loaded" states, and the fact that
  `createLocationEngine` and the snapshot read are not called on a 404, are covered only by generic
  view tests. Add one `ThreeLocationWorldView` test with `regionRepositoryForChild` and a 404 and a
  500 `getRegion`.
- **No wiring test for `regionRepositoryForChild`.** The tests build `createRegionManifestRepository`
  themselves (`serverArea.test.ts:53-61`). If `serverAreas: SERVER_AREA_MANIFESTS` were dropped from
  `regionRepositoryForChild.ts:23`, the scene would fail closed for everyone with no test failing.
  That is safe, but silent.
- **Standard exits for `explore/bolts-workshop`** (harbor 3D plus Leave, with no `previous` or
  `realm`) are not asserted directly. `lai03StandardExits.test.tsx` did not load here (deferred to
  CI).
- **Seed match by regex** (P4-4). **Fixture spawn `yaw: 0`** differs from the seed (P4-3).
- **No test that a 200 without `scene` at all** (as opposed to a different `bundledManifest`) stays
  closed. The code handles it (`regionManifestRepository.ts:124-127`), but no test covers it.

### Out of scope / not verified (pass 4)

- LAI 04's 349 files / 4085 tests, typecheck, `content:check` and `golden:check` at `e5ba48b6`: not
  reproduced. Only the 10 files and `tsc` above were run. `lai03StandardExits.test.tsx` is deferred
  to CI.
- Browser, WebGL, Playwright and visual checks of the scene: merge-readiness gates, not run.
- #313, #323 and #322 were checked for file overlap and a clean `merge-tree` only, not reviewed.
- Merge, owner acceptance and posting on #327 and #318: LAI-17 and the owner.

---

## D1-F1: #326 @ fdc85b85

- **Ticket:** NAV-ENGINE-REV-07 (P1, Trello `bo4AsY0S`), the review of LAI-NAV-D1-F1 plus the
  REV-05 leftovers P3-3 and P3-5.
- **Under review:** #326, `fix/LAI-NAV-D1-F1-place-unlock` @ `fdc85b85`, stacked on #318 @ `10853474`
  (unchanged). Delta `10853474..fdc85b85`, two commits, 11 files: `9c956690` (D1-F1) and `fdc85b85`
  (P3-3, P3-5).
- **Merge with main `8c888709`:** clean (`git merge --no-commit`, no conflicts, in a detached
  scratch worktree that was then removed). Main touches none of the PR's code files.
- All `file:line` references are at `fdc85b85`. `test:` means
  `lai/apps/regions/tests/test_bolts_workshop_gate.py`.
- Unlike passes 1 to 3, this pass ran targeted tests against PostgreSQL 18 (see "Tests run").

### Verdict

**Acceptable from the Navigation Engine side: no blocking items.** This is not merge approval or
owner acceptance.

- **D1-F1 is fixed.** The Place NPC list, the interactions (start, choose, advance, end, hint) and
  the Place audio manifest all return 404 until the child's own world changes meet the Place's
  `unlockRequirement`. They return the same 404 as an unknown Place.
- **P3-3 is fixed for secret Places and their Areas.** The NPC catalog and the `npcDialogueNode`
  speech lookup go through one new rule (`npcs/reach.py`). The Area half of that rule uses the list
  rule (`visible_regions`), not the single-Area choke point (`visible_region`), so the two disagree for
  an Area locked by a prerequisite (the Heart). See P4-1. Non-blocking.
- **P3-5 is mostly fixed.** The walk now covers the Place action and hint rows, and the catalog and
  speech rows. The REV-05 case "Area-started conversation id replayed on a Place route" is still not
  walked.
- **The tests fail without the fix.** Reverting any one of the four production edits fails 2 to 4
  tests in `test:`. Reverting all four fails 5.
- **Another pre-existing path of the same class (P4-2):** the legacy `npcNode` speech kind and the AI
  companion's `DJANGO_CATALOG` context. They voice and prompt narration of `NpcDefinition` rows homed
  at a secret Place (`bolt`, `ember-dragon`) with no Place gate. They are outside this PR's diff.

### 1. Every child route that can reveal NPC, speech, audio or Place data for a secret Place or Area

| # | Route | Gate at `fdc85b85` | Evidence | Result |
|---|---|---|---|---|
| F1 | `GET places/{p}/npcs/` | `NpcScopedView.initial` Place branch → `discovery.place_open_to` | `npcs/api.py:62-68`; `discovery.py:359-363` | **Fixed** (404 `place_not_found`) |
| F2 | `POST places/{p}/npcs/{npc}/interactions/` | same `initial`, then `published_character` (Place-level placements only) | `api.py:62-68,76-93`; `views_dialogue.py:95-123` | **Fixed** |
| F3 | `POST …/interactions/{conv}/{choose,advance,end}/` | same | `views_dialogue.py:126-135` | **Fixed** |
| F4 | `GET`/`POST …/interactions/{conv}/hint/` (Bedrock behind it) | same; `_character` → `published_character` | `views_ai.py:45-54,67,77` | **Fixed** |
| F5 | `GET audio/manifests/places/{p}/` | `PlaceManifestView.chain` → `place_open_to` | `audio/views.py:58-69` | **Fixed** (DRF `NotFound`, same as unknown) |
| F6 | `GET npcs/` (catalog) | `runtime.catalog` → `Reach.character_open` | `npcs/runtime.py:77-92`; `npcs/reach.py:21-48` | **Fixed** for secret Places and their Areas; see P4-1 |
| F7 | `POST audio/speech/` `npcDialogueNode` | `_resolve_npc_dialogue_node` → `npcs/speech.npc_reachable` → `Reach` | `speech/services.py:156-172`; `npcs/speech.py:105-113` | **Fixed** (same 404 `not_found`); see P4-1 |
| F8 | `regions/{r}/npcs/…`, `audio/manifests/regions/{r}/`, the Area's adventures, launch and tickets | `discovery.visible_region` (the #318 choke point, `815dfe33`) | `api.py:53-61`; `audio/views.py:84`; `discovery.py:80-98` | Unchanged; reused, not duplicated |
| F9 | `POST audio/speech/` `npcNode` (legacy `NpcDefinition` narration) | none: band-free, Place-free | `speech/services.py:135-149` → `ai/services/context.py:143-170` | **Open, pre-existing** (P4-2) |
| F10 | AI companion turn, `contextSource=DJANGO_CATALOG` | none on the Place; eligibility only behind `LAI_AI_NPC_ENFORCE_ELIGIBILITY` | `ai/services/companion.py:30-31`; `context.py:177-181` | **Open, pre-existing** (P4-2). The prompt also gets the Place title |
| F11 | `POST audio/speech/` `line` (staff `SpeechLine`) | global lines, no Place field | `speech/services.py:126-133`; `speech/models.py:90-107` | N/A |
| F12 | `GET audio/manifests/islands/{i}/` | Island only; no Place scope | `audio/views.py:49-55` | N/A for secret Places |

There is no other `places/<slug>` child route (`git grep "places/" -- '*urls.py'`: `npcs/urls.py:17`
and `audio/urls.py:22` only). Place adventures use `discovery.entry_open` (`adventure_views.py:91`),
which already applies `place_unlocked`.

**One rule, reused.** F1, F5 and the Place half of F6/F7 call `place_open_to`. That is a one-line
wrapper over the existing `place_unlocked` that `islands/` uses (`discovery.py:349-363,533`). F8 is
untouched. `reach.py` is the single rule for the child-wide lookups (F6, F7). Nothing is
Bolt-specific: no slug, key or region id appears in production code. The active-Place lookup plus
`place_open_to` is written three times (`api.py:63-67`, `audio/views.py:60-68`, `reach.py:34-38`;
P4-4).

### 2. Deny by default

- **Unknown or missing unlock fails closed.** `place_open_to` reads the child's own world changes
  (`world_change_keys(child)`). A Place with no `unlockRequirement` is unaffected. A malformed
  requirement (non-string or empty `changeKey`) fails *open* in `place_unlocked`
  (`discovery.py:352-356`). This is pre-existing, and the content schema forbids it at import
  (`content.schema.json:1354-1366`). Nit.
- **Non-secret Places are unaffected.** `place_unlocked` is `True` without a requirement. The 259
  NPC, dialogue, AI hint, speech, audio manifest and navigation-gate tests pass at the merge.
  `GET npcs/` is not read by the client (`react/src/features/npc-manager/api/npcApi.ts:67` defines
  `getCatalog`; nothing calls it).
- **Catalog behaviour change beyond the gate:** a character whose only placements are at an inactive
  Place, or in an Area outside `visible_regions` (another band included), now leaves the catalog and
  its `npcDialogueNode` lines answer 404. This is the intended rule. Low risk, because the client
  does not read the catalog.
- **Family and sibling.** Another family's child is 404 in `ChildScopedAPIView` before any of this
  runs (`npcs/api.py:1-5`; `audio/views.py:28`; `speech/views.py:80`). A sibling's unlock opens
  nothing: `test:493-496`, a walk of all six Place rows. This module has no cross-family walk for the
  Place rows (P4-6).
- **No locked-versus-unknown oracle.** Each route raises the same error for "locked" as for
  "unknown": `npc_error("place_not_found", 404)` (`api.py:67-68`), a bare `NotFound`
  (`audio/views.py:65-68`), the shared `missing` (`speech/services.py:171-172`), and omission from the
  catalog. Holds by construction; the tests assert status codes only.
- **Sprouts never get Area data.** Secret-Place Area NPCs are refused on the Area route, in the
  catalog and in speech for an unlocked Sprout (`test:393-402`, with `catalog-listed: False` and
  `area-npc-speech: 404` in `DENIED`). The Place stays open to an unlocked Sprout (`test:484-490`), as
  the owner decided on 2026-12-08. One edge: `visible_regions` keeps an Area for an open session
  without checking the band (`discovery.py:113`), while `visible_region` checks the band first
  (`:92-94`). So a child whose band changed to Sprout with an open session would get that Area's NPCs
  in the catalog and speech (P4-1).

### 3. REV-05 leftovers

| Item | Status at `fdc85b85` | Evidence |
|---|---|---|
| P3-1 `placementKey` check reads the unfiltered Place list | **Remains** (unchanged). Still not a bypass: it runs after `published_character` | `views_dialogue.py:117-121` |
| P3-2 `ai.place_context` reads the unfiltered Place list | **Remains** (unchanged). Same exposure as before | `npcs/ai.py:146-174` |
| P3-3 catalog and `npcDialogueNode` ignore the gate | **Fixed** for secret Places and their Areas. **Partly** for prerequisite-locked Areas (P4-1) | `runtime.py:77-92`; `speech/services.py:171`; `reach.py` |
| P3-5 Place action and hint rows | **Fixed** for a Place NPC (`test:499-541`). The REV-05 case (Area-started conversation id replayed on Place `advance/` and `hint/`) **is not walked** | `test:499-541` |

### 4. Route-walk and mutation check

The new rows are `test:418-541`: `place_routes`, `PLACE_DENIED`, `PLACE_OPEN`, four Place walks and
two conversation-action walks. Catalog and speech rows were added to `region_routes` (`test:343-345`).
Each production edit was reverted alone to its `10853474` version, and the module was rerun:

| Reverted | Failing tests |
|---|---|
| `audio/views.py` | 2: locked Place walk, sibling Place walk |
| `npcs/api.py` | 3: locked Place walk, sibling Place walk, conversation refused once out of reach |
| `npcs/runtime.py` | 4: locked region walk, Sprout region walk, locked Place walk, sibling Place walk |
| `speech/services.py` | 4: the same four |
| all four | 5 |

Not walked: the cross-family case on the Place rows, catalog and speech; a prerequisite-locked Area
(the Heart) in the catalog and speech, which would fail today (P4-1); the P3-5 replay case; and
locked-versus-unknown body equality.

### 5. Future realms and NAV-ENGINE-02

`reach.py` is generic and owned by LAI 06. It should decide "Area open" with the same predicate as
`visible_region`, so NAV-ENGINE-02's resolver, the region routes and the NPC lookups cannot drift
apart (P4-1).

### Findings (D1-F1)

| # | Finding | Severity | Evidence | Fix |
|---|---|---|---|---|
| P4-1 | `Reach` decides Areas with `visible_regions` (the list rule), not the `visible_region` choke point. `visible_regions` skips the Area prerequisite and the Island travel lock and seasonal window. It also keeps an open-session Area without the band check. Result: the Heart's NPCs (flint, kindle, professor-basalt, cinder, ignis, `firepeak_content.py:26,110-269`) stay in the catalog, and their `npcDialogueNode` lines are spoken, for a child without `FIREPEAK_VOLCANO_AWAKENED`. `regions/firepeak-heart/npcs/` returns 404 for the same child | Non-blocking (recommended in this PR, before NAV-ENGINE-02) | `reach.py:29-32`; `discovery.py:101-113` vs `:80-98` | Extract `discovery.region_open_to(child, region, change_keys, open_ids)` (band + `region_entry_open` or open session) and use it in `visible_region` and `Reach._area_open`. Add a Heart row to the walk |
| P4-2 | Legacy `npcNode` speech and the AI companion's `DJANGO_CATALOG` context read `NpcDefinition` narration with no Place gate. `bolt` (1 narration node, `bolts-workshop`) and `ember-dragon` (4, `dragons-sanctuary`) can be voiced for a locked child, and the companion prompt gets the secret Place's title | Pre-existing, non-blocking | `speech/services.py:135-149`; `ai/services/context.py:143-181`; `ai/services/companion.py:31`; `content/exported/npcs.json` (`homeLocationSlug`) | Follow-up card: in `load_npc_narration`, raise `ContextNotFound` when `home_location` is not `place_open_to(child, …)`. Pass `child` from the speech route |
| P4-3 | `place_open_to` checks `unlockRequirement` only. `islands/` also hides seasonal Places and Islands, Islands outside the band and Islands not yet travelled to. `PLAY_API.md:106` says "like `islands/`", and `WORLD_CHANGE_INTEGRITY.md:68-69` says "open to every band that `islands/` shows it to". Before this PR every active Place answered, so this is not a regression | Non-blocking (doc accuracy) | `discovery.py:359-363` vs `:440-468,506-534` | Reword both docs to "the secret-Place unlock (`place_unlocked`)", or gate on the `entry_open` Place rules |
| P4-4 | The active-Place lookup plus `place_open_to` is copied three times. `place_open_to` reloads `world_change_keys` on every call: one query per distinct Place in `catalog()` | Nit | `api.py:63-67`; `audio/views.py:60-68`; `reach.py:34-38`; `discovery.py:363` | `discovery.open_place(child, slug, change_keys=None) -> Location | None`; `Reach` loads the keys once |
| P4-5 | P3-1 and P3-2 are unchanged | Nit (as in pass 3) | `views_dialogue.py:117-121`; `npcs/ai.py:146-174` | As in pass 3: one `scope_placements(release, scope)` helper |
| P4-6 | Test gaps: no cross-family row on the Place routes, catalog or speech in `test:`; no P3-5 replay case; no prerequisite-locked Area row (P4-1); no locked-versus-unknown body comparison | Non-blocking | `test:418-541` | Add the rows. Compare `error.code` for a locked and an unknown Place |

### Blocking

None.

### Non-blocking

P4-1 to P4-6. P4-1 should be done in #326 or before NAV-ENGINE-02 builds on the rule. P4-2 needs its
own card (legacy NPC catalog, LAI 06 or AI owner).

### Tests run (D1-F1)

At the merge of `fdc85b85` with `8c888709`, PostgreSQL 18 (docker `postgres:18-alpine`). An
isolated test database (`POSTGRES_DB=lai_rev326`) was used because another session held `test_lai`.

- `POSTGRES_DB=lai_rev326 LAI_REQUIRE_POSTGRES=1 .venv/bin/python -m pytest -q lai/apps/regions/tests/test_bolts_workshop_gate.py`:
  **28 passed**.
- The same with `lai/apps/npcs/tests/{test_runtime_api,test_dialogue_api,test_ai_hint_api,test_acceptance_flow,test_castle_flavour,test_treasure_pip_seed,test_firepeak_npcs_seed,test_north_pole_npcs_seed}.py`,
  `lai/apps/speech/tests/{test_npc_dialogue_node,test_speech_api,test_castle_speech_lines}.py`,
  `lai/apps/audio/tests/test_manifest_api.py` and
  `lai/apps/game_sessions/tests/test_navigation_unlock_gates.py`: **259 passed**.
- Mutation runs (§4): all four reverted, 5 failed and 23 passed; one at a time, 2, 3, 4 and 4 failed.
  The files were restored, and no unstaged change remained.
- Not reproduced: the author's "961 passed, 1 skipped". No full suite, lint, build or browser
  check was run.

### Out of scope / not verified (D1-F1)

- Merge, owner acceptance and posting on #326: LAI-17 and the owner.
- LAI 04's client adapter and the `bolts-workshop:door` checkpoint (P3-4) are unchanged by this PR.
