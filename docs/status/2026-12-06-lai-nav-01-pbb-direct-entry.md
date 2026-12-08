## LAI-NAV-01 Pirate Builder Bay direct entry, bridge activity and Treasure Rush audit (2026-12-06, `fix/LAI-NAV-01-pbb-direct-entry`, from `125d95dc`, stacked on LAI-NAV-04 `a643a446`); merged to main, NOT owner accepted, NOT Complete

P0 Navigation and Adventure Entry initiative, LAI 01 package (Trello A8XgTg9R LAI-NAV-01, qJve9jj9
#270 LAI-2202). PR #286 (draft, base `fix/LAI-NAV-04-destination-routing`). Owner decisions applied
as relayed by the manager on 2026-12-06: D-NAV-01-A = (c), D1, M-WH-4, M-TC-2, Creature Care Cove
ownership. Not deployed.

**Merge state (2026-12-08).** On the owner's authorization, each merged by the integration lead,
not by LAI 01:
- PR #286 merged to `main` as `942dcf2f` (head `c77a20b2`).
- PR #321, the owner's D6 follow-up for export schema 4, merged to `main` as `689edc43` (head
  `61118ad5`).
- PR #311 (LAI 01's D-NAV-16 standard-exit tests) merged to `main` as `cad6b88e` (head
  `7b528f97`), after LAI 04's #310 (`d648ab73`). See
  `docs/status/2026-12-08-lai-nav-16-lai01-exits.md`.
Merged is not Complete: owner QA and acceptance are separate and still open.

- **Owner findings 4 and 5: Pirate Builder Bay opens directly** (`a1b34e90`).
  - Root cause: Django's Treasure Cove Area (`treasure-rush-cove`) belongs to the Place
    `pirate-builder-bay` (`lai/apps/regions/treasure_rush_seed.py`). So "Visit Pirate Builder Bay"
    opened the bay's location page, which listed "Explore Treasure Cove" next to the bay's own
    adventure.
  - The bay card now takes its href from LAI 04's `resolveDestination`, with origin set to the page
    the card is on (R1, R4, D1-R). A Sprout starts Three Planks for the Bridge. Pathfinders and
    Explorers open the 3D bay.
  - Treasure Cove is its own card (R2). The bay page no longer offers the cove, and it stays as the
    quiet fallback (R6).
  - Module: `react/src/features/portal/destinations/placeEntry.ts`. It has no band table.
    `CARD_ENTRY_PLACES` is opt-in per realm agent, per LAI 05's ownership call: LAI 02 and LAI 03
    add their own Places.
- **Owner finding 6: the bridge activity** (`dea49196`).
  - A display-only step `scene` draws the bridge. Each missing plank has a dashed outline and a "?"
    marker, so missing planks are never shown by colour alone (LAI 07 palette, no new asset).
  - Clearer prompts.
  - A calm "Not quite yet" after a wrong answer.
  - Export schema 4 in the TS export, the Django exporter and the importer. Step ids, answers,
    keys and versions are unchanged.
  - LAI 07's 3D signs and plank markers are in their PR #291 and #292.
- **Defect on main** (`6de9bdf0`, with `9638b4b4`): the Django adventure runner stalled at every
  WORLD_CHANGE step. It now continues once per step. If that send fails, the card shows "Try
  again". LAI 06 approved.
- **M-WH-4** (`aedba2a5`): the Explorer's Tide Gate now mends the bridge first (BRIDGE_REPAIRED),
  then sets the gate (TIDE_GATE_SET). Version 1. LAI 06 approved.
- **M-TC-2** (`b9f3ae68`): the three Treasure Rush quests join the home Island pack. Django-owned
  quests are left alone (ADR-047). LAI 06 approved.
