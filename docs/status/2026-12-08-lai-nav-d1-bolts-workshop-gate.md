## D1: Bolt's Workshop server destination record and Django unlock (2026-12-08, `fix/LAI-NAV-D1-bolts-workshop-gate`, base `main` `62d2ac00`)

Status: Development Complete on the branch. Not merged, not owner-accepted. Owner decision D1
option B (2026-12-08). LAI 04 owns the scene and navigation; LAI 08 reviews auth.

- **Record.** `regions/bolts_workshop_seed.py` plus `manage.py seed_bolts_workshop` create the 3D
  Area `bolts-workshop` under the existing Place `bolts-workshop` (export `unlockRequirement`
  `ROBOT_RESCUE_COMPLETE`), DRAFT, with a default spawn point. They are create-only (ADR-047), so
  an administrator's edits are kept. `scene.bundledManifest` marks the layout as the client
  manifest's. `manage.py publish_bolts_workshop` is for local development only. On a deployed
  database, an administrator publishes the Area once the 3D workshop is verified.
- **Gate.** No new route. The LAI-NAV-06 G1 gate applies:
  - `GET regions/bolts-workshop/` answers 404 and a new session start 409 `content_unavailable`
    until the child has `ROBOT_RESCUE_COMPLETE` at `robot-repair-reef`;
  - a DRAFT Area answers 404 to everyone;
  - an open session always resumes.

  The key is protected and story-produced, so the generic POST refuses it.
- **Bundled Areas are playable.** A bundled Area has no Django chest or puzzle, so
  `discovery.is_bundled_area` makes it `available` (instead of `NO_CHALLENGE_FOR_AGE_BAND`) once
  its Place is open.
- **Client (LAI 04).** The bundled view renders only after the bootstrap answers 200. There is no
  client unlock logic.
- Tests: `regions/tests/test_bolts_workshop_gate.py` (15). Related suites on PostgreSQL 18: 116
  passed.
