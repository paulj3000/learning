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
