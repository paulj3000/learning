# Asset decision package for the owner (LAI 07, updated 2026-12-05)

Status: **waiting for the owner, except where answered** (see "Owner answers": D15, D20 and D21 on 2026-12-12). This is the one consolidated package that the Wave 2 brief
(2026-12-04) asks for: D1 to D21 from 2026-12-04, plus D22 and D23, which were found by the audio
readiness report. It can be answered in one reply, for example "D1 A, D2 yes, D3 yes, …".
Nothing listed here has been bought, imported to shared storage, published to children or
deployed. Baseline `main` `ef353c78`.

Evidence:
- audio state per cue: `docs/audio/AUDIO_READINESS_REPORT.md` (PR #255);
- sourcing candidates: `docs/audio/ASSET_SOURCING_SHEETS.md` (PR #243);
- gaps and licence risks: `docs/ASSET_REALM_GAPS_AUDIT.md` (PR #246);
- infrastructure requirements: `docs/ASSET_ENGINE_AUDIT.md` section 9 (PR #226).

## How to read this package

**Answer first: the eleven decisions, in eight steps, that block the 2027-01-15 release or an
adventure's acceptance.**

| Order | Decision | Why it comes first |
|---|---|---|
| 1 | **D10** shared publication | Without it, every adventure is silent and shows no new asset outside local development |
| 2 | **D1** Treasure Rush music | The last 3 of Treasure Rush's 16 required cues; also the Creek's music |
| 3 | **D20** Quaternius licence evidence | Every Quaternius pick (D5, D6, D8, D21) depends on it |
| 4 | **D21** retarget NPC animations | 15 Firepeak and North Pole NPCs and Orion need Talk; LAI 03 needs the answer |
| 5 | **D22, D23** Firepeak and North Pole audio sourcing | Neither realm has a single audio file or any sourcing approval |
| 6 | **D3, D4** castle audio and music | SC-R06, and SC-R12 playthrough step P-13 |
| 7 | **D5, D6** Orion and Ember | SC-R05-F (castle) |
| 8 | **D12** `npc-pip-pirate` | A binary of unknown licence is committed in the repository |

The other twelve can wait without blocking 2027-01-15.

### Classification

Legend:
- **Prod**: blocks the production release.
- **Accept**: blocks an adventure's acceptance.
- **Defer**: can be deferred past 2027-01-15.
- **Buy**: needs purchase or commission authorization.
- **Look**: needs the owner's visual approval.
- **Listen**: needs the owner's listening approval.
- **Licence**: needs licensing clarification.

| # | Short name | Prod | Accept | Defer | Buy | Look | Listen | Licence |
|---|---|---|---|---|---|---|---|---|
| D1 | Treasure Rush music | ● | ● (Treasure Rush, Creek) | | Only option B | | ● | |
| D2 | Six optional Treasure Rush effects | | | ● | | | ● | |
| D3 | Castle effects and beds | | ● (SC-R06, SC-R12) | | | | ● | |
| D4 | Castle music | | ● (SC-R06) | | Only option B | | ● | |
| D5 | Professor Orion model | | ● (SC-R05-F) | | Option B, $3.99 | ● | | Through D20 |
| D6 | Ember dragon | | ● (SC-R05-F) | | Option B | ● | | Through D20 |
| D7 | Snappy | | Only if the stand-in is refused | ● (option C) | Option A | ● | | |
| D8 | Player avatars | | ● (LAI-JMP-01c) | Option C | Option B | ● | | Through D20 |
| D9 | Texture art direction | | PR #211, LAI-ENV-07 | ● | | ● | | |
| D10 | Shared publication | ● | ● (all) | | AWS cost | | | |
| D11 | `feather` (CC-BY) | | Feather reward | | | ● (replacement) | | ● |
| D12 | `npc-pip-pirate` | ● (repository risk) | | | | | | ● |
| D13 | Licence gate scope (R14) | | | ● | | | | ● |
| D14 | AWS for A7 and LAMBDA-011 | | | ● | AWS cost | | | |
| D15 | Asset budgets | | | ● | | | | |
| D16 | LOW-tier image variant | | | ● | | | | |
| D17 | Compression tools | | | ● | | | | |
| D18 | Optional cove props | | | ● | | | | |
| D19 | Old lambda worktrees | | | ● | | | | |
| D20 | Quaternius licence evidence | ● (all Quaternius picks) | | | | | | ● |
| D21 | Retarget NPC animations | | ● (Firepeak, North Pole NPCs) | | | ● | | Through D20 |
| D22 | Firepeak audio sourcing | | ● (Firepeak audio) | | Only a commission | | ● | |
| D23 | North Pole audio sourcing | | ● (North Pole audio) | | Only a commission | | ● | ● (seasonal music) |

Purchases: none of LAI 07's recommendations needs a purchase. The only priced options are:
- D5 B ($3.99);
- the commissions (D1 B, D4 B, D6 B, D7 A, D8 B);
- the fallback options under $5 in the sourcing sheet, section 5.

## Decisions

| # | Decision | Options | LAI 07 recommends | Cost | Unblocks |
|---|---|---|---|---|---|
| D1 | **Treasure Rush music** (cove explore, puzzle, victory; course; finale) | A: CC0 tracks from the sheet, after a listening pass. B: commission. C: stay silent for 2027-01-15 | **A** for the slice; B later if the CC0 tracks don't fit | $0 (A) | Card #252, TR2-07 #293 |
| D2 | **Six optional Treasure Rush effects** (footstep, 4 platform sounds, goal) | Yes: import the CC0 picks locally. No: leave them silent | **Yes** (local only, its own PR, LAI 04 boundary check) | $0 | Card #252 (optional cues), Pirate's Leap polish |
| D3 | **Castle audio sourcing** (16 non-music cues for SC-R06) | Yes: CC0 picks from the sheet, local only. No: stay silent | **Yes** | $0 | SC-R06 #165, SC-R12 #171 playthrough P-13 |
| D4 | **Castle music** (explore, story) | Same options as D1 | **A** (CC0 music box and whimsical themes) | $0 | SC-R06 #165 |
| D5 | **Professor Orion's look and model** | A: Quaternius LowPoly RPG wizard (CC0, animated). B: Lowpo Wizard ($3.99, rigged, no clips). C: commission | **A** | $0 (A); $3.99 (B) | SC-R05-F #332 |
| D6 | **Ember dragon rig** | A: Quaternius "Dragon" (CC0, animated, 3.8k tris). B: commission | **A** | $0 | SC-R05-F #332; the Dragon's Sanctuary Ember |
| D7 | **Snappy** (Crocodile Creek) | A: commission. B: in-house. C: keep the stand-in for 2027-01-15 | **C** for launch, then A (every CC0 crocodile found is CC-BY) | $0 (C) | TR2-07 #293 |
| D8 | **Player avatars** (fox, owl, otter, dragon, robot, mermaid) | A: LAI 07 sources CC0 candidates for approval. B: commission. C: keep the placeholder for launch | **A**, then decide per avatar | $0 to source; purchases need approval | LAI-JMP-01c #132 |
| D9 | **Environment texture art direction** | Stylized, posterised photographic, or flat colour | **Stylized** (matches the low-poly models) | $0 | PR #211, LAI-ENV-07 #279 |
| D10 | **Shared publication** (upload to shared storage, cue seeds, sound and NPC releases) | Authorize step by step, or hold until AM-16 is deployed | **Hold until AM-16**, then authorize each step | AWS | Every card above that reaches children |
| D11 | **`feather`** (CC-BY-4.0, held, never published, in no release) | A: replace with a CC0 feather. B: accept CC-BY and build an attribution surface (ADR-028) | **A** | $0 | Pirate's Leap feather reward |
| D12 | **`npc-pip-pirate`** (licence unknown; binary committed in `content/models/`; in no release) | A: the owner confirms source, licence and Mixamo terms. B: remove it from the repository (a history rewrite is a separate decision) | **A** if you know the source; otherwise **B** | $0 | Pip's pirate variant |
| D13 | **Licence gate scope** (today only profiled images are gated) | Extend to models and audio: requirement R14, handed to the Asset Engine initiative. Or keep the pack-level gate only | **Extend (R14)** | $0 (code) | Removes the D11 and D12 class of risk |
| D14 | **AWS for A7 and LAMBDA-011** (live 404 check; staging acceptance) | Authorize a dev IAM deploy and the LAMBDA-011 runs. Or defer A7 into LAMBDA-011 | **Defer A7 into LAMBDA-011**, run with the Asset Engine initiative | AWS (billable) | #244, LAMBDA-011 #54, LAMBDA-012 #55 |
| D15 | **Asset budgets** (proposed; LAI 04 agreed) | Approve, or approve with changes | **Approve** | $0 | Intake checks; LAI-ENV-10 #282 |
| D16 | **LOW-tier image variant** (`variants.low`; LAI 04 agreed the shape) | A: a published companion record. B: amend ADR-066. C: not now | **C** for launch; the Asset Engine initiative designs A or B | $0 | R4; LAI-ENV-10 |
| D17 | **Compression tools** (gltfpack, toktx or basisu) | Approve the tools for the Asset Engine initiative's benchmark. Or not now | **Not now** for launch; approve with R6 and R7 | $0 | LAMBDA-010 #53 |
| D18 | **Optional CC0 Treasure Cove props** (rocks, ferns, coconuts) | Import the CC0 packs locally, or skip | **Skip for launch** | $0 | #137 TR-NAT-04, 05, 09 |
| D19 | **Old lambda design worktrees** (five, superseded) | Remove, or keep | **Remove** (content salvaged into PR #226) | $0 | Housekeeping |
| D20 | **Quaternius licence change.** quaternius.com moved to the non-CC0 "Quaternius Asset License" on 2026-08-28; it says it is not retroactive | A: accept a file only with proof it was CC0 when taken (the CC0-labelled poly.pizza or OpenGameArt page, an archived copy or the in-file licence), recorded in the ledger before upload. B: stop using Quaternius | **A** (existing imports already meet it; PR #246 section 5.2) | $0 | Every Quaternius pick in D5, D6, D8, D21 |
| D21 | **Retarget animations onto CC0 NPC models** (Talk, Point and Wave from Quaternius's CC0 Universal Animation Library; rigging the two Santas) | Yes: LAI 07 does the retargeting in Blender as sourcing work, local only, own PRs. No: LAI 03 makes Talk optional, and NPCs stand still while talking | **Yes** (a frozen talking NPC reads worse than a stand-in, per LAI 03) | $0 (authored work) | The 15 Firepeak and North Pole NPCs; Orion |
| D22 | **Firepeak audio sourcing** (19 cues: 2 music, 7 ambience, 9 effects, 1 optional greeting; `docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md`) | A: LAI 07 writes a CC0 sourcing sheet for approval, local only, with the same intake as the Treasure Rush packs. B: commission. C: Firepeak stays silent for 2027-01-15 | **A** (sheet first; nothing is imported until you approve it) | $0 (A) | Firepeak audio acceptance; Trello #331 |
| D23 | **North Pole audio sourcing** (about 25 cues; seasonal rules: no carol recordings unless the recording is licensed, no vocals, secular) | Same options as D22 | **A** for effects and ambience. For music, A with original or CC0 instrumental only, or B | $0 (A) | North Pole audio acceptance |

## Owner answers

**2026-12-12, Owner Decision Directive OD-1 to OD-14**, relayed by the LAI 09–16 manager. The register is `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (on the manager's branch `claude/happy-hopper-nfj7c3` until it reaches `main`).
Recorded by LAI 13. Only the answers to this package's questions are listed here. The later
licence decisions are in the same register and recorded with the work that carried them out: OD-15 (feather quarantine, #412), OD-16 (generated stand-ins for the Quaternius characters, #413), OD-17 (fonts, #416), OD-18
(nature pack, #417), OD-19 (release evidence stays report only), OD-20 and OD-21 (#421 and #420),
OD-22 (Quaternius characters, #419) and OD-23 (Orion's model, runbook A9). Their state on
2026-12-14 is section 0 of
[assets/LICENCE-AUDIT-2026-12-12.md](assets/LICENCE-AUDIT-2026-12-12.md).

| # | Answer | What it changes |
|---|---|---|
| D20 | **OD-7: archived licence evidence is mandatory before release.** Each third-party asset needs its source URL, asset name and creator, archived licence evidence, the date obtained and a licence identifier. An asset without verifiable licensing does not ship to production. This keeps option A's rule for Quaternius (proof it was CC0 when taken), and it applies the evidence bar to every third-party asset, not only Quaternius | The recommendation's note "existing imports already meet it" no longer holds. The OD-9 audit ([assets/LICENCE-AUDIT-2026-12-12.md](assets/LICENCE-AUDIT-2026-12-12.md)) found no asset with archived evidence on 2026-12-12. **By 2026-12-14** every non-quarantined declared asset has its evidence archived, and the two that shipped are resolved: the Quaternius NPCs were removed (#419) and the fonts are verified (#416). See its section 0 |
| D21 | **OD-8: a shared humanoid skeleton and animation standard.** It covers skeleton requirements, clip naming, semantic role mapping, retargeting requirements, compatibility validation and non-humanoid exceptions, and it must support future characters, Finn included. Existing characters are not converted before the first release unless that is needed for function. Advanced retargeting and conversion of existing characters are post-release (v1.1) | Option "Yes" (retarget now) is narrowed to what function needs. The standard is `docs/adventures/character-animation-standard.md` (#411, merge `810d3ba0`). It finds that a missing Talk clip is not needed for function: the NPC falls back to idle and stays talkable (`test_talk_clip_not_needed_for_function.py`) |
| D15 | **OD-1: budgets are advisory.** 2 MB per model, 10,000 triangles per prop and 15,000 per character warn and never refuse. Asset standard section 15 is unchanged, and the quarantined `npc-pip-pirate` exception stays. Enforceable budgets come after release, from real tablet and mobile testing | #381 (merge `19eef6f9`) applies them as warnings only |

## Purchases

None are recommended for 2027-01-15: every recommendation above is CC0 or a commission
decision. Options under $5 are listed in the sourcing sheet (section 5) in case a CC0 pick fails
the listening pass. Several of them are sale prices, or state no licence; recheck both on the
day of any purchase.

## After a reply

LAI 07 records each answer on its card and acts only on what is approved. Local imports go in
their own PRs with ledger rows. Nothing shared, bought or deployed happens without the specific
approval above.
