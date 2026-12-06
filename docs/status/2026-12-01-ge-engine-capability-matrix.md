## LAI-04 GE: engine capability matrix for the 2.0 realms and Pirate Builder Bay (2026-12-01, `docs/GE-engine-capability-matrix`, `main` `d17b530f`)

Status: Audit (Proposed). Docs only. Not merged, not owner-accepted.

- **What:** [capability-matrix.md](../engineering/game-engine/capability-matrix.md) classifies
  every engine requirement in Treasure Rush 2.0 (ER-01 to ER-16), Storykeeper Castle 2.0 (CR-1 to
  CR-8, PR #177), Firepeak 2.0 (FP-N1 to FP-N3, PR #182), North Pole 2.0 (NP-N1 to NP-N5, PR #170)
  and Pirate Builder Bay (#162). Each is existing, implemented but not merged, a missing reusable
  capability, or realm content. It adds a shared gameplay quality audit and a recommended order.
- **Findings:**
  - No missing capability blocks a Priority 2 slice once the open LAI 04 PRs land.
  - ER-10 carry and deposit is the most shared gap (5 realms), then ER-11 mechanisms (with CR-1
    and FP-N3).
  - ER-13 rides and ER-12 swings need an ADR. ER-15 and ER-16 need owner decisions (O-7, O-12).
    ADR-078 still needs acceptance before any ER-03 extension.
- **No engine work started:** none of the missing capabilities is authorized yet. Nothing
  speculative was built.
- **Also:** `instanced-pickups.md`'s status header corrected (merged in #154).

### Refresh 2026-12-04 (owner brief: engine completion and environmental rendering)

- **The matrix is refreshed on `main` `919360d8`:**
  - the Creek set merged (#223);
  - the open PRs are now #200, #201, #208, #227, #232, #233, #234 and #235;
  - the Phase 1 and 2 verification table is added (sinking platforms missing; timed power-ups not
    built, by design; conveyors tested in #235);
  - Phase 3 environmental readiness is added.
- **`phaser-retirement-audit.md` section 0:** the checklist of what still prevents removing Phaser
  (Bolt's Workshop, the G4 defaults, the Sprouts routes, castle C2 to C5, LAI-2302, the LAI-2303
  human playtest, owner LAI-2304), with code evidence. Gates are unchanged: 22 of 48.

## 2026-12-04 (later): Phaser readiness for the Game Engine initiative (card #27)

- Merged `main` `bc37052f` into this branch (no force-push).
- `phaser-retirement-audit.md` section 0.1: per-world parity from the LAI-2301R ratchet (`GAPS` and
  `STATE_GAPS` empty on `main`), deletion blockers in order, and an engine compatibility and
  integration checklist for the Game Engine initiative. Docs only; nothing removed.
- Checks: `make docs-check` passes (gates 22 of 48, unchanged); Prettier passes.
- Added `engine-initiative-requirements.md`, the handoff to the Game Engine initiative. It lists ER-10 to ER-16,
  CR-1 to CR-8, FP-N1 to FP-N3, NP-N1/N2/N3/N5, the #112 puzzle scenes, host `groundHeightAt`, the
  terrain blend-map role and the GE-076 runtime swap. Each need has its requester, card, acceptance tests and the
  contract it extends. It is linked from the section 0.1 checklist and the game-engine README.
