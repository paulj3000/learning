"""One-time back-fill of `BRIDGE_REPAIRED` for children who mended the bridge (LAI-NAV-09, D14).

Owner decision D14 (2026-12-08): prepare and test a back-fill for children who legitimately
completed a bridge-repair adventure but lack the `BRIDGE_REPAIRED` world state. **It is never
run against a deployed database without a separate owner authorization**; the command is a dry
run unless `--apply` is given.

Evidence is read only from rows Django writes, never from a world change by itself and never from
the 3D Beat the Tide trial (whose browser write is retired by D13):

- `adventure`: a COMPLETED `AdventureSession` of a registered `BRIDGE_REPAIRED` producer
  (`protected_changes.lookup`: three-planks-for-the-bridge, repair-the-moonlight-bridge and, from
  #286 `aedba2a5`, the-tide-gate-calculation) whose action trail reached the producing step. This
  is the same proof the generic POST demands. Recommended as the only eligible class.
- `tide-gate-before-two-stage`: a COMPLETED session of the-tide-gate-calculation that never
  reached `bridge-mended` (it finished before `aedba2a5` made the mission two-stage, and recorded
  `TIDE_GATE_SET` only). Reported with counts; recorded only with `include_legacy_tide_gate`,
  which the owner decides at `--apply` time.

Properties:
- per child, under the child row lock;
- idempotent: `record_world_change` is unique on (child, location, key), and a child who already
  has the key at its place is counted as `already_had`;
- never deletes or edits a row; existing rows, whatever wrote them, are kept;
- grants no reward, ledger entry, quest or discovery (no reward path is called);
- the written row carries `payload.backfill` (`BACKFILL_MARK`) and its evidence session, so
  `rollback` removes exactly what this wrote and nothing else.

The report is counts only: no names, ids or free text.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from django.db import transaction

from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.users.services import iter_child_profile_ids_for_system, lock_child_profile_for_system

from . import protected_changes as protected
from .client_changes import _step_reached
from .models import WorldChange
from .services import record_world_change

KEY = "BRIDGE_REPAIRED"
BACKFILL_MARK = "LAI-NAV-09"
ADVENTURE_CLASS = "adventure"
LEGACY_CLASS = "tide-gate-before-two-stage"
LEGACY_TEMPLATE = "the-tide-gate-calculation"


@dataclass
class ClassReport:
    eligible: int = 0
    recorded: int = 0


@dataclass
class BackfillReport:
    apply: bool = False
    include_legacy_tide_gate: bool = False
    children_scanned: int = 0
    already_had: int = 0
    #: Children with the key at another place: not counted by the game, never changed here.
    misplaced_rows: int = 0
    #: Producing adventure slug (and step) -> qualifying evidence, for the owner's review.
    evidence: dict[str, str] = field(default_factory=dict)
    classes: dict[str, ClassReport] = field(default_factory=dict)
    by_adventure: dict[str, int] = field(default_factory=dict)

    def cls(self, name: str) -> ClassReport:
        return self.classes.setdefault(name, ClassReport())


def producers() -> list[protected.Producer]:
    entry = protected.lookup(KEY)
    if entry is None:
        raise LookupError(f"{KEY} is not a protected key: the back-fill needs LAI-NAV-09")
    return sorted(
        (p for p in entry.producers if p.kind == protected.ADVENTURE), key=lambda p: p.slug
    )


def _completed(child, slug: str):
    return (
        AdventureSession.objects.for_child(child)
        .filter(kind=SessionKind.ADVENTURE, status=SessionStatus.COMPLETED, adventure__slug=slug)
        .order_by("completed_at", "pk")
    )


def _evidence(child, wanted: list[protected.Producer], *, legacy: bool):
    """(class, adventure slug, session) for the child's first qualifying completion, or None."""
    for producer in wanted:
        for session in _completed(child, producer.slug):
            if _step_reached(session, producer.step_id):
                return ADVENTURE_CLASS, producer.slug, session
    if legacy:
        for session in _completed(child, LEGACY_TEMPLATE):
            return LEGACY_CLASS, LEGACY_TEMPLATE, session
    return None


def _backfill_child(child_id, wanted, location, change_type, report, *, apply, include_legacy):
    with transaction.atomic():
        child = lock_child_profile_for_system(child_id)
        report.children_scanned += 1
        rows = set(
            WorldChange.objects.for_child(child)
            .filter(change_key=KEY)
            .values_list("location_slug", flat=True)
        )
        if location in rows:
            report.already_had += 1
            return
        if rows:
            report.misplaced_rows += 1
        found = _evidence(child, wanted, legacy=True)
        if found is None:
            return
        cls, slug, session = found
        counts = report.cls(cls)
        counts.eligible += 1
        report.by_adventure[slug] = report.by_adventure.get(slug, 0) + 1
        if not apply or (cls == LEGACY_CLASS and not include_legacy):
            return
        _row, created = record_world_change(
            child,
            location_slug=location,
            change_type=change_type,
            change_key=KEY,
            payload={"backfill": BACKFILL_MARK, "evidence": cls},
            source_session=session,
        )
        counts.recorded += 1 if created else 0


def backfill_bridge_repairs(
    *, apply: bool = False, include_legacy_tide_gate: bool = False
) -> BackfillReport:
    """Record `BRIDGE_REPAIRED` for every child with evidence and no row. Dry run by default."""
    wanted = producers()
    entry = protected.lookup(KEY)
    report = BackfillReport(apply=apply, include_legacy_tide_gate=include_legacy_tide_gate)
    report.cls(ADVENTURE_CLASS)
    report.cls(LEGACY_CLASS)
    for p in wanted:
        report.evidence[p.slug] = f"COMPLETED session that reached step {p.step_id}"
    report.evidence[f"{LEGACY_TEMPLATE} ({LEGACY_CLASS})"] = (
        "COMPLETED session that never reached bridge-mended (finished before the two-stage "
        "mission; recorded TIDE_GATE_SET only)"
    )
    for child_id in iter_child_profile_ids_for_system():
        _backfill_child(
            child_id,
            wanted,
            entry.location_slug,
            entry.change_type,
            report,
            apply=apply,
            include_legacy=include_legacy_tide_gate,
        )
    return report


def rollback_bridge_backfill(*, apply: bool = False) -> int:
    """Remove only the rows this back-fill wrote. Returns how many (would be) removed."""
    rows = WorldChange.objects.filter(change_key=KEY, payload__backfill=BACKFILL_MARK)
    count = rows.count()
    if apply:
        rows.delete()
    return count
