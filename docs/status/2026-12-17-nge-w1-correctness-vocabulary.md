## NGE W-1: break cycle C1 with a neutral evidence vocabulary (2026-12-17, `fix/W-1-correctness-vocabulary`), NOT merged

Status: **Development complete for W-1 (decision N6, approved), against
`integration/nge-phase3` `a45c1b0b`.** No behaviour, schema or migration change. Review,
integration, Owner QA and production readiness are separate gates and are not claimed here.
Owner: LAI-09, with LAI-10 (owner of `game_sessions`, agreed to the re-export) and LAI-14 (scope
set to the C1 pair, `#532` §11.3 `7b01efc0`).

- **Change:** the `Correctness` evidence vocabulary (`CORRECT`, `INCORRECT`, `PARTIAL`,
  `NOT_APPLICABLE`) moves from `game_sessions.models` into the new vocabulary module
  `lai/apps/education/evidence_vocabulary.py`.
  - Its only import is `django.db.models` (`nge.v0` §4.1 rule 5).
  - Names, values and the implicit labels are unchanged.
  - `game_sessions.models.Correctness` re-exports the same class, so every existing importer keeps
    working unchanged.
- **C1 broken:** `education/models.py` and `education/services.py` no longer import
  `apps.game_sessions`. `services.py` keeps the `EvidenceResult` alias, which keeps the evidence
  vocabulary apart from `education.challenges.Correctness`, the challenge grader's verdict. The
  module docstring warns that the two must not be merged.
- **Out of scope, by decision (LAI-14):** the one-way downward reads of `game_sessions` in
  `director`, `journey`, `views` and `outcome_evidence` stay. They are not a cycle, and moving
  them would need a session port.
- **Tests:** `apps/education/tests/test_evidence_vocabulary.py` pins:
  - the vocabulary module's imports (by AST);
  - that neither C1 module imports `apps.game_sessions` (by AST, so string foreign keys and
    docstrings are not counted);
  - that the re-export is the same class;
  - the choices, values and labels, including on `SkillEvidence.result` and
    `AdventureAction.correctness`;
  - `makemigrations --check` clean across every app.
