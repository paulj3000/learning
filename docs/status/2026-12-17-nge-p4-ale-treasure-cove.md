## NGE Phase 4, Treasure Cove reference: ALE's part (2026-12-17, `test/NGE-P4-ale-treasure-cove`), NOT merged

Status: **Development complete for ALE's Phase 4 items, as tests on the existing Treasure Cove
content, against `integration/nge-phase3` `0a379938`.** No production code changes. Review,
integration, Owner QA and production readiness are separate gates and are not claimed here.
Owner: LAI-09.

- **Module:** `lai/apps/education/tests/test_ale_treasure_cove.py`, 10 tests. Each uses real chest
  play (`issue_chest_challenge`, `submit_chest_answer`), with EML's after-commit delivery executed,
  against the real `ale.v0` port. The modes are those of nge.v0 §12.1.
- **M1:**
  - ALE picks the Cove's objective, the Pathfinder spec's `addition-within-ten`.
  - Each chest answer becomes exactly one evidence row plus mastery. The delivered record finds
    the row (`already_recorded`), and a replay or a second delivery writes nothing.
  - Three misses in a row give `REPEATED_MISTAKE` with `startingHintLevel` 1. A correct answer
    resets it.
  - The Cove appears in cross-realm progress.
- **M2:** evidence is still recorded. ALE gives the authored `ADAPTIVE_OFF` fallback and reads no
  evidence; `adaptive_enabled` is False. A mutation that drops the N3 gate is caught.
- **M3:** with the AI provider disabled, ALE's answer is unchanged, because ALE calls no model.
- **M0:** chest evidence is exactly as on `main`, EML delivers nothing, and ALE makes zero queries
  (`DISABLED`).
- **Parental controls:** the parent's AI switch (`ai_enabled`) does not change ALE, which calls no
  model. The adaptive switch is covered by M2.
- **Isolation:** a sibling's or another family's Cove misses never reach this child.
- **Logs:** none of these values appear in any log line on the path: the child id, nickname,
  attempt id or answer.
- **Locked objective, decided (manager, 2026-12-17): keep the current behaviour.** For a new
  Pathfinder, the Cove objective is LOCKED behind its curriculum prerequisite, counting. ALE
  returns `NO_CANDIDATE`, and DAD uses the chest's authored objective. Nothing is blocked (rule
  5), no contract changes, and once the child has Cove evidence ALE picks the objective.
  `test_m1_a_new_child_gets_no_candidate_so_the_authored_chest_objective_stands` pins this. The
  manager has listed recommending an offered but locked objective for the owner as a possible
  later change.
