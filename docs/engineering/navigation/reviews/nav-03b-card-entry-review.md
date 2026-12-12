# NAV-ENGINE-REV-11: LAI-NAV-03b card entry for Firepeak, North Pole Village and the secret Places (#331)

- **Reviewer:** LAI 12 (Navigation Engine contract)
- **Ticket:** NAV-ENGINE-REV-11 (P0). Post-merge review: #331 was merged into `main` on
  2026-12-08 as `2db57c58` (head `a51e6ee8`), before this review ran. LAI 08 had approved it, and the
  owner authorized the merge directly in the Manager's session. A blocking finding here becomes a
  follow-up fix card, not a merge gate.
- **Status:** review findings only. Not a merge approval and not owner acceptance.
- **Method:**
  - Read with `git show`, `git diff` and `git grep` against `49660ef5..a51e6ee8`, which is
    byte-identical to the merge's own delta (`git diff 2db57c58^1 2db57c58` has the same checksum).
  - The targeted Vitest files were run read-only from a checkout at `main` `8c888709` (counts
    below). No Django tests were run: the server claims below are read from the code and from the
    named tests.

## #331 @ a51e6ee8 (delta 49660ef5..a51e6ee8)

**Under review:** #331, `fix/LAI-NAV-03b-card-entry` @ `a51e6ee8` (LAI 03), base #289's branch
@ `49660ef5`. 9 files, +273/-19:

- `placeEntry.ts` and its test;
- `PlaceCard.tsx` and its test;
- new `useWorldChangeKeys.ts`;
- `RealmDetailPage.tsx`;
- `RealmExplorerPage.tsx` and its test;
- the LAI-NAV-03 status entry.

All `file:line` references are at `a51e6ee8`. Abbreviations:

| Short name | Path |
| --- | --- |
| `pe` | `react/src/features/portal/destinations/placeEntry.ts` |
| `pet` | its test |
| `dst` | `react/src/features/portal/destinations/destinations.ts` |
| `pc` | `react/src/features/realms/PlaceCard.tsx` |
| `cat` | `react/src/features/realms/realmCatalog.ts` |
| `wck` | `react/src/features/realms/useWorldChangeKeys.ts` |
| `rd` | `react/src/routes/RealmDetailPage.tsx` |
| `rx` | `react/src/routes/RealmExplorerPage.tsx` |
| `rxt` | `rx`'s test |
| `tlv` | `react/src/features/island-map/three/runtime/ThreeLocationWorldView.tsx` |
| `disc` | `lai/apps/game_sessions/discovery.py` |
| `pv` | `lai/apps/game_sessions/play_views.py` |
| `nug` | `lai/apps/game_sessions/tests/test_navigation_unlock_gates.py` |

### Summary

The change does what it says.

- **The five Places.** `CARD_ENTRY_PLACES` gains `firepeak-volcano`, `firepeak-heart`,
  `north-pole-village`, `dragons-sanctuary` and `fossil-ridge-camp` (`pe:22-34`). Each card opens
  its own 3D scene through `resolveDestination` (`dst:351-366`), with no 2D Place page in between.
- **Locks are display-only.** They read the registry's `prerequisite` (`dst:223,266,278`).
- **Unknown is not locked.** Unknown (loading or failed) world changes return `null` (`pe:63`), so
  the card falls back to its own links.

I traced that fallback independently for each of the five Places. In every case the link either
does not exist for a locked child, or it reaches a server check or a fail-closed client gate.
There is no bypass. Owner decisions D-NAV-3, D-NAV-16, (a) and (b) are untouched.

**No blocking findings.** Seven non-blocking notes and seven test gaps are listed below. The most
useful follow-ups are:

- a parity test between the registry `prerequisite` and the authored `unlockRequirement` (N2);
- tests for the loading-to-locked transition and for the Realm page's own wiring (G1, G4).

### 1. Locks and authority

