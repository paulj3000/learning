## LAI 05: Game Engine and Asset Engine integration plan, waves and owner QA (2026-12-04, `main` `919360d8`)

Status: Integration plan and owner QA handoff. Developer verification only; nothing here is owner
acceptance. Nothing is deployed: on every `main` push today the deploy jobs were skipped
(`LAI_DEPLOY_ENABLED` is off; the EC2 workflow ran its Django tests only).

- **`main`:** `919360d8`. Since the last QA baseline `d17b530f`, the owner authorized and merged:
  - #223 (`b3e178f9`): the Crocodile Creek candidate `integration/2026-12-01-crocodile-creek`
    at `c0f89934`. It holds #164, #166, #167, #178, #181, #183 to #186, #188 to #193, #195, #196,
    #203, #205, #213.
  - #217 (`0845d60c`): `npc-2-treasure.spec.ts` publishes its own NPC release.
  - #214 (`85eb24d8`): e2e test server `CONN_MAX_AGE=0`.
  - #224 (`919360d8`): Firepeak P0 (#222) on top, branch `integration/20261204-firepeak-p0`.
  - CI passed on each merge commit.
- **Merged later on 2026-12-04** (owner): #212 (`bc37052f`, the Realm Explorer and P0 navigation
  specs, GitHub #198); #236 (`10ad018c`, the environmental stack #227, #231, #232, #233);
  #165, #170, #182, #199, #202 and #207 (docs and designs); #225 through #237 and #235 (`main`
  `9dbbc6e2`).

### 1. Integration waves

Each wave is independently reviewable and proceeds when its own dependencies are met.

| Wave | Content | PRs or tickets | Depends on | State on 2026-12-04 |
|---|---|---|---|---|
| A | Firepeak and shared puzzle stabilization | #222 via #224; #203, #196 (shared puzzle fixes) | Creek set | Merged; owner retest pending |
| B | Asset Engine environmental contract and backend delivery | #116 (LAI-ENV-01 to 03), ADR-074 | none | Merged 2026-11-28; owner QA pending |
| C | Shared Three.js terrain materials and texture rendering | #227 (LAI-ENV-04, Trello #276), #231 (test fixture), LAI 04 and LAI 07 | B | Merged through #236 (`10ad018c`); owner QA pending |
| D | Sprites, decals, billboards, skyboxes, particles | #232 (Trello #277), #233 (Trello #278), LAI 04 | C | Merged through #236 (`10ad018c`); owner QA pending |
| E | Asset optimization and automated processing | #211 (image packs, draft), processing on `main` (#71) | B; owner art direction and shared publication | Code done on #211; owner gates |
| F | Realm environmental rollout | Trello #279 (Treasure Rush pilot) and later realms | C, D, E | Not started |
| G | Remaining Phaser retirement and compatibility | LAI-2208, LAI-2303 (Sprouts gate), LAI-2304 | parity gates, owner | Not authorized |
| H | Performance, accessibility and owner acceptance | per wave | each wave | Ongoing |

Independent engine work that does not wait for any wave:
- #200 (`?debug` switch);
- #201, then #208 (the child's per-visit easier choice, GitHub #187);
- #202 (engine capability matrix, docs): merged (`d8dbd8b9`).

Each has green CI. #208 is stacked on #201. The current merge order and conflicts are in LAI 05's integration-order
status entry (`docs/status/2026-12-04-lai05-integration-order.md`, its own PR).

**Acceptance checklist per wave** (a wave is ready to merge when every line holds):
- **A:**
  - the Firepeak, Heart, Treasure Rush, Creek, Castle and NPC browser specs pass;
  - the shared puzzle unit tests pass;
  - the owner retests GitHub #218, #219 and #220.
  - #221 (directional guidance) is a separate LAI 04 proposal, after C, and is not a Wave A
    blocker.
- **B:**
  - the asset, resolver and dependency tests pass on PostgreSQL 18;
  - staff upload, profile, publish and reference work in Django Admin (section 3 below);
  - the resolver serves `?ids=` entries with the `render` block;
  - retiring an asset that is in use is refused.
- **C:**
  - the engine reads only the existing resolver (`DjangoAssetResolver`, `resolveEnvMaterial`): no
    second registry and no URLs in scenes;
  - colour space, sampling, caching and disposal are unit-tested;
  - a missing, wrong-family or undecodable asset falls back to the authored primitive;
  - the engine boundary test passes and `.ts` engine files import no React;
  - existing realm layouts render unchanged unless they opt in (`materialAssetId`);
  - desktop and tablet browser runs pass.
- **D:** C's rules, plus:
  - reduced motion is respected;
  - particles stay within the performance budget on a tablet;
  - decals and billboards never cover HUD controls.
