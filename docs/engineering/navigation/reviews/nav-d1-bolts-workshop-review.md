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
