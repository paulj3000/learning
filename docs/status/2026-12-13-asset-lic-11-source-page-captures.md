# ASSET-LIC-11: poly.pizza and Freesound source pages captured and re-verified (OD-20)

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `feature/ASSET-LIC-11-pp-freesound-evidence`, `../lai-13-od20-evidence`
- **Baseline:** stacked on ASSET-LIC-10 (#420, `fb639b4c`), which is stacked on #416. Merge
  order: #416, then #420, then this.
- **Owner decision:** OD-20 (2026-12-12 register)

## Result

On 2026-12-13 (UTC) each source page was captured and each source file was downloaded again.

- 17 poly.pizza models (14 pages): each page shows "CC0 1.0" with the creator the pack names, and
  each GLB is byte-identical to `known_source_sha256`.
- 33 Freesound sounds (31 pages): each page shows "Creative Commons 0" with the author the pack
  names, each high-quality preview is byte-identical to `source_sha256`, and none is in a remix
  group.
- No AI-generation note on any page.
- **No conflicting evidence, so nothing is quarantined.**

## Changes

- `docs/assets/licence-evidence/poly-pizza/*.json` (14) and `freesound/*.json` (31): compact,
  dated captures. Each holds the page's licence-bearing record verbatim, the page SHA-256, and
  the downloaded file's URL, SHA-256 and size.
- Evidence README: an OD-20 section; the "not archived yet" list is now empty.
- Ledger: a re-verification note in the poly.pizza model section and in the audio section.
- New `lai/apps/assets/tests/test_source_page_captures.py`. `test_pack_licence_evidence.py`
  leaves the self-hashed captures to it.

## For the owner

- 12 of the models are Quaternius uploads to poly.pizza (2021 to 2024), under CC0 as the pages
  still show. quaternius.com's later licence change does not withdraw a CC0 dedication, so this
  is not recorded as a conflict. It is flagged because the author is the same as for the removed
  characters (licence audit C1).
- The raw pages are not committed, only the licence-bearing excerpts and the page hashes.
