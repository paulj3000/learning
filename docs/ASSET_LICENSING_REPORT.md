# Asset licensing report (LAI 07, 2026-12-05)

Status: **report, waiting on owner decisions D11, D12, D13 and D20.** Written for the owner's Wave 2
brief (LAI 07, required deliverable "Asset licensing report"), against baseline `main`
`ef353c78`. The authoritative record is still [ASSET_LICENCES.md](ASSET_LICENCES.md). This report
summarises it, lists the risks, and says what each needs. It changes no licence and imports
nothing.

Corrections to the ledger itself are in PR #248:
- the generated count (112);
- the KayKit archive row;
- "where used" additions;
- the campfire and feather pins.

**Superseded in part (2026-12-12).** The OD-9 audit
([assets/LICENCE-AUDIT-2026-12-12.md](assets/LICENCE-AUDIT-2026-12-12.md)) holds every asset to
OD-7's archived-evidence bar. It corrects this report's "taken before the QAL change" for the
Quaternius character models (its C1). Those models were removed by #419 (OD-22).

## 1. Summary

| Group | What | Licence | Ledger | Shipped or served | Risk |
|---|---|---|---|---|---|
| Generated models | 112 `.gltf` files from `scripts/generate-world-assets.ts` | Original to the project | Blanket line (count corrected by PR #248) | Bundled in `react/public/models/` | None |
| Orphaned generated files | `forest-bush.gltf`, `forest-tree.gltf`: generator-tagged, no longer generated, unreferenced | Original | Not counted | **Removed** (2026-12-14, ASSET-LIC-13; licence audit C4) | None |
| Kenney models | `kenney-rock-small.glb`, `kenney-tree-large.glb`, `kenney-tree-small.glb` | CC0 1.0 (`License.txt`) | Rows | Bundled | None |
| Quaternius character models | `npc-harbor-master`, `npc-professor-ticktock` (Ultimate Modular Men, Feb 2022) | CC0 1.0, taken before the QAL change | Rows | **Removed** (ASSET-LIC-09, OD-22, 2026-12-13); no scene used them since ASSET-LIC-04 | None |
| Asset Library models | TR-ENV, TR-PALM, gameplay and TR2-07 slice packs (Kenney, Quaternius, Poly Pizza, KayKit) | CC0 1.0, page-checked, SHA-256 pinned | Rows | Local development only; not in shared storage | None for the files; publication waits on D10 |
| Audio | 33 Freesound files in `tr2-creek-sounds` and `tr2-cove-sounds` | CC0 1.0, each page checked 2026-11-29 to 2026-12-01, pinned | Rows | Local development only | None for the files; a listening pass is still due (gentleness, no franchise likeness) |
| Fonts, favicon, reference images | See the ledger | As recorded | Rows | Fonts shipped; references not shipped | None |
| **`feather`** | dudecon, "Light Princess Feather LowPoly" | **CC-BY-4.0** | Row; held | Never published, in no release | **Medium**: needs attribution under ADR-028 (**D11**: replace it with CC0) |
| **`npc-pip-pirate`** | Owner-supplied Mixamo motion merged onto a mesh; binary committed in `content/models/` | **Not recorded** | Row says "Not recorded" | **Quarantined since 2026-12-07** (ASSET-LIC-01): no path publishes it, `add_pip_pirate_variant` refuses, and Pip falls back to `npc-pip`. In no web bundle, S3 bucket or release | **High until provenance is supplied** (a repository binary of unknown licence, possibly Tripo AI output; **D12**) |

**Attribution.** Every asset in use is CC0 or original, so no attribution surface is needed today
(ADR-028). `feather` is the only CC-BY item. It is held, and D11 recommends replacing it rather
than building an attribution surface.

## 2. Risks and what each needs

| # | Risk | Evidence | Needs | Decision |
|---|---|---|---|---|
| L1 | `npc-pip-pirate` has no recorded source or licence. Its animations come from Mixamo, whose terms allow use inside a game but limit redistributing the raw files. The binary sits in Git. | `ASSET_LICENCES.md` row; `docs/NPC_MANAGER_QA_REPORT.md`; PR #246 section 5.1 | The owner confirms the character's source, its licence and Mixamo's terms. If unknown, remove the file (rewriting history is a separate decision). **2026-12-07 (D-LIC-2):** the provenance search found no licence, and the mesh carries a `tripo_node_` name, so it is probably Tripo AI output. It is quarantined (`licences.QUARANTINED`, with guard tests) and kept, not deleted. The owner still has to supply its provenance. | **D12** |
| L2 | `feather` is CC-BY-4.0. | Ledger row (held) | Replace it with a CC0 feather (recommended), or accept CC-BY and build an attribution surface. **2026-12-07:** replacement approved (D-LIC-1). No CC0 candidate is recorded yet, because the session had no web access; see the ledger's "Feather replacement" section | **D11** |
| L3 | Quaternius changed the licence on its own site to the Quaternius Asset License (QAL) v1.0 on 2026-08-28. QAL is not CC0, and it says it is not retroactive. Some bundle entries on third-party mirrors are CC-BY 3.0. | PR #246 section 5.2; sheet section 4.6 | Take a Quaternius file only with proof it was CC0 when taken: the CC0-labelled Poly Pizza or OpenGameArt page, an archived copy, or the in-file licence. Record that proof in the ledger before upload. Existing imports already meet this. | **D20** |
| L4 | The licence gate (`publish_refusal`) checks only images that have an image profile. Models and audio are gated at pack level (pinned declarations), not at publication. | `lai/apps/assets/licences.py`; PR #226 R14 | Extend the gate to models and audio. That is requirement R14, handed to the Asset Engine initiative. **2026-12-12 (ASSET-LIC-02, owner decision D-LIC-3 of 2026-12-07):** a report-only gate is in review. It warns on model and audio versions and refuses nothing; see section 5. A blocking gate needs separate owner approval. | **D13** (report only approved as D-LIC-3) |
| L5 | Paid options in the sourcing sheet: several are sale prices, some state no licence, and one needs credit. | Sheet section 5 | No purchase without owner approval. Recheck price and terms on the day; never buy a pack with no written terms. | None recommended |
| L6 | North Pole seasonal music: a public-domain carol tune can still be a copyrighted recording or arrangement. | `NORTH_POLE_AUDIO_INVENTORY.md` | Original or CC0 instrumental only; no carol recording unless the recording itself is licensed; no vocals | **D23** |

## 3. Provenance practice in effect

These practices are unchanged and recorded for completeness.

- Every third-party file has a ledger row before upload: source page, author, licence, the
  SHA-256 of the source and of the prepared file, and modifications.
- Packs pin SHA-256 values in code (`model_packs.py`, `sound_packs.py`), and an import refuses a
  mismatched file.
- Binaries stay out of Git: Asset Library files are uploaded, not committed. `npc-pip-pirate` is
  the one exception (L1).
- Rejected candidates are recorded with the reason, for example CC-BY crocodiles, lily pads and
  rocks.
- Retirement and dependency protection apply to any replacement (D11, and D12 B).

## 4. Next steps

LAI 07 acts only on what the owner approves:
- D11 A: source a CC0 feather in its own PR, with a ledger row;
- D12: record the confirmation in the ledger, or prepare the removal PR;
- D20: apply the evidence rule to every new Quaternius pick;
- D13: nothing in LAI 07's scope; it belongs to the Asset Engine initiative (ASSET-LIC-02,
  section 5).

