"""The erasure tombstone (GE-109, D6 Option A): an erased source never returns in reconciliation.

Each test names the mutant it exists to fail (GE-109 plan, section 7).
Counts and synthetic ids only."""

import re
import uuid
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command
from django.utils.timezone import now

from apps.core.tests.test_django_admin import make_admin
from apps.game_sessions import play
from apps.scoring import collectors, erasure, ledger, reconcile
from apps.scoring.contracts import Currency, ScoringFact, SourceKind, Trust, idempotency_key
from apps.scoring.models import AwardLedgerEntry, ProgressionProjection, ScoringErasure
from apps.scoring.rules import AwardDecision
from apps.users.models import ChildProfile

from .test_collectors_and_reconcile import answer_chest, complete_quest, entries, sync

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

_staff = iter(range(1000))


def superuser():
    user, _ = make_admin(f"erasure-staff-{next(_staff)}", superuser=True)
    return user


def tombstone(child):
    return ScoringErasure.objects.filter(child=child).first()


def planned_for(kind, ref, currency=Currency.XP):
    fact = ScoringFact(kind, ref, Trust.SERVER_BOUNDED, now(), scope_key="s")
    decision = AwardDecision(
        "r", currency, 10, "g", idempotency_key(fact.source_kind, ref, currency, "g")
    )
    return ledger.Planned(fact, decision)


# --- Reconciliation honours the tombstone ----------------------------------------------------