| Check | Verdict | Evidence |
| --- | --- | --- |
| Prerequisites come from #296's registry, with no new table | **Pass** | `pe:63` reads `getDestination(slug)?.prerequisite`. `resolveDestination` checks `prerequisite.worldChange` against the keys (`dst:356-358`). #331 adds no prerequisite data. (The registry rows themselves mirror `ISLAND_LOCATIONS`, see N2.) |
| The client lock is display-only; the page still guards; Django decides | **Pass** | The lock only swaps the card's buttons (`pc:109,129-134,135`). The destination pages keep their own guards (rows below), and every session start is decided by Django (`pv:85-90`, `disc:362`, `disc:391-418`). |
| Unknown (loading or failed) gives `entry = null` and the card's own links | **Pass** | `pe:63`. `wck` returns `undefined` until it loads, and after a failure (`wck:18-20,27`). `pc:109` then shows `place.area`, and `pc:135` shows `place.href`. |
| Locked state: a calm note, no dead end, no error data | **Pass** | `pc:129-134` shows a fixed sentence or the registry's `lockedHint`. No error text and no links on that card. The page keeps its other cards and the standard exits. |

#### Unknown-state fallback, per Place (independent trace)

In the unknown state, the card shows only what Django's realm catalog gave it:

- `place.area`, which exists only when `area.available === true` (`cat:111-118`);
- `place.href`, which exists only for a source Place page (`cat:119-122`).

A Place with neither has no card (`cat:124`).

