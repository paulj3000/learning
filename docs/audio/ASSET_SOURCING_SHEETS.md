# Asset sourcing sheets: Treasure Rush and Storykeeper Castle (LAI 07, 2026-12-04)

Status: **candidates for owner approval.** Nothing in this document has been bought, imported or
published. The owner's brief of 2026-12-04 asks LAI 07 to source assets with the Asset Library as
it is: two free candidates per item with their licence, and one paid option under US$5 for the
owner to approve. Purchases need explicit owner authorization.

Baseline: `main` `9dbbc6e2`. Every free candidate's page was opened on 2026-12-04 and showed the
licence quoted. Freesound pages were read for "Creative Commons 0" and the clip length, and
OpenGameArt pages for the "License(s)" field. LAI 07 re-checked a sample of nine pages by hand.
Nothing has been listened to yet, so every pick still needs the listening pass.

## 1. Rules for every row

- **Free means CC0.** CC-BY, CC-BY-SA, NC, the Pixabay licence and "credit required" licences are
  out until a parent-reachable attribution surface exists (ADR-028). The licence gate
  (`licences.py`) accepts CC0-1.0, `original` and `proprietary` only.
- **Paid means under $5, with commercial game use allowed.** A paid pack is recorded as
  `proprietary` with its licence text. The owner reads the terms before buying. Several stores
  state no licence, or keep it in a PDF that was not read; the rows say so.
- **Intake goes through the existing pipeline.** Each file is pinned by SHA-256 in a declared pack
  (`sound_packs.py`, `model_packs.py`), prepared, then imported locally with `import_sound_pack`
  or `import_model_pack`. Its licence row goes in `docs/ASSET_LICENCES.md`. Shared upload, the
  cue seed and the sound release are separate owner steps.
- **Format.** MP3, 44.1 kHz. Effects are mono, peak −3 dBFS (castle effects −16 LUFS). Beds and
  music are stereo, −20 LUFS, with seamless loops. Long recordings are trimmed. Stereo effects are
  downmixed.
- **Reuse before sourcing.** A cue that falls back to an existing sound stays silent-safe until
  its own file exists.

Links: `fs` = `https://freesound.org/people/<author>/sounds/<id>/`; `oga` =
`https://opengameart.org/content/<slug>`; itch.io pages are given in full in section 5.

## 2. Treasure Rush (Trello #252, TR2-07 #293, GitHub #137)

### 2.1 Already sourced

13 of the 16 required cues and 20 creek cues are sourced, CC0, SHA-256 pinned and published in
local development only: packs `tr2-creek-sounds` and `tr2-cove-sounds` on `main`
(`lai/apps/assets/sound_packs.py`, ledger rows in `docs/ASSET_LICENCES.md`). Each keeps a second
CC0 candidate under `/Coding/asset-sources/tr2-07b` and `tr2-07c` (`*-alt.mp3`, with
`licence-evidence.tsv`). They are not repeated here.

The three required cues still missing are the music tracks (section 2.2). The owner has not
decided music, so **nothing in 2.2 will be imported until the owner chooses** between a
commission and the CC0 tracks below.

### 2.2 Music (owner decision first)

| Cue | Plays | A (CC0) | B (CC0) | Under $5 | Note |
|---|---|---|---|---|---|
| `music.treasure_rush.explore` | Cove exploration loop, 60–120 s | "A sailor's chant", Thimras (oga `a-sailors-chant`); shanty, loopable | "Feel good island", HaelDB (oga `feel-good-island`; dual CC0 / OGA-BY, used as CC0) | aHead audio "piratez music pack", $4.99, Unity Asset Store EULA (contents not listed) | Durations not shown on OGA; check after download. Extra CC0 options: Tozan "Pirate Game Tune", "Merchants and Sea Salt" |
| `music.treasure_rush.puzzle` | While the rune puzzle is open, 30–90 s | "Happy Lullaby (song17)", cynicmusic (oga `happy-lullaby-song17`) | "Puzzle Loop", OrangeMcMuffin (fs 422538, 32.2 s) | OblivonStudio "Puzzle & Hyper casual" pack, $4.99; **no licence stated** | |
| `music.treasure_rush.victory` | Once, at quest completion, 3–8 s | "Victory (short sting)", xkeril (fs 706753, 6.0 s) | "Victory Jingle", JoanStar (fs 844831, 4.0 s, chiptune) | disomikron "Quirky Jingles Pack", $4.99; one-line commercial-use statement | Extra CC0: cynicmusic "Victory Fanfare Short" |
| `music.treasure_rush.course` | Creek course loop, 60–120 s | "Children's March Theme", CleytonKauffman (oga `childrens-march-theme`, 1:04, seamless) | "Joyful Game Loop - Kitty Yarn Play", Venus17 (fs 840648, 72 s) | GraemeOsborne "Casual Game Music Pack", $4.99; **no licence stated** | |
| `music.treasure_rush.finale` | Course complete, 10–30 s | "Happy Ending", Shuinvy (fs 326063, 27.0 s) | "big triumph", Empiremonkey (fs 592099, 19.0 s; may be too grand) | leohpaz "RPG Jingles and Fanfares", $3.49 ("Quest Clear", "Victory Fanfare") | |

