## LAI-NAV-03: Firepeak, North Pole and the secret Places enter their own adventure (2026-12-06, `fix/LAI-NAV-03-firepeak-np-direct-entry`, from `main` `125d95dc`)

Status: Development Complete (LAI 03). Not merged, not owner-accepted. Part of the P0 navigation
initiative (Trello sicxnDVb, card PTZvPIti). Merges with LAI 06's `fix/LAI-NAV-06-progression-integrity`
(or after it): its secret-Place session gate exempts a story chapter from its own story's lock.

- **Audit:** Firepeak Volcano and Heart of Firepeak open their own 3D Area straight from the
  Realm Explorer (no intermediate Place page). Each scene is chosen by its URL alone, with its own
  intro NPC (Professor Ember, Flint, Jingle) and spawn (`base-camp`, `fh-cp-landing`,
  `np-cp-landing`). The Firepeak P0 fixes #337, #338 and #339 (PR #222) and the Realm entry fix
  (PR #107) are still on `main` and their tests pass.
- **Scene copy (`dc4ec0c4`):** Ignis and Noel no longer show "Show Professor Ember the crystal"
  (the button uses the puzzle's own title; Firepeak Volcano keeps its Ember line), and the "all
  done" hint names the volcano, the mountain or the North Pole instead of "the cove". Treasure
  Rush copy is unchanged.
- **Volcano audio (`a27837d4`, cherry-pick of `a7839dd2`; `b875e589` adapts its test):**
  `firepeak-volcano` is registered, so it no longer falls back to Treasure Rush ocean ambience and
  pirate music; an unregistered region is silent.
- **M-SEC-1 (`562b9903`, `29c87eac`):** the dragon, dinosaur and robot chapters belong to The
  Dragon's Sanctuary, Fossil Ridge Camp and Bolt's Workshop, so those Places stop showing "0
  adventures", and each Place page lists its chapters for the child's band. Only the
  adventure-level `locationSlug` moved; every WORLD_CHANGE payload keeps its story-only slug, so no
  saved progress moves or duplicates (reviewed by LAI 06). Butterfly stays story-only (owner D-A).
  Content export and director golden vectors regenerated.
- **North Pole card (`09ff5067`):** a Realm whose only destination is one 3D Area opens it from
  its card ("Start exploring"); the preview stays as "More about it". Agreed with LAI 04.
- **Owned elsewhere:** exits and the in-scene title (LAI 04 registry: Firepeak and the secret
  Places "Back to Welcome Harbor", North Pole "Back to North Pole"); Heart of Firepeak's
  prerequisite `FIREPEAK_VOLCANO_AWAKENED` (LAI 06) with LAI 03's locked copy; Fossil Ridge Camp
  Sprout entry to the 3D camp (LAI 04 registry).
- **Tests:** `realmSceneCopy.test.ts` (new), `secretPlaceChapters.test.ts` (new), updated
  adventure invariant, library arc, pack, Place page, realm catalog and Realm Explorer tests.
  Targeted runs: region play and realms 640 passed; audio 89 passed; M-SEC-1 set 405 of 407 with
  two load timeouts that passed on rerun (45 of 45); Realm Explorer 31 passed; audio and scene copy
  merged with `main` `bd218fde` 83 of 83. `npm run typecheck` passed.
- **Not run:** lint and format, the full suite, the build, browser and e2e checks (merge
  readiness, LAI 05). Adventure `authority` for the eight chapter rows was not checked in any
  database; a Django-owned row is not moved by `load_content` and would need an Admin revision.
- **Follow-ups:** PipDialog's Treasure Cove fallback lines (shown only if an NPC has no authored
  dialogue) and the coin wording of North Pole chests (matches the coin picture; needs art).

### Follow-up: card direct entry (`fix/LAI-NAV-03b-card-entry`, `d56f04c2`, `24248a0d`)

Stacked on LAI 01's #286 (`7ccc2a23`) and the branch above (`9729a732`, merged as `ec2816ab`;
content export and golden regenerated at schema 4). Reviewed and agreed by LAI 01 and LAI 04.

- Firepeak Volcano, Heart of Firepeak, North Pole Village, The Dragon's Sanctuary and Fossil Ridge
  Camp are in `CARD_ENTRY_PLACES`: their cards open the registry destination, with the card's page
  as the exit's return (D1-R).
- Both Realm pages load the child's world changes (`useWorldChangeKeys`). Unknown (loading or
  failed) keeps the card's own link for a Place with a prerequisite; a missing key shows the calm
  locked note with no links.
- `PlaceCard` hides the Area link when a registry entry exists (no double launch, no way round a
  lock); "Continue in" only when the entry is that Area.
- Tests: PlaceCard, destinations and Realm Explorer 112 passed; `npm run typecheck` passed. Not
  run: lint, format, full suite, build, browser (merge readiness, LAI 05).

### D-NAV-3: North Pole exit (2026-12-07)

The owner approved D-NAV-3: leaving North Pole Village returns the child to the North Pole Realm page,
under its own named exit, following Firepeak's named-exit principle. Main `aabbdaa0` (#296, LAI 04's
destination registry) is merged in. Its `north-pole-village` row already returns to
`/island/:id/realms/north-pole` labelled "Back to North Pole", and the scene's authored "Go back to the
harbor" label is never shown on a link that does not go to the harbor. No behaviour change was needed.
The new `sceneExit.test.ts` pins it: North Pole goes to its Realm page with the named label, never
called a harbor exit; Firepeak Volcano, Heart of Firepeak and the two secret Places return to Welcome
Harbor, labelled "Back to Welcome Harbor". The scene's "Back to Welcome Harbor" link on its not-found
and locked screens is unchanged. "Leave island" (the Realm Explorer, saving first) stays its own
control.
Tests: `sceneExit.test.ts`, destinations, realms and Realm Explorer 118 passed; `npm run typecheck`,
`content:check` and `golden:check` passed.

### D-NAV-16: standard exits (2026-12-08)

D-NAV-16 (owner) supersedes D-NAV-3's per-scene exit. LAI 04's #310 (`9deb6040`) is merged in.
`sceneExit.test.ts` is replaced by `region-play/lai03StandardExits.test.tsx`, which asserts the
standard set for LAI 03's destinations. Firepeak Volcano, North Pole Village, The Dragon's Sanctuary
and Fossil Ridge Camp show the 3D harbor and "Leave island". Heart of Firepeak first steps back to
Firepeak Volcano. The dragon and dino chapters step back to their Place page. North Pole Village is its Realm's
hub (`realmHub`, owner hub rule, #310 `9deb6040`), so it shows no "Back to North Pole". Fossil Ridge Camp keeps its
"prefer not to walk" Place page link (R6), the only exit any of these scenes adds itself. Leaving
each scene mid-activity saves first, and a failed save never traps the child. No seed or migration
change: the seeds' altNav labels are now unused. Tests: 311 targeted passed; `npm run typecheck`,
`content:check` and `golden:check` passed.