| Place | Link shown while unknown | Can it reach a locked scene? | Evidence |
| --- | --- | --- | --- |
| `firepeak-volcano` | `/explore/firepeak-volcano` if the catalog marks the Area available. No prerequisite, so unknown and known give the same link. | **No.** It is a Django Area: `LocationWorldPage` reads it from the play API (`regionRepositoryForChild`). `GET regions/<id>/` checks band, then Place and Island unlock (`pv:84-90`). | `nug` has no volcano lock to test (none exists). `test_realm_entry.py::test_a_sprout_is_not_offered_firepeak` (parametrized over the volcano and the Heart) asserts `area is None` in `islands/` and no session for a Sprout. |
| `firepeak-heart` | **None while locked.** Django reports the Area `available: false` with `PREREQUISITES_NOT_MET`. The catalog therefore drops `area` (`cat:112`). The Heart has no source Place page (it is not in `ISLAND_LOCATIONS`), so `href` is null and **no card is built** (`cat:124`). | **No.** A deep link gets 404 from `GET regions/firepeak-heart/`, and 409 on session start (`pv:87-90`). | `nug::test_islands_reports_the_heart_locked_with_what_it_needs` (`available False`, reason, prerequisites); `nug::test_the_heart_cannot_start_before_firepeak_is_finished` (404 and 409); `nug::test_an_earlier_firepeak_step_does_not_open_the_heart`; `nug::test_the_volcano_completion_key_cannot_be_claimed_by_the_client`. |
| `north-pole-village` | `/explore/north-pole-village` if available. No prerequisite. | **No.** It is a Django Area, behind the Island's `unlocked` and `pv:84-90`. | `test_realm_entry.py::test_north_pole_is_an_open_realm_with_an_available_village`; `realmCatalog.test.ts:158` ("has no start link, never a dead one ...") covers an unavailable village. |
| `dragons-sanctuary` | **None while locked.** `islands/` omits a secret Place until its key exists (`disc:484`, `place_unlocked`), so there is no card. When the card is shown (unlocked) and the keys are unknown, the link is the Place page `/locations/dragons-sanctuary` (`cat:120`). There is no Django Area, so `place.area` is null. | **No.** The 3D route uses the source manifest with `entryRequirements` (`dragonsSanctuary.ts:76-78`). `tlv:641-656` shows the locked copy and builds no engine, and fails closed when progress cannot be read. The Place page's view guards too (`DragonsSanctuaryWorldView.tsx:99`). Server sessions under a locked Place are refused. | `dragonsSanctuary.test.ts:175-180` (the manifest's requirement and `areRequirementsMet`); `ThreeLocationWorldView.test.tsx:662,701` (a synthetic gated manifest); `nug::test_a_non_chapter_adventure_under_a_locked_place_is_still_refused`. |
| `fossil-ridge-camp` | Same as the Sanctuary: no card while locked (`disc:484`), and the Place page link when unknown. | **No.** `fossilRidgeCamp.ts:246` `entryRequirements` plus `tlv:641-656`, and `FossilRidgeCampWorldView.tsx` guards too. | `fossilRidgeCamp.test.ts:134` (the manifest's requirement). There is no fossil-specific server test (see G6). |

**Result:** none of the five unknown-state links can reach a locked scene. For the three Places
with a prerequisite, the client "locked" note is in practice reachable only when the client and
the server disagree. The server already hides or drops those cards (see N1).

### 2. Owner decisions

| Check | Verdict | Evidence |
| --- | --- | --- |
| D-NAV-3: North Pole returns to its Realm page | **Unchanged** | `dst` is not in the delta. `north-pole-village.returnTo` is still the `north-pole` Realm. The card's `?returnTo` names the page the card was on (D1-R). |
| D-NAV-16 standard exits | **Unchanged** | `standardExits.ts` and `harborTarget.ts` are not in the delta. `standardExits.test.ts` "D-NAV-16b" passes: from a 3D scene, the harbor exit is the 3D harbor. |
| (a) Sprouts' Bolt's route, (b) the Phaser walk-in | **Unchanged** | `bolts-workshop` is not in `CARD_ENTRY_PLACES` and has no registry row at `a51e6ee8`. No walk-in code is in the delta. |
| Secret Places stay hidden or locked until earned | **Pass** | `disc:484` omits them from `islands/`. The client registry lock is a second layer, and the 3D gate a third. |
| No band receives a Place it should not | **Pass** | Card visibility is still Django's answer (`cat:112`). Firepeak is not offered to Sprouts (`test_a_sprout_is_not_offered_firepeak`). The secret Places are 3D-only by ADR-008 (no 2D counterpart), and every band that earns one enters the same scene. The Forest and the Camp waivers are unchanged (`dst:246,272`). |

### 3. Registry and contract

| Check | Verdict | Evidence |
| --- | --- | --- |
| Each new slug resolves through `resolveDestination` to its own scene | **Pass** | `pet` "opens Firepeak Volcano and North Pole Village directly" plus the `it.each` over the Heart, the Sanctuary and the Camp: unknown gives `null`, an empty set gives locked, the key gives `/explore/<slug>`. |
| The union guard fails if a card-entry Place has no registry entry | **Pass, for non-split Places** | `pet` "opens each non-split card Place's own scene": `getDestination(slug)?.scene?.regionId` must equal the slug, so a missing row fails. `pirate-builder-bay` is skipped (`hidesLinkedArea`); its row is checked elsewhere. The set is typed `ReadonlySet<string>` (`pe:22`), so a typo is caught by the test, not the compiler (N4). |
| Exactly nine, each written once | **Pass** | `pet` "holds exactly the nine Places" and "writes each Place once in the source" (a `?raw` import). |
| No duplication of #289's direct-entry routes | **Pass** | The card uses the same registry href (`/explore/<region>`). #289's Realm card ("Start exploring") is unchanged. `pc:109` hides the Area link whenever an entry exists, so a card never offers two launches. |
| "Continue in" only when the entry is that Area | **Pass** | `pc:45-48` compares paths without the query. `PlaceCard.test.tsx` covers both cases. |

### 4. Data handling (`useWorldChangeKeys`)

| Check | Verdict | Evidence |
| --- | --- | --- |
| No cross-child state | **Pass** | The state carries its `childId`, and keys are returned only when it matches (`wck:10,27`). |
| A cancelled request does not leak | **Pass** | The `cancelled` flag is set on cleanup (`wck:13,22-24`). The promise is not aborted, but its result is ignored. |
| Failure handled | **Pass** | The rejection handler leaves the state unknown (`wck:18-20`). No retry until the page mounts again (N5). |
| Keys never logged | **Pass** | There is no `console` call in `wck`, `pe` or `pc`. |
| Extra request | **Note** | Each Realm Explorer or Realm page mount issues one more `GET world-changes/` (`rx:49`, `rd:45`). It is not cached between the two pages, and runs twice in dev StrictMode. LAI 08 noted a double fetch. See N3. |

### 5. Future realms (NAV-ENGINE-02 and NAV-ENGINE-03)

Adding a card-entry Place today is data plus one test line:

1. a registry row in `dst` (the `DestinationId` union and `DESTINATIONS`, with `scene.regionId`
   equal to the slug, an optional `prerequisite` and `lockedHint`);
2. one entry in `CARD_ENTRY_PLACES`;
3. one entry in the `NINE` list in `pet`, kept on purpose by the manager rule (2026-12-08).

No page or component change is needed.

- **NAV-ENGINE-02 (world graph and resolvers).** The guard "the scene's `regionId` equals the
  Place slug" matches the graph's keying of scenes by manifest `regionId`. The graph validator
  should own this invariant for every registry row, not only for card-entry ones. Recommendation:
  derive `CARD_ENTRY_PLACES` from a registry flag (`cardEntry: true` on `PlayableDestination`), so
  that the registry is the single table and the union test becomes a graph check.
- **NAV-ENGINE-03 (guidance).** The guidance layer should take "unknown, locked or open" from the
  same resolver (`placeCardEntry` and `resolveDestination`). It should prefer the server's
  per-Area `lockedReason` and `prerequisites`, which `islands/` already returns
  (`nug::test_islands_reports_the_heart_locked_with_what_it_needs`), over a client copy of the
  prerequisite (N2).

### Non-blocking findings

| # | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- |
| N1 | The card's locked note is unreachable with real server data for all three prerequisite Places. Django drops the Heart's card (`cat:112,124`) and omits the secret Places (`disc:484`). The note shows only when the server says open and the client registry says locked, for example after an administrator removes or changes the Place's `unlockRequirement` (ADR-047). The child then sees a lock the server does not enforce. That fails safe (no bypass), but it is a dead end for a Place that should be open. The `rxt` locked test reaches the note only because its fixture marks the Heart's Area `available: true` without the key, which the server never sends. | `rxt` "shows the calm locked note ..." with `catalogWith()`; `nug::test_islands_reports_the_heart_locked_with_what_it_needs` | Prefer the catalog's `area.lockedReason` and `prerequisites` when present, and use the registry only as a fallback. Or record that the note is defence in depth only. |
| N2 | The client registry's `prerequisite` for the Sanctuary and the Camp copies `ISLAND_LOCATIONS.unlockRequirement` (`dst:257` "Unlocks mirror `ISLAND_LOCATIONS`", `locations.ts:92,103`), and Django's Place `unlockRequirement`. No test ties them together. | `git grep unlockRequirement` finds nothing in `destinations.test.ts` | Add a parity test: for every registry row with a `prerequisite` whose slug is in `ISLAND_LOCATIONS`, the keys are equal. |
| N3 | One extra uncached `GET world-changes/` per Realm page mount (`rx:49`, `rd:45`), repeated when moving from the Explorer to a Realm page. | `wck:14` | Cache per child for the session, like `useRealmCatalog`, or use the catalog's lock data (N1). |
| N4 | `CARD_ENTRY_PLACES` is a `ReadonlySet<string>` (`pe:22`), so a misspelled slug compiles. | `pe:22-34` | Type it as `ReadonlySet<DestinationId>`, or derive it from a registry flag (section 5). |
| N5 | A failed world-change read is never retried while the page stays mounted. The card keeps its own links, which is safe. | `wck:18-20` | Optional: retry with the catalog's own retry. |
| N6 | The origins are raw template strings (`rd:216` `` `/island/${childId}/realms/${realm.slug}` ``, `rx:238`), not `portalPath`, so `childId` is not encoded. `safeReturnPath` validates them, so there is no risk; this is LAI 08's consistency note. | `rd:216`, `rx:238` | Use `portalPath(childId, { kind: 'realm', realmSlug })` and `{ kind: 'realm-explorer' }`. |
| N7 | The status entry's evidence ("PlaceCard, destinations and Realm Explorer 112 passed") does not match the card's "113/113 and 137/137". | `docs/status/2026-12-06-lai-nav-03-firepeak-north-pole-entry.md` follow-up section | Record the exact command and count once. |

### Test gaps

| # | Gap | Notes |
| --- | --- | --- |
| G1 | Loading then locked. No test shows a card with its own link while loading that then switches to the locked note when the keys resolve without the key. | The locked test resolves immediately and does not assert the earlier state. |
| G2 | Failed load. The test asserts the link right after `listAllWorldChanges` was called, which cannot tell "failed" from "still loading" (both are `undefined`). | Flush the rejection (`await act(...)`) before asserting. |
| G3 | The Sanctuary and the Camp have no card-level test, only the pure `pet` cases. North Pole Village has no locked or unknown case (it has no prerequisite, so this is low risk). | Add `rxt` cases for one secret Place, unknown and open. |
| G4 | `RealmDetailPage`'s wiring of `useWorldChangeKeys` (`rd:45,216`) has no locked or unknown test. Only "enters the Heart from the home Realm preview" (open) exercises it. | There is no `RealmDetailPage.test.tsx`. |
| G5 | `useWorldChangeKeys` has no hook test: no child switch while a read is in flight, and no cancellation. | A small `renderHook` test. |
| G6 | The cited fallback tests do not all cover the five Places. | The deep-link test `nug::test_a_locked_area_deep_link_neither_loads_nor_starts_a_session` uses `treasure-rush-cove` (generic mechanism). The `tlv` tests use a synthetic gated manifest; the real Sanctuary and Camp requirements are covered by their manifest tests. `realmCatalog.test.ts:158` covers North Pole only. No server test covers Fossil Ridge Camp's Place lock for adventures. |
| G7 | The D-NAV-16b 3D-harbor loop in `standardExits.test.ts` checks `firepeak-volcano`, `north-pole-village` and `storykeeper-castle`, but not the Heart, the Sanctuary or the Camp. | The logic is generic (`inScene`), so the risk is low. |

### Tests run

From `/home/pdimitriu/Coding/learning-worktrees/lai-12-game-engine-activities/react` at `main` `8c888709` (contains `2db57c58`), read-only:

- `npx vitest run src/features/portal/destinations/ src/features/realms/PlaceCard.test.tsx src/routes/RealmExplorerPage.test.tsx src/routes/RealmDetailPage.test.tsx`:
  **6 files, 161 passed, 0 failed**. `RealmDetailPage.test.tsx` does not exist, so the filter
  matched nothing for it. Per file: `destinations.test.ts` 50, `placeEntry.test.ts` 24,
  `standardExits.test.ts` 32, `treasureRushExits.test.ts` 7, `PlaceCard.test.tsx` 7,
  `RealmExplorerPage.test.tsx` 41.

Not run: Django tests (read only), lint, format, full suite, build, browser.

### Verdict (#331 @ a51e6ee8, post-merge)

**Acceptable from the Navigation Engine side.** The five Places open their own 3D scene from their
cards through the one registry. Locks are display-only. The unknown-state fallback cannot reach a
locked scene for any of the five: the server either withholds the link, or answers 404/409, or
the 3D gate fails closed. Owner decisions D-NAV-3, D-NAV-16, (a) and (b) are unchanged, and adding
a Place is data only.

No blocking findings, so no fix card is proposed. N1, N2 and G1 to G5 are suitable for one small
follow-up card if the Manager wants one.

This is not a merge approval and not owner acceptance.
