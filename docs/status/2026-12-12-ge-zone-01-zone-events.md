## GE-ZONE-01 engine zones (2026-12-12, `feature/GE-ZONE-01-zone-events`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Trello: https://trello.com/c/e2gV71AL. Parent ENG-V1-00. LAI-11 engine audit, queue item 4, step 1 of
3 (zones, then the controller on the physics provider, then spawn and respawn). The planned
shared-engine change was recorded on the card before editing.

- **Gap closed.** `PlayerEnteredZone` and `PlayerLeftZone` were declared in
  `game/src/contracts/engineEvents.ts` but never emitted by the engine; only the React runtime's
  `WorldTriggerTracker` tracked zones.
- **New opt-in capability `gameplay.zones`** (`game/src/components/zoneEvents.ts`):
  - config `zones: [{ id, min, max, areaId? }]`, at most 128, validated (min < max on every axis,
    ids unique);
  - containment is the full box with edges included, the tracker's `boxContains` rule, so realm
    adoption keeps identical behaviour;
  - edge-triggered: one entry and one exit per change, never per frame; a child who starts inside
    gets one entry on the first step; overlapping zones are independent, in authored order;
  - `areaId` claims the existing `exploration.area.entered` once per visit (the engine never grades);
  - each zone is a `TRIGGER` collider `zone.<id>` in the physics provider when one is present,
    removed on dispose; `ZonesService` (`inside`, `isInside`, `has`).
- **Wiring** (one sorted line each, as the registration test requires): `components/index.ts`,
  `layout.ts`, `registerGameplayComponents.ts`, `registration.test.ts`.
- **Docs:** `public-contracts.md` capability table; one row in `capability-matrix.md`.
- **Tests (by path, local, Node 26 with `NODE_OPTIONS=--no-webstorage` until #368 lands):**
  `zoneEvents.test.ts` 10 tests and `registration.test.ts` (16 together); full engine suite 75 files,
  974 passed; engine `tsc` clean; Prettier and oxlint pass.
- **Not in this ticket:** no React change; realms move from `WorldTriggerTracker` to this component
  under LAI-14.

## Update: module renamed to `zoneEvents.ts`

CI failed the Phaser retirement ratchet (`react/src/test/phaserRetirement.test.ts`), which treats
any import of a module named `zones` as the Phaser-only zone data. The ratchet is kept as it is;
the engine module is renamed `components/zoneEvents.ts` (test `zoneEvents.test.ts`). No behaviour
change. The capability id stays `gameplay.zones`.

## 2026-12-13: LAI-14 review (approve at `834940e4`) addressed

- Event order now matches the runtime: in one step every `PlayerEnteredZone` comes out before
  every `PlayerLeftZone`, each in authored order, as `createLocationEngine` emits the tracker's
  `enteredZoneIds` then `leftZoneIds`. Before, entries and exits were interleaved in authored
  order. New test (walking straight from one zone into the next); it fails with the old order.
- New test: disposing while inside a zone emits nothing.
- Adoption rule recorded in `public-contracts.md`: a realm that adopts `gameplay.zones` stops its
  own trigger volumes for the same ids, or every event arrives twice. An automatic cross-check
  like the platforms one belongs to the adoption ticket (LAI-14), since the live volumes are
  host data.
- Tests (by path): game `zoneEvents.test.ts` and `registration.test.ts` 18 passed; `tsc` clean;
  Prettier clean; `make docs-check` passed. No main-merge.

