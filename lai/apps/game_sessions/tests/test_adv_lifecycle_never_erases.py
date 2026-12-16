"""LAI-ADV-LIFECYCLE-01 directive, "never erased" (QA-STAB-01, LAI-11), over every child table.

The directive lists what a restart or a replay must never erase: mastery and AI learning
profiles, completion history, achievements, permanent world changes, unlocks, permanent rewards
and parent dashboard history. The existing lifecycle tests pin the tables each of them names
(world changes, granted rules, inventory, the award ledger, skill evidence and progress, story
artifacts). This file pins the rest, without naming them: it snapshots EVERY table that holds
this child's rows, found from the model graph (a foreign key to `ChildProfile`, or one hop
through a model that has one, such as `AdventureAction` through its session; not only
`ChildOwnedModel`), drives the real entry contract (`entry/start-over/` and
`entry/play-again/`, ADR-085), and checks that

1. no row of any of those tables is deleted, and
2. no row outside the attempt's own table is changed or added.

A child table added later is covered the moment it exists; one that a new attempt must
legitimately write has to be added to `ATTEMPT_TABLES` here, with its reason.
"""

import datetime as dt

import pytest
from django.apps import apps as django_apps
from django.db.models import Q
from django.utils import timezone

from apps.education.models import LearningPreferences
from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.progression.models import NpcRelationship, RelationshipLevel, StoryProgress
from apps.users.models import ChildProfile

from .test_adventure_lifecycle import act, completed_once, play_from, started

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

#: The tables a Start Over or a Play Again may write: the attempt itself (the new session, and
#: the old one set to ABANDONED). Every other child-owned table must come through unchanged.
ATTEMPT_TABLES = {"game_sessions.AdventureSession"}

#: Tables these tests make sure hold rows for the child, so the snapshot is never vacuous: what
#: the adventure itself writes, and the directive's other named records, seeded below.
MUST_HAVE_ROWS = {
    "progression.WorldChange",
    "progression.WorldState",
    "inventory.GrantedRule",
    "education.SkillEvidence",
    "education.SkillProgress",
    "education.LearningPreferences",
    "progression.StoryProgress",
    "progression.NpcRelationship",
    "game_sessions.AdventureAction",  # the answer history, reached only through its session
}

#: Tables that hold child rows without being `ChildOwnedModel` (LAI-12's review of #505): the
#: model-graph walk must keep finding them.
NOT_CHILD_OWNED = {
    "game_sessions.AdventureAction",
    "game_sessions.CoopParticipant",
    "ai.AIUsageCounter",
}


def _to_child(model) -> list[str]:
    """The names of `model`'s foreign keys (and one-to-ones) that point at a child profile."""
    return [
        field.name
        for field in model._meta.concrete_fields
        if field.is_relation and field.related_model is ChildProfile
    ]


def child_paths() -> dict[type, list[str]]:
    """Every concrete model with this child's rows, and the lookups that reach the child: a key
    to `ChildProfile` itself, or one hop through a model that has one."""
    paths: dict[type, list[str]] = {}
    for model in django_apps.get_models():
        if model._meta.abstract or model is ChildProfile:
            continue
        found = list(_to_child(model))
        for field in model._meta.concrete_fields:
            if field.is_relation and field.related_model not in (None, ChildProfile):
                found += [f"{field.name}__{hop}" for hop in _to_child(field.related_model)]
        if found:
            paths[model] = found
    return paths


def child_tables():
    return list(child_paths())


def snapshot(child) -> dict[str, dict]:
    """Every row that belongs to this child, by table and primary key, with all its values."""
    return {
        model._meta.label: {row["pk"]: row for row in _rows(model, lookups, child)}
        for model, lookups in child_paths().items()
    }


def _rows(model, lookups, child):
    fields = [field.attname for field in model._meta.concrete_fields]
    belongs = Q()
    for lookup in lookups:
        belongs |= Q(**{lookup: child})
    return [
        {"pk": values[model._meta.pk.attname], **values}
        for values in model.objects.filter(belongs).distinct().values(*fields)
    ]


