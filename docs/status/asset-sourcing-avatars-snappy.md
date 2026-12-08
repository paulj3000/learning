## Asset sourcing research: feather, six player avatars and Snappy (D-AST-1, 2026-12-07)

- **Status:** Research only. Nothing was bought, downloaded, commissioned, or signed up for.
  Prepared by LAI-17 from public pages checked on 2026-12-07. It is not owner-approved; see
  D-AST-5 in [the decision register](LAI17_OWNER_DECISION_REGISTER.md).
- **Last reviewed:** 2026-12-07
- **Why LAI-17 did this:** the orchestrator workers have no web access (ASSET-LIC-01 could not
  reach Poly Pizza), so card ASSET-SRC-01 was held in Backlog and the research was done here.
- **Before any use:** every licence below must be re-checked on the page and archived in the
  ledger (`docs/ASSET_LICENCES.md`, rule D20). Anything marked unverified needs a fresh check.


Date checked: **2026-12-07**. Research only. Nothing was bought or downloaded, no accounts were created, and no files were commissioned. Every URL below was fetched on that date, from the listing page or (for Sketchfab) the public Sketchfab Data API record for the same model.

## Repository context

- **Feather (row 24, D11).** This replaces the held CC-BY-4.0 `feather`. Only CC0 is acceptable. Budget: $0.
- **Avatars (row 21, D8).** The six identities are **ROBOT, DRAGON, FOX, OTTER, OWL and MERMAID** (`docs/PLAYER_AVATAR_ASSETS.md`, ADR-057). They are not generic humanoid children. Target height is 1.2 to 1.5 m, with ground pivot and +Z facing. Required clips are **Idle, Walk and Jump**; Run is optional. A missing clip is a warning, not an error.
  - D8's recommendation is A: source CC0 candidates for approval. Any purchase needs owner approval.
  - The shared controller's full vocabulary is idle, walk, run, jump and land. Land and Talk/Wave are not required for player avatars.
- **Snappy (row 22, D7).** Rigged, about 3 m long. Clips: Idle (sleep), ReactHappy (tail splash), Activate (roll over into a bridge) and Celebrate.
  - The current plan is D7 option C (keep the stand-in at launch), then a commission.
  - The manifest says "every CC0 crocodile found is CC-BY". **This research found two CC0 crocodiles on OpenGameArt** (see section 3), but neither fits the friendly style.
- **Quaternius licence (D20).** I fetched https://quaternius.com/license.html on 2026-12-07. It now shows the **"Quaternius Asset License (QAL) v1.0, Last updated: 8/28/2026"**, which is not CC0.
  - QAL forbids redistributing the assets as assets, and section 7 says it is not retroactive.
  - Under D20 option A, a Quaternius file is acceptable only with proof that it was CC0 when taken. Each Quaternius pick below cites a poly.pizza or OpenGameArt page that still shows CC0. That page must be archived into the ledger before upload.
- **Sources already in use** (`docs/ASSET_LICENCES.md`): Kenney, Quaternius, KayKit and poly.pizza, plus Mixamo, itch.io and Sketchfab (one mention each).

---

## 1. Parrot Feather (CC0 only)

| # | Name | Page URL | Author | Price | Licence (as stated) | Commercial | Raw redistribution | Attribution | Formats | Rigged / anims | Polys | Compatibility notes | Red flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F1 | Robin Hood Hat (the hat has a separate feather mesh) | https://opengameart.org/content/robin-hood-hat | DefecateRainbows | free | "License(s): CC0". The page also says "It's completely free to use, you don't have to credit me, you can use it commercially" | Yes | Not restricted (CC0) | Not required | .blend only (`robinHoodHat.blend`, `robinHoodHatLowPoly.blend`) | No / none (static prop) | Not stated; tagged "low poly" | Separate the feather mesh from the hat in Blender, recolour it parrot red/green/blue, then export GLB. Low-poly variant fits the style | None. Single author, explicit CC0 |
| F2 | Feather Pen | https://opengameart.org/content/feather-pen | AnyRPG | free | "License(s): CC0" | Yes | Not restricted (CC0) | Not required | .blend only (`featherpenexport.blend`) | No / none | "Verts: 76 Tris: 148" | A quill: remove the nib or shaft, recolour, export GLB. Very low poly, a good fit for a pickup | Derivative work: "The feather shape is from https://opengameart.org/content/robin-hood-hat", which is CC0 (F1), so the chain is clean |

**Checked and excluded (not CC0):**