- **E:**
  - provenance is sha-pinned;
  - the licence gate refuses unknown licences;
  - nothing goes to shared storage without `--allow-shared-storage` and owner approval;
  - derived artifacts are promoted explicitly, never silently.
- **F:**
  - each realm opts in individually, and children's progress and saves are unchanged;
  - the owner's art-direction review is recorded per realm.
- **G:**
  - the per-world gates G1 to G6 are met (`phaser_audit_gates.py`), including the Sprouts gate
    LAI-2303 with real children;
  - the owner authorizes removal.
  - Any earlier removal is rejected.
- **H:** performance on a tablet, accessibility (keyboard, screen reader, reduced motion, touch
  targets), and the owner's play-through.

### 2. Asset lifecycle on `main`

LAI 07's evidence, with file paths confirmed by an audit of `main`:

| Step | `main` | Gap |
|---|---|---|
| 1 Staff upload | `apps/assets/admin*.py` (GLB, texture, image, sprite, audio) | none |
| 2 Validation | `processing.py`, `jobs.py`, `formats.py`, `image_profiles.profile_problems` | none |
| 3 Metadata | `image_audit.py`, `image_metadata_audit` command | none |
| 4 Derived assets | `image_conversion.py`, `artifact_*.py`, `gltf_prep.py`, `optimize.py` | KTX2 gated by ADR-070 |
| 5 Review and publish | content versions, `licences.py`, `artifact_promotion.py` | none |
| 6 Material or scenery reference | `materials.py`, `MaterialDefinition` | scene fields arrive with C |
| 7 Resolver | `resolver.py`, `delivery.py`, `GET children/<id>/assets/?ids=` | none |
| 8 Three.js renders | GLB and audio only | textures, sprites, decals, sky, particles: Waves C, D |
| 9 Dependency tracking | `dependencies.py`, `material_usage.py` | none |
| 10 Replacement and rollback | version publish and rollback, ADR-047 drafts | deployed acceptance blocked on AWS (AM-16) |
| 11 Missing-asset fallback | GLB stand-ins (`missingModelPlaceholders`) | image kinds: Wave C |
| 12 Children's progress unchanged | child-scoped resolver | an end-to-end check belongs to Wave C and F acceptance |

GLB and audio are complete end to end. Images, textures, sprites and decals are complete up to
the resolver. Nothing environmental is published to shared storage.

### 3. Owner QA checklists

Common setup for every checklist below (full guide:
[2026-12-01-owner-qa-main-setup.md](2026-12-01-owner-qa-main-setup.md) on PR #165, or
`docs/TREASURE_RUSH_LOCAL_DEV.md`):

1. Update the QA checkout and record the SHA:
   `git fetch origin && git checkout --detach origin/main` (expect `919360d8`).
2. Update the code dependencies: `npm ci`, then `make py-install`.
3. Update the database and content: `make migrate` (no new migrations since `d17b530f`), then from
   `lai/`, `../.venv/bin/python manage.py load_content`.
4. Start the app: `make runserver` and `make web`, then open http://localhost:5183.

**Rollback** of a local QA checkout: `git checkout --detach d17b530f`, `npm ci`, then rerun the
seeds. There is no migration to reverse. Nothing is deployed, so there is no environment to roll
back.

#### 3.1 Realm gameplay: Firepeak (#224) and Crocodile Creek (#223)

- **Branch and SHA:** `main` `919360d8`.
- **Seeds**, from `lai/` with `../.venv/bin/python manage.py`:
  - `seed_firepeak`, `publish_firepeak`, `seed_firepeak_heart`, `publish_firepeak_heart`;
  - `seed_treasure_rush`, `publish_treasure_rush`, `seed_crocodile_creek`,
    `publish_crocodile_creek`;
  - `seed_npc_pip --publish`.