### 2.3 Optional effects the game already raises

These cues are raised today and stay silent without a file. **They are held for an owner
decision.** The written record that comes closest is an owner instruction of 2026-12-01, as
recorded by LAI 07 in `docs/ASSET_LICENCES.md` (Audio, third batch) and `sound_packs.py`
(`TR2_COVE_SOUND_OWNER_APPROVAL`): "complete the Treasure Rush audio inventory, including
correct and incorrect feedback, environmental ambience, treasure discovery and completion, with
original or verified appropriately licensed assets. CC0 only, no cost". That paraphrase is not
the owner's verbatim text, and its scope does not name footsteps or platform effects. So LAI 07
does not treat it as covering these six. If the owner approves, the import stays local-only, with
ledger rows, in its own PR (LAI 04 boundary check, LAI 05 ordering), and with no shared upload or
sound release.

| Cue | Plays | A (CC0) | B (CC0) | Under $5 | Recommended |
|---|---|---|---|---|---|
| `sfx.player.footstep` | Each step at walk, run or sprint | "Steps_Fine_Snow_Or_Sand_Strong_29", BlondPanda (fs 778568, 0.66 s) | "Foot_grass_4", mitchanary (fs 505139, 0.26 s) | leohpaz "90 Retro Player Movement SFX", $3.49 (retro style) | A (sand suits the cove); it repeats often, so set the cue volume low |
| `sfx.platform.activate` | A Pirate's Leap platform starts | "Wood_Door_Latch_23", Patitodilluvio_ (fs 881855, 0.82 s) | "wood gears rolling", willerworld (fs 835862, 2.8 s; trim under 1 s) | Stormwave "Wood Sound Effects Vol. I", $3.39 on sale (list $9.99, over the cap); licence in an unread PDF | A |
| `sfx.platform.move` | A platform sets off | "Creaking Floorboards 18", qubodup (fs 802600, 0.71 s) | "Wood Floor Creaking 2_13", Joao_Janz (fs 504137, 0.55 s) | Same Stormwave pack | B (softer) |
| `sfx.platform.stop` | A platform stops | "Wood Surface Hit 2_5", Joao_Janz (fs 485220, 0.89 s) | "Foley_Furniture_Drawer_Wood_Close", Nox_Sound (fs 486082, 0.94 s, mono) | Same Stormwave pack | B (a soft thud, already mono) |
| `sfx.platform.plate` | The gold pressure plate | "PressurePlate", Wdomino (fs 508581, 0.90 s) | "Pressure Plate", proolsen (fs 466272, 0.60 s; heavy stone character) | Stormwave "Wooden Interface Sound Effects Pack", $1.35 on sale (list $3.99) | A |
| `sfx.platform.goal` | The Pirate's Leap goal, under 3 s | "Achievement Accomplish Jingle App UI", CogFireStudios (fs 619840, 2.37 s) | Kenney "Music Jingles" (CC0; file to be chosen after download) | leohpaz "RPG Jingles and Fanfares", $3.49 | A. Not Qvantor 878610: it is already `sfx.quest.complete` |

The three reserved cues (`sfx.coin.collect`, `sfx.gem.collect`, `sfx.item.pickup`) have no
mechanic and are not sourced.

### 2.4 Replacements for doubtful picks (listening pass first)

The readiness record (`TREASURE_RUSH_2_CREEK_ASSET_READINESS.md`, section 8) lists these as
doubtful. Nothing is replaced before a human listens to both the current file and these.

| Cue | Problem with the current file | A (CC0) | B (CC0) | Under $5 |
|---|---|---|---|---|
| `sfx.snappy.yawn` | A real dog's yawn (tnorr6969 511188) | "43-BostezoMosca", wintuh (fs 471868, 2.86 s, "little monster yawning") | "Male Yawn", aldenroth2 (fs 272030, 1.71 s; pitch down) | AD Sounds "Silly Monsters", $2.49 on sale (list $4.99); no yawn named |
| `sfx.hazard.log_roll` | A chair on a wooden floor (Ayliffe 94161) | "Rolling pin on carpet", Rinaldobowles56 (fs 708088, 7.0 s) | "Rolling Pin, WoodStick, Baking", quyuanleo (fs 719766, 14.3 s) | Gravity Sound "Objects on Wood", $4.99; **no licence stated**, rolling not listed |
| `sfx.key.discover` | A keychain with no sparkle (ernyall 785683) | "keys-ring-catch", anational (fs 443957, 0.97 s), layered with Qvantor "Sparkle Burst" (fs 880771, CC0) | "Item Get", Qvantor (fs 878616, 1.88 s, music box) | leohpaz "RPG Jingles and Fanfares", $3.49 ("Special Item Found") |

