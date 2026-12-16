# Licence evidence archive (OD-7)

Status: Evidence archive. Created by LAI 13 on 2026-12-12 (ASSET-LIC-06, owner decisions OD-17
and OD-19).

OD-7 says a third-party asset ships only with verifiable licensing. Part of that is an archived
copy of the licence evidence as obtained. This folder keeps those copies, and only licence
texts and source metadata. No asset file is stored here. Files are kept byte for byte
(`.gitattributes` turns off line-ending normalisation), so a hash taken today still matches.

The ledger is [`docs/ASSET_LICENCES.md`](../../ASSET_LICENCES.md). Each row there names the
evidence kept here. `asset_licence_audit --declared --release-evidence` (#414) reports the packs
that still have none.

## What is archived

| Folder | Covers | Evidence | How it ties to the shipped file |
|---|---|---|---|
| `fonts/` | `react/public/fonts/lexend-variable-latin.woff2`, `react/public/fonts/figtree-variable-latin.woff2` | `lexend-OFL.txt`, `figtree-OFL.txt`: the OFL-1.1 texts from Google Fonts (`google/fonts`, `ofl/lexend/OFL.txt` and `ofl/figtree/OFL.txt`). `*-METADATA.pb`: Google Fonts' catalogue record for each family (designer, licence, upstream repository) | Each shipped file is byte-identical to the latin subset Google Fonts serves today: Lexend `fonts.gstatic.com/s/lexend/v26/wlpwgwvFAVdoq2_v-6QU.woff2`, Figtree `fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4S9DQ.woff2` (SHA-256 below). The files' own name tables carry the same copyright line and an OFL licence URL |
| `kenney-survival-kit/` | Asset Library model `campfire` (`kenney-survival-campfire` in `model_packs.py`) | `License.txt` from `kenney_survival-kit.zip` (Survival Kit 2.0, created 03-04-2024): CC0 | The pinned digest in `model_packs.py`, `42950786…e213`, was reproduced from this zip's `Models/GLB format/campfire-pit.glb` and its `colormap.png`, the importer's digest rule. Re-downloaded from kenney.nl on 2026-12-13 (OD-21): the same zip, byte for byte |
| `kenney-castle-kit/` | `react/public/models/kenney-tree-large.glb`, `kenney-tree-small.glb` | `License.txt` from `kenney_castle-kit.zip` (Castle Kit 2.0, created 27-03-2024): CC0 | `scripts/import-kenney-assets.ts` run on the downloaded zip writes both files byte for byte (OD-21) |
| `kenney-fantasy-town-kit/` | `react/public/models/kenney-rock-small.glb` | `License.txt` from `kenney_fantasy-town-kit_2.0.zip` (Fantasy Town Kit 2.0): CC0 | As above: the importer reproduces the file byte for byte |
| `kenney-food-kit/` | Asset Library model `tr2-bouncing-coconut` (`kenney-food-kit-coconut-tr2`) | `License.txt` from `kenney_food-kit.zip` (Food Kit 2.0): CC0 | The pinned digest `3c631216…86bf1` was reproduced from `Models/GLB format/coconut.glb` and its `colormap.png` |
| `kaykit-dungeon-remastered/` | `react/public/models/kaykit-floor-tile-large.glb`, `kaykit-floor-wood-large-dark.glb` | `LICENSE.txt` from the repository's `addons/kaykit_dungeon_remastered/Assets/` (KayKit Dungeon Remastered 1.0, Kay Lousberg, created 13/03/2023): CC0 | Both shipped files are byte-identical to `Assets/gltf/floor_tile_large.gltf.glb` and `floor_wood_large_dark.gltf.glb` at commit `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07` |

Archived on 2026-12-12. The source files were read on this machine; none of them was copied
into the repository.

### Hashes

| File | SHA-256 |
|---|---|
| `react/public/fonts/lexend-variable-latin.woff2` (and the Google Fonts latin subset) | `b7e7538f59bff1812841d7627f8e49e70fe86438f9f7b397a028c0d05301c874` |
| `react/public/fonts/figtree-variable-latin.woff2` (and the Google Fonts latin subset) | `4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd` |
| `kenney_survival-kit.zip` (owner-supplied, not in the repository) | `c3586341b5932c87eb43d75d915434f47daed168b17ed36a03e8ca9977c7443e` |
| `fonts/lexend-OFL.txt` | `5da8505887d0fa7fe963445fd58852707fda34adfeb65af25c99d152bab285bd` |
| `fonts/figtree-OFL.txt` | `140d37233e7f3ce7313798befa9600893bcceaf41a55fa0fa5ad52f7f657a268` |
| `fonts/lexend-METADATA.pb` | `b49d2fc75e302d8961616bb2005309a8bd76c32787f0769fcb910a8b0f10fcb0` |
| `fonts/figtree-METADATA.pb` | `1c693d975b03983b14bc8b11bebb7e907cfcdea1f1f65339c16fea6ecc84c077` |
| `kenney-survival-kit/License.txt` | `62c8356876481204fa4d40dc59183dfed777adf987d7f2a1390fffe8a699f3ff` |
| `kenney-castle-kit/License.txt` | `aac944f18106b3a3e29c6fdeec02523d4cab4c735abc01f5a8fa88a79ae173ef` |
| `kenney-fantasy-town-kit/License.txt` | `fb8e4817197ef9f62215e95b4451a0f09c769c8e03e416e3a2ce108dfa6117e4` |
| `kenney-food-kit/License.txt` | `32a081c2035dd4db47d850c83244da048165f0e53d71c076b76c1afc0590bc7f` |
| `kaykit-dungeon-remastered/LICENSE.txt` | `c5f17abf619731f57f6bbff450f6484214605c13aa96bb75bbcfc70930941ff7` |
| `candidates/freesound/422538.json` | `c33d1b4facc17b428877b2a855a3c79be3e67e66933213b88c1a5af06f3d6c01` |
| `candidates/freesound/706753.json` | `bdd43e0a36c3576f9504d22be436a52cc6a3652ae23b6c861c865c23f5d2032b` |
| `candidates/freesound/840648.json` | `7ccd55432f3063b773b87a2a9fdc6c35fb9c08c09c170d91f3ee1e9d369c08bb` |
| `candidates/freesound/844831.json` | `c48dff4cb0be2dc8be160ba3191a02f466c8c3a07b2e1e5b283dbb70d7e690d0` |
| `candidates/opengameart/childrens-game-music-2-adventure.json` | `789baf38068a74ed5da088309af101f67b69d420212a15da34117baabf439976` |
| `candidates/opengameart/childrens-game-music-3-home.json` | `a05d37ce20e12267c18897e2de520d803b4e0939d30cf679ce46bf72ec91af7f` |
| `candidates/opengameart/cozy-puzzle-jingle-result.json` | `b3071f4427f27b931a0c584b2b49b3329c590fbe8ce1225a48ce2f1c04f74567` |
| `candidates/opengameart/feel-good-island.json` | `c0a9d7a8f69ef3fac0b8595be09efca13b551e99d40fe04e608301efc44f9cb0` |
| `candidates/opengameart/happy-lullaby-song17.json` | `9db68b199e3429f4d5eb3ad6f291fb530210d06b36bca38f69707bb68b2f9b95` |
| `candidates/opengameart/merchants-and-sea-salt.json` | `8cd68f84d088eb40c55d01b22e47b51f2e2ec977892ac30eccfb4eba4f524941` |
| `candidates/opengameart/seaside-village.json` | `8e2d0ad683f7262be6006bc9d0ac2380078efaa2b4a07f2a03ead69c389d4329` |

## Pack re-verification (OD-21, 2026-12-13)

Each pack was downloaded again from its official source on 2026-12-13 (UTC). The Kenney packs
came from each asset page's free "Continue without donating" download, and KayKit from the
GitHub repository's `main` archive. None needed payment or an account. Every archive is
byte-identical to the one the ledger recorded, and every shipped file matches it, so nothing was
replaced. `lai/apps/assets/tests/test_pack_licence_evidence.py` pins all of this.

| Pack | Official source | Archive SHA-256 (as recorded and as downloaded) | Page licence row, 2026-12-13 |
|---|---|---|---|
| Kenney Castle Kit 2.0 | https://kenney.nl/assets/castle-kit | `921f3f73927bb23106cae34bc21d5ab4b033a9fc120475e96f714a406e3169df` | "CC0 License"; last update 2.0, March 27, 2024 |
| Kenney Fantasy Town Kit 2.0 | https://kenney.nl/assets/fantasy-town-kit | `1a7530c09f4d2fa2cdee259876f089334f8b1f27fa86a0c4f54ef86cdd8676ef` | "CC0 License"; last update 2.0, August 3, 2025 |
| Kenney Food Kit 2.0 | https://kenney.nl/assets/food-kit | `cdad90853682499b94c9fda2f87678b24bfd8f3264e0ed323f6b6a27fd7c6f6f` | "CC0 License"; last update 2.0, June 26, 2024 |
| Kenney Survival Kit 2.0 | https://kenney.nl/assets/survival-kit | `c3586341b5932c87eb43d75d915434f47daed168b17ed36a03e8ca9977c7443e` | "CC0 License"; last update 2.0, April 3, 2024 |
| KayKit Dungeon Remastered 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 (`main`, commit `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07`) | `8e92aa460f5be4252dff0cf030f92846ab74b875ce4756076ecce75b5d0c9bee` | `LICENSE.txt` in the repository: "Creative Commons Zero, CC0" |

Shipped files, as verified:

| Shipped file | From | SHA-256 |
|---|---|---|
| `react/public/models/kenney-rock-small.glb` | Fantasy Town Kit, `rock-small.glb`, through the importer | `21c80f9d35e005424fad1cda755e519f89c8aba9edf3db18f733ca86e776421e` |
| `react/public/models/kenney-tree-large.glb` | Castle Kit, `tree-large.glb`, through the importer | `745bb933c4b5761fe156c595f407678fa337577b72139330727f5eea22821063` |
| `react/public/models/kenney-tree-small.glb` | Castle Kit, `tree-small.glb`, through the importer | `ab84778fc542c1b3c590c5b3f7b3315dc2b750546c82f74cd90634c0b998ed95` |
| `react/public/models/kaykit-floor-tile-large.glb` | KayKit, `floor_tile_large.gltf.glb`, unchanged | `5b6bbbc683f6729d094732056f157a928435de97ec3cf94c341c7465907fe17b` |
| `react/public/models/kaykit-floor-wood-large-dark.glb` | KayKit, `floor_wood_large_dark.gltf.glb`, unchanged | `be6a700b4d089d79da7d45ce80451cadced9a61763b6b0e49c4023488a75e3f5` |

The poly.pizza models that Kenney and KayKit authored (`tr2-coconut-bell`, `tr2-lily-raft`,
`tr2-pattern-pad`) came from poly.pizza, not from these packs; OD-20 covers them.

## Source page captures (OD-20, 2026-12-13)

OD-20 asked for today's poly.pizza and Freesound pages, with the recorded SHA-256 and the
download date, each asset's exact identity, creator and licence terms, and a quarantine for any
asset whose evidence conflicts. On 2026-12-13 (UTC) each page was fetched and its source file
downloaded again:

- **poly.pizza** (`poly-pizza/<page id>.json`, 14 pages for 17 models): the page's own model
  record, verbatim (title, public and resource ids, upload date, type, licence, creator). The
  file came from `static.poly.pizza/<resource id>.glb`.
- **Freesound** (`freesound/<sound id>.json`, 31 pages for 33 sounds; the three grotto bells share
  one): the page's `og:` tags and its licence link, verbatim, and whether the sound is in a remix
  group. The file came from the page's high-quality preview MP3, the source the packs declare.

Each capture records the page URL, the retrieval time, the page's SHA-256, and the downloaded
file's URL, SHA-256 and size. The raw pages are not kept: they are mostly site markup, and the
licence-bearing parts are what the captures hold.

**Result: no conflict, nothing quarantined.**
- All 17 models: page licence "CC0 1.0"; the creator is the one the pack names; the re-downloaded
  GLB is byte-identical to `known_source_sha256`.
- All 33 sounds: page licence "Creative Commons 0"; the author is the one the pack names; the
  preview MP3 is byte-identical to `source_sha256`; none is in a remix group. The chest sound's
  declared parent (771164 remixes the same author's 760393) is also CC0.
- No page carries an AI-generation note.
- poly.pizza upload dates run from 2021-08-18 to 2024-08-02. Twelve of the models are Quaternius
  uploads, and quaternius.com later moved to its own licence. A CC0 dedication cannot be withdrawn
  from a copy already published under it, and poly.pizza still shows CC0 for each, so this is not
  a conflict. The owner may still want to know about it, since it is the same author as the
  removed characters (licence audit C1).

`lai/apps/assets/tests/test_source_page_captures.py` holds the captures and the pack declarations
together: every declared source has a capture, the licence and creator agree, and the hashes are
equal.

## Acquisition dates in the pack declarations (ASSET-LIC-12, 2026-12-13)

Each declared model and sound records, in its provenance:
- `obtainedOn`: when it was obtained;
- `obtainedOnSource`: how that date is known;
- `licenceEvidenceArchive`: its file here;
- `evidenceArchivedOn`: when that file was taken.

The rules come from the manager's OD-20 ruling, and `lai/apps/assets/acquisition.py` states them.

| Declared assets | `obtainedOn` | Source | Evidence here (archived on) |
|---|---|---|---|
| Palm trees, barrel, wood (8) | 2026-11-14 | `ledger-download` ("The owner downloaded and supplied them on 2026-11-14") | each model's `poly-pizza/` capture (2026-12-13) |
| `campfire` | 2026-11-15 | `ledger-download` ("Supplied by the owner on 2026-11-15"; the zip is dated 2026-11-15) | `kenney-survival-kit/License.txt` (2026-12-12) |
| TR2 first batch (5) | 2026-11-29 | `ledger-download` ("LAI 07 downloaded the GLBs from Poly Pizza on 2026-11-29") | `poly-pizza/` captures (2026-12-13) |
| TR2 second batch (3) | 2026-11-30 | `ledger-check` (approximate: only the licence check is recorded) | `poly-pizza/` captures; `tr2-bouncing-coconut`: `kenney-food-kit/License.txt` (2026-12-13) |
| TR2 third batch (2) | 2026-12-01 | `ledger-check` | `poly-pizza/` captures (2026-12-13) |
| Creek sounds, P0 batch (12) | 2026-11-29 | `ledger-check` | `freesound/` captures (2026-12-13) |
| Creek sounds, second batch (11) | 2026-11-30 | `ledger-check` | `freesound/` captures (2026-12-13) |
| Cove sounds (10) | 2026-12-01 | `ledger-check` | `freesound/` captures (2026-12-13) |

Git history gives no better date: each pack was first committed on or after its check date, and
no commit records a download. The 2026-12-13 re-verification is never an `obtainedOn`.
`lai/apps/assets/tests/test_acquisition_dates.py` holds every record to its capture or licence file.

## Candidate captures, not shipped (owner decision D1, 2026-12-16)

`candidates/` holds page captures for **candidate** music for Treasure Rush's three music cues
(D1). Nothing here is declared in a pack, imported, published or shipped, and no audio file is in
the repository. The candidate sheet is
[`docs/audio/TREASURE_RUSH_MUSIC_CANDIDATES.md`](../../audio/TREASURE_RUSH_MUSIC_CANDIDATES.md).

- `candidates/freesound/<sound id>.json`: the OD-20 Freesound format (og tags, licence link,
  remix-group flag), plus the page's duration and description, verbatim.
- `candidates/opengameart/<slug>.json`: the page's Author, License(s), File(s) and attribution
  fields, and its description, verbatim.

Each records the page URL, retrieval time and page SHA-256, and the downloaded file's URL,
retrieval time, SHA-256 and size (for a zip, also the chosen track's). The files were downloaded
to a scratch folder only to hash them. These captures are kept apart from `freesound/` because
`test_source_page_captures.py` requires every capture there to belong to a declared sound. If the
owner approves a candidate, the integration PR moves its capture next to its declaration.

## What is not archived yet (needs the owner)

Nothing for the packs, poly.pizza or Freesound: OD-20 and OD-21 covered them. The 10 Quaternius
nature-pack models are not here, because OD-18 replaced them, so no evidence is archived for them.
