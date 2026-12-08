# Navigation destination matrix (P0 LAI-NAV)

Status: v6, 2026-12-06. Ids aligned with LAI 04 registry at b6771ccb (`react/src/features/portal/destinations/destinations.ts`). Owner: LAI 05 (integration). Trello: master LAI-NAV-00
(https://trello.com/c/sicxnDVb), LAI-NAV-05 (https://trello.com/c/2S93dfCx).
Baseline: origin/main `125d95dc`. Keyed on `destination.id` from LAI 04's destination-routing
contract v0 (`react/src/features/portal/destinations/`, on `fix/LAI-NAV-04-destination-routing`).
This is a living document: each agent's branch updates its own rows. LAI 05 reconciles.

Read-only audit of main. Every "today" fact below is cited to a file on `125d95dc` and was read,
not run. Browser verification against real local Django and React happens on the integration
candidate (section 6).

Legend: `C` = childId. S/P/E = Sprout/Pathfinder/Explorer. "Place page" =
`/island/C/locations/<slug>` (`routes/IslandLocationPage.tsx`). "Homepage" = `/island/C`
(`routes/WelcomeHarbor.tsx`, which is the child dashboard and does not say "Welcome Harbor").
Paths are under `react/src/` unless they start with `lai/`.

## 1. Owner decisions reflected here (2026-12-06)

| Id | Decision | Owner agent |
|---|---|---|
| D1 | `/island/C` becomes the identifiable "Welcome Harbor" page. Its primary CTA, "Walk the harbor and fix the bridge", opens `explore/welcome-harbor`. Sprouts keep the card hub. "Go back to the harbor" lands on `/island/C`. | LAI 04 |
| D-NAV-01-A | Sprout "Visit Pirate Builder Bay" starts Three Planks for the Bridge. P/E go to `explore/pirate-builder-bay`. Fallbacks remain. | LAI 01 |
| D-NAV-02-A | Castle: Sprout starts Quill's Picture Story. P/E go to `explore/storykeeper-castle`. The Place page is a fallback only. | LAI 02 |
| D-NAV-02-B | An always-open Writing Room door in the Great Library, for all bands. The secret bookshelf stays Explorer-only. | LAI 02 |
| D-NAV-02-C | Castle Phaser "from above" is hidden from the primary flow. The URL works and the Phaser gates are untouched. | LAI 02 |
| D-NAV-06-A | BRIDGE_REPAIRED and TIDE_GATE_SET stay unprotected in P0. A follow-up ticket covers protecting them. | LAI 06 |
| D24 / Q1 | Sign text is a code-generated canvas texture. The current WH/PBB primitives are accepted for P0. | LAI 04 / LAI 07 |
| D1-R | Exits return to the page the destination was chosen from, labelled with that place's name ("Back to North Pole" → `/island/C/realms/north-pole`). Destinations chosen from the harbor return to the Welcome Harbor page `/island/C`. D1 still defines `/island/C`. Applied in section 3d | LAI 04 (contract R4), each realm owner for labels |
| D-NAV-ASSIGN | creature-care-cove → LAI 01; dragons-sanctuary, fossil-ridge-camp → LAI 03; wonderwild-forest → LAI 02; clockwork-harbor, bolts-workshop → LAI 04 (after its contract and D1 land) | manager |
| D-NAV-04-A | Clockwork Harbor gets a client-only entry tile on the Welcome Harbor page → `explore/clockwork-harbor`; a Django Place is a later follow-up | LAI 04 |
| D-NAV-08-A | Session-expiry round trip is in P0: stacked on #285, merge slot 3 | LAI 08 |
| D-NAV-03-B | Secret Place pages list every chapter for the child's band | LAI 03 (hunk to LAI 04) |
| D-NAV-02-D | Castle secret-door chapters stay story-only (with LAI 03 D-A for butterfly): M-SEC-1 reduced | LAI 02, LAI 03 |
| D-NAV-02-E / -F | Sprouts enter the 3D Wonderwild Forest directly (ADR-008 waiver for this entry); no new forest content in P0 | LAI 02 |
| D-NAV-03-FR | Fossil Ridge Camp: Sprouts enter the 3D camp directly (ADR-008 waiver for this entry) | LAI 03 |
| D-NAV-04-B | Bolt's Workshop: a Three.js workshop is built in this initiative (separate branch, own merge slot after LAI 07); no primary card until verified; Phaser world stays | LAI 04 (LAI 07, LAI 03) |
| RULE-NO-PHASER | Owner: "Never do 2D, Phaser is being retired." No primary entry routes to a Phaser view. Existing Phaser URLs keep working; nothing is deleted; retirement gates untouched. ADR-008 is not retired globally: PBB and the castle keep the Sprout story adventure first | all |
| M-WH-4 | Fix in P0: the Explorer's harbor bridge must produce BRIDGE_REPAIRED | LAI 01 (LAI 06 reviews, LAI 04 agrees harbor hunk) |
| M-FH-1 | In P0: a server prerequisite so Heart of Firepeak requires Firepeak finished | LAI 06 |
| M-SEC-1 | In P0 (reduced): dragon, dino and robot chapters get real Place slugs via the content export and `load_content` (LAI 03, LAI 06 reviews). Butterfly and castle secret-door chapters stay story-only (LAI 03 D-A; D-NAV-02-D) | LAI 03 |
| M-TC-2 | In P0: Treasure Rush quests added to an Island pack | LAI 01 (LAI 06 reviews) |
| D-NAV-16 (2026-12-08) | APPROVED as P0 Navigation Engine work. Four standard exits, each with a distinct purpose, and no two leading to the same destination: **Back to [Realm Name]** (realm page or realm hub); **Back to Welcome Harbor** (the canonical Welcome Harbor experience); **Leave Island** (`/island/C/realms`); **Back to [Previous Location]** (where appropriate, within the current adventure). They come from shared contracts and controls, with no per-realm hardcoding, so future realms inherit them. They must be accessible on desktop and tablet, preserve progress, never require finishing an activity before leaving, and respect auth with no unrelated redirects. Welcome Harbor is the central hub; Realms stays a separate destination. Test every realm and adventure. Section 3f. | LAI 04 lead, with LAI 03, LAI 12 and LAI 05 |
| D-NAV-16b (2026-12-08) | OPTION A APPROVED, a permanent shared Navigation Engine contract. "Back to Welcome Harbor" from inside a 3D scene goes straight to the 3D harbor `explore/welcome-harbor` at a safe spawn; from an ordinary app page it goes to `/island/C`. GE-077 (#130) is preserved, with no intermediate 2D page between 3D environments. The label, icon and placement are the same everywhere; resolution is centralized and context-driven. No scene has duplicate harbor controls. Progression is preserved. It applies to all current and future realms, and regression tests cover both contexts. | LAI 04 (LAI 12) |
| D-NAV-16a (2026-12-08) | Q-16a: NO. Standardize on "Back to Welcome Harbor"; "Back to [Realm]" is removed unless it leads to a genuinely distinct playable destination. Home-Realm destinations therefore show no Realm exit (the home Realm page is not one); North Pole keeps "Back to North Pole" per the D-NAV-3 supersession. | LAI 04 |
| D-NAV-16-door | YES: the in-world castle door to the harbor stays. Physical portals are not duplicate UI buttons, but they must use the same central resolver. | LAI 02 / LAI 04 |
| D-NAV-16-icons | YES: code-drawn inline SVG exit icons for P0. | LAI 04 / LAI 07 |
| D-NAV-16-castle-reach | YES: separate high-priority ticket https://trello.com/c/Oi23uXF2 [LAI-NAV-02b] for LAI 02. Owner rule: required educational activities are reachable without jumping; jumping is only for optional challenges, rewards and shortcuts. | LAI 02 |
| D-NAV-16-bay-fallback | KEEP the 3D bay's "use the location page instead" link (not Phaser; 3D stays primary). | LAI 01 |
| Decision 9 | APPROVED: LAI 02 force-pushes #288 with lease (the card opt-in on LAI 01 7ccc2a23). | LAI 02 |
| OWNER INTEGRATION PLAN (2026-12-08) | Authorized, local only (no merge to main, no deploy, no live AWS). Once #288 and LAI 04's exit controls are ready: (1) assemble the complete P0 candidate; (2) run the complete authorized automated suite; (3) run desktop and tablet browser acceptance; (4) verify every standardized navigation destination; (5) verify Welcome Harbor entry and return; (6) verify safe arrival points; (7) verify educational activities are reachable; (8) verify saved progression; (9) update Trello and GitHub; (10) prepare the candidate for owner QA and merge authorization. Consolidated report to the manager. | LAI 05 |
| D-NAV-3 | Superseded by D-NAV-16. North Pole keeps "Back to North Pole" and gains "Back to Welcome Harbor". | LAI 04 / LAI 03 |
| D-NAV-2 | APPROVED: LAI 04 rebases #234 onto main after #296 and prepares it for review, coordinating with LAI 15 for NAV-ENGINE-03. This authorizes development and integration prep, not a merge. LAI 04 does D-NAV-16 first, then #234. | LAI 04 |

Server gaps being closed in P0 by LAI 06: **G1** region bootstrap and session endpoints ignore
`place_unlocked`/`island_unlock`, seasonal hiding and World active (`lai/apps/game_sessions/play_state.py:37-45`);
**G2** `POST adventures/<slug>/session/` ignores the age band and island travel
(`lai/apps/game_sessions/adventure_views.py:72-107`).

## 2. Hubs (not playable destinations, but every return path lands on one)

| Hub | URL | Title today | Role after P0 | Notes |
|---|---|---|---|---|
| Welcome Harbor page (homepage) | `/island/C` | "Adventure Island" / "Welcome back, {nickname}!" (`routes/WelcomeHarbor.tsx:106-109`) | D1: titled "Welcome Harbor", primary CTA into `explore/welcome-harbor` (P/E), card hub (S) | Today the 3D harbor link is the last "More to explore" tile, "Explore the harbor in 3D (new!)" (`:207-213`) |
| Realm Explorer | `/island/C/realms` | "Choose your destination" | Unchanged. "Leave island" target | Home Realm flattened into Place cards. PBB card retitled "Treasure Rush" when its area is the cove (`routes/RealmExplorerPage.tsx:163-183`) |
| Realm detail | `/island/C/realms/:realmId` | Realm title | Unchanged | PlaceCards without display overrides, so the same Place shows different titles on the two pages |
| World hub | `/island/C/worlds/:worldSlug` | world title | Unchanged (Creature Care Cove only) | Travel arrival required |
| Sailing Dock | `/island/C/travel` | "The Sailing Dock" | Unchanged | No UI link on main |

## 3. Destination matrix

Columns follow contract v0: entry per band (today, then target), scene + spawn, title, returnTo,
gate. "Gate (client)" is what React checks. "Gate (server)" is what Django enforces. A URL never
grants access (R5).

### 3a. Home Realm: learning-adventure-island

| destination.id | Owner | Title (today → target) | Entry today (S / P / E) | Entry target (S / P / E) | Scene + spawn | returnTo today → target | Gate client / server | Flags |
|---|---|---|---|---|---|---|---|---|
| `welcome-harbor` (page) / `welcome-harbor-walk` (3D) | LAI 04 | No visible title; `manifest.title` unrendered; name only in loading text, Chatty line, dock sign (`worldObjects.ts:235,247`) → "Welcome Harbor" visible (D1, D24) | Homepage last tile, all bands; or "world" NAVIGATE from other 3D regions (`runtime/navigationTarget.ts:33`) | S: card hub at `/island/C`; P/E: `/island/C` primary CTA → `explore/welcome-harbor` | `welcome-harbor`, bundled `runtime/manifests/welcomeHarbor.ts`; spawn `welcome-harbor:dock` (0,8) or saved checkpoint (`features/discovery/checkpoints.ts:33-41,520-533`) | HUD "Go back to the harbor" → `/island/C` (`welcomeHarbor.ts:372`); Leave island → `/realms`. Target: same, but `/island/C` is now identifiable | none / no region API (bundled) | **M-WH-1** not identifiable (finding 1-3). **M-WH-2** dock sign em dash (`worldObjects.ts:247`). **M-WH-3** bridge crossing and forest/castle paths go to 2D Place pages (`worldObjects.ts:199-226`); target their 3D or per-band entry |
| `welcome-harbor` (bridge) | LAI 04 + LAI 01 + LAI 06 | "The broken bridge to Pirate Builder Bay" | In 3D/Phaser harbor: START_ADVENTURE resolves per band: S three-planks, P repair-the-moonlight-bridge, E the-tide-gate-calculation; returnTo `explore/welcome-harbor` | Same; clearer instructions (LAI 01 finding 6) | gap collider active while BRIDGE_REPAIRED absent (`welcomeHarbor.ts:63-70,107-125`) | Adventure page "Back to exploring" → `explore/welcome-harbor` | world change BRIDGE_REPAIRED / unprotected (D-NAV-06-A) | **M-WH-4 (P0 fix, LAI 01)** Explorer's Tide Gate writes TIDE_GATE_SET, not BRIDGE_REPAIRED (`theTideGateCalculation.ts:184`), so the harbor bridge stays broken for Explorers unless they do the 3D bay Tide Trial (`runtime/manifests/pirateBuilderBay.ts:367-391`) |
| `pirate-builder-bay` | LAI 01 | "Pirate Builder Bay"; Realm Explorer card says "Treasure Rush" | Realm Explorer "Treasure Rush" card second button "Visit Pirate Builder Bay" (`features/realms/PlaceCard.tsx:100-105`) → Place page with 4-5 CTAs incl. "Explore Treasure Cove" (all bands) | S: `/island/C/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge`; P/E: `explore/pirate-builder-bay` (D-NAV-01-A) | `pirate-builder-bay`, bundled `runtime/manifests/pirateBuilderBay.ts`; spawn `pirate-builder-bay:dock` (-8,0) | 3D bottom link → Place page (`pirateBuilderBay.ts:400-403`); "path back to Welcome Harbor" → `explore/welcome-harbor`. Target: returnTo = the card it was chosen from (R4) | none / adventures: launch only via cove signpost or G2 | **M-PBB-1** intermediate page (finding 4). **M-PBB-2** Place copy "A repair quest is coming soon." (`features/island/locations.ts:61`). **M-PBB-3** card titles differ: Explorer "Treasure Rush", Realm detail "Pirate Builder Bay" |
| `treasure-cove` (Treasure Rush) | LAI 01 | Django "Treasure Cove"; Explorer card "Treasure Rush" | Realm Explorer card primary "Explore Treasure Rush in 3D" → `explore/treasure-rush-cove`; also first CTA on the PBB Place page | Own card, primary → `explore/treasure-rush-cove`; never a CTA inside `pirate-builder-bay` (R2) | `treasure-rush-cove` (server, `lai/apps/regions/treasure_rush_seed.py:63`); spawn `cove-landing` (:100) | "Go back to the harbor" → `/island/C` (`features/region-play/regionManifest.ts:85,665`); Leave island → `/realms`. Target: `/island/C` = Welcome Harbor (D1) | none / `visible_region` for list/launch; bootstrap+session weaker until **G1** | **M-TC-1** filed under Place pirate-builder-bay (ADR-041, one Area per Place, `lai/apps/regions/migrations/0002_place_area_and_launch_points.py:136-141`), which causes M-PBB-1. Not changed in P0: React separates the two (LAI 01 `features/realms/placeEntry.ts`) |
| `pirates-leap` | LAI 01 | in-cove quest | Pip in Treasure Cove (`features/region-play/treasureCoveAdventure.ts:16-18`) | Unchanged (not a separate destination) | inside `treasure-rush-cove` | as Treasure Cove | quest offer | Treasure Rush quests are in no Island pack (`content/exported/islands.json`), M-TC-2: P0 fix, LAI 01 |
| `crocodile-creek` | LAI 01 | "Crocodile Creek" | PlaceCard area button if Django lists it; cove portal | Own card → `explore/crocodile-creek` | `crocodile-creek` (server); spawn `cc-cp-trailhead` (0,28) | "Go back to Treasure Cove" → `explore/treasure-rush-cove` (`lai/apps/regions/crocodile_creek_layout.py:1127-1129`). Correct by design | in-scene / G1 | Listed as a standalone home-Island Place though narratively a cove sub-area (M-CC-1) |
| `storykeeper-castle` | LAI 02 | "Storykeeper Castle"; Explorer card "Storykeeper's Castle" | Place page (3-5 CTAs, band-specific, `IslandLocationPage.tsx:206-318`); harbor `castle-entrance` → Place page (`worldObjects.ts:218`) | S: Quill's Picture Story adventure; P/E: `explore/storykeeper-castle` (D-NAV-02-A); harbor castle path to the same per-band entry | `storykeeper-castle`, bundled; spawn `storykeeper-castle:entrance` (-12,0) or saved | 3D bottom link → Place page; `castle-harbor-exit` → `explore/welcome-harbor` (an in-world walk, not the generic harbor return, per LAI 02); in-mission back links → Place page (LAI 02 fixing to stay in castle) | none / castle/* APIs | **M-SC-1** intermediate page. **M-SC-2** title mismatch "Storykeeper's Castle". Explorer adventure starts inside (Great Library secret door) |
| `castle-writing-room` | LAI 02 | "The Writing Room" | Place page "Write a story", Phaser, "3D room (preview)"; castle bookshelf gated THE_CASTLES_SECRET_DOOR_COMPLETE (`castleLayout.ts:351-358`) | `explore/castle-writing-room` for all bands; always-open Great Library door (D-NAV-02-B) | `castle-writing-room`, bundled; spawn `castle-writing-room:entry` | door → `explore/storykeeper-castle`; `/write` → `explore/castle-writing-room` | none / Place open to all | **M-WR-1** the castle exit is gated, but the Place is open (fixed by D-NAV-02-B). Great Storybook and Trophy Room are in-castle rooms, not destinations |
| `wonderwild-forest` | LAI 02 | "Wonderwild Forest" | Place page: P "Walk into the forest" + Start: Buzz; S/E: "not available for your age yet" plus **Phaser** link (S's only exploration link) | All bands: `explore/wonderwild-forest` (D-NAV-02-E, ADR-008 waiver for this entry); no new forest content (D-NAV-02-F) | `wonderwild-forest`, bundled; spawn `wonderwild-forest:harbor-path` (-16,0) | default "Back to Welcome Harbor" (or origin) | none / Area age_bands must list SPROUT (LAI 02 checks) | **M-WF-1** intermediate page; template is P-only |
| `clockwork-harbor` | LAI 04 | "Clockwork Harbor" | Place page "Start: The Dark Lighthouse"; no 3D CTA (3D reachable only via `/world/clockwork-harbor` redirect) | `explore/clockwork-harbor`, plus a client-only "Visit Clockwork Harbor" tile on the Welcome Harbor page (D-NAV-04-A); a Django Place is a later follow-up | `clockwork-harbor`, bundled; spawn `harbor-entrance` (0,18) | "Back to Welcome Harbor" | none / none | **M-CH-1** orphaned 3D region, fixed by D-NAV-04-A |
| `dragons-sanctuary` | LAI 03 | "The Dragon's Sanctuary" | secret; harbor mountain path → Place page → "Try exploring the sanctuary" → `explore/dragons-sanctuary` | `explore/dragons-sanctuary` directly | bundled; spawn `dragons-sanctuary:gate` (0,21) | bottom → `/island/C` "island map"; target "Back to Welcome Harbor" (registry exit) | world change DRAGON_OF_EMBER_MOUNTAIN_COMPLETE (client `entryRequirements`) / Place hidden in list only (G1 for region routes n/a, bundled) | **M-SEC-1** 0 adventures by FK: chapters export `ember-mountain` (`lai/apps/catalog/importer.py:300-307`) |
| `fossil-ridge-camp` | LAI 03 | "Fossil Ridge Camp" | secret; Place page → **Phaser** (all bands, S's only route), 3D preview (P/E) | All bands: `explore/fossil-ridge-camp` (owner waiver of ADR-008 for this entry; LAI 03 checks the Area/manifest lists SPROUT). Phaser URL kept, not primary | bundled; spawn `fossil-ridge-camp:trailhead` | default "Back to Welcome Harbor" | DINOSAUR_EXPEDITION_COMPLETE (registry prerequisite) | M-SEC-1 (`fossil-ridge`); secret Place page lists every chapter for the band (D-NAV-03-B) |
| `bolts-workshop` | LAI 04 (3D build LAI-NAV-04B, LAI 07 assets, LAI 03 robot tie-in) | "Bolt's Workshop" | secret; Place page → **Phaser only** | **No primary card** until the 3D Three.js workshop (`feature/LAI-NAV-04B-bolts-workshop-3d`) is verified; not registered. Phaser world stays (not deleted; gates untouched) | 3D: bundled manifest (planned) | "Back to Welcome Harbor" | ROBOT_RESCUE_COMPLETE (client entryRequirements); Django WorldRegion is a separate follow-up | M-SEC-1 (`robot-repair-reef`). Trello card pending owner |
| `firepeak-volcano` | LAI 03 | Django "Firepeak Volcano" | Home-Realm PlaceCard (Place is on learning-adventure-island, `content/exported/locations.json:154`) in Realm Explorer and Realm detail: area button → `explore/firepeak-volcano`; S: no Area (bands [P,E]), so the card has no 3D link | Own card primary → explore; S: calm "not for your age yet" card | `firepeak-volcano` (server, `lai/apps/regions/firepeak_seed.py:46-47`); title "Firepeak Volcano" (`firepeak_seed.py:427`), not shown in-scene (heading proposed to LAI 04); spawn `base-camp` "Base Camp" (0,28) | "Go back to the harbor" → `/island/C` (`firepeak_seed.py:111`) → Welcome Harbor (D1) | band P/E / `supports_band`; G1 | Preserve the Firepeak P0 fixes (#337, #338, #339, PR #107; LAI 03 verified on main). **M-FV-1** the volcano falls back to Treasure Rush audio. P0 fix is silence: LAI 03 cherry-picks a7839dd2 (Firepeak Volcano registered; unregistered regions silent) onto its LAI-NAV-03 branch, without afcde483. No approved Firepeak audio exists (all 19 cues Missing per FIREPEAK_AUDIO_INVENTORY); real audio is owner decision D22 in `docs/ASSET_OWNER_DECISIONS.md` (PR #249, merged; decision still open) |
| `firepeak-heart` | LAI 03 | Django "Heart of Firepeak" | Home-Realm PlaceCard area (`content/exported/locations.json:173`); `features/region-play/firepeak/storybookContract.ts:28` hard-codes `explore/firepeak-heart` | Own card → explore | `firepeak-heart` (server); client resolves locked unless FIREPEAK_VOLCANO_AWAKENED (LAI 04 registry, fails closed; server side M-FH-1 is LAI 06); locked copy "The way into the mountain opens after you help Professor Ember at Firepeak Volcano." (LAI 03); title "Heart of Firepeak" (`firepeak_heart_seed.py:158`), not shown in-scene; spawn `fh-cp-landing` "Explorer's Landing" (0,90), resumes at furthest earned checkpoint | "Go back to the harbor" → `/island/C` | P/E / no server prereq on finishing Firepeak (quest prereq ALWAYS) | **M-FH-1 (P0 fix, LAI 06)** add the server prerequisite |

### 3b. Creature Care Cove (travel Realm: BRIDGE_REPAIRED or TIDE_GATE_SET)

| destination.id | Owner | Entry today | Entry target | Scene | returnTo | Gate client / server | Flags |
|---|---|---|---|---|---|---|---|
| `cove-care-beach` | LAI 01 | Realm detail "Start Exploring" → `/worlds/creature-care-cove` → Place page → Start per band (breakfast-at-the-cove S, the-morning-care-round P, the-cove-care-plan E) | Start per band directly (single adventure per band) | 2D adventure | Place "Back to the map" → `/island/C/worlds/creature-care-cove` | travel arrival (client) / Island `unlocked` reported only; **G2** closes session start | Acceptance case: locked deep link must be refused |
| `lantern-tide-pools` | LAI 01 | World hub card → Place page | Unchanged (no adventures) | none | same | same | 0 adventures |

### 3c. North Pole (seasonal Realm)

| destination.id | Owner | Entry today | Entry target | Scene + spawn | returnTo | Gate | Flags |
|---|---|---|---|---|---|---|---|
| `north-pole-village` | LAI 03 | Realm detail PlaceCard area → `explore/north-pole-village` | Own card primary → explore | server `north-pole-village`; title "North Pole Village" (`north_pole_seed.py:247`), not shown in-scene; spawn `np-cp-landing` "Santa's Landing" (0,92), resumes | "Go back to the harbor" → `/island/C` (`lai/apps/regions/north_pole_layout.py:2269`), shown twice. Target (D1-R): "Back to North Pole" → `/island/C/realms/north-pole` | seasonal (`discovery.py:59-61`) / bootstrap ignores seasonal until **G1** | 0 step adventures; nine np quests. Entry is already direct, with one preview step; the direct card start goes to LAI 04 (LAI 03 hunk) |

### 3d. returnTo under D1-R (target; supersedes the "returnTo target" text in 3a-3c)

Rule: returnTo is the page the child chose the destination from, carried as `?from=` and
accepted only by the single safe-return validator (R4). The label names that place. The default
(no or invalid `from`, deep link, refresh) is the destination's home page below. "Leave island"
stays → `/island/C/realms` (unchanged).

| destination.id | Typical origin(s) | Default returnTo | Label |
|---|---|---|---|
| `welcome-harbor-walk` (3D) | Welcome Harbor page | `/island/C` | "Back to Welcome Harbor" |
| `pirate-builder-bay` | Welcome Harbor page, Realm Explorer card, harbor bridge crossing | origin, default `/island/C` | "Back to Welcome Harbor" (or the origin's name) |
| `treasure-cove` | Realm Explorer card, Welcome Harbor page | origin, default `/island/C` | "Back to Welcome Harbor" (or origin) |
| `crocodile-creek` | Treasure Cove portal | `/island/C/explore/treasure-rush-cove` | "Back to Treasure Cove" (as on main) |
| `storykeeper-castle` | Welcome Harbor page, harbor castle path, Realm Explorer | origin, default `/island/C` | "Back to Welcome Harbor" (or origin); `castle-harbor-exit` stays an in-world walk |
| `castle-writing-room` | castle Great Library door, castle bookshelf | `/island/C/explore/storykeeper-castle` | "Back to Storykeeper Castle" |
| `wonderwild-forest`, `clockwork-harbor` | Welcome Harbor page, Realm Explorer | origin, default `/island/C` | "Back to Welcome Harbor" (or origin) |
| `dragons-sanctuary`, `fossil-ridge-camp`, `bolts-workshop` | harbor secret paths | `/island/C` | "Back to Welcome Harbor" |
| `firepeak-volcano`, `firepeak-heart` | Realm Explorer (home Realm card), Realm detail | origin, default `/island/C` | "Back to Welcome Harbor" (or origin); Heart from the volcano → "Back to Firepeak Volcano" if chosen there |
| `cove-care-beach`, `lantern-tide-pools` | Creature Care Cove world hub | `/island/C/worlds/creature-care-cove` | "Back to Creature Care Cove" |
| `north-pole-village` | North Pole Realm page | `/island/C/realms/north-pole` | "Back to North Pole" |
| any adventure started in a 3D region | that region | `/island/C/explore/<regionId>` (existing `safeReturnPath`) | "Back to <region title>" |

Acceptance: for each row, enter from each listed origin and from a cold deep link; the exit label
names the expected place and lands on the origin (or the default). A tampered `from` (another
child, external URL, unknown shape) falls back to the default.

### 3f. Exit set per destination (D-NAV-16, owner 2026-12-08)

Target: every playable destination shows the D-NAV-16 exits that apply, from the shared contract,
each landing as below, with no two exits sharing a target. Today (candidate 7b432b33): each 3D
destination has one named exit from the registry `returnTo` (or a carried `?returnTo`), plus
"Leave island" → `/island/C/realms` (IslandExitContext.tsx:74). An exit whose target is
`/realms` is suppressed. No destination has a separate "Back to Welcome Harbor" control besides
its named exit.

| destination.id | Realm | Back to [Realm] | Back to Welcome Harbor | Leave Island | Back to [Previous] | Today |
|---|---|---|---|---|---|---|
| welcome-harbor | home | n/a (it is the hub) | n/a (it is the harbor) | `/realms` | n/a | Leave island only |
| welcome-harbor-walk | home | none (D-NAV-16a) | n/a (current scene) | `/realms` | n/a | "Back to Welcome Harbor" + Leave |
| pirate-builder-bay | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit (harbor or origin) + Leave |
| treasure-cove | home | none (D-NAV-16a) | harbor | `/realms` | n/a | named exit + Leave |
| crocodile-creek | home | none (D-NAV-16a) | harbor | `/realms` | Treasure Cove | "Back to Treasure Cove" + Leave |
| storykeeper-castle | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| castle-writing-room | home | none (D-NAV-16a) | harbor | `/realms` | Storykeeper Castle | "Back to Storykeeper Castle" + Leave |
| firepeak-volcano | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| firepeak-heart | home | none (D-NAV-16a) | harbor | `/realms` | Firepeak Volcano | named exit (harbor) + Leave |
| clockwork-harbor | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| wonderwild-forest | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| dragons-sanctuary | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| fossil-ridge-camp | home | none (D-NAV-16a) | harbor | `/realms` | n/a (origin → D1-R) | named exit + Leave |
| north-pole-village | north-pole | `/island/C/realms/north-pole` "Back to North Pole" | harbor (NEW, D-NAV-3 superseded) | `/realms` | n/a | "Back to North Pole" + Leave; no harbor control |
| Creature Care Cove Places (2D) | creature-care-cove | `/realms/creature-care-cove` | harbor | `/realms` | n/a | Place page links only |
| adventure runner (any) | owning realm | realm | harbor | `/realms` | previous step back within the adventure, where one exists; launch origin → D1-R | "Back to <origin>" only |

Readings (manager, 2026-12-08):
- **Q-16a, DECIDED (D-NAV-16a): NO.** Home destinations show no "Back to [Realm]"; they show Back to Welcome Harbor, Leave Island and, where one exists, Back to [Previous]. A Realm exit appears only where the Realm page is a genuinely distinct destination (North Pole).
- **Q-16b, DECIDED (D-NAV-16b, option A):** inside a 3D scene, "Back to Welcome Harbor" goes to the 3D harbor `explore/welcome-harbor` at a safe spawn. On an ordinary app page it goes to `/island/C`. Inside welcome-harbor-walk there is no harbor exit (it would point at the current scene). GE-077's in-scene 3D-to-3D harbor route is the same control, not a second one.
- **Q-16c, SETTLED by the owner's wording ("previous location within the current adventure"):** "Back to [Previous]" is only an in-adventure step back (Creek → Treasure Cove, Writing Room → Castle, Heart → Volcano). An outside origin stays with D1-R `?returnTo`, and it always coincides with one of the other three exits: chosen from the harbor → Back to Welcome Harbor; from a Realm page → Back to [Realm]; from Realm Explorer → Leave Island. So no fifth exit appears; the matching standard exit is the one used.

Owner answers 2026-12-08: door YES (it uses the central resolver), icons YES, castle-reach YES (ticket Oi23uXF2), bay-fallback KEEP. All D-NAV-16 questions are resolved.

Implementation (LAI 04): branch `fix/LAI-NAV-16-standard-exits` from main aabbdaa0, worktree `/Coding/learning-worktrees/nav16`, SHA to follow. LAI 04's readings agree with the manager's: Back to [Realm] is always the Realm page; the harbor is always `/island/C`, including inside the 3D harbor walk; exits de-duplicate only on equal resolved paths and the current page. Previous is a safe carried `?returnTo`, else the registry parent when that parent is neither the harbor nor a Realm (Writing Room → Castle, Creek → Cove); the adventure page → its Place page. Overlays can register a close callback. Placement: the shell top bar on every island page, and the same component in the 3D stage when full screen; scene-specific duplicate exits are removed. Shared files touched: portal/exit (IslandExitContext, new StandardExitControls, ExitIcons), portal/destinations (new standardExits), IslandLayout, WorldStage, ThreeLocationWorldView, AdventurePage. Candidate overlap: beyond main, the candidate does not change IslandExitContext, IslandLayout or WorldStage; ThreeLocationWorldView and AdventurePage differ only by LAI 01 c1d5c1c0's Prettier pass, so a small formatting conflict is possible. Merge slot: 1b (after slot 1, before the rest), trial-merged as soon as the SHA arrives.

Acceptance checks (added to section 6): for every destination and adventure, in every band, on desktop and touch, each applicable exit is visible, labelled as above, readable aloud, and lands on its target; no two exits share a target; leaving mid-activity loses nothing (resume brings back the same sessionId and step, with no new WorldChange or ledger rows); no exit requires finishing first; a signed-out or wrong-family exit never redirects anywhere unrelated.

### 3e. Contract b6771ccb vs D1-R (open, with LAI 04)

The registry gives each destination one static `returnTo`. An origin is carried only for
adventures (`?returnTo=`), not for 3D entries. Differences from section 3d:

| # | destination.id | Registry b6771ccb | Section 3d (D1-R) | Status |
|---|---|---|---|---|
| C1 | `castle-writing-room` | Back to Welcome Harbor | Back to Storykeeper Castle (entered from the castle door, D-NAV-02-B) | resolved in LAI 04's next commit: returnTo `explore/storykeeper-castle` |
| C2 | `treasure-cove`, `pirate-builder-bay`, `firepeak-volcano`, `firepeak-heart` (P/E) | Back to Welcome Harbor, always | the origin; from a Realm Explorer card that is `/realms`, so the exit is suppressed and "Leave island" is the exit | resolved in LAI 04's next commit, option (i): cards pass `origin`; area entries carry `?returnTo=<origin>` (safe-path validated); 3D exit labelled by the registry; `/realms` suppressed; default HARBOR. Card callers (LAI 01, LAI 03) must pass origin |
| C3 | `storykeeper-castle` Sprout adventure | finish → `explore/storykeeper-castle` ("Walk inside the castle") | origin (harbor or realms); Sprouts' primary is not 3D (ADR-008); PBB Sprout finish → `/island/C` | kept by owner decision D-NAV-02-A as relayed to LAI 02 ("offering 'Walk inside the castle' at its end"); the entry's `then` wins over origin by design. Acceptance: the Sprout finish offers "Walk inside the castle" |
| ok | `crocodile-creek`, `north-pole-village`, `welcome-harbor-walk`, `welcome-harbor` | as 3d | as 3d | agreed |

Wording agreed with LAI 04: an exit whose returnTo is the Realm Explorer is suppressed in 3D
("Leave island" covers it). The fallback label is "Back to Realms". Every other label is
"Back to <title>", and only links to `/island/C` say "harbor". `castle-harbor-exit` is an in-world
walk labelled "The path to Welcome Harbor".

## 4. Cross-cutting mismatches

| # | Mismatch | Owner |
|---|---|---|
| X1 | "Go back to the harbor" (every server Area except Crocodile Creek, plus the 3D harbor's own bottom link) → `/island/C`, which isn't identifiable today | LAI 04 (D1) |
| X2 | "Leave island" (→ `/realms`) and "Go back to the harbor" (→ `/island/C`) sit side by side and go to different hubs | LAI 04 (copy) |
| X3 | Every "Back to the map" / "Go back to the island map" → `/island/C`, which has no map; Phaser harbor "Use the location list instead" → no list; `features/island/IslandExplorer.tsx` is unrouted | LAI 04 |
| X4 | `/explore/:regionId` has no client age-band or availability check (`routes/LocationWorldPage.tsx`); bundled regions open by URL for any band | LAI 04 / LAI 06 (server for server regions via G1) |
| X5 | `POST adventures/<slug>/session/` lets any active slug start, including Place-less chapters and wrong-band templates | LAI 06 (G2) |
| X6 | Place-less adventures: dragon/dino/robot get Place slugs in P0 (M-SEC-1). Butterfly (`butterfly-garden`) and secret-door (`castle-secret-passage`) chapters stay story-only by owner decision | LAI 03 (LAI 06 reviews) |

## 5. Shared files (LAI 04 gate) and merge order

Hotspot files and who plans to touch them (send hunks to LAI 04 and LAI 05 first):

| File | LAI 01 | LAI 02 | LAI 03 | LAI 04 | LAI 06 | LAI 08 | Open non-P0 PR |
|---|---|---|---|---|---|---|---|
| `routes/IslandLocationPage.tsx` | PBB | castle, writing room | secret-Place chapter list (29c87eac, LAI 04 approved) | | | | |
| `routes/RealmExplorerPage.tsx`, `features/realms/PlaceCard.tsx`, `realmCatalog.ts` | yes | castle title? | | | | | #238 `useRealmCatalog.ts` |
| `routes/WelcomeHarbor.tsx` | | | | D1 | | | #263 (test only) |
| `runtime/manifests/welcomeHarbor.ts`, `features/island-map/worldObjects.ts` | bridge copy | castle-entrance | | D1, D24, M-WH-3 | | | |
| `features/region-play/regionManifest.ts` | | | | altNav | | | #234 |
| `app/AppRoutes.tsx` | | | | if needed | | auth redirects | #119 |
| `lai/apps/game_sessions/play_state.py`, `adventure_views.py`, `discovery.py` | | | | | G1, G2 | | #263 `discovery.py` |
| `lai/apps/regions/treasure_rush_seed.py`, `models.py` | | | | | | | #263 (+ migration 0012) |

Proposed merge order for the integration candidate (each merges into `integration/2026-12-06-nav-p0`, never main):

1. **LAI 04** contract module `features/portal/destinations/` plus D1 Welcome Harbor page and return validator. It's the foundation, and the others call `resolveDestination`.
2. **LAI 06** G1/G2 server gates (Django-only, independent of the front end).
3. **LAI 08** auth/deep-link fixes (branch from main, independent of #119/#238).
4. **LAI 01** PBB/Treasure Cove entry (IslandLocationPage + PlaceCard hunks first in the hotspot file).
5. **LAI 02** castle and Writing Room (rebased on LAI 01's IslandLocationPage hunk).
6. **LAI 03** Firepeak/North Pole (mostly realm-local seeds and layouts).
7. **LAI 07** signage/assets (manifest hunks after LAI 04).
8. **LAI 04B** Bolt's Workshop 3D (`feature/LAI-NAV-04B-bolts-workshop-3d`), its own slot so it can't hold slots 1-7.

Slot 3 also carries LAI 08's D-NAV-08-A session-expiry commit, stacked on #285.

Generated files: `content/exported/*.json` (incl. `manifest.json`) and `tests/golden/director-content.json`
are regenerated by LAI 03 (M-SEC-1, 562b9903) and, expected, LAI 01 (M-TC-2 Island pack). On a
conflict in any of them the candidate takes neither side: it regenerates after the merge with
`npm run content:export && npm run golden:generate`, then runs `npm run content:check` and
`npm run golden:check`. Never hand-resolve.

Trial merges recorded: LAI 03 @ 29c87eac onto candidate (LAI 04 b6771ccb + LAI 08 08ff236c) is clean,
and is also clean on top of candidate + LAI 01 #286 @ 761cb4e6 (IslandLocationPage auto-merges).

Evidence log (reported by agents; the candidate run is the matched comparison):
- LAI 03 @ 29c87eac merged with origin/main bd218fde (throwaway 96d974bc): regionAudio.test.ts,
  treasureRushAudio.test.tsx, realmSceneCopy.test.ts: exit 0, 83/83, first run (M-FV-1 vs main's new test).
- LAI 03 branch: 407 targeted tests, 2 load flakes passed on rerun (supporting information only); typecheck clean.
- LAI 08 #285 @ 08ff236c: Vitest 51 passed, typecheck 0, pytest 96 passed on PG18.
- LAI 08 #285 tip @ 610e9de5 (D-NAV-08-A, on 08ff236c): Vitest 14 files 150 passed (client, sessionExpiry, features/auth incl. sessionExpiryRoundTrip), typecheck 0; LAI 06 confirmed no lost or duplicated progress (quoted on PR).
- LAI 01 #286 @ aedba2a5 (slot 4, rebased on a643a446; replaces 761cb4e6): commits a1b34e90 direct entry via resolveDestination with origin (bay card only; `CARD_ENTRY_PLACES` opt-in), 7c21d2b5 export for M-PBB-2, dea49196 bridge activity (finding 6) with content export **schema 4** (display-only step `scene`; Django `export.SCHEMA_VERSION = 4`, importer accepts 4), 6de9bdf0 fix for a defect on main (DjangoAdventureRunner stalled at a WORLD_CHANGE step), aedba2a5 M-WH-4 (Tide Gate writes BRIDGE_REPAIRED then TIDE_GATE_SET, new `game_sessions/tests/test_tide_gate_bridge.py`). Reported: typecheck, Vitest by path, content:check, golden:check, pytest on PG18 (catalog, core, step_runner, adventure_launch, native_api, content_reads, importer, tide_gate_bridge), ruff on changed files all pass. Trial-merges cleanly onto the candidate.
- LAI 06 slot 2 @ 142a7deb (G1, G2, M-FH-1; Django only: game_sessions discovery/play/play_views/adventure_views/adventure_launch/serializers, Heart fixtures in 4 tests, docs/PLAY_API.md; no schema change, no new route). PR #290. Final PG18 targeted run: 323 passed (Heart security, adventure launch, play API, classic, co-op, game launch, gameplay settings, scoring collectors, all progression); an earlier scoped assertion failure was fixed and re-run green. No file overlap with any P0 branch; trial-merges cleanly with the candidate, main bd218fde and non-P0 PR #263 (which shares discovery.py and serializers.py). Ordering constraint: 142a7deb exempts a chapter from its own story's Place lock (`keys_its_story_unlocks`). Without it, LAI 03's M-SEC-1 would deadlock chapter 1 under the G1 gate, so slot 2 lands before or with LAI 03's 562b9903 and never as an older copy of the gate. `islands/` now reports firepeak-heart `available:false` with lockedReason PREREQUISITES_NOT_MET (additive).
- LAI 01 #286 now at 7ccc2a23 (on aedba2a5): b9f3ae68 M-TC-2 (Treasure Rush quests into the home Island pack; regenerates islands.json, manifest and golden; importer leaves Django-owned quests alone per ADR-047; Django `test_importer::test_every_shipped_quest_belongs_to_an_island` 21/21 on PG18), 9638b4b4 (a failed world-change send offers "Try again"), 7ccc2a23 (placeCardEntry takes world changes and shows a calm locked note). Reported: typecheck, Vitest for realms, destinations, RealmExplorerPage, content-export (101), DjangoAdventureRunner and AdventurePage, content:check, golden:check and ruff all pass. Trial merge onto the candidate conflicts only in generated files (regenerate). Merge gate cleared: LAI 06 OK on b9f3ae68 and 9638b4b4 (importer `_upsert` updates Quest rows in place, `QuestProgress.quest` is PROTECT, ledger keys exclude the world, so nothing is re-awarded). Owner note (non-blocking): the home REALM_MILESTONE (1000 XP once all active home quests for the band are done) now also needs the 3 Treasure Rush quests; already-earned milestones stay.
- LAI 03 #289 now at 9729a732 (09ff5067: a single-destination Realm opens straight from its card, the North Pole P1; touches LAI 04-gated RealmCard.tsx and realmCatalog.ts). LAI 03 card entries on `fix/LAI-NAV-03b-card-entry` @ d56f04c2, stacked on LAI 01 7ccc2a23 + #289 (merge ec2816ab, IslandLocationPage kept both, export regenerated): 5 slugs in CARD_ENTRY_PLACES, world-change keys on both Realm pages, PlaceCard hides the Area link when a registry entry exists. Reported: RealmExplorerPage + PlaceCard 43/43, placeEntry + destinations 66/66, typecheck clean. Gates: LAI 04 OK on 09ff5067 (directHref only when AVAILABLE, not home, no client hub, exactly one Place, using that Place's server-available Area href; Continue still wins). Now at 24248a0d (on d56f04c2): adds LAI 04's required fix ("Continue in <Area>" and the treasure tone show only when the entry path, query stripped, equals the Area path; otherwise open.label) and LAI 01's guard test. LAI 04 APPROVED 24248a0d; LAI 01 agreed placeEntry.ts and PlaceCard.tsx. Reported: PlaceCard + destinations + RealmExplorerPage 112/112, typecheck clean. No separate PR (it would show #289 too); it is carried in the candidate as slot 6b. North Pole exit: LAI 03 keeps the Realm-page return per D1-R, with no ?returnTo; this stays an owner QA question.
- Slot 4 gate cleared: LAI 06 OK'd #286 @ aedba2a5 incl. 6de9bdf0 (server accepts the ungraded world-change answer only at the session's current WORLD_CHANGE step; recording is idempotent on (child, location, key)). Non-blocking: a failed auto-send waits for a remount.
- Slot 4 merge gate: LAI 06's explicit OK on 6de9bdf0 (the `useDjangoAdventureSession` WORLD_CHANGE auto-continue moves a progression write), requested by LAI 04 (shared-file gate agreed for #286).
- LAI 04 fe21d8c7 (on a643a446): prettier formatting only (`git diff -w` differs by wrapping only); replaces a643a446 in slot 1 at the next candidate rebuild; LAI 01 aedba2a5 still merges cleanly on top.
- Known merge with LAI 03 on top of LAI 01: `IslandLocationPage.tsx` single hunk; resolution keeps both (LAI 03's `storyChapters` line and LAI 01's `findLast` WORLD_CHANGE step), done by LAI 05 at merge; generated files are regenerated (schema 4).
- LAI 04 @ a643a446 (slot 1, replaces b6771ccb): 56 targeted files 985/987; the 2 stale "Back to the map" assertions were fixed and the 4 affected files rerun 91/91; root typecheck exit 0.
- Candidate `integration/2026-12-06-nav-p0` @ 0fdbaf50 (local, worktree `/Coding/learning-worktrees/nav-p0-candidate`), slots 1-6 in order from 125d95dc: LAI 04 fe21d8c7 (b8fbd24b), LAI 06 #290 142a7deb (08f15faf), LAI 08 610e9de5 (a981ed28), LAI 01 aedba2a5 (fd2e62e3), LAI 02 34724a66 (7db22fdb), LAI 03 29c87eac (0fdbaf50; IslandLocationPage resolved keeping both; export and golden regenerated at schema 4; content:check 0, golden:check 0). Clean vs main bd218fde. LAI 02 6abc0e59 (generated files only) is tree-equivalent: the candidate's regenerated interactions.json already has its change. Combined typecheck, 45 changed Vitest files and pytest for catalog/education/game_sessions/regions on PG18 (127.0.0.1:5465, `lai05-nav-pg18`) are queued through test_gate.
- LAI 02 #288 card opt-in @ 70e4ecbf: LOCAL ONLY, on LAI 01 7ccc2a23 (916fe479 rebased, d7bae7b4 regenerated export, 70e4ecbf CARD_ENTRY_PLACES += storykeeper-castle, castle-writing-room, wonderwild-forest; castle card title "Storykeeper Castle", M-SC-2; per-band placeEntry and RealmExplorerPage specs; e2e spec edits not browser-verified). Reported: typecheck, content:check and golden:check 0; gated Vitest 77 files, 1155 passed, first run. BLOCKED on owner permission to force-push #288 (escalated to the manager). Trial merge with LAI 03b e3f13c2f conflicts in placeEntry.ts (CARD_ENTRY_PLACES) and RealmExplorerPage.test.tsx, plus generated files. LAI 05 resolution: the union (LAI 02's block, LAI 03's block, cardEntryPlaces(); both test expectations); regenerate the generated files. LAI 03 confirmed the union (the cardEntryPlaces() invariant loops over the set with no count; the three LAI 02 registry rows have scene.regionId equal to their slug, and 70e4ecbf does not touch destinations.ts, verified). In the candidate it is slot 6c, after 6b. LAI 02 verified the union on a local trial merge of 70e4ecbf + e3f13c2f: typecheck, content:check and golden:check 0; gated Vitest 17 files (portal incl. placeEntry with all eight slugs, RealmExplorerPage, RealmDetailPage, AdventurePage, realms, IslandExplorer), 269 passed, first run.
- Candidate @ c6cbfa37 (local), on 0fdbaf50: LAI 01 9bca8afb (0b67fc5a; includes b9f3ae68, 9638b4b4, 7ccc2a23 and the authoring round-trip fix 9bca8afb, which LAI 06 OK'd: the only optional discriminated union in the 44 schema $defs is presentation.scene, it has a single variant kind=bridge with fields, and the 105-record real-export round trip passes), LAI 03b e3f13c2f (8076989e; the IslandLocationPage comment-order conflict was resolved with LAI 03's ordering), LAI 07 #291 (2e05d4ce), LAI 07 #292 (c6cbfa37). Generated files were regenerated at each step; content:check 0 and golden:check 0. Clean vs main bd218fde. Correction: the 0fdbaf50 slot-6 merge's second parent is 9729a732 (origin had moved), not 29c87eac as its message says, so 0fdbaf50 already carried 09ff5067, and its typecheck, Vitest and pytest results cover it. Verification of c6cbfa37 (gated): typecheck 0; Vitest 48 changed files, 787 passed, first run; catalog pytest on PG18 265 passed, 1 FAILED, `test_scene_usage.py::test_the_shipped_export_lists_every_welcome_harbor_asset` (WH asset order: at index 6 'signpost' != 'rock'). REGRESSION from LAI 07 #291 786240c3: test_scene_usage.py alone on PG18 passes at main 125d95dc (23) and fails at 786240c3 (1 of 23). BLOCKING for #291 and #292; sent to LAI 07. LAI 07 confirmed the new order is intended (the same 15 assets, no duplicates; the bridge signposts are scenery, listed before props, so 'signpost' moves from index 13 to 6; only welcome-harbor changed). FIXED: #291 81e9254d (test expectation only) and #292 bb1ffe5e (merges 81e9254d; new content is still only 5892b1fb). LAI 07 PG18: test_scene_usage 23 passed on both, catalog 264 passed. Candidate d54c111f (31a82dc1 + d54c111f, no conflicts; content:check and golden:check 0; clean vs main): catalog pytest on PG18 266 passed, 0 failed (gated, first run).
- 2026-12-07: main moved bd218fde → 5c53ef9a (AI PRs #280 #281 #284 #287 #293; 76 files incl. lai/apps ai, education, game_sessions, npcs, progression; no file shared with the candidate). Merged into the candidate as e04d29f9 (no conflicts; content:check 0, golden:check 0). On e04d29f9 (gated): typecheck 0; PG18 pytest of game_sessions, education and progression 837 passed, 2 skipped, 1 FAILED: `test_adventure_launch.py::test_quests_stay_island_owned_and_are_still_offered_in_the_3d_area` (line 442 `quest.world_id is None`). With that test alone: main 5c53ef9a passes; LAI 01 9638b4b4 and 156aaeae fail, so the cause is M-TC-2 b9f3ae68. LAI 06 ruling: the assertion is the test's own "known export gap", which M-TC-2 closes; Island ownership via `world` still holds; region offer and accept use `region.offered_quests`; the only server code keyed on world IS NULL is scoring.realm_milestones (owner note already raised) and the QUEST_COMPLETED world attribute, which is outside the ledger key. Fixed: #286 @ c1d5c1c0 (authored and pushed by LAI-17 on top of 156aaeae): line 442 now asserts the quest's world is learning-adventure-island, the offer and accept half is unchanged, and the rest is Prettier-only in 10 files (LAI 05 checked). The assertion came from LAI-0806 (4ea2c95a), and DECISIONS.md decision D ("Quests stay Island-owned and may span Places") still holds. LAI 01 reports game_sessions, progression, catalog and scoring on PG18 1218 passed, 0 failed. Merged as 7b432b33 (clean); gated on 7b432b33: content:check 0, golden:check 0, typecheck 0, PG18 game_sessions + progression 687 passed, 0 failed (the M-TC-2 failure is fixed). gated checks and game_sessions + progression on PG18 are running.
- 2026-12-08: SLOT 1 MERGED TO MAIN by the owner. #296 (LAI 04 fe21d8c7 + main, via LAI-17) merged at 2026-12-08 02:49 UTC by paulj3000; main = aabbdaa0, tree-identical to 223636a9, which the candidate already contains. LAI-17 reports that each further merge needs its own owner authorization. Owner decision D-NAV-3, UNCONFIRMED: relayed to LAI 03 by LAI-17 (Engine Coordinator), quoting the owner: "use the same named-exit principles as Firepeak, and keep a separate, clearly identified return-to-harbor mechanism where appropriate." LAI 03 reads it as: the North Pole Village exit stays "Back to North Pole" on /island/C/realms/north-pole, with no ?returnTo. Open point: in the candidate, "Leave island" goes to the Realm Explorer `/island/C/realms` (IslandExitContext.tsx:74), not Welcome Harbor, so North Pole and Firepeak 3D have no clearly identified return-to-harbor control. Whether the owner wants one there is an open owner question. Wording and reading go to the manager. LAI 03 new heads: #289 df65cc1d (5b52c94a merges main aabbdaa0; df65cc1d adds sceneExit.test.ts pinning that exit, plus a status entry; no behaviour change) and 03b 7f4156c2 (merges df65cc1d; the status-file conflict was resolved by keeping both sections). LAI 03 reports 184/184 targeted tests, and typecheck, content:check and golden:check pass. Trial-merges cleanly onto 7b432b33; merge after the running checks. Then 4892d864 = acee9950 (LAI 03 1576c3fa and b0ea8ae8, Prettier only) + LAI 07 #292 52303029 (main merge); gated typecheck 0; clean vs main 5c53ef9a. LAI 04's branch is now 223636a9 = fe21d8c7 + main 5c53ef9a (merge by LAI-17, draft PR #296; no LAI 04 content change), so it is tree-equivalent to slot 1 plus main. CI on #296 @ 223636a9 green (run 47966269790: Python/Django/PostgreSQL, typecheck+lint+unit+build, end-to-end; verified with gh). LAI 08 #285 → b8b8956c (eb7db38d merges main aabbdaa0; b8b8956c makes safeRememberedPath delegate to LAI 04's isSafeInAppPath, rejecting "//" anywhere and paths over 2048 characters; files: features/auth/safeRedirect{,.test}.ts plus a status file). LAI 08 gated Vitest: 15 files (auth, destinations, client, sessionExpiry), 203 passed; typecheck 0. Trial-merges cleanly onto 7b432b33. Merged: candidate 6cf7f5df = 7b432b33 + LAI 08 b8b8956c (6f83105c) + LAI 03 df65cc1d/7f4156c2 (9d30c9f5) + LAI 01 ae4519e2 (6cf7f5df), all without conflicts, content and golden regenerated and checked, clean vs main aabbdaa0. Gated: typecheck 0; Vitest 29 files (auth, portal, realms, RealmExplorer, IslandLocation, RealmDetail, sceneExit) 407 passed, first run. Pending (after the e04d29f9 runs): LAI 07 #292 → 52303029 (bb1ffe5e merged with LAI 04 223636a9, i.e. main; no new P0 content; LAI 07 gated: content:check, golden:check and typecheck 0, manifest and scene Vitest 37 files 605 passed; #291 unchanged at 81e9254d), LAI 03 #289 → 1576c3fa (LAI-17's Prettier-only commit on 9729a732), and 03b → b0ea8ae8 (493c635c merges 1576c3fa; b0ea8ae8 formats useWorldChangeKeys.ts and RealmExplorerPage.test.tsx with Prettier). LAI 05 checked both diffs: quotes, wrapping and import splitting only, no logic change. LAI 03 reports 177/177 (RealmExplorerPage, realms, destinations, IslandLocationPage) and typecheck clean; it trial-merges cleanly onto e04d29f9. At merge readiness the candidate's own conflict resolutions also need a Prettier check. Escalated to the manager: LAI-17 is preparing a separate P0 merge request to the owner; which merge path the owner uses is the manager's or owner's call. The authoring round-trip tests now pass in the candidate (LAI 01 fix confirmed). Then fb140f34 = LAI 01 156aaeae merged (IslandLocationPage.test.tsx: both appended describes kept); gated typecheck 0, IslandLocationPage.test.tsx 42 passed. LAI 02 slot 6c is still waiting on the owner's push. Merged in fb140f34: LAI 01 156aaeae (9fcfb62e plus a docs-only status file, docs/status/2026-12-06-lai-nav-01-pbb-direct-entry.md; LAI 01 moved Trello A8XgTg9R to Development Complete). 9fcfb62e (on 9bca8afb; Creature Care Cove Place page also checks the Realm travel rule `isWorldUnlocked(getWorld(location.worldSlug))` and shows the Realm's calm lockedHint with "Back to the map"; client-only, the server side is LAI 06 G2; IslandLocationPage.test.tsx 37/37, typecheck OK). Trial merge: IslandLocationPage.tsx auto-merges; IslandLocationPage.test.tsx conflicts because LAI 03's and LAI 01's describe blocks both append at the end; resolution keeps both. Merge after the c6cbfa37 runs finish.
- Candidate 0fdbaf50 combined typecheck (gated): exit 0 (109.9 s). Gated Vitest of the 45 changed test files: 45 files, 758 tests passed, exit 0, first run. PG18 pytest (catalog, education, game_sessions, regions; all 4 Django apps the candidate changes): 1966 passed, 2 skipped, 2 FAILED (gated, 41 min). Both failures are in catalog `test_authoring_forms.py` (`..._renders_and_round_trips_its_current_body`, `..._real_export_round_trips_unchanged`, 105 records). REGRESSION from LAI 01 dea49196 (#286): the Admin authoring editor's read-back adds a default `scene: {kind: bridge, missing: []}` to presentations without one, so an unchanged Admin save would publish a bridge picture on unrelated steps. Attributed with the two tests alone on PG18: main 125d95dc passes; aedba2a5 and 7ccc2a23 fail. BLOCKING for #286, and therefore for 6b and 6c, which sit on 7ccc2a23; sent to LAI 01 and the manager.
- LAI 07 LAI-NAV-07 @ 786240c3 (`fix/LAI-NAV-07-destination-visual-guidance`, base 125d95dc, local; PR after LAI 04 and LAI 01 agree the diff): WH and PBB signposts and missing-plank markers using existing assets only; M-WH-2 dock-sign em dash removed ("Welcome Harbor. The bridge is east. The forest is west. The castle is north."); DESTINATION_VISUAL_GUIDANCE.md. Reported: 21 Vitest files and 211 tests pass, plus typecheck, content:check and golden:check. Trial merge onto candidate 0fdbaf50: worldObjects.ts and the WH/PBB manifests auto-merge; only manifest.json and the golden digest conflict (regenerate). Slot 7 = PR #291 @ 786240c3 (base main), gates cleared: LAI 04 AGREED (welcomeHarbor.ts, worldObjects.ts copy fix, hub test) and LAI 01 AGREED (PBB placements). Slot 7b = PR #292 @ 5892b1fb (out of draft; LAI 04 agreed: all six keys validate against signCopy) (base fix/LAI-NAV-04-destination-routing; merge commit 1a0f912d of fe21d8c7 + 786240c3, plus one commit adding `sign: { textKey }` on the six WH and PBB signposts, D24). Reported: 12 files, 165 tests (signCopy, validateLocationManifest), typecheck, content:check and golden:check pass. Merge after slot 1 and #291; retargeted to main, only 5892b1fb remains. If LAI 04 moves past fe21d8c7, LAI 07 re-merges. Sign text is visible only after LAI 04's D24 sign-face work.
- Earlier combined typecheck at 3e3432df (LAI 04 a643a446 + LAI 08): exit 0 (gated, 160 s).
- LAI 02 #288 @ 6abc0e59: typecheck/content:check/golden:check 0; gated Vitest 64 files 911 passed first run; with LAI 04 a643a446 merged: 67 files 973 passed first run (an earlier ungated run on 34724a66 with load timeouts is superseded and not evidence).

Non-P0 PRs #119, #234, #238 and #263 are not in the candidate. P0 branches stay on `125d95dc`; the candidate is also trial-merged against current origin/main (`bd218fde`: #282/#283, docs and tests only), and LAI 03's a7839dd2 audio cherry-pick must pass the new `region-play/audio/treasureRushAudio.test.tsx`. Each P0 branch gets a trial merge
against them, and real conflicts go to the manager.

Owner QA data: the bridge, Tide Gate and bay copy changes reach Django only through a fresh
`manage.py load_content` database. Under ADR-047 an existing database keeps its imported revisions,
so the owner QA environment must be loaded fresh from the candidate's export (schema 4).

Known gaps outside P0 PRs so far (LAI 08): the WelcomeHarbor not-found and error states have no
exit link (hunk sent to LAI 04, its file); a second 401 mid-play (session expiry) shows an error
instead of a sign-in round trip; child sign-in redirect waits on #119.

## 6. Browser acceptance plan (real local Django + React)

Run on the integration candidate against local PostgreSQL, with Treasure Rush, Firepeak, Firepeak
Heart, Crocodile Creek and North Pole seeded and published by their dev-only publish commands.
There are three children, one per band, under one parent, plus a second family for isolation.

For each destination.id × band: click from the Realm Explorer, Realm detail and the Welcome Harbor
page → assert URL == matrix target, visible title == destination title, spawn at the named
checkpoint, no CTA for another destination id, "back" → returnTo, "Leave island" → `/realms`,
refresh keeps the place, and a re-entry keeps progress without duplicating rewards.

Required negative and continuity cases:
- a deep link to a locked Place (secret Place before its world change) is refused;
- a deep link to a locked Creature Care Cove adventure before BRIDGE_REPAIRED/TIDE_GATE_SET is refused (G2);
- a deep link to another family's child (any URL above) is refused with 404 and no data;
- resuming an open session still works after G1/G2;
- a wrong-band deep link (Sprout to `explore/firepeak-volcano`) is refused by the server (G1);
- desktop pointer and touch emulation on Welcome Harbor, PBB and the castle;
- Heart of Firepeak started (Area, region session and quest) before Firepeak is finished is refused by the server (M-FH-1);
- an Explorer repairs the harbor bridge from the 3D harbor → BRIDGE_REPAIRED is recorded, and the bridge shows repaired with the crossing available on return and after a refresh (M-WH-4);
- after the M-SEC-1 slug fix, each secret Place lists its chapter adventures once unlocked, and they stay hidden and refused before the unlocking world change; the butterfly chapters resolve to their Place for Sprout and Pathfinder; the secret-door chapters start from the castle's Great Library for Explorers only, and an existing secret-door save resumes;
- the Treasure Rush quests (treasure-rush-cove, pips-missing-treasure, pirates-leap) appear in the Island pack's quest list and quest journal, with existing quest progress preserved (M-TC-2);
- every 3D region (bundled and server) shows destination.title in-scene, not only in loading or intro text (R3);
- every in-scene exit names its target and reaches the matrix returnTo; no duplicated "Go back to the harbor" (it currently appears twice in server regions);
- Firepeak Volcano and Heart of Firepeak play no pirate or ocean (Treasure Rush) audio, which today means silence (M-FV-1, LAI 03);
- auth (LAI 08, PR #285): signed out, open an adventure URL with `?returnTo=/island/C/explore/<region>`, sign in → the same URL including its query; signed out, open `/island/C/realms`, sign in → `/realms`, not `/home`;
- auth: signed in as family A, deep-link to family B's child at `/island/<B1>`, `/island/<B1>/explore/treasure-rush-cove` and `/home/children/<B1>` → each shows the same "could not find" state as a random uuid, and the network panel shows 404s with no child data;
- auth: sign out from inside a child page, then press browser Back → sign-in, no cached child data;
- no registered destination's primary entry resolves to a Phaser `/world/*` URL (RULE-NO-PHASER; LAI 04 unit test plus browser click-through of every card and tile); legacy `/world/*` URLs still load;
- Welcome Harbor page shows a "Visit Clockwork Harbor" tile → `explore/clockwork-harbor`, whose exit says "Back to Welcome Harbor" and lands on `/island/C` (D-NAV-04-A);
- Sprout opens Wonderwild Forest and Fossil Ridge Camp in 3D directly, the server accepts the Sprout band for each, and the Sprout controls profile applies;
- secret Place pages (once unlocked) list every chapter for the band (D-NAV-03-B);
- Bolt's Workshop shows no primary card until the 3D world is verified;
- session expiry mid-adventure (D-NAV-08-A): sign in, open an adventure, then make local Django refuse the token with a real 401, by setting a wrong COGNITO_* audience and restarting Django, or by deleting the local session from browser storage. (Deactivating the parent in Admin gives 403, which correctly does not trigger it.) Expect one redirect to /sign-in with "You were signed out...", then after sign-in the same adventure URL including its query, progress intact, no duplicate rewards and no repeated sign-outs. Web uses bearer tokens only; the ADR-036 game cookie routes are WebView-only;
- Creature Care Cove: entry per band == matrix target once LAI 01 publishes it.
- server gates (LAI 06, real Django): a locked Place deep link `/explore/<region>` gives bootstrap 404 and session POST 409; a Creature Care Cove adventure deep link gives 409 until BRIDGE_REPAIRED or TIDE_GATE_SET; a Pathfinder deep-linking three-planks gives 409; Heart before FIREPEAK_VOLCANO_AWAKENED shows a locked card with 404/409; start a session, refresh and re-enter → same sessionId (200), no new WorldChange or ledger rows; another family's child → 404; secret-Place chapter 1 can start once its Place is visible (exemption, no deadlock);
- North Pole from the Realm Explorer card (09ff5067): the card opens `explore/north-pole-village` directly; its exit says "Back to North Pole" and lands on `/island/C/realms/north-pole` (owner D-NAV-3, as relayed; pinned by sceneExit.test.ts);
- PlaceCard "Continue in <Area>" shows only when the card's entry opens that Area (no Sprout bay card says "Continue in Treasure Cove");
- visual guidance (LAI 07): WH 3D with the bridge unrepaired shows a signpost beside the bridge and yellow strips on the two plank slots; after repair the strips are gone and the signpost remains. PBB 3D as a Pathfinder shows a signpost by the path on arrival, plus with the bridge unrepaired a dock-bank signpost and six yellow strips, and Beat the Tide still runs. The WH dock sign message has no em dash; the six signposts show their words and are read aloud (#292);
- quest reload (LAI 06): on a database that already has QuestProgress for treasure-rush-cove, pips-missing-treasure and pirates-leap, run `load_content` from the candidate export; QuestProgress row count and statuses are unchanged, and no new AwardLedgerEntry appears after reconcile;
- Creature Care Cove direct Place links (LAI 01 9fcfb62e): `/island/C/locations/cove-care-beach` and `/lantern-tide-pools` without BRIDGE_REPAIRED or TIDE_GATE_SET show the calm locked note, no Start link, and "Back to the map"; with either key the beach opens; the bay is never locked;
- Admin authoring (regression guard for dea49196): open an adventure step without a picture (for example a Firepeak number-input) in Django Admin, save it unchanged, and confirm no new revision is published and no `scene` appears in the child's step;
- D-NAV-16 exit set (section 3f), per destination, adventure, band, desktop and touch: every applicable exit visible, correctly labelled, read aloud and landing on its target; no two exits with the same target; leaving mid-activity keeps progress (same session and step on return, no new WorldChange or ledger rows); never forced to finish first; auth respected with no unrelated redirect;
- D-NAV-16a: no home-Realm destination shows "Back to [Realm]"; North Pole shows "Back to North Pole" and "Back to Welcome Harbor";
- D-NAV-16-door: the castle's in-world harbor door resolves through the central resolver to the same target as the standard harbor exit (3D harbor, safe spawn);
- castle-reach (owner rule): every required educational activity in every 3D scene can be reached without jumping (non-jump route), per band; jumping only gates optional challenges, rewards and shortcuts. Known open: Illustration Studio and the Great Library clue note (ticket Oi23uXF2);
- D-NAV-16b harbor exit: from every 3D scene (except the harbor walk), "Back to Welcome Harbor" lands in the 3D harbor at its safe spawn (not in water, a wall or the bridge gap, facing the hub), with no 2D page in between; from every app page (Realm, Place, adventure, Realm Explorer) it lands on `/island/C`. The label, icon and position are the same in both contexts. Each scene has exactly one harbor control (GE-077's in-scene route and the standard exit are one control). Progress is kept on both paths (E2-E4). This holds in every band, on desktop and touch;
- D-NAV-16 progression checks (LAI 06): run each with every exit, from a 3D Area and from a step adventure, as Sprout and as Explorer.
  E1: exits are never gated. Mid-step, every exit is visible, enabled and leaves at once.
  E2: step-adventure resume. Leaving mid step 2 and re-entering lands on step 2 of the same session (same id), with step 1 not re-asked and the totals unchanged.
  E3: no double award. Three leave and return round trips leave coins, XP, learning points and inventory unchanged.
  E4: 3D Area resume. A pickup collected about 1 s before leaving stays collected, with no extra inventory; the same region session resumes; no exit sends `complete` or `abandon`.
  E5: completed work kept. The world change still shows, "Play again" is correct, and the adventure log has no duplicate.
  E6: Leave Island, then sign back in or re-pick the child. Sessions are resumable and unlocked Places stay unlocked.
  E7: locks still hold. No exit is a route around a locked Place or the Heart;
- post-sign-in deep link with a raw `//` in its query (e.g. `?next=//x`) lands on `/home`; encoded returnTo links are unaffected (LAI 08 b8b8956c);
- adventure runner (LAI 01 6de9bdf0): every adventure ending in a WORLD_CHANGE step (Three Planks, Moonlight Bridge, Tide Gate and others) reaches its completion card automatically, once, with the world change recorded once and no duplicate rewards on refresh or replay;
- Explorer Tide Gate (M-WH-4): BRIDGE_REPAIRED and TIDE_GATE_SET are both recorded; the harbor bridge shows repaired;
- OPEN: every realm card must open via `resolveDestination` with origin. `CARD_ENTRY_PLACES` (LAI 01's mechanism, #286 7ccc2a23) holds only pirate-builder-bay so far. Ownership (LAI 05 ruling): LAI 02 adds storykeeper-castle, castle-writing-room and wonderwild-forest in #288; LAI 03 adds dragons-sanctuary, fossil-ridge-camp, firepeak-volcano, firepeak-heart and north-pole-village. Each comes with a per-band spec. Until then those cards open the Place-page fallback and fail D-NAV-02-A and D-NAV-02-E;
- castle (LAI 02, PR #288): P/E → 3D castle; Sprout → Quill's Picture Story → finish offers "Walk inside the castle";
- castle: Great Library north door → 3D Writing Room → its door → back into the castle (D-NAV-02-B);
- castle: tale "Not now", then re-entry resumes the tale;
- castle: Explorer at the story hall gets a calm pointer to the secret door;
- forest: Sprout → 3D forest (D-NAV-02-E);
- castle: visual check of the new door's placement (desktop and touch).