def test_erased_sources_do_not_return_but_new_ones_do(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    sync(child)
    assert entries(child)
    ledger.erase_child_scoring(child)
    assert entries(child) == []
    sync(child)
    assert entries(child) == []  # mutant: plan ignores the tombstone
    complete_quest(child, treasure.quest)  # new play after the erase earns as normal
    sync(child)
    assert [e.source_ref for e in entries(child, SourceKind.QUEST_COMPLETED)] == [
        treasure.quest.slug
    ]


def test_every_source_kind_a_collector_emits_is_tombstoned(families, monkeypatch):
    child = families.a1
    facts = [
        ScoringFact(kind, f"ref-{kind.value}", Trust.SERVER_BOUNDED, now()) for kind in SourceKind
    ]
    monkeypatch.setattr(collectors, "_extra", [lambda _child: facts])
    ledger.erase_child_scoring(child)
    stored = set(tombstone(child).source_hashes)
    expected = {erasure.source_hash(f.source_kind, f.source_ref) for f in facts}
    assert expected <= stored  # mutant: one kind omitted from the hash set
    assert len(expected) == len(list(SourceKind))


def test_erase_while_scoring_is_off_then_enable_and_backfill(treasure, enable_scoring, dev_policy):
    child = treasure.families.a1
    answer_chest(treasure)
    complete_quest(child, treasure.quest)
    # Scoring was on only for the fixture; erase needs no active policy and still writes.
    ledger.erase_child_scoring(child)
    assert tombstone(child).source_hashes  # mutant: tombstone written only when a policy is active
    sync(child)
    assert entries(child) == []


def test_a_second_erase_merges_and_never_shrinks(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    sync(child)
    ledger.erase_child_scoring(child)
    first = set(tombstone(child).source_hashes)
    first_at = tombstone(child).first_erased_at
    complete_quest(child, treasure.quest)
    sync(child)
    ledger.erase_child_scoring(child)
    second = tombstone(child)
    assert first < set(second.source_hashes)  # mutant: second erase replaces the set
    assert second.first_erased_at == first_at and second.erase_count == 2
    ledger.erase_child_scoring(child)  # idempotent: nothing new, nothing lost
    assert set(tombstone(child).source_hashes) == set(second.source_hashes)


def test_a_plan_made_before_the_erase_writes_nothing_from_erased_sources(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    _, planned = reconcile.plan(child, scoring)
    assert planned
    ledger.erase_child_scoring(child)
    assert ledger.record_awards(child, scoring, planned) == []  # mutant: check only in plan
    assert entries(child) == []
    assert not ProgressionProjection.objects.filter(child=child).exists()


def test_the_tombstone_is_by_source_not_by_award_key_or_currency(families, scoring):
    child = families.a1
    ledger.record_awards(child, scoring, [planned_for(SourceKind.QUEST_COMPLETED, "q1")])
    ledger.erase_child_scoring(child)
    other = planned_for(SourceKind.QUEST_COMPLETED, "q1", currency=Currency.LEARNING_POINTS)
    assert ledger.record_awards(child, scoring, [other]) == []  # mutant: hash of the award key
    fresh = planned_for(SourceKind.QUEST_COMPLETED, "q2")
    assert len(ledger.record_awards(child, scoring, [fresh])) == 1


def test_a_ledger_entry_whose_source_no_longer_collects_stays_erased(families, grant):
    child = families.a1
    grant(child, ref="retired-quest")  # no collector emits it
    ledger.erase_child_scoring(child)
    wanted = erasure.source_hash(SourceKind.QUEST_COMPLETED, "retired-quest")
    assert wanted in tombstone(child).source_hashes  # mutant: hash set from collect() only


def test_long_source_refs_are_hashed_as_stored(families, scoring):
    child = families.a1
    long_ref = "x" * 260
    ledger.record_awards(child, scoring, [planned_for(SourceKind.QUEST_COMPLETED, long_ref)])
    ledger.erase_child_scoring(child)
    again = planned_for(SourceKind.QUEST_COMPLETED, long_ref)
    assert ledger.record_awards(child, scoring, [again]) == []


def test_a_replay_of_an_erased_source_earns_nothing_and_stays_playable(treasure, scoring):
    child = treasure.families.a1
    assert answer_chest(treasure).correct
    sync(child)
    ledger.erase_child_scoring(child)
    # The chest stays open as before (play is untouched) and the region is still playable.
    with pytest.raises(play.ChestAlreadyOpen):
        answer_chest(treasure, seed=11)
    assert play.start_or_resume_region_session(child, treasure.region)[0].is_open
    sync(child)
    assert entries(child) == []  # mutant: replay path ignores the tombstone


def test_rebuild_and_reconcile_never_touch_the_tombstone(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    ledger.erase_child_scoring(child)
    before = tombstone(child)
    snapshot = (before.pk, tuple(before.source_hashes), before.erase_count, before.last_erased_at)
    sync(child)
    ledger.rebuild_projection(child)
    call_command("scoring_reconcile", stdout=StringIO())
    call_command("scoring_verify_projections", "--rebuild", stdout=StringIO())
    after = tombstone(child)
    assert (after.pk, tuple(after.source_hashes), after.erase_count, after.last_erased_at) == (
        snapshot
    )  # mutant: rebuild deletes the tombstone


# --- Corrections and locks -------------------------------------------------------------------


def test_a_staff_reversal_after_an_erase_does_nothing(families, grant):
    child = families.a1
    entry = grant(child, amount=100)
    ledger.erase_child_scoring(child)
    with pytest.raises(ledger.CorrectionRefused):
        ledger.record_correction(entry, -10, "fix", superuser())
    assert not AwardLedgerEntry.objects.filter(child=child).exists()
    assert not ProgressionProjection.objects.filter(child=child).exists()


def test_a_writer_for_a_deleted_child_writes_nothing(families, scoring):
    child = families.a1
    planned = [planned_for(SourceKind.QUEST_COMPLETED, "q1")]
    ChildProfile.objects.filter(pk=child.pk).delete()
    assert ledger.record_awards(child, scoring, planned) == []


# --- Deletion, privacy, exposure -------------------------------------------------------------


def test_deleting_the_child_removes_the_tombstone(families, grant):
    child = families.a1
    grant(child)
    ledger.erase_child_scoring(child)
    other = families.b1
    grant(other, ref="b")
    ledger.erase_child_scoring(other)
    ChildProfile.objects.filter(pk=child.pk).delete()  # mutant: SET_NULL not cascade
    assert not ScoringErasure.objects.filter(child_id=child.pk).exists()
    assert ScoringErasure.objects.filter(child=other).exists()


def test_deleting_through_the_service_removes_the_tombstone(families, grant):
    from apps.users import deletion

    child = families.a1
    grant(child)
    ledger.erase_child_scoring(child)
    deletion.delete_child_profile(families.a, child.pk)
    assert not ScoringErasure.objects.filter(child_id=child.pk).exists()


def test_the_tombstone_holds_only_hashes_and_one_row_per_child(families, grant):
    child = families.a1
    grant(child, ref="Zinnia-A1")  # a child-looking string must never be stored
    ledger.erase_child_scoring(child)
    ledger.erase_child_scoring(child)
    assert ScoringErasure.objects.filter(child=child).count() == 1
    assert all(re.fullmatch(r"[0-9a-f]{64}", h) for h in tombstone(child).source_hashes)
    assert "Zinnia" not in str(tombstone(child).__dict__)


def test_the_tombstone_is_not_exposed_anywhere():
    from django.contrib import admin

    assert ScoringErasure not in admin.site._registry  # mutant: model registered in admin
    root = Path(__file__).resolve().parents[1]
    for name in ("views.py", "projections.py", "insights.py", "contracts.py"):
        assert "ScoringErasure" not in (root / name).read_text(encoding="utf-8")
    assert "scoring.ScoringErasure" in (
        Path(__file__).resolve().parents[4] / "docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md"
    ).read_text(encoding="utf-8")


def test_every_source_ref_for_a_populated_child_is_not_a_per_child_id(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    complete_quest(child, treasure.quest)
    sync(child)
    from apps.game_sessions.models import AdventureSession

    sessions = AdventureSession.objects.for_child(child).values_list("pk", flat=True)
    awards = AwardLedgerEntry.objects.for_child(child).values_list("pk", flat=True)
    per_child = {str(pk) for pk in (*sessions, *awards)}
    refs = [f.source_ref for f in collectors.collect(child)]
    assert refs
    for ref in refs:  # mutant: a collector emitting a row id as source_ref
        assert ref not in per_child
        for part in ref.split("/"):
            with pytest.raises(ValueError):
                uuid.UUID(part)


# --- Staff commands --------------------------------------------------------------------------


def run(command, *args):
    out = StringIO()
    call_command(command, *args, stdout=out)
    return out.getvalue()


def test_staff_erase_and_clear_need_a_superuser_and_a_reason(families, grant):
    child = families.a1
    grant(child)
    staff = superuser()
    cid = str(child.pk)
    for command in ("scoring_erase_child", "scoring_clear_erasure"):
        with pytest.raises(CommandError):
            run(command, cid, "--staff", "nobody", "--reason", "parent request")
        with pytest.raises(CommandError):
            run(command, cid, "--staff", staff.admin_username, "--reason", "  ")
        with pytest.raises(CommandError):
            run(command, "not-a-uuid", "--staff", staff.admin_username, "--reason", "x")
    assert AwardLedgerEntry.objects.filter(child=child).exists()  # nothing happened
    assert tombstone(child) is None


def test_staff_erase_then_clear_is_all_or_nothing_and_logs_counts_only(families, grant, scoring):
    child = families.a1
    grant(child, ref="one")
    grant(child, ref="two")
    staff = superuser()
    args = (str(child.pk), "--staff", staff.admin_username, "--reason", "parent request")
    erased = run("scoring_erase_child", *args)
    assert "Erased 2 entries; 2 sources" in erased
    assert str(child.pk) not in erased and child.nickname not in erased
    assert entries(child) == []
    cleared = run("scoring_clear_erasure", *args)
    assert "2 sources can be derived again" in cleared
    assert str(child.pk) not in cleared
    assert tombstone(child) is None  # no per-source restore exists
    assert run("scoring_clear_erasure", *args).count("0 sources") == 1  # idempotent


def test_plan_itself_drops_erased_sources(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    assert reconcile.plan(child, scoring)[1]
    ledger.erase_child_scoring(child)
    facts, planned = reconcile.plan(child, scoring)
    assert planned == []  # mutant: plan ignores the tombstone (the write check alone is not enough)
    assert facts == 0


def test_a_second_erase_keeps_a_source_that_no_longer_collects(families, grant):
    child = families.a1
    grant(child, ref="retired-quest")
    ledger.erase_child_scoring(child)  # the ledger row is gone and nothing collects it now
    ledger.erase_child_scoring(child)
    wanted = erasure.source_hash(SourceKind.QUEST_COMPLETED, "retired-quest")
    assert wanted in tombstone(child).source_hashes  # mutant: second erase replaces the set


def test_erasing_a_deleted_child_does_nothing(families):
    child = families.a1
    ChildProfile.objects.filter(pk=child.pk).delete()
    result = ledger.erase_child_scoring(child)
    assert (result.entries, result.sources) == (0, 0)
    assert not ScoringErasure.objects.filter(child_id=child.pk).exists()


def test_the_child_row_is_locked_for_update(families):
    from django.db import connection, transaction
    from django.test.utils import CaptureQueriesContext

    child = families.a1
    with transaction.atomic(), CaptureQueriesContext(connection) as queries:
        assert ledger._lock_child_scoring(child) is True
    locking = [q["sql"] for q in queries if "FOR UPDATE" in q["sql"]]
    # mutant: select_for_update removed from the lock helper
    assert locking and all("users_childprofile" in sql for sql in locking)


def test_two_kinds_with_one_ref_hash_differently_and_neither_erases_the_other(families, scoring):
    child = families.a1
    a = erasure.source_hash(SourceKind.QUEST_COMPLETED, "same-ref")
    b = erasure.source_hash(SourceKind.REWARD_RULE_GRANTED, "same-ref")
    assert a != b  # mutant: the source kind dropped from the hash
    ledger.record_awards(child, scoring, [planned_for(SourceKind.QUEST_COMPLETED, "same-ref")])
    ledger.erase_child_scoring(child)
    other = planned_for(SourceKind.REWARD_RULE_GRANTED, "same-ref")
    assert len(ledger.record_awards(child, scoring, [other])) == 1
    again = planned_for(SourceKind.QUEST_COMPLETED, "same-ref")
    assert ledger.record_awards(child, scoring, [again]) == []


def test_a_reversal_locks_the_child_row_first_then_the_entry_then_the_projection(families, grant):
    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    child = families.a1
    entry = grant(child, amount=100)
    with CaptureQueriesContext(connection) as queries:
        ledger.record_correction(entry, -10, "fix", superuser())
    locks = [q["sql"] for q in queries if "FOR UPDATE" in q["sql"]]
    tables = [
        next(
            t
            for t in (
                "users_childprofile",
                "scoring_awardledgerentry",
                "scoring_progressionprojection",
            )
            if t in sql
        )
        for sql in locks
    ]
    # mutant: the reversal does not take the child row first
    assert tables == [
        "users_childprofile",
        "scoring_awardledgerentry",
        "scoring_progressionprojection",
    ]
