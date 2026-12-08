## D1: Bolt's Workshop server destination record and Django unlock (2026-12-08, `fix/LAI-NAV-D1-bolts-workshop-gate`, base `main` `62d2ac00`)

Status: Development Complete on the branch. Not merged, not owner-accepted. Owner decision D1
option B (2026-12-08). LAI 04 owns the scene and navigation; LAI 08 reviews auth.

- **Record.** `regions/bolts_workshop_seed.py` plus `manage.py seed_bolts_workshop` create the 3D
  Area `bolts-workshop` under the existing Place `bolts-workshop` (export `unlockRequirement`
  `ROBOT_RESCUE_COMPLETE`), DRAFT, for Pathfinders and Explorers only, with a default spawn
  point. They are create-only (ADR-047), so
  an administrator's edits are kept. Once the Area exists, a re-run creates nothing. `scene.bundledManifest` marks the layout as the client
  manifest's. `manage.py publish_bolts_workshop` runs only with DEBUG on and a loopback database,
  even where the AWS dev bootstrap flag is set. On a deployed
  database, an administrator publishes the Area once the 3D workshop is verified.
- **Gate.** No new route. The LAI-NAV-06 G1 gate applies:
  - `GET regions/bolts-workshop/` answers 404 and a new session start 409 `content_unavailable`
    until the child has `ROBOT_RESCUE_COMPLETE` at `robot-repair-reef`;
  - a DRAFT Area answers 404 to everyone;
  - an open session always resumes.

  The key is protected and story-produced: the generic POST accepts it only with the child's own
  completed robot-rescue story as proof, and a copy at any other place does not count.
- **Bundled Areas are playable.** A bundled Area has no Django chest or puzzle, so
  `discovery.is_bundled_area` makes it `available` (instead of `NO_CHALLENGE_FOR_AGE_BAND`) once
  its Place is open.
- **Client (LAI 04).** The bundled view renders only after the bootstrap answers 200. There is no
  client unlock logic.
- Tests: `regions/tests/test_bolts_workshop_gate.py` (15). Related suites on PostgreSQL 18: 116
  passed.

### Review rework (LAI 12 REV-03, LAI 08; owner Sprout decision option (a), 2026-12-08)

- **B1, one choke point.** `discovery.visible_region` now denies by default. It allows an Area
  only if the band fits and `region_entry_open` holds (Island, Place unlock, prerequisites,
  seasons), or if the child already has an open session there.
- **Every route goes through it.** The Area's adventures, launch-point starts, launch tickets and
  their redemption, its NPCs (`npcs/api.py`) and its audio manifest (`audio/views.py`) all use the
  choke point. A launch point still resumes the child's open Adventure after its Place locks
  (`visible_region(..., resuming=True)`, owner G1/G2).
- **Listings.** `visible_regions` leaves out a locked secret Place's Area. The Heart, locked by a
  prerequisite, is still listed and reported locked.
- **Sprouts (owner option a).** The Area's `age_bands` are Pathfinder and Explorer, so Sprouts keep
  today's route: the Place page and its adventures, with no 3D Area. ADR-008 is not waived here.
- **`bundledManifest`** counts only when it names the Area itself.
- **Seed and publish.** The seed is create-only once the Area exists, so it neither crashes nor
  re-creates a renamed spawn. The publish ignores the AWS dev bootstrap flag.
- **Tests.** A route-walk test walks every region route (list, bootstrap, adventures, launch-point
  start, session, launch ticket, NPCs, audio) for three children: a locked Pathfinder, an
  unlocked Pathfinder and an unlocked Sprout. It also checks that a ticket issued before the lock
  can't be redeemed. On PostgreSQL 18, regions, game_sessions, npcs, audio, tenant isolation and
  the world-change audit gave 2,393 passed and 1 failed (a launch-point resume after a lock). That
  case is now fixed, and the gate, launch and workshop files give 75 passed.

### Review pass 2 (LAI 12 REV-04 B2)

- **B2:** the Place-level NPC routes (`places/<slug>/npcs/<npc>/…`) accepted an NPC placed inside a
  3D Area, because `published_character` asked for the Place's placements with no area filter.
  - It now keeps only Place-level placements on a Place route, as `runtime.scene` already does.
  - An Area's NPC answers only on its Area route, behind the Area's unlock and band.
- **Route-walk:** it now uses a real launch point inside the Area and a real NPC placed there.
  It also covers the Area NPC interaction and the Place NPC list and interaction, for a locked
  Pathfinder, an unlocked Pathfinder and an unlocked Sprout.
  - Without the fix, the Place NPC interaction answered 200 for all three; with it, 404.
- **Tests (PG18):** the workshop gate, the NPC runtime, dialogue, hint and acceptance tests, the
  navigation gates and the adventure launch: 158 passed.
- **Out of scope (NAV-ENGINE-02):** Island travel locks on the region list, and the hard-coded
  `REGION_PREREQUISITES`.

### Spawn from LAI 04's manifest (held locally until LAI 12's REV-05 pass)

- **Spawn:** the default spawn is now LAI 04's checkpoint `bolts-workshop:door`, stored as
  `door`, at x -8.5, z 0, yaw π/2, labelled "the workshop door". The client doesn't read it for a
  bundled Area, but the two now match. The bounds stay in LAI 04's manifest, because the scene is
  non-spatial.
- **Client writes, reviewed:** all on existing child routes (world-state lastCheckpointId, which
  passes the server's checkpoint pattern; Bolt's dialogue memory; the quest sync). The client
  posts no world change, discovery, collectible, session or NPC route.
