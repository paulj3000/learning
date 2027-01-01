# CAE known limitations

Owner LAI-09. Status: draft, written 2026-12-31 against main plus the open draft PRs noted. A list of
what CAE does not do or has not been shown to do. Each item names where it was read. This is not an
acceptance document: CAE is not Integration Complete, not Owner QA Passed and has no Finn acceptance.
The precise blocker list is `docs/status/cae/CAE-INTEGRATION-GAPS.md` (draft PR #648, not merged).

**Pending merge:** items 4, 14 and 17 describe work in open draft PRs (#635, #640, #647); they are marked *pending merge* and are not on main until those merge. Items 5 and 19 describe GitHub PR #609, which is merged.

## Assets and rights

1. **No production-safe humanoid exists.** Ada and Bo are generated reference humanoids authorised
   for development, integration testing and Owner QA only, local only, `licenceStatus` unconfirmed
   (ADR-098, `assets/limited_use.py`). They never apply to hosted, remote QA, S3-backed or production
   environments. Finn is not delivered.
2. **The six player avatars (FOX, OWL, OTTER, DRAGON, ROBOT, MERMAID) have no model on record.** The
   avatar status defaults to DRAFT (`avatars/models.py`) and the provenance register lists no model for
   any of them. Whether the six rows exist in a particular database was not checked. No CC0 source was
   verified for any of them (`AVATAR-SOURCING-BRIEF.md`, draft PR #645, pending merge).
3. **The shared reference clip library is a development fixture**, byte-pinned like Ada and Bo.

## Scope of the first release

4. **Players cannot use `sit`, `climb`, `swim` or `pickup`.** *(pending merge)* The NPC list gains
   them in draft PR #635 (on main it still has 13 states); the player animation map does not.
5. **Only three NPCs have a CAE look** (Pirate Pip, Keeper Quill, Professor Orion),
   and only locally (`seed_npc_cae_looks`, merged in PR #609; it refuses outside local development). Welcome Harbor Pip, Bolt, Harbor Master and Professor Ticktock are legacy and
   belong to the NPC placement work (`CAE-NPC-MIGRATION-MATRIX.md`).
6. **Non-humanoid characters** (Ember, the reindeer calf) keep their own models; a non-humanoid rig
   version would be a separate owner decision.
7. **Seasonal configuration** is a `season` field only; there is no calendar or scheduling UI.
8. **Children choose only from predefined options**: no uploads, no free text, no custom colours. By
   design (ADR-097).
9. **Locked parts are not shown.** `locked` is always false in the options answer; a part the child has
   not unlocked is simply not offered. There is no "locked, here is how to unlock" display.
10. **Appearance has no gameplay effect** by design: no scoring, movement or difficulty.

## Publication

11. **Option A only.** `characters/publishing.py` writes CAE status and mirrors it into CAPE's registry.
    Full CAPE `ContentRevision` support (Option B, Trello card #585) is deferred, so rollback restores
    only another approved row (`revert_to`), not arbitrary history.
12. **The status event table is protected in code, not by the database.** Verified 2026-12-31: the
    append-only rules are in model and queryset code (`AppendOnlyViolation` in `characters/models.py`,
    tests in `test_status_guards.py`) and no `characters` migration contains `RunSQL`, a trigger or a
    `REVOKE`. A database-level guard is an open follow-up.
13. **Approved and published rows are frozen.** A fix is roll back, reopen, edit, review again (or a new
    rig version).

## Verification

14. **No real-GPU, tablet or browser evidence.** Measurements so far (draw calls, triangles, leak
    cycle) were taken on software WebGL (SwiftShader). Frame times there are CPU time, not GPU frame
    rates. The 8 MB texture budget was never exercised because the fixtures have no image textures.
    The procedure to close this is `CAE-GPU-TABLET-QA-PROCEDURE.md` (draft PR #640, *pending merge*).
15. **The acceptance suites and a combined integrated run** have not been done on one head (LAI-13).
16. **The Owner QA checklist is draft** and the owner has not walked CAE.

## Behaviour to know

17. With `LAI_CAE_ENABLED` off, CAE routes answer 404 and the NPC snapshot and avatar answer are
    unchanged: `test_flag_off_the_snapshot_is_exactly_what_it_was` and
    `test_the_avatar_answer_is_unchanged_when_cae_is_off` are on main and check that no `appearance` key
    appears; the byte-identical tests are in draft PR #647 *(pending merge)*. Turning it on
    is the owner's decision.
18. A child session can change its look only while the parent's per-child switch is on (default off);
    otherwise it gets 403 "Ask a grown-up to turn this on." and the picker shows nothing.
19. Two characters on one rig share one loaded clip library per rig key (merged in PR #609); each character
    still owns its own skeleton and materials, so GPU cost still scales with character count.