def seed_profile_records(client, child) -> None:
    """The directive's records an adventure does not write: the AI learning profile, a story's
    progress, an NPC friendship, and the place checkpoint (unlock and scene state)."""
    now = timezone.now() - dt.timedelta(hours=1)
    LearningPreferences.objects.update_or_create(child=child, defaults={"adaptive_enabled": False})
    StoryProgress.objects.create(
        child=child,
        story_slug="dragon-of-ember-mountain",
        current_chapter_id="chapter-2",
        started_at=now,
        last_played_at=now,
    )
    NpcRelationship.objects.create(
        child=child,
        npc_id="pip",
        relationship_points=7,
        relationship_level=RelationshipLevel.FRIEND,
        first_met_at=now,
        last_interacted_at=now,
    )
    saved = client.patch(
        f"/api/v1/children/{child.pk}/world-state/",
        '{"lastCheckpointId": "bay:dock"}',
        content_type="application/json",
    )
    assert saved.status_code == 200, saved.content


def assert_nothing_erased_or_changed(before: dict, after: dict) -> None:
    for table, rows in before.items():
        lost = set(rows) - set(after[table])
        assert not lost, f"{table}: rows deleted by the lifecycle: {sorted(map(str, lost))}"
        if table in ATTEMPT_TABLES:
            continue
        changed = [pk for pk, row in rows.items() if after[table][pk] != row]
        assert not changed, f"{table}: rows changed by the lifecycle: {sorted(map(str, changed))}"
        added = set(after[table]) - set(rows)
        assert not added, f"{table}: rows added by the lifecycle: {sorted(map(str, added))}"


def assert_not_vacuous(state: dict) -> None:
    empty = sorted(table for table in MUST_HAVE_ROWS if not state.get(table))
    assert not empty, f"the snapshot holds no rows in {empty}"


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


def test_start_over_erases_and_changes_nothing_outside_the_attempt(a):
    client, child = a
    completed_once(client, child)  # completion history, the world change, the reward, mastery
    seed_profile_records(client, child)
    replay = act(client, child, "play-again")
    assert replay.status_code == 201, replay.content
    session_id = replay.json()["session"]["session"]["id"]  # an unfinished replay
    play_from(client, child, session_id, "inspect-bridge", stop_before="order-planks")
    before = snapshot(child)
    assert_not_vacuous(before)

    response = act(client, child, "start-over", sessionId=session_id)
    assert response.status_code == 201, response.content

    after = snapshot(child)
    assert_nothing_erased_or_changed(before, after)
    old = AdventureSession.objects.get(pk=session_id)
    assert (old.status, old.ended_reason) == (SessionStatus.ABANDONED, "START_OVER")


def test_play_again_erases_and_changes_nothing_outside_the_attempt(a):
    client, child = a
    first = completed_once(client, child)
    seed_profile_records(client, child)
    before = snapshot(child)
    assert_not_vacuous(before)

    response = act(client, child, "play-again")
    assert response.status_code == 201, response.content

    after = snapshot(child)
    assert_nothing_erased_or_changed(before, after)
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED


def test_an_unfinished_attempts_start_over_keeps_every_child_row(a):
    """The first attempt, never finished: Start Over still deletes and changes nothing else."""
    client, child = a
    seed_profile_records(client, child)
    session_id, step_id = started(client, child)
    play_from(client, child, session_id, step_id, stop_before="order-planks")
    before = snapshot(child)

    response = act(client, child, "start-over", sessionId=session_id)
    assert response.status_code == 201, response.content

    assert_nothing_erased_or_changed(before, snapshot(child))


def test_the_snapshot_sees_every_child_table():
    """Guards the guard: the walk finds the child tables, so a new one is covered at once."""
    labels = {model._meta.label for model in child_tables()}
    assert MUST_HAVE_ROWS | ATTEMPT_TABLES | NOT_CHILD_OWNED <= labels
    assert len(labels) > 20
