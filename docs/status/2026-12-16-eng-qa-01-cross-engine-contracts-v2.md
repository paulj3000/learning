# ENG-QA-01 v2: cross-engine integration reference rewritten against `main` `5d1653fa`

Status: Development Complete (draft PR, docs only). Not merged, not owner-accepted. Replaces PR
#301 (`347b5c78`, baseline `5c53ef9a`, 1,026 commits behind).

- **Cards:** ENG-QA-01 (Z4jzDxOL); coordination QA-STAB-01 (bwI55pUN). Owner P0 directive
  2026-12-16, relayed by the manager. Worker: LAI-11. Branch `docs/ENG-QA-01-cross-engine-contracts-v2`
  from `5d1653fa`; #301's branch is kept.
- **Why a rewrite, not a rebase:** about 1,000 commits changed the Navigation Engine, the
  Adventure Lifecycle (#487 to #490), checkpoints (#488) and the AI Engine (cost controls,
  director v2 and v3). Most of #301's rows were re-verified and kept; the rest are new.
- **`docs/engineering/integration/cross-engine-contracts.md`:**
  - the six engines and their ownership: Game, Navigation, AI, Asset (with the NPC and Sound
    Managers), the Adventure Lifecycle and Django;
  - 69 boundary rows, each with path, export, test and mark (existing, partial or missing);
  - reach-ins R1 to R8 and R10 (the former R9 is sanctioned under the proposed `apps.ai` public surface, from LAI-09's review);
  - the integration path of one child entering a 3D adventure;
  - obsolete assumptions removed. Amplify is retired; Phaser is still on `main` pending
    LAI-2303 and LAI-2304; the retired `core/*` branches are still named in two engine docs;
  - 20 architectural gaps (G1 to G20), each with its card or "no card found" and a release
    classification.
- **`docs/engineering/integration/reference-adventure.md`:** the 13 steps mapped to the new rows
  and gaps.
- **Method:** three read-only research passes over `5d1653fa`. I then spot-checked the claims the
  gaps rest on (CP3, LC6, N7, LC5, AI7, AI10, GD2, AI3, Phaser) and checked every path not taken
  from those passes.
- **Checks:** `make docs-check` and Prettier on the touched files. No code changed, so no tests
  ran.
- **Reviews requested:** LAI-12 (Navigation and Lifecycle), LAI-09 (AI).
- **Not done here:** fixing the stale documents named in section 6 (G17); closing #301, which waits
  until this PR is reviewed.
- **LAI-09 review (APPROVE at `4a240eb1`), four notes applied:**
  - R9 sanctioned under a proposed `apps.ai` public surface;
  - the safety-vocabulary importers listed, and `ContentPart` added as R10;
  - G11 and G12 linked to LAI-09's QA-STAB-01 AI defects D1 to D4;
  - the outage integration tests added to AI11;
  - G9 F3 (#496) cited in AI13.
- **LAI-12 review (APPROVE at `4a240eb1`), corrections applied:**
  - NV6 is partial on `main` until #493 merges;
  - NAV-ENGINE-02 and NAV-ENGINE-04 are in Backlog on Trello, and 04c is post-release (OD-33);
  - NV4 and GD4 name `region_entry_open`, which `play.py` and `play_views.py` use;
  - NV2 allows optional jump or ride routes;
  - 1XbRPYaa is the 01a backend card.
  - Added: the Writing Room break under G9, and gaps G19 (Start Over out of band) and G20 (the 403 loop, fixed in #495).