- **Owner decisions, 2026-12-08** (relayed by the manager; new commits on this PR):
  - **D10** (`f63c18da`): the playable cove is "Treasure Cove" on its Realm Explorer card, as it
    already was elsewhere. "Treasure Rush" stays the experience's name (the cove's quest keeps its
    title). Internal ids are unchanged.
  - **D8** (`8e2a7e29`, `e1f74219`): Treasure Cove counts toward the home Realm milestone.
    - Writing the test found a defect in M-TC-2: the legacy `treasure-rush-cove` quest, offered
      nowhere but still active, was in the home pack, so no new child could reach the milestone.
    - It now stays in no Island. A database that loaded the earlier export clears it on its next
      `load_content`.
    - Tests: the milestone needs Pip's Missing Treasure and Pirate's Leap and pays once, and a
      child who already held it keeps it with no second award. LAI 06 reviewed the approach.
  - **D7** (`88d9f138`): the shared runner fix is covered across world-change kinds: bridge
    repair, door unlock, gate set and environment change. Each is recorded once and shown in the
    world state. A repeated request and a refresh record nothing again, resume continues the same
    session, an existing save advances without a second row, and no reward is paid twice.
  - **D6** (export schema 4 accepted, option A; follow-up PR #321, `22c4844a` and `61118ad5`):
    - `docs/DATA_MODEL.md` has a schema version 4 section.
    - `lai/apps/catalog/tests/test_schema_v4.py`: a version 3 export still imports; an
      unsupported or invalid version is refused with the exact message `schema version N is not
      one of (2, 3, 4)`; a scene is stored as authored and served to the client without the
      answer; it changes no grading, hint or transition; and a source scan pins that no scoring,
      progression or authorization code reads it.
    - Admin versioning and the authoring-form round trip were already covered (`9bca8afb`).
    - Checks: on PostgreSQL 18, `test_schema_v4` with `test_importer` gives 31 passed (32 after
      merging with main, LAI-17); Ruff and Prettier pass.
  - **Decision 13** (Beat the Tide no longer sets BRIDGE_REPAIRED) is LAI 06's. Nothing on this
    branch assumes otherwise.
- **Place card locked state** (`7ccc2a23`): `placeCardEntry` takes world changes and returns open
  or locked. PlaceCard shows a locked state as a calm note with no links. LAI 04 agreed.
- **Blocking fix** (`9bca8afb`, found by LAI 05): the Admin step editor materialised an absent
  optional `scene`. An optional union now stays absent unless the author fills it in. LAI 06
  approved.
- **Creature Care Cove** (`9fcfb62e`): a direct `/locations/cove-care-beach` or
  `lantern-tide-pools` link opened the Place before the voyage was earned. The location page now
  checks the Realm's travel rule and shows its calm locked hint. LAI 06's G2 enforces this on the
  server.
- **Audit of Treasure Cove, Crocodile Creek and Pirate's Leap** (entry, title, spawn, exits; LAI 05
  matrix rows):
  - Treasure Cove (`treasure-rush-cove`):
    - It is now its own card and its own registry destination (`treasure-cove`).
    - It has a landing spawn, `cove-landing`.
    - It returns to the harbor or the origin.
    - **M-PBB-3, decided (owner D10, option A, 2026-12-08):** the playable location is "Treasure
      Cove" everywhere, so the Realm Explorer card now says "Treasure Cove", as Realm detail and
      the 3D scene already did. "Treasure Rush" stays the name of the adventure experience: the
      cove's quest keeps its title. Internal ids (`treasure-rush-cove`) are unchanged.
  - Crocodile Creek: it enters at its own spawn, and its exit says "Go back to Treasure Cove",
    leading to `explore/treasure-rush-cove`. That is correct by design. **M-CC-1** (it is listed as
    a standalone home-Island Place while being a cove sub-area) is unchanged and left to PBB 2.0.
  - Pirate's Leap: it is a quest inside the cove, offered by Pip, not a separate destination. It is
    unchanged. Its quest is now in the home pack (M-TC-2).
  - The 3D bay exit (`bay-harbor-exit`, NAVIGATE `world`) already goes to the 3D Welcome Harbor.
    GE-077 (`e0047d0a`, on `main`) maps it in `navigationTarget.ts`. An earlier version of this
    entry said it landed in Phaser; that was out of date (corrected 2026-12-08). The standard exit
    set (owner decision D-NAV-16, led by LAI 04) replaces this realm-local exit in later work.
- **Follow-ups (not changed here):**
  - Only Pathfinders get `reward-bridge-repaired`.
  - Quest `fix-the-bridge`'s SOLVE objective names the Pathfinder adventure. LAI 06 suggested a
    WORLD_CHANGE_PRESENT objective.
  - The Admin editor cannot remove an existing `scene`.
  - The cove page guard reads the static `worlds.ts` travel rule. LAI 06 prefers the server's
    `unlocked`; they agree today.
  - PBB 2.0 (ER-10, #112, PBB-1 to PBB-5) is separate and not started here.
- **Tests (development checks):**
  - `npm run typecheck` passes.
  - Vitest by path passes: placeEntry, destinations, PlaceCard, RealmExplorerPage,
    IslandLocationPage (37), AdventurePage, `features/adventures`, DjangoAdventureRunner,
    `content-export` (101).
  - `content:check` and `golden:check` pass.
  - Django on PostgreSQL 18:
    - catalog, core, step_runner, adventure_launch, native_api;
    - test_content_reads, test_importer, the new test_tide_gate_bridge;
    - test_authoring_forms with test_importer (47);
    - admin and authoring (92).
  - Ruff passes on changed Python files.
  - Deferred to LAI 05's merge readiness: the edited acceptance specs (`p0-navigation`,
    `realm-explorer`), browser checks, full lint and build.
- **Owner QA:**
  - Use a fresh `load_content` database. ADR-047 means an existing database keeps the old bridge
    and Tide Gate copy until an Admin revision is published.
  - As a Sprout, Pathfinder and Explorer, select Pirate Builder Bay from Realm Explorer and from
    Realm detail. Each band should open one destination directly, and its exit should return to
    that page.
  - Play each bridge activity. Check the picture, the prompts and the wrong-tap message.
  - As an Explorer, finish the Tide Gate. The harbor bridge should then be mended.
  - Open `/island/<child>/locations/cove-care-beach` before helping Pip. The page should show the
    calm locked note.
