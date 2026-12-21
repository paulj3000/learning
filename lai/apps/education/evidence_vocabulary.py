"""The evidence vocabulary: how a graded attempt is recorded (N6, W-1; nge.v0 §4.1 rule 5).

A vocabulary module: it holds only this enumeration and imports nothing from the project, so any
layer may import it. `SkillEvidence.result` (education) and `AdventureAction.correctness`
(game_sessions) both use it. Moving it here from `game_sessions.models` breaks the model-level
import cycle between `education` and `game_sessions` (C1). `game_sessions.models.Correctness`
re-exports this same class, and the names, values and labels are unchanged, so there is no
migration. Keep the labels implicit (derived from the names): an explicit label would change the
choices of every field that uses this class.

Not to be confused with `education.challenges.Correctness` (lowercase `correct`/`incorrect`), the
challenge grader's verdict. `education.services` imports both and keeps this one under the alias
`EvidenceResult`. They are different vocabularies; do not merge them.
"""

from django.db import models


class Correctness(models.TextChoices):
    CORRECT = "CORRECT"
    INCORRECT = "INCORRECT"
    PARTIAL = "PARTIAL"
    NOT_APPLICABLE = "NOT_APPLICABLE"
