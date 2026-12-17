"""`FakeAle`: an in-memory `ale.v0` port for consumers' tests (NGE contract v0 §5.5).

DAD and other consumers develop against this until Phase 3. It implements exactly the two `ale.v0`
functions with the same signatures, is deterministic, and keeps no state outside the instance.
Answers are folded with the same pure mastery functions as `mastery.apply_evidence`, and decided
by the same pure core as the real port (`ale.build_skills`, `ale.choose`), so the fake cannot
drift from the engine: both are checked against `tests/contracts/ale-v0.json`.

A child is any object with `pk` and `age_band` (a real `ChildProfile` works). Nothing touches the
database.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from datetime import UTC, datetime, timedelta

from . import ale, director, mastery

_DEFAULT_REALM = "fake-realm"


class FakeAle:
    def __init__(
        self,
        *,
        enabled: bool = True,
        subjects: Mapping[str, str] | None = None,
        mechanics: Mapping[str, Sequence[str]] | None = None,
        catalog: Iterable[str] = (),
        adventures: Iterable[Mapping] = (),
    ):
        """`subjects`: objective code -> subject. `mechanics`: mechanic id -> skill codes, as the
        EML port would resolve them (unknown ids resolve to nothing). `catalog`: the catalog's
        `LearningObjective` codes beyond the curriculum (the curriculum and `subjects` are
        always known). `adventures`: authored adventures as `{"world", "ageBands",
        "objectives", "active"}` (the objective codes their steps practise)."""
        self.enabled = enabled
        self.subjects = dict(subjects or {})
        self.mechanics = {k: list(v) for k, v in (mechanics or {}).items()}
        self.steps = [
            (list(a.get("objectives", ())), list(a.get("ageBands", ())), a.get("world"))
            for a in adventures
            if a.get("active", True)
        ]
        self.catalog = frozenset(
            {*catalog, *self.subjects, *(skill.id for skill in director.SKILLS)}
        )
        self._answers: dict[object, list[tuple[str, str, int, str, datetime]]] = defaultdict(list)
        self._adaptive: dict[object, bool] = {}

    # --- setup ----------------------------------------------------------------------------------

    def set_adaptive(self, child, enabled: bool) -> None:
        self._adaptive[child.pk] = enabled

    def record_outcome(self, child, record, *, realm: str | None = None) -> dict:
        """Feed one `lai.mechanic-outcome` v0 record, read by the real `ale.read_outcome`, as
        the evidence it stands for (codes outside the catalog are left out). Returns the
        reading. In memory only."""
        reading = ale.read_outcome(record, known=self.catalog)
        at = datetime.fromisoformat(reading["observedAt"])
        for entry in reading["evidence"]:
            self.answer(
                child,
                entry["objective"],
                entry["result"],
                entry["supportLevel"],
                realm=realm,
                at=at,
            )
        return reading

    def answer(self, child, code: str, result: str, support: int = 0, *, realm=None, at=None):
        """Record one server-graded answer (`result`: CORRECT, INCORRECT or PARTIAL)."""
        answers = self._answers[child.pk]
        at = at or (
            answers[-1][4] + timedelta(minutes=1) if answers else datetime(2000, 1, 1, tzinfo=UTC)
        )
        answers.append((code, result, support, realm or _DEFAULT_REALM, at))

    # --- the port -------------------------------------------------------------------------------

    def _gate(self, child) -> str | None:
        if not self.enabled:
            return "DISABLED"
        if not self._adaptive.get(child.pk, True):
            return "ADAPTIVE_OFF"
        return None

    def adaptive_enabled(self, child) -> bool | None:
        """As `ale.adaptive_enabled`: True, False (ADAPTIVE_OFF) or None (disabled)."""
        reason = self._gate(child)
        return {None: True, "ADAPTIVE_OFF": False}.get(reason)

    def _skills(self, child, now: datetime | None, offered: Sequence[str] = ()) -> list[dict]:
        counts: dict[str, dict] = {}
        results: dict[str, list[tuple[str, int]]] = defaultdict(list)
        realms: dict[str, set[str]] = defaultdict(set)
        latest = None
        answers = [a for a in self._answers[child.pk] if a[0] in self.catalog]
        for code, result, support, realm, at in sorted(answers, key=lambda a: a[4]):
            counts[code] = mastery.next_skill_progress_counts(
                counts.get(code), result.lower(), support, at.astimezone(UTC).isoformat()
            )
            results[code].insert(0, (result, support))
            realms[code].add(realm)
            latest = at
        patterns = {code: mastery.compute_error_pattern(c) for code, c in counts.items()}
        moment = now or latest or datetime(2000, 1, 1, tzinfo=UTC)
        extra = [
            c for c in [*sorted(counts), *offered] if c in self.catalog and c not in ale.CURRICULUM
        ]
        return ale.build_skills(
            child.age_band,
            counts=counts,
            patterns=patterns,
            results=results,
            realms=realms,
            subjects=self.subjects,
            now_iso=moment.isoformat(),
            extra=extra,
            curriculum=ale.curriculum_from(
                self.steps, [*director.skills_for_age_band(child.age_band), *extra]
            ),
        )

    def learner_state(self, child, *, now: datetime | None = None) -> dict:
        reason = self._gate(child)
        if reason is not None:
            adaptive = False if reason == "ADAPTIVE_OFF" else None
            return ale.without_recommendation(ale.fallback(reason, adaptive=adaptive))
        return ale.state_body(self._skills(child, now))

    def recommend(self, child, request, *, now: datetime | None = None) -> dict:
        objectives, mechanic_ids = ale.normalize_request(request)
        reason = self._gate(child)
        if reason is not None:
            adaptive = False if reason == "ADAPTIVE_OFF" else None
            return ale.fallback(reason, objectives, adaptive=adaptive)
        raw = {mid: self.mechanics.get(mid, []) for mid in mechanic_ids}
        resolved = ale.known_only(raw, self.catalog)
        offered = [c for c in [*objectives, *ale.flatten(resolved)] if c in self.catalog]
        body = ale.state_body(self._skills(child, now, offered))
        return {**body, "recommendation": ale.choose(body["skills"], objectives, resolved)}