| Model | URL | Stated licence |
|---|---|---|
| Feather, by Christopher F | https://poly.pizza/m/5KcQoNwH2IG | Creative Commons Attribution (CC BY 3.0) |
| InktobVR Day12 Feather, by Kamylle B. Grenier | https://poly.pizza/m/6iFxB9mwTJL | Creative Commons Attribution (CC BY 3.0) |
| Feather, by Poly by Google | https://poly.pizza/m/5V3M_9IlkC_ | Creative Commons Attribution (CC BY 3.0) |
| Feather, by sirkitree | https://poly.pizza/m/3OrFBjp8Ae9 | Creative Commons Attribution (CC BY 3.0) |
| Quill and parchment, by Bruno Oliveira | https://poly.pizza/m/9RjoPxajS8Z | Creative Commons Attribution (CC BY 3.0) |

- Ink pen, by scaranto (https://poly.pizza/m/mvIEvKJnmZ), is CC0 but is a pen, not a feather.
- I searched Sketchfab's CC0 filter for "feather", "quill", "plume" and "stylized feather" (downloadable only). No stylized feather came up, only museum photoscans.
- Meshy (https://www.meshy.ai/tags/feather) claims CC0, but its models are **AI-generated** and the rights are unclear. **Excluded.**
- CGTrader feathers use "Royalty Free" licences, not CC0. **Excluded.**

**Recommendation: F1 (Robin Hood Hat feather mesh), with F2 as the backup.** Cost: **$0**.

- Both are .blend sources with no GLB, so either needs a short Blender pass: isolate the feather, recolour it, set the pivot and export GLB.
- An in-house feather built from primitives, in the style of `scripts/generate-world-assets.ts`, is an equally valid $0 option with no licence question at all.

---

## 2. Player avatars (Fox, Owl, Otter, Dragon, Robot, Mermaid)

Note: the brief asked for "humanoid" characters, but the repo's avatar catalogue is six animal and fantasy identities. I covered both. Table A covers the actual six identities; Table B covers CC0 humanoid packs in case the owner wants human children instead.

### 2A. Candidates per identity

| # | Name | Page URL | Author | Price | Licence (as stated) | Commercial | Raw redistribution | Attribution | Formats | Rigged | Animations | Polys | Compatibility | Red flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | Animated Robot (ROBOT) | https://poly.pizza/m/QCm7qe9uNJ and https://opengameart.org/content/animated-lowpoly-robot | Quaternius | free | poly.pizza: "Public Domain (CC0)". OGA: "License(s): CC0" | Yes | Not restricted (CC0 copy) | Not required | poly.pizza: FBX/GLTF. OGA zip: format not listed | Yes (animated) | OGA: "14 Animations! (idle, jump, dance, punch, run, death, sitting, standing, thumbs up, wave, yes and no)" | Not stated | Has Idle, Jump and Run. **Walk is not in the listed clips** (unverified; Run can map to Walk). Already referenced in the manifest | D20: archive the poly.pizza CC0 page as proof |
| A2 | Mini Characters (ROBOT, or a humanoid set) | https://kenney.nl/assets/mini-characters and https://opengameart.org/content/mini-character-1 | Kenney | free | "CC0 License". OGA: "License(s): CC0" | Yes | Not restricted | "Credit ... this is not mandatory" | OGA page does not list formats (Kenney packs normally ship FBX/GLB; unverified) | Yes | "20 characters, each includes 32 animations including animations for wheelchair use". Clip names not listed on any fetched page | Not stated | The preview image shows one robot and one alien among the humans. Blocky "mini" proportions | None |
| A3 | Dragon (DRAGON) | https://poly.pizza/m/VBvzjFIYws | Quaternius | free | "Public Domain (CC0)" | Yes | Not restricted (CC0 copy) | Not required | FBX, GLTF | Tagged "Animated" | Not listed | Not stated | Quadruped or flyer. Clip names need checking | D20 proof needed. Clips unverified |
| A4 | Dragon (DRAGON, second option) | https://poly.pizza/m/3rUm1cN3yp | Quaternius | free | "Public Domain (CC0)" | Yes | Not restricted | Not required | FBX/GLTF | Tagged "Animated" | Not listed | Not stated | As A3 | As A3 |
| A5 | Fox (FOX) | https://poly.pizza/m/Bc97C66HKi | Quaternius | free | "Public Domain (CC0)" | Yes | Not restricted | Not required | FBX, GLTF | Tagged "Animated" | Not listed | Not stated | Realistic-ish quadruped. The manifest already flags the quadruped FOX ("LAI 04") | D20 proof needed |
| A6 | Cube Pets (FOX; possibly DRAGON) | https://kenney.nl/assets/cube-pets and https://opengameart.org/content/cube-pets | Kenney | free | "CC0 License". OGA: "License(s): CC0" | Yes | Not restricted | Not mandatory | OGA: "Separate FBX, OBJ, and GTLF models" | Yes ("with animations") | Clip names not listed | "Optimized, low poly" | Preview shows a fox, a parrot and a green spiky creature. No owl or otter seen. Cube bodies look very toy-like | None |
| A7 | Fox – Quirky Series | https://www.omabuarts.com/product/fox-quirky-series/ (also on Sketchfab: https://sketchfab.com/3d-models/f4e369dbffc3435aa45b38d20c9cca5e) | Omabuarts Studio | **$5.00** (sale; list price $6.00) | Omabuarts "Asset License" (https://www.omabuarts.com/license/). Sketchfab listing: "Standard" | Yes | **Restricted** (see red flags) | Not required (none stated) | Not stated on the product page | Yes, "Rigged/Skeleton" | "Idle + 2 variations, Walk, Run, Jump, Swim/Fly, Roll, Bounce, Spin, Munch/Peck, Clicked, Fear, Death" | "4 Levels of Detail [min 40 up to 9,000 tris]"; Sketchfab faces 1,736 | Covers Idle, Walk, Run and Jump. No Land. Stylized cute quadruped with a matching family style | **Licence: "the End Product must not make able its users to obtain the Assets" / "You must not permit an end user to extract an Asset".** A WebGL game serves the GLB to the browser, so this needs owner or vendor confirmation |
| A8 | Owl – Quirky Series | https://www.omabuarts.com/product/owl-quirky-series/ | Omabuarts Studio | **$5.00** (sale; list $6.00) | As A7 | Yes | Restricted | Not required | Not stated | Yes | Same clip list as A7 | Same; Sketchfab faces 2,202 | As A7 | As A7 |
| A9 | Otter – Quirky Series | https://www.omabuarts.com/product/otter-quirky-series/ | Omabuarts Studio | **$5.00** (sale; list $6.00) | As A7 | Yes | Restricted | Not required | Not stated | Yes | Same clip list as A7 | Same; Sketchfab faces 2,020 | As A7 | As A7 |
| A10 | Dragon – Quirky Series | https://www.omabuarts.com/product/quirky-series-dragon/ | Omabuarts Studio | **$5.00** (sale; list $6.00) | As A7 | Yes | Restricted | Not required | Not stated | Yes | Same clip list as A7 | Same; Sketchfab faces 3,052 | As A7 | As A7 |
| — | MERMAID | none found | — | — | — | — | — | — | — | — | — | — | — | — |

On MERMAID:

- Searches found no CC0 or ≤$5 stylized, rigged mermaid.
- Sketchfab CC0 results are museum scans.
- The best non-CC0 result, "mermaid (lowpole)" by hospis, is CC Attribution and is **excluded**.
- "MermaidGameReady" by dremorn is Standard licence at about 43k faces. That is not low-poly, and its price was not checked.

### 2B. CC0 humanoid packs (only if the owner prefers human avatars)

| # | Name | URL | Author | Price | Licence | Characters | Animations | Notes |
|---|---|---|---|---|---|---|---|---|
| H1 | Mini Characters | https://kenney.nl/assets/mini-characters | Kenney | free | CC0 | 20 | 32 each, including wheelchair animations | Clip names not verified. Inclusive. Matches the Kenney kits already in use |
| H2 | Animated Characters Pack (Ultimate Animated Character Pack) | https://opengameart.org/content/animated-characters-pack | quaternius | free | "License(s): CC0" (OGA, 2021) | "50+" | "many animations" (not listed) | Adult proportions (elf, zombie, ninja, cowboy, goblin): a weaker fit for ages 3 to 8. D20 proof needed |
| H3 | KayKit Character Animations (rig library for KayKit characters) | https://opengameart.org/content/kaykit-character-animations | Kay Lousberg | free | "License(s): CC0" | 0 (animations only) | Idle, Walk, Run, Hop, Jump, Wave, Cheer, Interact, Dance and others | Useful for retargeting. I could not verify the KayKit Adventurers pack (itch.io returned 522) |

**Recommendation for avatars**

- **ROBOT:** A1 (Quaternius Animated Robot, CC0 on poly.pizza and OGA). It is free and already named in the manifest. Confirm whether a Walk clip exists, or map Run to Walk.
- **FOX, OWL, OTTER, DRAGON:**
  - No CC0 source gives a consistent, child-friendly set: the Quaternius animals are realistic quadrupeds, and Kenney Cube Pets has no owl or otter.
  - The best match is **Omabuarts Quirky Series, at $5.00 each now** (sale from $6.00). All four come from one artist in one style, rigged, with Idle, Walk, Run and Jump.
  - **These need owner review before purchase.** The vendor licence forbids letting end users "obtain" or "extract" the asset, which is hard to guarantee for GLBs served to a browser.
  - The sale price may end. At list price ($6.00) all four fall into "above $5, needs owner review" anyway.
  - The $0 fallback is A5 (Quaternius Fox) and A3 (Quaternius Dragon), but there is no CC0 OWL or OTTER.
- **MERMAID:** nothing found. A commission (D8 option B) or the placeholder (D8 option C) stays necessary.

**Estimated cost:**

| Plan | Cost |
|---|---|
| CC0 only (ROBOT, plus Quaternius FOX and DRAGON) | $0 |
| With Omabuarts FOX, OWL, OTTER and DRAGON | 4 × $5.00 = **$20.00** at the current sale price, or 4 × $6.00 = **$24.00** at list (all need owner review) |
| MERMAID | commission, not priced |

---

## 3. Snappy (friendly crocodile)

| # | Name | Page URL | Author | Price | Licence (as stated) | Commercial | Raw redistribution | Attribution | Formats | Rigged | Animations | Polys | Compatibility | Red flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S1 | Crocodile | https://opengameart.org/node/98861 | br-n518 | free | "License(s): CC0" | Yes | Not restricted | Not required | `crocodile.7z` (format inside not stated) plus XCF textures | Yes | "idle-loop walk-loop attack death" | "918 triangles" | Needs a GLB conversion and new clips (ReactHappy, Activate/roll, Celebrate) | **Style misfit:** realistic, with an open, toothy mouth (from the preview image). Not "friendly" for ages 3 to 8 without a remodel |
| S2 | Crocodile | https://opengameart.org/content/crocodile | Micket | free | "License(s): CC0" | Yes | Not restricted | Not required | `croc2.zip` (format not stated) | No ("Lowpoly crocodile model. Unwrapped.") | None | Not stated (low poly) | Needs rigging and every animation | Style misfit: realistic, snapping jaw |
| S3 | Crocodile – Quirky Series | https://www.omabuarts.com/product/crocodile-quirky-series/ (Sketchfab: https://sketchfab.com/3d-models/dab8a5fab54f47468db8ae85347acba8) | Omabuarts Studio | **$5.00** (sale; list $6.00). Sketchfab API price field: 600 (assumed $6.00, not confirmed on the page) | Omabuarts "Asset License". Sketchfab: "Standard" | Yes | **Restricted** (no extraction by end users) | Not required | Not stated | Yes | Omabuarts: "Idle + 2 variations, Walk, Run, Jump, Swim/Fly, Roll, Bounce, Spin, Munch/Peck, Clicked, Fear, Death". Sketchfab lists 19 clips plus 29 facial shapekeys (blink, happy, excited and others) | "min 40 up to 9,000 tris"; Sketchfab faces 2,056 | Cute and toon, matching the avatar family. Roll ≈ Activate, Bounce or Spin ≈ Celebrate, Idle ≈ sleep, Swim/splash ≈ ReactHappy, the happy shapekey for faces. Scale to about 3 m | Same licence and WebGL extraction concern as A7. Generic cute croc, no IP resemblance seen |
| S4 | Jungle Animal: Cartoon Crocodile | https://sketchfab.com/3d-models/3276eba3706c4df3b9e2ba1e93a1b79a | JoseDiaz | Sketchfab API price field 1000 (assumed $10.00, unverified) | "Standard" | Yes ("commercially or not") | Restricted (no stand-alone redistribution) | Not required | Not checked | Yes | "10 animatons unique to its personality ... IN PLACE, with no root motion" (12 in the viewer) | 6,086 faces | **Bipedal** cartoon croc, which fits Snappy less well as a bridge. Over $5: **needs owner review** | Page price not confirmed |
| S5 | Character329 Rigged Crocodile / Rigged Crocodile Character | https://sketchfab.com/3d-models/70879f3c00144075a02df24e4b4e2bfa ; https://sketchfab.com/3d-models/104895963b144ac1b3253043ee460aeb | BaluCG ; bariacg | API price 2400 each (assumed $24.00) | "Standard" | Yes | Restricted | Not required | 3ds Max, FBX, OBJ | Yes (CAT rig) | "No Animation" | 2,764 / 2,344 polys | Over $5 and needs every animation: **needs owner review**, low value | — |

**Excluded:**

| Model | URL | Reason |
|---|---|---|
| Crocodile, by jeremy | https://poly.pizza/m/fnUp2MrGjmr | CC BY 3.0 |
| Alligator, by Google Data Arts Team | https://poly.pizza/m/152velOiyX | CC BY 3.0 |
| Crocky (fanart of Castle Crashers) | https://sketchfab.com/3d-models/f8cfe5430a8a4431aacf32f49b20220d | CC-BY, and **existing-IP fan art** |
| Alligator – Toon Animated, by ToonWorks | https://sketchfab.com/3d-models/fca41ab319c44f4db3453583ede95de3 | CC BY-NC (no commercial use) |
| Low poly animated Cartoon Alligator, by BlueColossus | https://sketchfab.com/3d-models/8d067b5049c349c5af727b00e8f9dda6 | CC-BY |
| Several Sketchfab listings | — | No licence shown |

**Recommendation for Snappy: S3 (Omabuarts Crocodile – Quirky Series), $5.00 at the current sale ($6.00 list).** It is friendly, rigged and uses the same rig family as the recommended avatars.

- It needs owner review for the end-user-extraction clause.
- Snappy's bespoke "roll over into a bridge" still needs an authored or adapted clip; Roll is the closest.
- The CC0 options (S1, S2) are free but realistic and toothy, so they would need remodelling.
- D7's current plan (stand-in for launch, commission later) remains valid if the owner rejects S3.

---

## Total estimated cost

| Item | Recommended | Cost |
|---|---|---|
| Feather | F1 (CC0) | $0 |
| ROBOT avatar | A1 Quaternius Animated Robot (CC0) | $0 |
| FOX, OWL, OTTER, DRAGON | Omabuarts Quirky Series ×4 | $20.00 at sale ($24.00 list), **needs owner review** |
| MERMAID | none found | commission (unpriced) |
| Snappy | S3 Omabuarts Crocodile | $5.00 at sale ($6.00 list), **needs owner review** |
| **Total** | | **$25.00 at today's sale price, $30.00 at list**, plus a mermaid commission. CC0-only path: $0 (no owl, otter, mermaid or friendly croc) |

## Blocker for every paid pick

All the paid options are web-delivered GLBs under a licence that forbids end users from obtaining or extracting the asset:

- Omabuarts: "the End Product must not make able its users to obtain the Assets".
- Sketchfab/Fab Standard: material must not be made available "in a manner intended to allow or invite a third party to ... extract".

A browser game cannot fully prevent extraction. The owner should decide, or get written confirmation from the vendor, before any purchase. CC0 has no such issue.

## Unverified / could not check

- **itch.io returned HTTP 522** (Cloudflare) for kag3d, 3dgamesoft, Kenney and KayKit pages. So these are not verified:
  - kag3d "Crocodile 3d animated model" ($5+ per search snippet; licence unknown)
  - 3dgamesoft "Crocodile (RIGGED)"
  - KayKit Adventurers
- **CGTrader pages returned an empty, challenged response** (HTTP 202, 0 bytes). Prices and licences for "Chompy the Cheerful Crocodile", "cartoon crocodile character" and "stylized cartoon alligator" are not verified.
- **sketchfab.com HTML pages and https://sketchfab.com/licenses came back empty** (JavaScript-rendered).
  - Sketchfab licence labels and requirement text come from the public Data API (`api.sketchfab.com/v3/models/<uid>` and `/v3/licenses`).
  - API price values (600, 1000, 2400) are assumed to be US cents; the currency is not stated.
  - The Sketchfab store has migrated to Fab, so the actual purchase channel and price may differ.
  - For Omabuarts, the vendor's own site gives the price ($5.00 sale, $6.00 list).
- **Omabuarts file formats** are not stated on the product pages. Check GLB/FBX availability before buying. The URP page suggests a Unity-first package.
- **Kenney Mini Characters and Cube Pets clip names** are not on any fetched page. The pages say "animated" and "32 animations", but don't name the clips.
- **Quaternius poly.pizza clip names** (Fox, Dragon) are not listed. Only the "Animated" tag shows. The Robot clip list comes from OGA and does not include Walk.
- **Quaternius D20 proof:** the poly.pizza and OGA pages still show CC0. Archived copies have not been made; that is an owner or ledger step.
- **Feather .blend contents** (whether F1's feather is a separable object) are not inspected, because downloading was out of scope.