`sfx.snappy.yawn` is declared but not raised: no engine event fits an idle yawn (LAI 01,
2026-12-04), so it needs no file until a trigger exists. LAI 01 is wiring the other Creek moments
(log warn and roll, crate break, power-up gain and end, Snappy splash on the L1 solve) with
existing events.

No CC0 recording of an actual log rolling was found. Both log candidates are wooden rolling pins
to pitch down. For the key, layering keeps one licence (both CC0). Qvantor 878614 ("Gem Sparkle")
is already the doubloon cue, so the sparkle comes from 880771.

## 3. Storykeeper Castle, shipped castle (SC-R06, Trello #165)

The list is LAI 02's (2026-12-04): `docs/audio/STORYKEEPER_CASTLE_AUDIO.md` sections 1 and 4 and
`lai/apps/audio/castle_cues.py`. Asset id = cue id with dashes. Upload, publish a version, run
`seed_castle_sound`, assign to the Place `storykeeper-castle`, then publish a sound release.
**SC-R06 has no recorded owner approval to source audio**, so nothing here is imported until the
owner approves. LAI 02's recommended order: the hall bed, then effects 11 to 18, then beds 2 to 8,
then music after the music decision. LAI 02 checked section 3 against `castleSounds.ts` and
`castle_cues.py` on 2026-12-04: ids, channels, rooms and lengths match.

### 3.1 Room beds (30–60 s seamless loops, calm, never spooky)

