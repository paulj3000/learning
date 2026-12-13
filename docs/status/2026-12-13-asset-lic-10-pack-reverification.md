# ASSET-LIC-10: Kenney and KayKit packs re-downloaded and verified (OD-21)

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `feature/ASSET-LIC-10-pack-reverification`, `../lai-13-pack-reverify`
- **Baseline:** `origin/main` `0fc9950b`, plus #416 (`a5b054ef`) merged in. This branch extends
  #416's evidence archive, so #416 merges first.
- **Owner decision:** OD-21 (2026-12-12 register)

## Result

Every pack was downloaded again on 2026-12-13 from its official source: the Kenney asset pages'
free "Continue without donating" download and KayKit's GitHub `main` archive. None needed payment
or an account.

- All five archives are byte-identical to the SHA-256 the ledger recorded.
- `scripts/import-kenney-assets.ts` run on the downloaded Castle and Fantasy Town zips writes
  `kenney-rock-small.glb`, `kenney-tree-large.glb` and `kenney-tree-small.glb` byte for byte.
- Both KayKit slabs are byte-identical to the repository files at commit `b0ca9bd9`.
- The Asset Library pins for `campfire` (Survival Kit) and `tr2-bouncing-coconut` (Food Kit)
  reproduce from the downloaded zips.
- **No mismatch, so nothing was replaced.**

## Changes

- Archived licence files: `docs/assets/licence-evidence/kenney-{castle,fantasy-town,food}-kit/
  License.txt` and `kaykit-dungeon-remastered/LICENSE.txt`, all CC0. The Survival Kit copy
  already on #416 is identical.
- Evidence README: the new folders, a re-verification table (sources, archive hashes, page
  licence rows) and the shipped-file hashes. Also added the two font `METADATA.pb` hashes that
  #416 archived without listing (the new test found the gap).
- Ledger: KayKit commit pinned; re-verification note.
- New `lai/apps/assets/tests/test_pack_licence_evidence.py`. It pins the archive, the shipped
  `kenney-*`/`kaykit-*` files (a changed or new file fails until re-verified) and the Asset
  Library digests.

## Tests

See the PR description.
