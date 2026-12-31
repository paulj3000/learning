# CAE avatar sourcing brief (FOX, OWL, OTTER, DRAGON, ROBOT, MERMAID)

Owner LAI-09. Status: draft for the owner's decision, docs only, written 2026-12-31. It purchases,
commissions and downloads nothing. It is not a licence, not an asset sign-off and not owner
acceptance. Owner priority (from the manager): original commissioned assets, or verified CC0.
Related: `AVATAR-PROVENANCE-REGISTER.md` (where each avatar's provenance lives), Trello card #132
(Finn art sourcing), ADR-098 (Ada and Bo are reference humanoids only).

## 1. Recommendation (read this first)

1. **Commission all six as originals.** The licence research below found no verified CC0 pack that
   contains even one of the six creatures with a licence the project can archive as CC0 evidence.
2. Keep CC0 packs as a fallback for ROBOT only, and only after the publisher conflict in section 4 is
   resolved in writing.
3. Commission the six as one batch from one artist on one shared rig, so the rig and animation
   contracts are met once and every avatar reuses the shared clip library.
4. The owner approves the budget (section 6) before anything is requested. The manager takes it to
   the owner. Nothing is bought, commissioned or downloaded until then.

## 2. CAE asset specification (what every avatar must be)

All of it is checked by code that already exists; the right-hand column names the check.

| Requirement | Value | Checked by |
|---|---|---|
| Rig | `LAI-Humanoid-v1`: the 17 D21 joints, with the joint names in the rig spec (an artist may use other names if a joint map is delivered). Non-humanoid bodies (a dragon with wings, a mermaid tail) are allowed only as a declared rig version that the owner approves first | `assets.rig_validation`, `characters.rigs` |
| Why a humanoid rig | The six are anthropomorphic characters that wave, point, celebrate and wear hats; one rig lets them share the clip library and the parts system (ADR-097) | `docs/cae/HUMANOID-RIG-ANIMATION-COMPATIBILITY.md` |
| Sockets | `head back hand_left hand_right feet` | rig spec |
| Height | 1.2 to 1.5 m in the file's units | `PLAYER_AVATAR_ASSETS.md` |
| Clips required | `Idle` (required). Strongly wanted: `Walk`, `Run`, `Jump`, `Fall`, `Land`, `Celebrate`, and one of `Point`, `Wave` or `Activate` for the interact state (the player states and their default clip names). Optional: the other CAE states | `characters/vocabulary.py` (18 states), `avatars/vocabulary.py` |
| Clip rules | Skeleton only, no root motion, every channel targets a joint of the rig, loops where the CAE table says loop | `rig_validation` |
| Skinning | At most 60 joints, 4 weights per vertex, normalised weights | `rig_validation` |
| Budget per character (provisional, N5) | At most 30,000 triangles and 12 draw calls; at most 8 MB decoded textures, texture side 2048 px or less. Ask for well under: 8,000 triangles and 4 materials is plenty for a stylised child character | `CAE-CONTRACTS.md` N5 |
| Materials | Named materials. Swappable roles (`body accent skin hair eyes cloth`) are separate materials so the parts system can recolour them | `CAE-CONTRACTS.md` |
| Format | glTF 2.0 binary (`.glb`), Y-up, metres, one file per avatar, no external references. The source `.blend` delivered too | `assets` upload |
| Content | Child-appropriate, no weapons, no text on the model, no logos or trademarked likeness, no real person | `docs/AI_AND_CHILD_SAFETY.md` |
| Facial and body style | One visual family across all six so they look like one cast | art direction |

### Provenance fields to deliver with each avatar (existing fields only)

Stored on `ContentAsset.source["provenance"]` and the `AssetVersion` (see the register): `author`,
`creationRecord` (for an original: who made it, when, with which tools, from what references),
`licenceId` (`original` for a commission), `obtainedOn`, `licenceEvidenceArchive` (the signed
assignment or licence, archived), the file `sha256`, and no third-party content. The owner confirms
the licence in Django Admin; an agent never does.

## 3. Commission brief (what to send an artist)

- **Deliverable:** six game-ready characters, one `.glb` each plus the `.blend`, on the one
  `LAI-Humanoid-v1` rig, with the clips in section 2 and one shared clip set where the rig allows it.
- **Creatures:** fox, owl, otter, dragon (friendly, wingless or small decorative wings that do not
  need their own bones), robot (friendly, round), mermaid (legs for walking, or a declared tail rig
  if the owner approves it; the walk and jump states must still read).
- **Audience and tone:** children aged 3 to 8, calm and warm, rounded shapes, no menace, no sharp
  teeth or claws, readable at small tablet sizes.
- **Customisation:** the avatars get outfit parts (hats, tops, backpacks) later. Keep the head and
  back clear for the `head` and `back` sockets. Colour roles as in section 2.
- **Rights:** a full assignment of copyright or an exclusive, perpetual, worldwide, irrevocable
  licence including modification and commercial use; a written statement that the work is original
  and used no third-party models, textures or AI-generated source; no obligation to credit.
- **Acceptance (all must pass before payment of the final instalment):** the rig check and the
  asset library upload checks pass with no errors, the clip rules hold, the budget is met, and a
  review on a tablet shows no skinning faults. Milestones: one sample character first, then the
  other five.
- **Process:** the first character is a paid test. It must pass the checks before the other five are
  authorised.

## 4. CC0 candidates and licence evidence (read-only research, 2026-12-31)

Only publisher pages were read; no asset file was downloaded. Each row needs archived evidence
before it could count (the register's rule). Nothing below is confirmed by the owner.

| Source | What was read | Licence as written | Verdict |
|---|---|---|---|
| KayKit "Character Pack: Adventurers" (Kay Lousberg, itch.io) | The pack page | "Creative Commons Zero v1.0 Universal" and "(CC0 Licensed)"; also asks users not to resell unmodified copies, which is a request and not a licence term | Verified CC0, rigged and animated, glTF and FBX. **Contains none of the six** (knight, mage, ranger, barbarian, rogue; engineer and druid in an extra tier). Useful only as a style or rig reference |
| Quaternius "Animated Robot Pack" (2018) | The pack page and the publisher's licence page | The pack page says "CC0". The publisher's licence page now states the "Quaternius Asset License (QAL) v1.0", a custom licence that is not CC0, which bans reselling the assets as a standalone asset or pack | **Unverified: the two statements conflict.** One robot model, animated. Needs written clarification from the publisher of which terms apply to this 2018 download |
| Quaternius "Ultimate Animated Animal Pack" (2021) | The pack page and the licence page | Same conflict as above | Unverified; the species list was not confirmed on the page (fox, owl, otter not confirmed) |
| Kenney (kenney.nl) | The page returned HTTP 403, a permanent refusal; I did not retry | Not read | Unverified |
| Poly Pizza | The terms of service | Each model carries its uploader's Creative Commons licence; the terms forbid scraping for AI training | Only CC0-labelled models would count, and each must be checked and archived by hand. Never CC-BY here. No model page was read |

Result: **no verified CC0 source covers FOX, OWL, OTTER, DRAGON, ROBOT or MERMAID.** Quaternius
packs might cover several, but their licence is unresolved, and a custom licence is not on the
project's allowed list (`CC0-1.0`, `OFL-1.1`, `proprietary` with evidence, `original`) unless the
owner decides otherwise.

Next steps if the owner wants a CC0 path anyway (all read-only until approved): ask Quaternius in
writing which terms apply to each named pack and archive the reply; read the Quaternius creature
pages and KayKit's other character packs; check Kenney from a browser; hand-check individual Poly
Pizza models. Even then the models need retargeting to `LAI-Humanoid-v1` and a rig check, which a
quadruped fox or otter would not pass.

## 5. Finn and drop-in integration (preparation, nothing delivered)

A delivered model drops in with no engine change if it passes the existing checks:

1. Upload as an Asset Library version with the provenance record and archived evidence.
2. Create or reuse a rig version (`characters.rigs`); the rig check records its report and hash.
3. Create an `AppearanceDefinition` that points at the asset, then a `PlayerAvatar` link for the
   avatar key. Publication goes through `characters/publishing.py` only (Option A).
4. The owner confirms the licence in Django Admin. Until then the version is not served to children.
5. Ada and Bo stay as regression assets (ADR-098) and are never shipped with a hosted build.

Not claimed: Finn acceptance, any avatar model, any licence confirmation.

## 6. Cost estimate for the owner to approve (a planning range, not a quote)

I have no quotes and no verified price list. The figures below are assumptions for budgeting and
must be replaced by real quotes before any commitment. A stylised, rigged and animated child-friendly
character at game quality is commonly a few hundred to a couple of thousand US dollars per character
from an independent artist; a studio costs more.

| Item | Low | Likely | High | Assumption |
|---|---|---|---|---|
| First paid test character | 400 | 800 | 1,500 | One character with the full clip set |
| Remaining five characters | 1,500 | 3,500 | 6,500 | Reuse of the rig and clips lowers each after the first |
| Revisions and tablet fixes | 200 | 500 | 1,000 | Two review rounds |
| Rights assignment and archiving | 0 | 200 | 500 | Contract review, if any |
| **Total (USD)** | **2,100** | **5,000** | **9,500** | |

Decisions the owner is asked to make (all are the owner's; none is made here):
1. Approve a commission budget ceiling, or direct a CC0 path instead (recommendation: commission).
2. Approve non-humanoid rig versions for DRAGON and MERMAID, or require the humanoid rig for all six
   (recommendation: humanoid for all six at first; it keeps the clip library and parts shared).
3. Choose the artist or approve a call for quotes (an agent will not contact anyone).