| # | Cue | Rooms | A (CC0) | B (CC0) | Under $5 | Note |
|---|---|---|---|---|---|---|
| 1 | `ambient.castle.hall` | Entry hall, story hall, east corridor; the fallback for every room | "ASTRONOMER FIREPLACE AMBI", schulmancreative (fs 414298, 49.2 s, loopable hearth) | "Lichfield Cathedral Interior 02", JW_Audio (fs 841923, 246 s; may hold footsteps or voices) | leohpaz "Ambiences and Perspectives SFX", $2.99 (weather beds; weak fit) | **Make first.** A hearth over B's stone room tone |
| 2 | `ambient.castle.gallery` | Character gallery | "small clock in room", Yuval (fs 211192, 60 s) | "Roomtone Wall Clock Ticking Open Window", yake01 (fs 580946, 115 s, mono) | Same leohpaz pack | |
| 3 | `ambient.castle.costume` | Costume room | "Fabric Rustle and Shuffle", khenshom (fs 527698, 44 s) | "Soft Fabric Rustle", IENBA (fs 850705, 12.5 s; a detail layer) | Same leohpaz pack | Over a soft room tone (trophy A) |
| 4 | `ambient.castle.tower` | Setting tower, observatory | "Looping Gentle Wind Ambience", dhallcomposer (fs 697217, 41 s) | "Wind over chimney (open fire)", richwise (fs 482285, 96 s) | Same leohpaz pack (its best fit: wind heard indoors) | A is already `ambient.treasure_rush.wind`; prefer B so the realms sound different |
| 5 | `ambient.castle.studio` | Illustration studio | "drawing on paper with pencil", Yuval (fs 185601, 88 s) | "brush painting sounds", digital.arts.MA (fs 729108, 22 s) | Same leohpaz pack | Detail layers over a room tone |
| 6 | `ambient.castle.library` | Great library | "Quiet library ambience", xkeril (fs 620683, 581 s; voices outside at times: trim so no human voice remains) | "10 Book Page Flips", StarNinjas (oga node 123492) over the hall hearth | Same leohpaz pack | |
| 7 | `ambient.castle.trophy` | Trophy room | "Soft Room Tone", callmethefoo (fs 744447, 97 s) | "Some Airy Reverberation Ambience", 9voltplasma (fs 801939, 66 s; check for harshness) | Same leohpaz pack | |
| 8 | `ambient.castle.secret` | Secret chamber | "Humming Magical Orb", SnowFightStudios (fs 670641, 163 s) | "Enchanted cave", xkeril (fs 714699, 39 s; the author mentions "suspense", check it isn't spooky) | leohpaz "Portals and Runes SFX", $2.49 | |

### 3.2 Music (owner decision first)

| # | Cue | Plays | A (CC0) | B (CC0) | Under $5 |
|---|---|---|---|---|---|
| 9 | `music.castle.explore` | On mount, while exploring | "2 Whimsical RPG Themes", KarateStudios (oga `2-whimsical-rpg-themes`) | "Fairy Adventure", MintoDog (oga `fairy-adventure`, 140 bpm, may be brisk) | leohpaz "RPG Music Pack Vol 3 - Orchestral", $4.99 |
| 10 | `music.castle.story` | While the Great Storybook is open | "4 Music Box Tracks", Aureolus_Omicron (oga `4-music-box-tracks`) | "Music box lullaby", csnmedia (fs 381973, 84 s) | ELV Games "Harp Chronicles Music 2", $4.99; **requires credit**, so it is out until an attribution surface exists |

### 3.3 Effects

| # | Cue | Plays | A (CC0) | B (CC0) | Under $5 |
|---|---|---|---|---|---|
| 11 | `sfx.castle.book_open` | The Storybook opens (1 s) | "Book Open", Jbricker1997 (fs 426383, 0.5 s) | "Opening and Closing a Book", Ultra-Edward (fs 793604; cut a take) | leohpaz "Book/Parchment UI SFX", $1.99 (covers 11 to 13) |
| 12 | `sfx.castle.book_close` | The Storybook closes (0.8 s) | "Book Close", 1475061 (fs 411058, 0.8 s) | "Close Book 1", qubodup (fs 862315, 0.3 s) | Same pack |
| 13 | `sfx.castle.page_restore` | A page comes back (2 s) | "Fairy Dust Sparkles", Qvantor (fs 880767, 4.4 s) + a page flip from #11 B | "Magic Wand Glitter", qubodup (fs 211624; trim) + a page flip | Same pack plus a CC0 sparkle |
| 14 | `sfx.castle.quest_start` | The tale, the Secret Door story or a new Painted Words run starts (1.5 s) | "Shine Chime", Qvantor (fs 879797, 2.4 s) | "Good answer harp glissando", oggraphics (fs 610703; trim) | leohpaz "RPG Jingles and Fanfares", $3.49 |
| 15 | `sfx.castle.npc_greet` | Approaching an NPC (1 s) | "Cartoon Wink Ting", Qvantor (fs 882268, 1.5 s) | "G4 soft - kalimba", hollandm (fs 691805, 2.5 s) | leohpaz "Modern UI SFX", $2.99 |
| 16 | `sfx.castle.hint_chime` | The hint level rises; never a buzzer (0.8 s) | "Soft-Notifications - Bell - Ding-Dong", LegitCheese (fs 571513, 0.8 s) | "Success Chime", Qvantor (fs 878601, 1.5 s). **LAI 02: a hint must not sound like a right answer** (`sfx.learning.correct` is the success sound), so prefer A or find a softer neutral chime | Same leohpaz pack |
| 17 | `sfx.castle.artifact_found` | A castle collectible (1.5 s) | "Celesta Chime Descending", Qvantor (fs 879801, 2.0 s) | "Achievement Unlocked", Qvantor (fs 878604, 2.9 s). LAI 02 favours A for calm engagement | leohpaz "Spell Effects II", $3.49 (previews unheard) |
| 18 | `ui.castle.door` | A room change (1 s) | "wooden door open, close", doppido01 (fs 805974, 3.3 s; cut) | "Wooden door open-close", Ryding (fs 125958, 2.9 s) | Stormwave "Wooden Door SFX Pack", $1.01 on sale (list $2.99); licence in a PDF |

Kenney "RPG Audio" (CC0, `https://kenney.nl/assets/rpg-audio`) likely has book and door sounds.
It is a fallback once the files are downloaded and named.

## 4. Storykeeper Castle 2.0 and the castle NPC models (SC-R13-05 #322, SC-R05-F #332)

#332 has no owner approval to source yet, and its card says "no commissioning or generation
without owner approval". #322's design (PR #177) still waits on the owner's D2 gate. Nothing here
is imported. The P0 list comes from `STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md` on PR #177. The
gameplay props there (letter stones, plates, word blocks, ink barrel, story page, lost letter,
dandelion) are generated or re-tinted from existing library models, so they need no sourcing.

### 4.1 NPC models

Budget: ≤ 10,000 triangles, one ≤ 1024² atlas, ≤ 64 joints, with idle, talk and react clips
([ASSET_PERFORMANCE_BUDGETS](../ASSET_PERFORMANCE_BUDGETS.md), proposed). No model page lists its
clip names, so the NPC Manager's animation inspection (LAI-LAMBDA-009) has to confirm the clips
after download and before mapping.

| Item | A (CC0) | B (CC0) | Under $5 | Note |
|---|---|---|---|---|
| `npc-professor-orion` (#332) | Quaternius "LowPoly RPG Characters" (`https://opengameart.org/content/lowpoly-rpg-characters`): 6 rigged, animated characters including a robed wizard; FBX | Quaternius "Wizard" (`https://poly.pizza/m/tabnmuxQBl`): 6,227 tris, **static**; needs a rig and humanoid clips | standout7 "Lowpo Wizard" (`https://standout7.itch.io/lowpo-wizard`), $3.99, CC0 page licence plus a no-resale note; rigged, Mixamo-compatible, no clips; GLB, 512² atlas | Only A is both CC0 and animated. poly.pizza's "Animated Wizard" is labelled CC-BY 3.0 there and is excluded. The owner still has to confirm Orion's look |
| Ember dragon rig (#332) | Quaternius "Dragon" (`https://poly.pizza/m/3rUm1cN3yp`): 3,826 tris, animated, small and round | Quaternius "Dragon Evolved" (`https://poly.pizza/m/LlwD0QNUPj`): 6,702 tris, animated; more horns and teeth, check the tone | CGTrader "Stylized Baby Dragon", $4.00, "Royalty Free" (**unverified**: the page did not load, so the price is from a search snippet) | A recommended. Ember already has one identity (`ember-dragon`), so this replaces the model behind it, not the NPC |
| `npc-mo-bramble` (#322) | Quaternius "Farmer" (`https://poly.pizza/m/7pn3R6hPvE`): 3,716 tris, animated, overalls and straw hat | Kenney "Mini Characters" (`https://www.kenney.nl/assets/mini-characters-1`): CC0, animated (tris and clips from a third-party note) | None verified under $5 | A reads as a gardener. The design's fallback is an `npc-harbor-master` variant |
| `npc-inkling` (#322) | Quaternius "Slime" (`https://poly.pizza/m/LyjSUKHKnh`): 1,440 tris, animated | Quaternius "Pink Slime" (`https://poly.pizza/m/AyP8sQmDLh`): 982 tris, animated; recolour to ink | mcsteeg "Slime Character" (`https://mcsteeg.itch.io/slime`), name your price; custom licence allows commercial use, no redistribution; 10 clips, GLB | The design wants Idle, Walk, Peek, Wave, Celebrate; Peek maps to ReactConcerned if absent |

### 4.2 Kits for the garden structures

| Kit | Licence | Has | Missing |
|---|---|---|---|
| Kenney Castle Kit 2.0 (`https://www.kenney.nl/assets/castle-kit`) | CC0 | Stone walls (`wall`, `wall-half`, `wall-narrow`, `wall-pillar`): `sc2-garden-wall` | Gazebo, well |
| Kenney Fantasy Town Kit 2.0 (`https://kenney.nl/assets/fantasy-town-kit`) | CC0 | Hedges and hedge gates, fences, fountains, stone and wooden pillars, roofs | Gazebo (build `sc2-bandstand` from pillars and a roof), well |
| Kenney Modular Dungeon Kit 2.1 (`https://kenney.nl/assets/modular-dungeon-kit`) | CC0 | 40 assets | Not needed for the P0 slice |

The file lists come from third-party mirrors of the packs, so check them after download. The
moonwell stays generated, as the design says.

### 4.3 Castle 2.0 P0 audio

| Cue | Plays | A (CC0) | B (CC0) | Under $5 |
|---|---|---|---|---|
| `ambient.garden.day` | The gardens bed | "garden afternoon light birds crickets fountain", kyles (fs 637582, 104 s; trim) | "Calm garden ambience", prsvl (fs 437538, 48 s) | IndieSFX "Loops: Nature (K002A)" (`https://indiesfx.itch.io/indiesfx-k002a`), name your price; terms in a PDF |
| `music.garden.explore` | Gardens music (owner music decision) | "calm_happy_rpgTownBackground", SciCodeDev (fs 442911, 82 s; a 30 s theme looped) | "Fun Cute Simple Song", Seth_Makes_Sounds (fs 701610, 61 s) | agavius "Pelican Breeze: The Cozy Farm Music Pack" (`https://agavius.itch.io/pelicanbreeze`), $2.79 on sale (list $3.99), CC0 |
| `music.castle.restored` | A page is restored (2–5 s) | "Level Up Magic Harp", Qvantor (fs 878598, 3.5 s) | "Magic spell (small positive)", Nakhas (fs 506939, 3.1 s) | iamlufus "Cozy Casual Stingers" (`https://iamlufus.itch.io/cozy-casual-stingers`), $3.99, "unlimited royalty-free usage" |
| `sfx.garden.bloom` | Flowers bloom (1 s) | "014_PlantaCreciendo-001", aabbccddee123 (fs 469428, 0.71 s) | "ShiningRinging", NoisyRedFox (fs 759840, 0.65 s) | Stormwave "Magic Spell Sound Effects Vol. I", $3.39 on sale (**list $9.99, over the cap**) |
| `sfx.garden.letter_collect` | Lost Letter pickup | "UI_Childrens_Game_Warm_09", SignatureSoundsOrg (fs 882974, 0.9 s) | "PickupCard05", SilverDubloons (fs 817551, 0.2 s; add a sparkle) | Stormwave "Paper Sound Effects Vol. I", $3.39 on sale (list $9.99, over the cap) |
| `sfx.garden.page_restore` | A page knits together (2 s) | "Page Turn 1", gfrog (fs 144110, 1.7 s) layered with Qvantor "Fairy Dust Sparkles" (fs 880767) | The castle's `sfx.castle.page_restore` once it exists (the design's fallback) | Same Stormwave paper pack |
| `sfx.garden.vines` | The vine gate opens (1 s) | "Game Rustle Leaves", Fupicat (fs 538152, 0.87 s) | "The Rustle of a Bush", Montacue (fs 178615, 1.1 s) + "Wooden_Door_Squeak_04", BlondPanda (fs 778462) for the creak | Stormwave "Foliage Sound Effects Pack", $1.69 on sale (list $4.99) |
| `sfx.word.block_bump` | A word block is bumped from below | "Woodblock-soft", hollandm (fs 692828, 0.5 s) | "Hit Wood Hollow", alegemaate (fs 364704, 0.26 s) | Stormwave "Wooden Block Toys SFX Pack", $1.01 on sale (list $2.99) |
| `sfx.inkling.peek` | A soft, friendly sighting | "squeak", Reitanna (fs 343971, 0.17 s) | "Cute Computer Squeak", qubodup (fs 857748, 0.18 s) | Stormwave "Squeaky Dog Toy SFX Pack", $2.03 on sale (list $5.99, over the cap) |

Qvantor "Heal Restore" (fs 878621) also fits the page restore, but it is already
`sfx.player.recover` in Treasure Rush, so it is not used here.

### 4.4 Firepeak and North Pole NPC models (no files today)

**What the art should provide:** LAI 03's art brief of 2026-12-04. Firepeak's per-character
lists will also become each asset's declared clips (`fix/npc-clip-contract`, pending). North
Pole's lists are an art brief only: its seed never declares clips, by design. Every state without
its own clip falls back through `ANIMATION_FALLBACKS`, then to idle. Clips are trimmed and renamed to these names when the file
is prepared, as was done for `npc-harbor-master`. Budgets: ≤ 10,000 tris, ≤ 64 joints, one
atlas, ≤ 8 clips. "UACP" is Quaternius's Ultimate Animated Character Pack
(`https://opengameart.org/content/animated-characters-pack`, CC0, FBX). Its 11 clips are Defeat,
Idle, PickUp, Punch, RecieveHit, Shoot_OneHanded, SitDown, StandUp, Victory, Walk and Walk_Carry,
with about 32 bones. It needs GLB conversion and has no Run or Jump.

| NPC | Clips the art should provide (LAI 03) | A (CC0) | B (CC0) | Clip gaps against the contract | Stand-in size fix |
|---|---|---|---|---|---|
| `firepeak-flint` | Idle, Walk, Talk, Wave, Point, Celebrate | Quaternius "Adventurer" (Modular Men, `https://poly.pizza/m/5EGWBMpuXq`): 10,198 tris (just over), 62 joints, 24 clips incl. Idle, Walk, Wave, Interact | UACP `Cowboy_Male` (hat; recolour as explorer) | No Talk (use Idle_Neutral or retarget a UAL talk), no Point (Interact), Celebrate from Victory (B) | none (0.6 × 1.7 × 0.5 matches) |
| `firepeak-kindle` | Idle, Talk, Celebrate, ReactHappy | Quaternius "Ghost" (Ultimate Monsters, `https://poly.pizza/m/Iip30bDHmu`): 3,192 tris, floating, clips Flying_Idle, Yes, No | Quaternius "Pink Slime" (`https://poly.pizza/m/AyP8sQmDLh`): 1,030 tris, Idle, Dance, Yes | Talk from Yes; Celebrate from Dance (B); ReactHappy from Yes. **No CC0 flame spirit exists:** both are recolour proxies (orange, emissive, soften the Ghost's grin) | **0.6 × 1.7 × 0.6 → 0.5 × 0.9 × 0.5** |
| `firepeak-professor-basalt` | Idle, Talk, Point, Celebrate | UACP `Doctor_Male_Old` (lab coat; add goggles) | Kenney "Mini Characters" (`https://kenney.nl/assets/mini-characters`): chibi, shorter than 1.7 m, clips not listed | No Talk or Point in UACP: retarget from the Universal Animation Library (below) | none |
| `firepeak-cinder` | Idle, Talk, Point, Celebrate | Quaternius "Worker" (Modular Men, `https://poly.pizza/m/Yg2bQZO6Hj`): 5,240 tris, 62 joints, same 24 clips as Adventurer | UACP `Worker_Male` (apron by retexture) | Talk and Point as for Flint; Celebrate from Victory (B) | **0.6 × 1.7 × 0.6 → 0.7 × 1.6 × 0.6** |
| `firepeak-ignis` | Idle, Talk, Wave, Celebrate | Quaternius "Giant" (Cube World, `https://poly.pizza/m/BldaiPtyJa`): 3,812 tris, 12 joints, Idle, Walk, Jump; retexture as stone, scale to 2.4 m | Karmabub "Golem4" (`https://opengameart.org/content/golem4`): rigged, no clips, `.blend` only | No Talk, Wave or Celebrate: retarget from UAL | **0.6 × 1.7 × 0.6 → 1.2 × 2.4 × 1.0** (owner to confirm a guardian above 2.0 m) |
| `firepeak-professor-ember` (Volcano) | Idle, Talk (Celebrate optional) | UACP `Doctor_Female_Old` | Quaternius "Woman in Dress" (`https://poly.pizza/m/zMyPlQXBzq`): 1,786 tris, Female_Idle, Female_Clapping | No Talk: retarget from UAL | Volcano placement uses no box size today; declare 0.6 × 1.7 × 0.5 |
| `north-pole-santa` | Idle, Walk, Talk, Wave, Point, Celebrate | Polygonal Mind "Santa" (`https://poly.pizza/m/KtbHdsr07s`): 4,990 tris, **unrigged** | Lyricsz "Santa Claus" (`https://opengameart.org/content/santa-claus-2`): 2,980 tris, unrigged GLB | Both need a rig plus UAL clips (authored work, about a day each) | **0.8 × 1.7 × 0.8 → 0.8 × 1.85 × 0.8** |
| `north-pole-mrs-claus` | same six | UACP `OldClassy_Female` (recolour red and white) | Quaternius "Woman in Dress" (as above) | Talk, Wave, Point: UAL retarget (A); B has Clapping for Celebrate | none (1.7 box; model ~1.6 m) |
| `north-pole-elf-*` (7, one shared rig) | same six | UACP `Elf` (a real elf; one rig, seven recolours, scale to 1.2 m) | Kenney "Mini Characters" (chibi; no elf ears) | As for Mrs Claus | **0.8 × 1.7 × 0.8 → 0.6 × 1.2 × 0.6** |
| `north-pole-reindeer-calf` (Snowball) | Idle, Walk, Run, Jump | Quaternius "Deer" (Animated Animal Pack, `https://poly.pizza/m/T6Cs7tmMHJ`): 2,096 tris, no antlers, Idle, Walk, Gallop, Gallop_Jump | Kenney "Cube Pets" (`https://kenney.nl/assets/cube-pets`): cube deer, clips not listed | A: rename Gallop → Run, Gallop_Jump → Jump. Talk and Celebrate stay optional | **0.8 × 1.7 × 0.8 → 0.5 × 1.1 × 1.2** |

**Universal Animation Library (UAL)** fills the Talk, Point and Wave gaps: Quaternius,
`https://opengameart.org/content/universal-animation-library` (CC0; `License.txt` "CC0 1.0
Universal"). The free set has 46 clips on a 53-joint mannequin, including Idle_Loop,
Idle_Talking_Loop, Walk_Loop, Jog_Fwd_Loop, Jump_Start, Jump_Loop, Jump_Land, Interact and
Dance_Loop. Its rig differs from UACP and Modular Men, so clips must be **retargeted** (authored
work in Blender), not dropped in. Quaternius's "Universal Base Characters" match the rig but
average about 13k tris, over the NPC budget.

### 4.5 Child avatar models (card #132)

Required: Idle, Walk, Jump; Run optional. Height 1.2–1.5 m, ground pivot, facing +Z, no root
motion (`docs/PLAYER_AVATAR_ASSETS.md`).

| Avatar | A (CC0) | B (CC0) | Clip check | Fit |
|---|---|---|---|---|
| ROBOT | Quaternius "Animated Robot" (`https://poly.pizza/m/QCm7qe9uNJ`): 3,237 tris, 43 joints, Robot_Idle, Robot_Walking, Robot_Running, Robot_Jump, Robot_Wave, Robot_Dance | Kenney "Mini Characters" robot (clips not listed) | **Complete** (rename `Robot_*`) | **Strong** |
| DRAGON | Quaternius "Dino" (`https://poly.pizza/m/wuerCFCWNR`): 5,414 tris, 43 joints, Idle, Walk, Run, Jump, Wave | Quaternius "Dragon" (`https://poly.pizza/m/3rUm1cN3yp`): flying clips only | A complete; B has no Walk or Jump | A needs wings added; B is the better look but needs clips |
| FOX | Quaternius "Fox" (`https://poly.pizza/m/Bc97C66HKi`): 1,848 tris, Idle, Walk, Gallop, Gallop_Jump (quadruped) | Kenney "Cube Pets" fox (clips not listed) | A complete after renaming | Medium: a quadruped avatar needs LAI 04 to confirm the controller and camera suit it |
| OTTER | Quaternius "Raccoon" (Cube World, `https://poly.pizza/m/xMmx6VQP3r`): 2,876 tris, Idle, Walk, Run, Jump_Start, Jump_Loop | Kenney "Cube Pets" brown pet (species unconfirmed) | A complete | **Weak:** no CC0 otter exists; a retextured proxy |
| OWL | Quaternius "Birb" (`https://poly.pizza/m/gZ2ExU9OAB`): 3,164 tris, Idle, Walk, Jump | Quaternius "Pigeon" (`https://poly.pizza/m/9NGlBTpDEr`): same clips | Complete | **Weak:** no CC0 owl exists; round-bird proxies |
| MERMAID | Quaternius "Cube Woman Character" (`https://poly.pizza/m/75ikp7NEDx`): 3,596 tris, Idle, Walk, Run, Jump | Quaternius "Woman in Dress" (as above) | Complete | **Weak:** no CC0 mermaid exists; a sea-themed restyle of a girl character. A tail-hop rig would be a commission |

Bipedal animal bases with full clips also exist under CC0 (Quaternius Sushi Restaurant Kit
Rabbit and Panda, 58 joints, 30 clips including Idle, Walk, Run, Jump and Wave). They could unify
the animal avatars on one rig if the owner prefers bipeds. **Recommendation:** ROBOT and DRAGON
(A) from CC0 now; FOX after LAI 04 confirms quadrupeds; OTTER, OWL and MERMAID by commission, or
proxies for launch (owner decision D8 in `docs/ASSET_OWNER_DECISIONS.md`, PR #249).

### 4.6 Quaternius licence change: take files only from CC0-labelled pages

On 2026-08-28 quaternius.com changed its site licence to the **Quaternius Asset License (QAL)
v1.0**. It is not CC0: it bans redistributing the assets as assets. It also states that it does
not apply retroactively: "the version in effect at the time you obtained the Assets governs your
use". Every candidate above was taken from a page still labelled CC0, either a poly.pizza
`"Licence":"CC0 1.0"` field or an OpenGameArt CC0 badge, checked 2026-12-04. Some poly.pizza
entries in the same bundles are **CC-BY 3.0** (for example Modular Women "Witch", "Worker",
"Suit" and "Soldier"), so check the licence per model, never per bundle. The newest Quaternius
kit ("Characters - Fantasy Races", November 2026) is QAL-only and is excluded. At intake, record
the exact CC0 page, its date and the file's SHA-256 in the ledger.

## 5. Paid options in one place (owner approval needed for any purchase)

| Pack | Price seen 2026-12-04 | Licence as stated | Covers |
|---|---|---|---|
| leohpaz "RPG Jingles and Fanfares" `https://leohpaz.itch.io/rpg-jingles-and-fanfares` | $3.49 | Use in projects; no resale or redistribution | TR finale, goal, key; castle quest start |
| leohpaz "Book/Parchment UI SFX" `https://leohpaz.itch.io/22-bookparchment-ui-sfx` | $1.99 | Personal or commercial projects; no resale | Castle 11 to 13 |
| leohpaz "Modern UI SFX" `https://leohpaz.itch.io/modern-ui-sfx` | $2.99 | Same | Castle 15, 16 |
| leohpaz "Ambiences and Perspectives SFX" `https://leohpaz.itch.io/ambiences-perspectives-sfx` | $2.99 | No resale; commercial game use confirmed by the author in comments | Castle beds (weak fit) |
| leohpaz "Portals and Runes SFX" `https://leohpaz.itch.io/portals-and-runes-sfx` | $2.49 | Personal or commercial projects; no resale | Castle secret bed |
| leohpaz "Spell Effects II" `https://leohpaz.itch.io/spell-effects-ii-sfx-pack` | $3.49 | Same | Castle artifact found |
| leohpaz "90 Retro Player Movement SFX" `https://leohpaz.itch.io/90-retro-player-movement-sfx` | $3.49 | Use in projects; no resale | TR footstep |
| leohpaz "RPG Music Pack Vol 3 - Orchestral" `https://leohpaz.itch.io/rpg-music-pack-vol-3-orchestral` | $4.99 | Personal or commercial projects; no resale | Castle explore music |
| Stormwave "Wooden Door SFX Pack" `https://stormwave-audio.itch.io/wooden-door-sfx-pack` | $1.01 (sale; list $2.99) | "Royalty-Free", agreement PDF | Castle door |
| Stormwave "Wooden Interface Sound Effects Pack" `https://stormwave-audio.itch.io/wooden-interface-sound-effects-pack` | $1.35 (sale; list $3.99) | Same | TR plate |
| Stormwave "Wood Sound Effects Vol. I" `https://stormwave-audio.itch.io/wood-sound-effects-vol-i` | $3.39 (sale; **list $9.99, over the cap**) | Same | TR platform activate, move, stop |
| AD Sounds "Silly Monsters" `https://ad-sounds.itch.io/silly-monsters-sound-effects` | $2.49 (sale; list $4.99) | Non-exclusive commercial game licence | TR Snappy |
| disomikron "Quirky Jingles Pack" `https://disomikron.itch.io/quirky-jingles-pack` | $4.99 | Personal and commercial use (one line) | TR victory |
| aHead audio "piratez music pack" `https://assetstore.unity.com/packages/audio/music/piratez-music-pack-193389` | $4.99 | Unity Asset Store EULA | TR explore |
| OblivonStudio, GraemeOsborne, Gravity Sound packs (section 2) | $4.99 each | **Not stated**; do not buy without written terms | TR puzzle, course, log roll |
| ELV Games "Harp Chronicles Music 2" `https://elvgames.itch.io/harp-chronicles-volume-2` | $4.99 | Commercial use **with credit**; out under ADR-028 for now | Castle story music |

Sale prices end; recheck the price and the terms on the day of any purchase.

## 6. Owner decisions this sheet needs

1. **Music** for Treasure Rush (5 tracks) and the castle (2): a commission, or the CC0 tracks
   above after a listening pass.
2. **Treasure Rush optional effects (section 2.3):** approve local CC0 import of the six
   recommended picks, or leave them silent.
3. **Castle audio (SC-R06):** approval to source the 16 non-music castle cues as CC0.
4. **Any purchase** in section 5 or section 4.
5. **Castle NPC models (#332):** confirm Orion's look, and approve sourcing CC0 models for Orion
   and the Ember rig. Castle 2.0 (#322) waits on the D2 design gate first.
6. **Shared publication** of anything imported locally (upload, cue seed, sound release), one
   step at a time.
