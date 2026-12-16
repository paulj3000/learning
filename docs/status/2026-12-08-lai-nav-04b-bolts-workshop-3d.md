# LAI-NAV-04B: Bolt's Workshop 3D scene and the D1 client adapter

- **Agent:** LAI 04 (Game Engine Core)
- **Branch:** `feature/LAI-NAV-04B-bolts-workshop-3d`, worktree `learning-worktrees/bolts`
- **Base:** LAI 06's #318 at `10853474` (server record, gate and seed spawn), on `main` `942dcf2f`
- **Status:** Development Complete (targeted tests). Not merged, not deployed, no owner acceptance.

## Owner decisions implemented

- **D1 option B (2026-12-08):** Bolt's Workshop is Django-authoritative. The 3D scene renders only
  after `GET regions/bolts-workshop/` answers 200 for this child. No client-only lock, unlock or
  age band rule; no stale or cached unlock.
- **Sprouts keep their current route** (ADR-008 not waived): no 3D entry, no locked tease. The
  server's Area is for Pathfinders and Explorers (`age_bands`), so a Sprout never gets a 200.
- **(b) (2026-12-08):** the Phaser walk-in ("Try exploring the workshop (new!)") stays for every band
  until the 3D workshop passes its tests; it is then removed for Pathfinders and Explorers in a
  separate change.

## Temporary navigation exception (Bolt's Workshop only)

Bolt's Workshop is the one place that offers two walk-ins at once: the Phaser walk-in for every
band, and "Explore Bolt's Workshop" (3D) for a child Django lets in. This is temporary, applies to
Bolt's Workshop only, and is tied to the 3D workshop card (LAI-2208, #267): when the 3D workshop
passes review, parity and the owner's playtest, a separate change removes the Phaser walk-in for
Pathfinders and Explorers. A server Area is also never an automatic redirect target
(`navigationTarget.ts`): the harbor's path to the workshop stays the Phaser walk-in, so no Sprout
or locked child is sent to a 3D page that says "not open yet".

The same note belongs in `standard-exits.md` (#310) once that lands; it is recorded here because
#310 is not on `main` yet.

## What changed

- `ThreeLocationManifest.serverArea`: a bundled layout whose entry Django decides.
  - The source repository never serves one (fail closed: a build without the Django API).
  - The per-child region repository serves it only after the server's 200, on every visit (no
    cache), and only when the answer names this Area and `scene.bundledManifest` is this region.
  - 404 is the calm "not open yet" with a link to the harbor; 409 and every other failure are
    "couldn't be loaded", also with the harbor link. A refresh or direct address asks again.
- `manifests/boltsWorkshop.ts` and `boltsWorkshopRegion.ts`: the 3D workshop. It reuses the Phaser
  workshop's interactions by identity (Bolt, his spare parts, the path back to the harbor). Bolt is
  the bundled crate with placeholder boxes until LAI 07's model. Flat, no jump, no timer, no
  collectible.
- Checkpoint `bolts-workshop:door` at (-8.5, 0), yaw pi/2 (facing Bolt), appended after every
  existing checkpoint. Tested as a safe arrival: open floor clear of colliders by the body radius,
  outside the exit strip, and Bolt, the parts and the exit all reachable on foot.
- The location page needed no new code: its existing "Explore <Area>" link comes from Django's
  islands view, which lists the Area only for a child allowed in (#318).
- Phaser audit (`phaserRetirement.test.ts`, `phaser-retirement-audit.md`): Bolt's Workshop now has
  a replacement region; the Phaser route still mounts.
- Regenerated: `content/exported/` (one more checkpoint) and the scene asset index.

## Writes the 3D workshop makes (for LAI 06)

All existing child-level routes, the same ones the Phaser workshop uses; nothing new on the server:

- `PATCH world-state/` with `lastCheckpointId: "bolts-workshop:door"` (shape-checked only).
- `npc-memory/bolt/dialogue/` (talking to Bolt: `metBolt`), and the quest sync for
  `sort-the-workshop`.
- No world change, discovery, collectible or session write. It reads no Place-level or Area NPC
  route: Bolt's dialogue is the bundled NPC content.

LAI 06's seed (#318 at `10853474`) names the same door: spawn `door` (stored without the region
prefix, so `bolts-workshop:door`), "the workshop door", x -8.5, z 0, yaw 1.5708, default. The
scene is non-spatial on the server, so the bounds stay in the manifest. `boltsWorkshop.test.ts`
reads the seed and checks the id, label, position and facing match the manifest's checkpoint.

## Tests

See the completion report in the PR. Deferred to merge readiness: full suites, lint and format at
the root, build, Playwright and the browser check of the scene.

## Risks and follow-ups

- Bolt's model and the workshop's final art are LAI 07's (placeholder crate and boxes now).
- Removing the Phaser walk-in for Pathfinders and Explorers is a separate change after the owner's
  playtest (owner decision (b)).
- The destination registry has no Bolt's Workshop row (`destinations.test.ts` pins null); a card
  for it is the realm owner's.
