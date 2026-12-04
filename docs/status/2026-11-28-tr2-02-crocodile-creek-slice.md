## LAI-01 Treasure Rush 2.0: Crocodile Creek slice, increment 1 (#136; 2026-11-28, `feature/tr2-crocodile-creek-slice`, `main` `622e8ada`)

Status: Development Complete for increment 1 only; merged to `main` in #147 (`0f54ae49`, 2026-11-29), not owner-accepted. The full slice
(the Alpha) waits on #134, #135 and #137. Feature page: [regions/crocodile-creek.md](../regions/crocodile-creek.md).

- **What it adds:**
  - A new Place `crocodile-creek` with its own 3D Area (owner O-1, the ADR-073 precedent). Treasure Cove is untouched.
  - Layout version 1 on the engine bridge only: 33 platforms, 5 checkpoints, 2 water hazards, 3 jump challenges.
  - A walking route with no jump or ride (reed walk, stairs).
  - Three Area puzzles on existing kinds, answered with the action button today:
    - L1 number posts (`ORDER_SEQUENCE` `PATH`)
    - L2 pattern pads (`CHOOSE_ANSWER` `CARDS`)
    - L3 grotto bells (`ORDER_SEQUENCE` `SWITCHES`)
  - Snappy's chest. It opens by itself when L3 is solved and grants the existing Palm Grove Pearl through the new rule `reward-crocodile-creek-chest` (O-8). A child who owns the Pearl gets no second one.
  - Create-only `seed_crocodile_creek` and dev-only `publish_crocodile_creek`.
  - The export gains the Place and the rule (content and golden regenerated).
- **Not yet, by dependency:**
  - Landing, bounce and bump answers (ER-01). These also need the puzzle layer to map one item to a stone and its post.
  - Breakables and the secret tunnel (ER-02).
  - Rolling logs (ER-03).
  - The Bouncing Coconut (ER-04).
  - Doubloons (20 spots are data only, waiting for #135's P0 check).
  - Platforming settings (ER-06, #135).
  - The cove trail portal (a cove layout change, flagged to LAI 05 first).
  - Pip at the trailhead (needs an NPC release story point).
- No migration. No shared engine file changed.
- **Tests:** see the completion report on #136 (Django on PostgreSQL 18 in a disposable local container; Vitest by path; typecheck; content and golden checks).