## 5. Model and audio licence inventory (ASSET-LIC-02, 2026-12-12)

Owner decision D-LIC-3 (2026-12-07) approved a report-only licence gate for models and audio as
the first step. It is implemented on `feature/ASSET-LIC-02-model-audio-licence-gate`, which is
not merged:
- **On upload:** a model or audio version gets a `licence_*` warning in its validation report
  when its provenance is missing, unconfirmed, has no licence id, needs attribution (ADR-028) or
  is not permitted, or when its asset is quarantined. The rules are the image gate's, in
  `lai/apps/assets/licence_audit.py`.
- **Report only:** no upload or publish is refused that was not refused before.
- **Still excluded from release:** report only does not authorize publishing an unlicensed asset.
  - `licences.publish_refusal` still refuses every version of a quarantined asset.
  - CC-BY stays out of release under ADR-028.
- **Read-only report:** `python manage.py asset_licence_audit` lists flagged versions in a
  database, with where each is used. `--declared` reports the packs declared in code and reads no
  database.
- **OD-7 release evidence (ASSET-LIC-05, 2026-12-12, report only):**
  - `--release-evidence` adds the `no_archived_evidence` reason. A row gets it when its provenance
    lacks any OD-7 item: `sourceUrl`, `author` (the creator), `licenceId`, `obtainedOn` (an ISO
    date, not in the future) or `licenceEvidenceArchive` (where the archived evidence is kept). The
    asset name is the asset id.
  - Model and sound packs declare the last two as `obtained_on` and `licence_evidence_archive`.
  - It adds no upload warning, refuses nothing, and blocks no CI job or release. It is the release
    runbook's manual check. A blocking gate needs owner approval.
  - On 2026-12-12 all 64 declared entries report `no_archived_evidence`, matching the OD-9 audit.

**Inventory of flagged assets.** This table is the output of `asset_licence_audit --declared` on
2026-12-12:
- It covers 64 declared entries: every model in `model_packs.PACKS`, every sound in
  `sound_packs.SOUND_PACKS`, and every quarantined asset.
- 52 entries pass; 12 are flagged (re-run 2026-12-12 for ASSET-LIC-07, after the nature pack was
  quarantined).
- A test (`test_the_declared_inventory_matches_the_documented_findings`) holds this table and the
  code together.

| Asset | Family | Pack | Reason | Licence recorded | Used for | Release status |
|---|---|---|---|---|---|---|
| `feather` | Model | `dudecon-light-princess-feather` | `quarantined` (ASSET-LIC-03, 2026-12-12; before that `unconfirmed`). It is also CC-BY-4.0, which ADR-028 bars | CC-BY-4.0, not confirmed in code | Pirate's Leap Parrot Feather collectible (`cove-leap-feather`) | Held; never published. Replacement with CC0 approved (D-LIC-1, L2) |
| `npc-pip-pirate` | Any (asset-level) | None (a committed binary) | `quarantined` | Not recorded | Pip's pirate variant only | Quarantined (ASSET-LIC-01, D-LIC-2, L1): no path publishes it |
| `nature-bush-small`, `-medium`, `-large`; `nature-flower-tropical-yellow`, `-blue`, `-pink`, `-purple`; `nature-grass-short`, `-medium`, `-tall` | Model | `nature-kit-bushes`, `nature-kit-flowers`, `nature-kit-grass` | `quarantined` (ASSET-LIC-07, owner decision OD-18, 2026-12-12) | CC0-1.0 in code, but not verifiable (licence audit C2) | Formerly Treasure Cove's vegetation; the cove now draws generated `foliage-*` models | Quarantined: no path publishes them. Replaced, nothing deleted |

**Not covered by this inventory:**
- Versions uploaded through Django Admin into an environment's database. Run
  `asset_licence_audit` there; no shared environment has been checked.
- Bundled files in `react/public/models/`, which are not asset versions; section 1 and the ledger
  cover them.
