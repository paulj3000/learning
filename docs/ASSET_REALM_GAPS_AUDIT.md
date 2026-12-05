# Realm asset gaps audit: animation, scale, naming and licences (LAI 07, 2026-12-04)

Status: **audit, docs only.** This document lists gaps; it builds no tooling (owner brief of
2026-12-04, item 4). It complements the realm inventory (`ASSET_REALM_INVENTORY.md`, PR #226),
which lists what each realm has and is missing. This audit covers what that inventory did not:
NPC animation mappings, player avatars, model scale against placements and colliders, asset
naming, and licence, attribution and provenance coverage. Sourcing candidates for the missing
files are in [ASSET_SOURCING_SHEETS](audio/ASSET_SOURCING_SHEETS.md) (PR #243).

Baseline: `main` `dd5c425a`. It was read statically: code, seeds, layouts, docs and the bundled
model files. Clip names were read from the files themselves (glTF JSON, the GLB JSON chunk).
Heights are approximate: POSITION bounds plus node translations, with no skinning. LAI 07
re-checked the top findings by hand (sections 1.3, 4.1 and 5). LAI 01 and LAI 03 supplied the
realm notes marked as theirs. Nothing in any database was checked.

## 1. NPC animation mappings

### 1.1 The rules as written

- `docs/adventures/npc-standard.md` lists 11 runtime states, and `vocabulary.py` adds fall and
  land. **No state is marked required.** A missing state falls back through
  `ANIMATION_FALLBACKS`, then to idle, and a model with no clips gets procedural motion.
  "Missing" below is measured against idle, talk and a reaction (`laugh` → ReactHappy or
  `sad` → ReactConcerned, `asset-standard.md`), which is what a child sees in a conversation.
- **Legacy manifest NPCs only ever loop their idle clip** (`runtime/createLocationEngine.ts`).
  Only NPC Manager characters use an `animationMap` (`npc-manager/animation/npcAnimator.ts`).

### 1.2 Per NPC

| Realm | NPC | Model today | Mapped | Missing | Clips in file | Gap |
|---|---|---|---|---|---|---|
| Treasure Cove, Pirate Builder Bay | Pip (`classic`) | `npc-pip` (generated, ~1.24 m) | idle, talk, wave | react | Idle, Talk, Wave | Cheer and Point still missing (known); celebrate falls back to Wave |
| Treasure Cove | Pip (`pirate` variant) | `npc-pip-pirate` (`content/models`) | idle, walk, wave, point | talk, react | Idle, Walk, Wave, Point | No Talk clip, so talking shows Idle. **Licence unknown** (section 5) |
| Pirate Builder Bay, Welcome Harbor | Pip (legacy manifest) | `npc-pip` | Idle only | talk, react | as above | Legacy path |
| Crocodile Creek, Pirate's Leap | none placed | | | | | Pip has no Creek placement; Pip never follows, so no locomotion clips are needed (LAI 01) |
| Crocodile Creek | Snappy | `tr2-snappy` stand-in box | | idle, yawn, roll-over | none | The roll is a box swap today. Needs a commission (owner decision; every CC0 crocodile found was CC-BY) |
| Storykeeper Castle | Quill | `npc-quill` (generated, ~1.59 m) | idle, talk, wave, point, celebrate, sad | none (laugh falls back) | all 6 | Final model commissioned. QA O6: shorter than the eye-height reticle |
| Storykeeper Castle | Professor Orion | **`npc-professor-ticktock`** (Clockwork Harbor's character, ~1.86 m) | idle, wave | talk, react | Idle, Walk, Wave | Placeholder; the target is 1.4–1.6 m with Talk, Point and Celebrate (#332) |
| Storykeeper Castle, Dragon's Sanctuary | Ember | **`npc-pip`** | idle, talk, wave (castle); Idle (sanctuary) | react | Pip's | A dragon drawn as the pirate; there is no dragon rig (#332) |
| Clockwork Harbor | harbor-master, professor-ticktock | `npc-harbor-master`, `npc-professor-ticktock` (Quaternius, same mesh) | Idle only (legacy) | talk, react | Idle, Walk, Wave | No Talk clip; no NPC Manager character. `npc-harbor-master` is also the avatar pipeline fixture and must never be offered to children |
| Welcome Harbor, Wonderwild | Chatty (talkable prop) | `companion-chatty` (~0.52 m) | Idle | talk, react | Idle only | Talks without a Talk clip |
| Wonderwild hive | Buzz | `npc-buzz` (~0.67 m) | none | | Idle, Talk, Celebrate | **Not placed anywhere** and no NPC record; the model is about half the documented 1.2 m |
| Firepeak Volcano | Professor Ember | `firepeak-professor-ember`: **no file** | none | all | | Legacy placement only |
| Heart of Firepeak | Flint, Kindle, Basalt, Cinder, Ignis | `firepeak-*`: **no files** | 8 states each | none on paper | | All stand-ins and DRAFT. See 1.3 |
| North Pole | Santa, Mrs Claus and 7 elves | `north-pole-*`: **no files** | 8 states each | none on paper | | The spec (`north_pole_assets.py` `CHARACTER_CLIPS`) lists 6 clips with no ReactHappy or ReactConcerned; the seeded map expects 8 |
| North Pole | Snowball (reindeer calf) | `north-pole-reindeer-calf`: no file | idle, walk, run, jump | talk, react | | The spec lists Talk and Celebrate; the map has neither |
| Fossil Ridge Camp | none | | | | | `npcs: []` |

No bundled file has a generic Mixamo clip name. Upload validation already warns about one
(`generic_clip_name`).

### 1.3 Firepeak clip contract conflict (verified)

`seed_npc_firepeak` creates each Firepeak NPC asset declaring all eight clips
(`firepeak_content.CLIPS`: Idle, Walk, Talk, Wave, Point, Celebrate, ReactHappy, ReactConcerned).
Upload validation refuses a file that lacks a declared clip (`validation.py`, `missing_clip`).
But `docs/firepeak/FIREPEAK_ASSET_INVENTORY.md` asks the artist for fewer clips per character.
Kindle, for example, has Idle, Talk, Celebrate and ReactHappy, and Cinder adds Activate. **A
model made to the inventory would be refused.** If `seed_firepeak_heart` runs first, the asset is
created with no declared clips and the same file passes, so the outcome depends on seed order.
Owner: LAI 03, as a follow-up ticket. LAI 03's view (2026-12-04): the inventory is the art
brief and the seed over-declares, so the fix is to declare each NPC's clips per NPC in the seed
and let missing states fall back through `ANIMATION_FALLBACKS`.

**North Pole has two mismatches** (LAI 03, verified):
- **Count:** `north_pole_assets.CHARACTER_CLIPS` lists 6 clips; `north_pole_content.CLIPS`
  and `ANIMATION_MAP` expect 8.
- **Case:** `CHARACTER_CLIPS` is lowercase (`idle`, `walk` ...); `north_pole_content.CLIPS` and
  `ANIMATION_MAP` are capitalised (`Idle`, `Walk` ...). Validation compares clip names exactly,
  so a GLB authored to the animation map is refused as `missing_clip` on an asset that
  `north_pole_assets` created first. A lowercase GLB would pass validation but not match the map.

Both need one clip contract per character before any North Pole model is uploaded.

## 2. Player avatars

| Avatar key | Model | Clips | Gap |
|---|---|---|---|
| FOX, OWL, OTTER, DRAGON, ROBOT, MERMAID | **none**: `PLAYER_AVATAR_ASSET_IDS` is `{}` and the six `PlayerAvatar` rows are DRAFT with no model | none | Every child sees the 1.39 m procedural placeholder. Needs six 1.2–1.5 m GLBs with Idle, Walk and Jump (`docs/PLAYER_AVATAR_ASSETS.md`). Owner decision: CC0 sourcing or a commission (card #132) |

The avatar collider is 1.7 m while drawn avatars are about 1.35–1.4 m (`asset-standard.md`).
That is by design for clearance. Any sourced avatar must stay within 1.2–1.5 m.

## 3. Scale and dimensions

Rules: 1 unit = 1 m, ground pivot, +Y up (`asset-standard.md` section 5). Every library model
pack declares a `fit` or `fit_box`, so no library model has an undeclared size.

| Realm | Placement or asset | Declared | Gap | Owner |
|---|---|---|---|---|
| Heart of Firepeak | Kindle | Stand-in and collider 0.6 × 1.7 × 0.6 | The spec is 0.5 × 0.9 × 0.5 ("small fire spirit"): almost twice the height | LAI 03 |
| Heart of Firepeak | Ignis; Cinder | 0.6 × 1.7 × 0.6 | The specs are 1.2 × 2.4 × 1.0 (guardian) and 0.7 × 1.6 × 0.6. The sizes live only in the doc, not in `ASSET_DEFS` | LAI 03 |
| North Pole | All 11 NPC placements | Fixed 0.8 × 1.7 × 0.8 | Elves are declared 1.2 m, Santa 1.85 m (above the box), and Snowball 1.2 m deep. The manifest says a model "should fit inside" the stand-in | LAI 03 |
| Castle | Orion on Ticktock | ~1.86 m | Target 1.4–1.6 m | #332 |
| Castle, Sanctuary | Ember on Pip | ~1.24 m humanoid | No dragon dimensions declared anywhere | #332, LAI 02 |
| Wonderwild hive | `npc-buzz` | ~0.67 m model | The region doc says about 1.2 m | LAI 04 (hive not wired) |
| Treasure Cove | `cove-pip` placeholder | `placeholder_height` 1.6 | The model is ~1.24 m | LAI 01 |
| Treasure Cove | `npc-pip-pirate` | scale 1.25 | About 1.18 m intended; the skinned height was not verified | LAI 01 |
| Treasure Cove | Grove boulders (`rock` × 4–4.5) | Drawn ~1.35 × 1.24 × 1.6 m | The collider is a 1.2 m square, smaller than the drawn rock | LAI 01 |
| Treasure Cove | Shore rocks, bushes | Generated bases scaled 2.5–3.5× | Deliberate; low severity | none |
| Crocodile Creek | Stepping stones 1.2 × 0.3 × 1.2; crates C1, C3, C4 0.8 m cubes; high nest 2.0 × 0.4 × 2.0 | Collider sizes | Walls are drawn at collider size (v5), so **any real model must match these colliders** (LAI 01) | LAI 01, LAI 07 at intake |

## 4. Audio wiring gaps found by the audit

### 4.1 Unregistered regions borrow Treasure Rush's sounds (verified)

`regionAudioFor` (`react/src/features/region-play/audio/regionAudio.ts`) returns the Treasure
Rush tables for any region that is not registered. Only `treasure-rush-cove`, `firepeak-heart`
and `north-pole-village` are registered. So **Firepeak Volcano** (`firepeak-volcano`) gets Treasure
Rush's zone ambience, music and moment sounds, such as key pickup and chest open, and has no cue
registry of its own (LAI 03). Once cove audio is published, the Volcano would play the cove's
sounds. Owners: LAI 03 and LAI 04. Add a Volcano entry or share the Heart's, and decide whether
the fallback should be silence rather than Treasure Rush.

### 4.2 Cues declared but not raised, or raised too broadly

- `sfx.snappy.yawn`: declared, but no event fits (LAI 01). LAI 01 wires log warn and roll,
  crate break, power-up gain and end, and the Snappy splash with existing events in PR #247.
  Their `wired` flags stay False on purpose: `wired=True` would make them required for
  Treasure Rush's audio readiness (`reporting.py`).
- `sfx.north_pole.fragment` and `star_restored`, and Firepeak `restore`: LAI 03 is fixing the
  over-broad firing (GitHub #229). PR #228 (merged, `9c5d0a92`) records the behaviour before the fix.

## 5. Licences, attribution and provenance

| Severity | Asset | Gap | Evidence | Owner |
|---|---|---|---|---|
| High | `feather` (Pirate's Leap) | **CC-BY-4.0**, and there is no attribution surface in the app. The pack is held (`licence_confirmed=False`), but `--licence-confirmed` would publish it: the licence gate covers only profiled images (`licences.publish_refusal`). `pirates_leap_seed` names it in placement `cove-leap-feather` as soon as the definition exists | `ASSET_LICENCES.md`; `model_packs.py`; `licences.py` | Owner (licence decision) |
| High | `npc-pip-pirate` (`content/models/npc-pip-pirate.glb`, 3.3 MB, committed) | Source and licence **unknown**, and Mixamo terms unconfirmed. `add_pip_pirate_variant --publish` uploads and publishes it with no licence check | `ASSET_LICENCES.md` ("Not recorded … Unknown"); `add_pip_pirate_variant.py` | Owner (provenance) |
| High | All models and audio | **No licence gate outside profiled images.** Admin uploads and NPC commands can publish a model or sound with no confirmed licence. Only the pack importers hold an unconfirmed pack back | `licences.publish_refusal` | Asset Engine initiative: requirement R14 in `ASSET_ENGINE_AUDIT.md` (PR #226) |
| Medium | `react/public/models/forest-bush.gltf`, `forest-tree.gltf` | Ship in `public/` with no manifest entry, no reference in `react/src`, no ledger row, and a generator stamp from a generator that no longer makes them | `scripts/generate-world-assets.ts`; `assets/manifest.ts` | LAI 04 (remove or record) |
| Medium | Generated bundled set | The ledger says 108 generated `.gltf`; the generator makes 112, and 114 files carry its stamp (112 plus the 2 orphans). "108" is repeated in `MODELS_NEEDED.md`, `IMPLEMENTATION_STATUS.md`, the Dragon's Sanctuary reconciliation and the Wonderwild roadmap | `ASSET_LICENCES.md` | LAI 07 (ledger) |
| Medium | KayKit slabs (`kaykit-floor-*`) | Ship in the castle, but the ledger lists their archive as "nothing imported yet", with no commit pin | `ASSET_LICENCES.md` | LAI 07 (ledger) |
| Medium | 7 bundled third-party models | "Where they are used" omits Fossil Ridge (`rock`), the castle's Orion (`npc-professor-ticktock`) and Treasure Cove (`rock`, `foliage-tree`, `ground-tile-stone`); no per-file SHA-256 | `ASSET_LICENCES.md`; `scene-asset-index.json` | LAI 07 (ledger) |
| Low | `campfire`, `feather` | Code pins SHA-256, the ledger rows don't. `campfire` has no `owner_confirmation` | `model_packs.py` | LAI 07 (ledger) |
| Low | Nature pack (10 ids) | The ledger records zip digests; code pins per-model digests, so they can't be cross-checked | `model_packs.py`; `ASSET_LICENCES.md` | LAI 07 (ledger) |
| Low | Palms, barrel, logs | Licence evidence is the owner's confirmation only; no `source_pages` | `model_packs.py` | Owner, or LAI 07 to check the pages |
| Low | `docs/images/prodigy.png` (docs only) | Third-party UI screenshot; the ledger says cite or delete; unresolved | `ASSET_LICENCES.md` | Owner |
| Low | Policy docs | `asset-standard.md` says the library has no licence fields (it has); `ASSET_INTAKE_CHECKLIST.md` says the ledger has no audio section (it has); `MODELS_NEEDED.md` claims every file resolves from the manifest (7 don't) | as cited | LAI 07 (docs) |

### 5.1 Where `feather` and `npc-pip-pirate` are published (release risk)

Checked on `main` `dd5c425a` from code and configuration. **No database was checked**, neither
local nor the dev EC2 database: that needs the owner (dev access) or a local `manage.py` check
by whoever ran the commands.

| Asset | Web bundle (`react/public`) | Shared storage (S3, CloudFront) | Published by code | Local databases | Shipped release |
|---|---|---|---|---|---|
| `feather` (CC-BY-4.0) | No | No: shared asset storage has never been deployed (AM-16 Blocked) | **No.** `import_model_pack` holds the pack (`licence_confirmed=False`) unless someone passes `--licence-confirmed`. `pirates_leap_seed.link_feather_model` only links the placement; while the model is unpublished the game draws its primitive feather | Unknown; only if someone ran the import with `--licence-confirmed` | **No** |
| `npc-pip-pirate` (licence unknown) | No: the file is in `content/models/`, which the web build does not serve | No (as above) | **Only by hand:** `add_pip_pirate_variant` uploads and publishes it, and `--publish` releases the NPC. No seed or migration runs it. Pip's default variant is `classic` (`npc-pip`) | Unknown; `NPC_MANAGER_QA_REPORT.md` documents the file's validation and the command, not where it was run | **No.** The binary is committed to the Git repository, so it is distributed to anyone with repository access |

Nothing has been unpublished or removed; that is the owner's decision. Owner decisions: accept
CC-BY-4.0 for `feather` (it then needs an attribution surface, ADR-028) or replace it with a CC0
feather; and confirm `npc-pip-pirate`'s source, licence and Mixamo terms, or remove the binary
from the repository.

### 5.2 Quaternius licence change (checked 2026-12-04)

quaternius.com now publishes the **Quaternius Asset License (QAL) v1.0** (updated 2026-08-28),
which is not CC0 and says it does not apply retroactively. The Quaternius assets already in the
library were taken from pages still labelled CC0 on 2026-12-04:
- poly.pizza model pages: `"Licence":"CC0 1.0"`;
- the Ultimate Stylized Nature Pack page: "License CC0";
- the poly.pizza nature bundle: CC0 1.0 on all 12 entries.

So no current import is affected. Future intake must take each file from a CC0-labelled page,
checked per model (some poly.pizza entries in the same bundles are CC-BY 3.0), and record the
page and date. New QAL-only kits are excluded (`audio/ASSET_SOURCING_SHEETS.md` section 4.6,
PR #243).

### 5.2 Coverage

All 33 sound-pack files and all 30 library model ids are SHA-256 pinned, and every sound-pack
asset id equals its cue id with dashes. Nothing has been heard yet. Castle (18), Firepeak (19) and
North Pole (25) cues, and the Firepeak (29) and North Pole (48) model ids, have no files and so
no ledger rows. That is correct until they are sourced.

## 6. Naming

Every asset id passes `formats.ASSET_ID` (114 manifest, 48 North Pole, 29 Firepeak, 10 Creek,
30 model-pack and 33 sound-pack ids), with no duplicates within a registry.

| Gap | Example | Suggested rule (for the owner to adopt) |
|---|---|---|
| No documented per-realm prefix | Assets use `north-pole-`, `firepeak-`, `tr2-`; the bundled kit and early packs have none (`campfire`, `feather`, `barrel`) | New realm-specific assets use the realm prefix; shared kit ids stay unprefixed. Add this to `asset-standard.md` |
| One North Pole asset without its prefix | `ground-tile-snow` | Leave it (renaming a published id is a migration); record it as the exception |
| Two ids for one object in one layout | `barrel` (generated, 5 placements) and `prop-wooden-barrel` (Quaternius, 19) in Treasure Cove | LAI 01: settle on `prop-wooden-barrel` when the cove is next edited |
| Same concept, different realms | `campfire` vs `firepeak-campfire` | Acceptable (realm-specific); note in the ledger |
| Pack id suffix vs asset id prefix | `quaternius-coin-tr2` packs `tr2-coin` | Cosmetic; leave |
| Treasure Rush cues have no realm group | `sfx.chest.open` vs `sfx.castle.*`, `sfx.firepeak.*` | Treasure Rush's ungrouped cues are the shared set other realms fall back to (for example `sfx.reward.collect`). Document that rather than rename |
| Ids that differ from file names | `rock` loads `kenney-rock-small.glb` (5 such) | Intended; the manifest is the lookup |
| One model, two characters | `npc-professor-ticktock` also draws Orion | Ends when #332 delivers `npc-professor-orion` |
| Ledger abbreviates ids | `nature-palm-tree-*` written as `-standard`, `-tall` | LAI 07: spell ids in full so a search finds them |

## 7. Missing assets not already listed elsewhere

Most missing assets are in `ASSET_REALM_INVENTORY.md` section 2 and the sourcing sheet. These
are additions:

- **Heart of Firepeak** (LAI 03): every `ContentAsset` is seeded "Not delivered yet". That covers
  the 5 NPCs, ember shards, crystals, gates, the basalt bridge and the forge machines: all
  procedural stand-ins.
- **Firepeak 2.0 and North Pole 2.0**: requirements are on `main` (`FIREPEAK_2_ASSET_REQUIREMENTS.md`,
  `NORTH_POLE_2_ASSET_REQUIREMENTS.md`). New characters need owner approval: Juno Sparkwright, Kip
  and Captain Marisol Vega (North Pole), and Tam Okafor (Firepeak). The slices (#215, #216) run on
  owner-approved stand-ins.
- **Treasure Rush** (LAI 01): the gate curtain, number post and waterfall plane stay stand-ins
  until the owner decides (the waterfall also waits for the material runtime). The coconut
  stand-in is hidden after the playtest. The #112 content drafts (PR #245) would need cargo bins,
  sort items, coconut baskets and map-piece slots if placed; low priority, blocked on PBB-1.
- **Wonderwild hive**: Buzz is modelled but not wired (section 1.2).

## 8. Summary by owner

| Owner | Gaps |
|---|---|
| Owner | `feather` licence; `npc-pip-pirate` provenance; avatar art (#132); Snappy commission; Orion's look and the Ember rig (#332); the new 2.0 characters; the naming rule in 6; `prodigy.png` |
| LAI 03 | The Firepeak clip contract (1.3) and the North Pole count and case mismatches; Firepeak and North Pole stand-in sizes (3); the Volcano audio entry (4.1); the #229 fix |
| LAI 04 | The `regionAudioFor` fallback (4.1, with LAI 03); the orphan `forest-*` files; legacy NPCs only play Idle (a migration to NPC Manager characters is the fix); the Buzz wiring |
| LAI 01 | The `cove-pip` placeholder height; the boulder collider; the `barrel` duplicate; real Creek models must match their colliders |
| LAI 02 | Ember and Orion stand-ins until #332 |
| LAI 07 | Ledger corrections in 5 (counts, KayKit, "where used", pins, full ids); the stale policy-doc lines; intake checks against the colliders in 3 |
| Asset Engine initiative | A licence gate for models and audio (R14) |