- **Firepeak, what to test:** [FIREPEAK_OWNER_QA.md](../firepeak/FIREPEAK_OWNER_QA.md) section 0.
  - The Heart map: every place answers a tap, nothing overlaps, the finish button names Flint
    (#218).
  - An open puzzle keeps the tapped answer and a carried stone (#219).
  - Hint names the next activity (#220).
- **Crocodile Creek:** the 15-item checklist in
  [2026-11-30-tr2-09-creek-acceptance-package.md](2026-11-30-tr2-09-creek-acceptance-package.md)
  (section 3); item 14 is the 5 to 10 minute play-through.
- **Regression checks:**
  - Treasure Cove: five stages, "Not quite" kept, a solved stage stays solved.
  - Pip: speaks after a stage reward, as a bubble rather than a dialog.
  - Storykeeper Castle: entry and one puzzle, the accepted baseline.
  - North Pole: entry and one puzzle. It has no browser acceptance spec; it is covered by unit
    and Django tests only.
- **Known limitations:**
  - the cove has no trail portal into the creek (cove v11, owner decision);
  - there is no Relaxed or Challenge control (GitHub #187; #201 and #208 open);
  - creek sounds are silent until TR2-07 publication;
  - a running jump overshoots the stones (LAI 04 tuning);
  - directional guidance (#221) is not built.

#### 3.2 Game Engine

- **Branch and SHA:** `main` `919360d8`.
- **What to test:** the TR2 ER-01 to ER-09 capabilities in the creek:
  - landing, bouncing and head bumps commit answers;
  - crates break by a stomp or the action button;
  - the rolling logs warn before rolling;
  - the Bouncing Coconut ability;
  - the 20 doubloons;
  - the camera View control;
  - a water splash returns the child to the nearest checkpoint;
  - full screen.
  Use desktop keys, a tablet and a 375 px phone.
- **Expected:** no time limits; an accessible non-jump route for every answer (the action
  button); nothing lost on a fall.
- **Known limitations:**
  - no environmental textures or materials are drawn yet (Wave C);
  - the `?debug` switch is #200, not merged;
  - gamepad support is not browser-tested.
- **Phaser:** eight Phaser world views remain.
  - The Three.js replacements are the default only for Dragon's Sanctuary.
  - Do not expect Phaser removal.

#### 3.3 Asset Engine

- **Branch and SHA:** `main` `919360d8`.
- **Setup:**
  - `make createsuper`, then sign in to Django Admin;
  - `../.venv/bin/python manage.py ensure_asset_roles` and `ensure_content_roles`.
- **What to test:** [ENVIRONMENT_ASSETS.md](../ENVIRONMENT_ASSETS.md) section 11, with a CC0 or
  original test image in local storage only:
  1. Upload a texture and read its findings.
  2. Add an image profile.
  3. Try to publish it with the licence left unknown: that is refused (the D-3 gate in
     `licences.py`, for every image with a profile). Then fill in provenance with `CC0-1.0` (or
     `original`) and status confirmed, and publish it.
  4. Create a material that names it, and publish the material (it must be ACTIVE; a draft-only
     material does not block retirement).
  5. Upload a second version, publish it and make it the default; then roll back from the version
     list. Roll a material back from its content-version (revision) page.
  6. Try to retire the texture while the published material uses it.
  7. Sign in to the app (not Django Admin) as a local test parent with a child, open the browser's
     network panel and request `/api/v1/children/<childId>/assets/?ids=<material>`. The route is
     child-scoped: it needs the parent's token or the game-runtime cookie.
- **Expected:**
  - step 3: the unknown licence is refused; the confirmed CC0 or original version publishes;
  - step 6: retiring the in-use texture is refused, with its uses listed;
  - step 7: a `material` entry whose maps resolve to the texture's published version and its
    `render` block.
- **Known limitations:**
  - nothing renders environmental images in the game yet (Wave C);
  - the image pack import is #211, a draft waiting for the owner's art direction;
  - nothing goes to shared storage without the owner's approval.

### 4. Documentation corrected on this branch

Status lines that still described merged work as unmerged now give the merge PR and SHA. Each
merge was checked with `gh pr view`.

- The ER engine documents in `docs/engineering/game-engine/`:
  - `target-commits` (#144), `breakables` (#140), `rolling-movers` (#156), `abilities` (#152);
  - `platforming-settings` (#157), `instanced-pickups` (#154), `camera-assist` (#158);
  - `water-recovery` (#153), `guided-movement` (#129).
- 25 `docs/status/` files:
  - LAI-2201 (#126), LAI-2205 (#125, #155), TR2-02 increment 1 (#147);
  - ER-02 to ER-09 (#140 to #158), the engine hot files (#159), the deploy prune (#160),
    #128 (#161);
  - the #223 bridge and Creek set, and Firepeak P0 (#224).
- `ASSET_INTAKE_CHECKLIST.md`, `TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md` and the TR2-01 ER
  completion matrix: #116 and the bridge PRs are merged. ADR-074, `ENVIRONMENT_ASSETS.md` and
  `ASSET_LIBRARY.md` are LAI 07's own documents; their corrections are in LAI 07's PR #226
  (`docs/ASSET_ENGINE_AUDIT.md`, the Wave B lifecycle matrix), not here, so the two PRs do not
  conflict.
- `docs/IMPLEMENTATION_STATUS.md` keeps its dated history unchanged: new entries go in
  `docs/status/`, by owner decision of 2026-11-29. Its older "NOT merged" headings are records of
  that date; this file and the corrected status files supersede them.
- Still to refresh: `docs/engineering/game-engine/phaser-retirement-audit.md` (baseline
  `41ee7320`, before #223 and the LAI-2201, 2205 and 2206 merges). LAI 04 should rerun
  `scripts/phaser_audit_gates.py`.
