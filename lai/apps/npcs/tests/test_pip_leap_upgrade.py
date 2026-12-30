"""TR17: the Pirate's Leap lines reach a database that already holds Pip's OLD published release.

`seed_npc_pip --publish` is the upgrade: create-only (it adds the three new dialogue keys and
touches no existing row), then a new release. The old release stays as it was; staff edits and
every child's progress survive; a rerun is `unchanged`.
"""

import json
from io import StringIO

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.npcs import pip_content as pip
from apps.npcs.management.commands.seed_npc_pip import seed_pip
from apps.npcs.models import NpcDialogue, NpcRelease
from apps.npcs.publishing import active_release
from apps.npcs.publishing import publish as publish_release
from apps.npcs.vocabulary import ReleaseStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NEW = pip.PIRATES_LEAP_DIALOGUE_KEYS


def run(*args) -> str:
    out = StringIO()
    call_command("seed_npc_pip", *args, stdout=out)
    return out.getvalue()


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), "application/json")


@pytest.fixture
def old_release(treasure):
    """A database as the owner's is today: Pip seeded and published WITHOUT the leap lines."""
    seed_pip()
    NpcDialogue.objects.filter(
        character__definition__npc_id=pip.NPC_ID, dialogue_key__in=NEW
    ).delete()
    publish_release(None, notes="the release before TR17")
    release = active_release()
    keys = {d["dialogueKey"] for d in release.snapshot["characters"][pip.NPC_ID]["dialogues"]}
    assert keys.isdisjoint(NEW) and release.number == 1
    return release


def dialogue_keys(release) -> set[str]:
    return {d["dialogueKey"] for d in release.snapshot["characters"][pip.NPC_ID]["dialogues"]}


def test_the_old_release_is_the_bug_and_the_upgrade_is_a_new_release(treasure, api, old_release):
    from apps.catalog.models import Quest
    from apps.quests.models import QuestProgress, QuestStatus

    child = treasure.families.a1
    QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug=pip.PIPS_QUEST_ID),
        status=QuestStatus.COMPLETED,
        completed_at=timezone.now(),
        current_stage_id="done",
        started_at=timezone.now(),
        last_updated_at=timezone.now(),
    )
    before_progress = list(QuestProgress.objects.filter(child=child).values())
    client = api(treasure.families.a)
    talk = f"/api/v1/children/{child.pk}/regions/{pip.AREA_ID}/npcs/{pip.NPC_ID}/interactions/"
    # On the old release Pip ends on his thanks: this is what the owner saw (TR17).
    assert post(client, talk, {"trigger": "on_interact"}).json()["dialogueKey"] == (
        "treasure-complete"
    )

    out = run("--publish")
    assert "created 3" in out and "NPC release 2 is ACTIVE" in out
    assert "staff content" not in out  # nothing but Pip's new lines shipped
    new = active_release()
    assert new.number == 2 and set(NEW) <= dialogue_keys(new)
    assert post(client, talk, {"trigger": "on_interact"}).json()["dialogueKey"] == "leap-offer"

    # The old release is history, untouched; progress is untouched.
    old_release.refresh_from_db()
    assert old_release.status == ReleaseStatus.SUPERSEDED
    assert dialogue_keys(old_release).isdisjoint(NEW)
    assert NpcRelease.objects.get(number=1).content_hash == old_release.content_hash
    assert list(QuestProgress.objects.filter(child=child).values()) == before_progress


def test_the_upgrade_is_idempotent(old_release):
    run("--publish")
    assert seed_pip() == []
    again = run("--publish")
    assert "unchanged" in again and "Publish: unchanged" in again
    assert NpcRelease.objects.count() == 2


def test_staff_edits_survive_and_the_command_says_when_they_ship(old_release):
    thanks = NpcDialogue.objects.get(dialogue_key="treasure-complete").nodes.get()
    thanks.text = "Staff wrote this thank you."
    thanks.save()
    out = run("--publish")
    thanks.refresh_from_db()
    assert thanks.text == "Staff wrote this thank you."
    assert "this release also ships staff content: pirate-pip/treasure-complete" in out
    assert any(
        n["text"] == "Staff wrote this thank you."
        for d in active_release().snapshot["characters"][pip.NPC_ID]["dialogues"]
        if d["dialogueKey"] == "treasure-complete"
        for n in d["nodes"]
    )


def test_a_leap_line_staff_already_authored_is_never_replaced(old_release):
    from apps.npcs.models import NpcCharacter

    character = NpcCharacter.objects.get(definition__npc_id=pip.NPC_ID)
    spec = next(d for d in pip.pirates_leap_dialogues() if d.key == "leap-offer")
    from apps.npcs.management.commands.seed_npc_pip import _create_dialogue

    row = _create_dialogue(character, spec)
    node = row.nodes.get(node_key="ask")
    node.text = "Staff version of the offer."
    node.save()
    out = run()
    assert "created 2" in out  # only the two missing keys
    node.refresh_from_db()
    assert node.text == "Staff version of the offer."


def test_without_the_leap_quest_pip_ends_on_his_thanks(treasure):
    from apps.catalog.models import Quest

    Quest.objects.filter(slug=pip.LEAP_QUEST_ID).delete()
    run("--publish")
    keys = dialogue_keys(active_release())
    assert keys.isdisjoint(NEW) and "treasure-complete" in keys
