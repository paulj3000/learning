# Open asset decisions for the owner (LAI 07, 2026-12-04)

Status: **waiting for the owner.** One line per decision, so it can be answered in one reply,
for example "D1 B, D2 yes, D3 yes, D4 A, …". Nothing listed here has been bought, imported to
shared storage, published to children or deployed. Baseline `main` `ad3f4873`.

Evidence: sourcing candidates in `docs/audio/ASSET_SOURCING_SHEETS.md` (PR #243); gaps and
licence risks in `docs/ASSET_REALM_GAPS_AUDIT.md` (PR #246); infrastructure requirements in
`docs/ASSET_ENGINE_AUDIT.md` section 9 (PR #226).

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
| D20 | **Quaternius licence change.** quaternius.com moved to the non-CC0 "Quaternius Asset License" on 2026-08-28; it says it is not retroactive | A: accept a file only with proof it was CC0 when taken (the CC0-labelled poly.pizza or OpenGameArt page, an archived copy or the in-file licence), recorded in the ledger before upload. B: stop using Quaternius | **A** (existing imports already meet it; PR #246 section 5.2) | $0 | Every Quaternius pick in D5, D6, D8, D21 |
| D21 | **Retarget animations onto CC0 NPC models** (Talk, Point and Wave from Quaternius's CC0 Universal Animation Library; rigging the two Santas) | Yes: LAI 07 does the retargeting in Blender as sourcing work, local only, own PRs. No: LAI 03 makes Talk optional, and NPCs stand still while talking | **Yes** (a frozen talking NPC reads worse than a stand-in, per LAI 03) | $0 (authored work) | The 15 Firepeak and North Pole NPCs; Orion |
| D19 | **Old lambda design worktrees** (five, superseded) | Remove, or keep | **Remove** (content salvaged into PR #226) | $0 | Housekeeping |

## Purchases

None are recommended for 2027-01-15: every recommendation above is CC0 or a commission
decision. Options under $5 are listed in the sourcing sheet (section 5) in case a CC0 pick fails
the listening pass. Several of them are sale prices, or state no licence; recheck both on the
day of any purchase.

## After a reply

LAI 07 records each answer on its card and acts only on what is approved. Local imports go in
their own PRs with ledger rows. Nothing shared, bought or deployed happens without the specific
approval above.
