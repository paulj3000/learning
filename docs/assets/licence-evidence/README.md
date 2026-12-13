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
| `kenney-survival-kit/` | Asset Library model `campfire` (`kenney-survival-campfire` in `model_packs.py`) | `License.txt` from the owner-supplied `kenney_survival-kit.zip` (Survival Kit 2.0, created 03-04-2024): CC0 | The pinned digest in `model_packs.py`, `42950786…e213`, was reproduced from this zip's `Models/GLB format/campfire-pit.glb` and its `colormap.png`, the importer's digest rule |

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
| `kenney-survival-kit/License.txt` | `62c8356876481204fa4d40dc59183dfed777adf987d7f2a1390fffe8a699f3ff` |

## What is not archived yet (needs the owner)

These are tier B in the #407 audit (`LICENCE-AUDIT-2026-12-12.md`, section 5). Their records
are complete and the licence is permitted, but no licence copy could be reached from this
machine:

- **Kenney bundled models (3) and KayKit slabs (2):** the source zips and their `License.txt`
  are not on this machine. The owner supplies the zips, or the `License.txt` from each.
- **Kenney Food Kit 2.0 (`tr2-bouncing-coconut`):** the zip is not on this machine.
- **poly.pizza models (Kenney: `tr2-coconut-bell`, `tr2-lily-raft`; TR2 slice: `tr2-doubloon`, `tr2-stepping-stone`, `tr2-spring-lily`,
  `tr2-checkpoint-flag`, `tr2-ravine-rock`, `tr2-pattern-pad`, `tr2-nest-gem`; and the 4 palms,
  `prop-wooden-barrel`, `nature-wood-log`, `nature-wood-log-moss`, `prop-wood-pile`):** a
  poly.pizza download carries no licence file. The ones in the owner's downloads folder match
  the pinned hashes and are dated 2026-11-14, which agrees with the ledger's retrieval date. The
  evidence is each model's poly.pizza page as it stood when taken. A copy saved today shows
  only today's label, so the owner decides whether a dated page capture is acceptable.
- **Freesound audio (33 files):** the evidence is each sound's Freesound page and its licence
  as published. Not reachable here as obtained.

The 10 Quaternius nature-pack models are not tier B. OD-18 replaces them, so no evidence is
archived for them.
