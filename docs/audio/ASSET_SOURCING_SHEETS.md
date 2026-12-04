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

These cues are raised today and stay silent without a file. The owner instruction on #252 of
2026-12-01 ("complete the Treasure Rush audio inventory ... CC0 only, no cost") covers them, so
LAI 07 can prepare and import the recommended pick **locally** through `import_sound_pack`.
Shared publication is still a separate owner step.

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

No CC0 recording of an actual log rolling was found. Both log candidates are wooden rolling pins
to pitch down. For the key, layering keeps one licence (both CC0). Qvantor 878614 ("Gem Sparkle")
is already the doubloon cue, so the sparkle comes from 880771.

## 3. Storykeeper Castle, shipped castle (SC-R06, Trello #165)

The list is LAI 02's (2026-12-04): `docs/audio/STORYKEEPER_CASTLE_AUDIO.md` sections 1 and 4 and
`lai/apps/audio/castle_cues.py`. Asset id = cue id with dashes. Upload, publish a version, run
`seed_castle_sound`, assign to the Place `storykeeper-castle`, then publish a sound release.
**SC-R06 has no recorded owner approval to source audio**, so nothing here is imported until the
owner approves. LAI 02's recommended order: the hall bed, then effects 11 to 18, then beds 2 to 8,
then music after the music decision.

### 3.1 Room beds (30–60 s seamless loops, calm, never spooky)

| # | Cue | Rooms | A (CC0) | B (CC0) | Under $5 | Note |
|---|---|---|---|---|---|---|
| 1 | `ambient.castle.hall` | Entry hall, story hall, east corridor; the fallback for every room | "ASTRONOMER FIREPLACE AMBI", schulmancreative (fs 414298, 49.2 s, loopable hearth) | "Lichfield Cathedral Interior 02", JW_Audio (fs 841923, 246 s; may hold footsteps or voices) | leohpaz "Ambiences and Perspectives SFX", $2.99 (weather beds; weak fit) | **Make first.** A hearth over B's stone room tone |
| 2 | `ambient.castle.gallery` | Character gallery | "small clock in room", Yuval (fs 211192, 60 s) | "Roomtone Wall Clock Ticking Open Window", yake01 (fs 580946, 115 s, mono) | Same leohpaz pack | |
| 3 | `ambient.castle.costume` | Costume room | "Fabric Rustle and Shuffle", khenshom (fs 527698, 44 s) | "Soft Fabric Rustle", IENBA (fs 850705, 12.5 s; a detail layer) | Same leohpaz pack | Over a soft room tone (trophy A) |
| 4 | `ambient.castle.tower` | Setting tower, observatory | "Looping Gentle Wind Ambience", dhallcomposer (fs 697217, 41 s) | "Wind over chimney (open fire)", richwise (fs 482285, 96 s) | Same leohpaz pack (its best fit: wind heard indoors) | A is already `ambient.treasure_rush.wind`; prefer B so the realms sound different |
| 5 | `ambient.castle.studio` | Illustration studio | "drawing on paper with pencil", Yuval (fs 185601, 88 s) | "brush painting sounds", digital.arts.MA (fs 729108, 22 s) | Same leohpaz pack | Detail layers over a room tone |
| 6 | `ambient.castle.library` | Great library | "Quiet library ambience", xkeril (fs 620683, 581 s; voices outside at times, trim around them) | "10 Book Page Flips", StarNinjas (oga node 123492) over the hall hearth | Same leohpaz pack | |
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
| 14 | `sfx.castle.quest_start` | A tale or a Painted Words run starts (1.5 s) | "Shine Chime", Qvantor (fs 879797, 2.4 s) | "Good answer harp glissando", oggraphics (fs 610703; trim) | leohpaz "RPG Jingles and Fanfares", $3.49 |
| 15 | `sfx.castle.npc_greet` | Approaching an NPC (1 s) | "Cartoon Wink Ting", Qvantor (fs 882268, 1.5 s) | "G4 soft - kalimba", hollandm (fs 691805, 2.5 s) | leohpaz "Modern UI SFX", $2.99 |
| 16 | `sfx.castle.hint_chime` | The hint level rises; never a buzzer (0.8 s) | "Soft-Notifications - Bell - Ding-Dong", LegitCheese (fs 571513, 0.8 s) | "Success Chime", Qvantor (fs 878601, 1.5 s) | Same leohpaz pack |
| 17 | `sfx.castle.artifact_found` | A castle collectible (1.5 s) | "Celesta Chime Descending", Qvantor (fs 879801, 2.0 s) | "Achievement Unlocked", Qvantor (fs 878604, 2.9 s) | leohpaz "Spell Effects II", $3.49 (previews unheard) |
| 18 | `ui.castle.door` | A room change (1 s) | "wooden door open, close", doppido01 (fs 805974, 3.3 s; cut) | "Wooden door open-close", Ryding (fs 125958, 2.9 s) | Stormwave "Wooden Door SFX Pack", $1.01 on sale (list $2.99); licence in a PDF |

Kenney "RPG Audio" (CC0, `https://kenney.nl/assets/rpg-audio`) likely has book and door sounds.
It is a fallback once the files are downloaded and named.

## 4. Storykeeper Castle 2.0 and the castle NPC models (SC-R13-05 #322, SC-R05-F #332)

Pending: candidates for the Castle 2.0 P0 garden cues, Mo Bramble and the Inkling (#322, whose
design waits on the owner's D2 gate), and Professor Orion and the Ember dragon rig (#332).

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
2. **Castle audio (SC-R06):** approval to source the 16 non-music castle cues as CC0, as was
   given for Treasure Rush on 2026-12-01.
3. **Any purchase** in section 5.
4. **Shared publication** of anything imported locally (upload, cue seed, sound release), one
   step at a time.
