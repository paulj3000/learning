"""`FakeRegistry`: the EML `eml.v0` fake for ALE and DAD development (contract v0 section 6).

It implements exactly the v0 functions (`registry`, `definition`, `register`, `check_answer`) and is
deterministic. It is the real `Registry` class without the flag and without the module's global
instance, preloaded with the same initial library (`mechanics.build_initial`), so it cannot drift
from the real port. `tests/contracts/eml-v0.json` is checked against both
(`apps/regions/tests/test_mechanics_contract.py`).

Two test-only extras, for a consumer that needs a fixed verdict without authoring a config:
- `script(mechanic_id, outcome)` makes every later `check_answer` for that mechanic return
  `outcome`, whatever the config and submission;
- `calls` records each `check_answer` as `(mechanic_id, outcome)`, with no answer or config.
"""

from . import mechanics


class FakeRegistry(mechanics.Registry):
    def __init__(self) -> None:
        super().__init__()
        mechanics.build_initial(self)
        self._scripted: dict[str, str] = {}
        self.calls: list[tuple[str, str]] = []

    def script(self, mechanic_id: str, outcome: str) -> None:
        allowed = self.definition(mechanic_id).outcomes
        if outcome not in allowed:
            raise ValueError(f"{mechanic_id} never reports {outcome!r}; it reports {allowed}")
        self._scripted[mechanic_id] = outcome

    def check_answer(self, mechanic_id, config, submission) -> mechanics.MechanicOutcome:
        if mechanic_id in self._scripted:
            self.definition(mechanic_id)
            result = mechanics.MechanicOutcome(mechanic_id, self._scripted[mechanic_id])
        else:
            result = super().check_answer(mechanic_id, config, submission)
        self.calls.append((result.mechanic_id, result.outcome))
        return result
