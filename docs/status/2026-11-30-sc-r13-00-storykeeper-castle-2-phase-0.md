## LAI 02 Storykeeper Castle 2.0 Phase 0: audit and gameplay-first design (GitHub #171, Trello #316 / SC-R13-00 #317; 2026-11-30, `feature/storykeeper-castle-2-gameplay-first`, `main` `d17b530f`)

Status: **Proposed design, documentation only.** Development Complete for the design ticket (gate D1) once the design PR is open; nothing is implemented. Owner approval of the design (D2) and owner acceptance of the Crocodile Creek slice are needed before any runtime work. The shipped castle on `main` is unchanged.

- **New documents (all Proposed):** `docs/STORYKEEPER_CASTLE_2_GAME_DESIGN.md`, `_LEVEL_SCHEMATICS.md`,
  `_LEARNING_DESIGN.md`, `_VERTICAL_SLICE.md`, `_ENGINE_REQUIREMENTS.md`, `_ASSET_REQUIREMENTS.md`,
  `_IMPLEMENTATION_PLAN.md`, `_PLAYTEST_CHECKLIST.md`. No existing document was replaced; the reboot
  roadmap and the shipped castle documents stay canonical for the castle on `main`.
- **Proposal in one line:** The Inkstorm story; the shipped castle stays as the hub; new wings and
  story worlds are new Places with their own Django 3D Areas (Crocodile Creek pattern) entered
  through flag-gated doors; the Great Storybook becomes the Storybook Gate; vertical slice The
  Garden of Scattered Letters uses only merged engine items (ER-01, 02, 04 to 09).
- **Tickets:** GitHub epic #171 with #172 (SC-R13-01 wing architecture), #173 (SC-R13-02 slice),
  #174 (SC-R13-03 engine, LAI 04), #175 (SC-R13-04 learning, LAI 06), #176 (SC-R13-05 assets,
  LAI 07). Trello #316 subproject, #317 to #327 (SC-R13-00 to SC-R13-10). Reconciliation comments
  on #11, SC-JMP-04 to 08 and LAI-ENV-08; nothing closed or moved.
- **Owner decisions:** CD-1 to CD-18 (implementation plan, section 6), including the ticket
  prefix, the wing architecture, optional jumping with a full non-jump route, the story and new
  characters, new literacy skills, Great Storybook edition 3 and absorbing SC-JMP-04 to 08.
- **Handoffs:** LAI 04, LAI 06 and LAI 07 questions are batched by LAI 05 after the Crocodile
  Creek items; LAI 01 owns glyph faces in the puzzle layer (CR-4).
- **Found during the audit:** `docs/engineering/game-engine/gameplay-ui-contract.md` line 93 says
  the castle has no jump or sprint, but the castle manifest enables both (optional). Reported to
  LAI 04 in #174; not changed here.
- **Checks:** `make docs-check` and `npm run adr:check` passed. No code changed, so no unit tests
  were run.

### 2026-12-01 update (owner acceptance of Castle 1.0; architecture authorized)

- **Castle 1.0 reconciled:** the owner accepted Castle 1.0 as the baseline. On the owner's instruction,
  14 original Trello cards whose full scope is on `main` moved to Complete. Their remainders became
  three new cards: SC-R05-F (final NPC models), SC-R07-F (ranks decision O-12 and the keepsake
  backfill) and SC-R11-F (tablet profiling and the Sprouts playtest). GitHub #99 is closed. These stay
  open: SC-R06 (the 18 audio files), SC-R10-03, SC-R12, SC-JMP-04 to 08, FPV-22, LAI-ENV-08 and the
  castle subproject.
- **Design reconciled** with LAI 06's answers (PR #199) and the build:
  - The replay rule in learning design §7 is corrected: replay is practice and records nothing.
  - CR-4 is met by `label` plus `answerMarks`.
  - Section 6.1 of the implementation plan lists every open decision, with consequences.
  - Section 15 of the vertical slice lists where the build differs from the design.
- **Implementation:** SC-R13-01 and SC-R13-02 increment 1 is on `feature/sc-r13-01-enchanted-gardens`.
  It has its own status file.

