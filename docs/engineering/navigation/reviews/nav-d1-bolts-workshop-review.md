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
