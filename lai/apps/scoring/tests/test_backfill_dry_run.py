"""The backfill dry run (GE-109, D10): counts only, writes nothing, honours erased sources.

Local and test databases only. A production backfill is a separate explicit owner approval."""

from io import StringIO

import pytest
from django.core.management import call_command
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.scoring import ledger, reconcile
from apps.scoring.models import AwardLedgerEntry, ProgressionProjection, ScoringErasure

from .test_collectors_and_reconcile import answer_chest, complete_quest, sync

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def run(*args):
    out = StringIO()
    call_command("scoring_reconcile", *args, stdout=out)
    return out.getvalue()


def test_a_dry_run_reports_counts_and_writes_nothing(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    complete_quest(child, treasure.quest)
    with CaptureQueriesContext(connection) as queries:
        report = reconcile.dry_run(child, scoring)
    assert report.would_record > 0 and report.facts > 0 and report.skipped_erased == 0
    assert sum(n for _, n in report.by_currency) == report.would_record
    assert not AwardLedgerEntry.objects.exists()
    assert not ProgressionProjection.objects.exists()
    assert not ScoringErasure.objects.exists()
    writes = [
        q["sql"]
        for q in queries
        if q["sql"].lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE"))
        or "FOR UPDATE" in q["sql"]
    ]
    assert writes == []  # mutant: the dry run writes or locks


def test_the_dry_run_matches_what_the_real_run_records_and_a_second_run_is_zero(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    complete_quest(child, treasure.quest)
    expected = reconcile.dry_run(child, scoring)
    actual = sync(child).new_entries
    assert expected.would_record == len(actual)  # mutant: counts planned, not what is new
    assert expected.would_record > 0
    again = reconcile.dry_run(child, scoring)
    assert (again.would_record, again.by_currency) == (0, ())
    assert again.facts == expected.facts


def test_the_dry_run_skips_erased_sources_and_counts_new_play(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    sync(child)
    ledger.erase_child_scoring(child)
    report = reconcile.dry_run(child, scoring)
    assert report.skipped_erased > 0 and report.would_record == 0  # mutant: ignores the tombstone
    complete_quest(child, treasure.quest)
    after = reconcile.dry_run(child, scoring)
    assert after.would_record > 0 and after.skipped_erased == report.skipped_erased


def test_the_command_prints_counts_only(treasure, scoring):
    child = treasure.families.a1
    answer_chest(treasure)
    text = run("--dry-run")
    assert "Dry run, nothing written." in text and "would record" in text
    assert "By currency:" in text and "erased sources" in text
    assert str(child.pk) not in text and child.nickname not in text
    assert not AwardLedgerEntry.objects.exists()
    run()
    assert "would record 0 award(s)" in run("--dry-run")


def test_the_dry_run_command_refuses_while_scoring_is_off(treasure, dev_policy):
    from django.core.management import CommandError

    with pytest.raises(CommandError):
        run("--dry-run")


def test_the_command_output_names_no_child_at_all(treasure, scoring):
    """Counts only: no child's id or nickname, for every child in the run (two or more, one with
    erased sources), not just the first."""
    f = treasure.families
    answer_chest(treasure, child=f.a1)
    sync(f.a1)
    ledger.erase_child_scoring(f.a1)  # a1 has erased sources
    complete_quest(f.a2, treasure.quest)  # a2 has awards to record
    complete_quest(f.b1, treasure.quest)
    text = run("--dry-run")
    assert "3" in text or "4" in text  # several children were considered
    for child in (f.a1, f.a2, f.b1, f.b2):
        # mutant: the output prints a child's id
        assert str(child.pk) not in text
        assert child.nickname not in text


def test_a_source_reachable_twice_counts_once(families, scoring, monkeypatch):
    from django.utils.timezone import now

    from apps.scoring import collectors
    from apps.scoring.contracts import ScoringFact, SourceKind, Trust

    child = families.a1
    fact = ScoringFact(SourceKind.QUEST_COMPLETED, "dup-ref", Trust.SERVER_BOUNDED, now())
    monkeypatch.setattr(collectors, "_extra", [lambda _child: [fact]])
    once = reconcile.dry_run(child, scoring)
    monkeypatch.setattr(collectors, "_extra", [lambda _child: [fact, fact]])
    twice = reconcile.dry_run(child, scoring)
    assert once.would_record > 0
    # mutant: de-duplicating only against the ledger, not within the plan
    assert twice.would_record == once.would_record
    assert twice.by_currency == once.by_currency
    assert len(sync(child).new_entries) == once.would_record
