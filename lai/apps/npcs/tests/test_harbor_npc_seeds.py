"""Bolt, the Harbor Master and Professor Ticktock as DRAFT NPC Manager content (NBDE-16 phase 1).

The seeds are create-only, validate, and a rerun is `unchanged`. The characters are DRAFT, so a
release never carries them and no child sees a change. Their lines and spots match the client
catalog and the bundled manifests (source files only, no database, for the mirror tests)."""

import re
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import call_command

from apps.npcs import bolt_content, harbor_master_content, ticktock_content
from apps.npcs.models import NpcCharacter, NpcDialogue, NpcPlacement, NpcRelease
from apps.npcs.publishing import active_release, preview

REACT = Path(__file__).resolve().parents[4] / "react/src/features"
CATALOGS = (REACT / "npc/content/islandNpcs.ts").read_text() + (
    REACT / "npc/content/clockworkHarborNpcs.ts"
).read_text()
EM_DASH = "—"

CASES = [
    (bolt_content, "seed_npc_bolt"),
    (harbor_master_content, "seed_npc_harbor_master"),
    (ticktock_content, "seed_npc_ticktock"),
]
IDS = [c[0].NPC_ID for c in CASES]


def _client_text(node_id: str) -> str:
    match = re.search(
        rf"id: '{re.escape(node_id)}',(?:(?!\n      \{{).)*?"
        r"\btext:\s*(?P<q>['\"])(?P<t>.*?)(?<!\\)(?P=q)",
        CATALOGS,
        re.S,
    )
    assert match, f"client node {node_id} not found"
    return match["t"].replace("\\'", "'")


@pytest.mark.parametrize(("content", "command"), CASES, ids=IDS)
def test_lines_match_the_client_catalog_word_for_word(content, command):
    for node_id, text in content.LEGACY_LINES.items():
        assert _client_text(node_id) == text, node_id


def test_spots_match_the_bundled_manifests():
    clockwork = (REACT / "island-map/three/clockworkHarborRegion.ts").read_text()
    for content, npc_id in (
        (harbor_master_content, "harbor-master"),
        (ticktock_content, "professor-ticktock"),
    ):
        match = re.search(
            rf"id: '{npc_id}',\s*label: '[^']*',\s*x: (-?[\d.]+),\s*z: (-?[\d.]+)", clockwork
        )
        assert match, npc_id
        assert content.SPOT[:2] == (float(match[1]), float(match[2]))
    bolt = (REACT / "island-map/three/boltsWorkshopRegion.ts").read_text()
    block = bolt[bolt.index("export const BOLT = {") :]
    x = float(re.search(r"x: (-?[\d.]+)", block)[1])
    z = float(re.search(r"z: (-?[\d.]+)", block)[1])
    assert bolt_content.SPOT[:2] == (x, z)


@pytest.mark.parametrize(("content", "command"), CASES, ids=IDS)
def test_copy_has_no_em_dash_and_only_ends_or_moves_on(content, command):
    for dialogue in content.dialogues():
        for node in dialogue.nodes:
            assert EM_DASH not in node.text
            for choice in node.choices:
                assert EM_DASH not in choice.label
                assert choice.action in {"NONE", "END"}


@pytest.mark.parametrize(("content", "command"), CASES, ids=IDS)
def test_has_a_fallback_and_every_required_behaviour(content, command):
    dialogues = content.dialogues()
    fallback = [d for d in dialogues if d.key == "fallback"]
    assert len(fallback) == 1 and not fallback[0].conditions
    assert all(d.priority > fallback[0].priority for d in dialogues if d is not fallback[0])
    for behaviour, triggers in content.REQUIRED_BEHAVIOURS.items():
        assert any(d.behaviour == behaviour and d.trigger in triggers for d in dialogues)


pytestmark_db = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content"),
]


def run(command: str, *args: str) -> str:
    out = StringIO()
    call_command(command, *args, stdout=out)
    return out.getvalue()


@pytest.fixture
def imported(families):
    from apps.catalog.importer import import_content

    import_content()


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.usefixtures("module_content")
@pytest.mark.parametrize(("content", "command"), CASES, ids=IDS)
def test_creates_a_draft_validates_and_a_rerun_creates_nothing(imported, content, command):
    first = run(command)
    assert "created" in first and "Validation: no problems" in first
    character = NpcCharacter.objects.get(definition__npc_id=content.NPC_ID)
    assert character.status == "DRAFT"
    dialogues = NpcDialogue.objects.filter(character=character)
    assert dialogues.count() == len(content.dialogues())
    placement = NpcPlacement.objects.get(character=character)
    assert placement.region is None and placement.location.slug == content.PLACE_SLUG
    assert (placement.x, placement.z) == content.SPOT[:2]
    assert "unchanged" in run(command)
    assert dialogues.count() == len(content.dialogues())


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.usefixtures("module_content")
def test_publishing_never_carries_a_draft_and_never_overwrites_staff_edits(imported):
    for _content, command in CASES:
        run(command)
    # DRAFT characters are not in the release snapshot.
    snapshot = preview().built.snapshot["characters"]
    for content in (bolt_content, harbor_master_content, ticktock_content):
        assert content.NPC_ID not in snapshot
    assert NpcRelease.objects.count() == 0 and active_release() is None
    node = NpcDialogue.objects.get(
        character__definition__npc_id="bolt", dialogue_key="fallback"
    ).nodes.get()
    node.text = "Hello from staff!"
    node.save()
    run("seed_npc_bolt")
    node.refresh_from_db()
    assert node.text == "Hello from staff!"


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.usefixtures("module_content")
def test_the_content_would_pass_release_validation_once_promoted(imported):
    """A DRAFT is not validated by a release, so promote all three here (rolled back after the
    test) and require the release validation to find no problem."""
    for _content, command in CASES:
        run(command)
    NpcCharacter.objects.filter(definition__npc_id__in=[c.NPC_ID for c, _ in CASES]).update(
        status="READY"
    )
    result = preview()
    assert result.problems == []
    assert set(result.built.snapshot["characters"]) == {c.NPC_ID for c, _ in CASES}


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.usefixtures("module_content")
def test_a_draft_seed_does_not_hide_a_real_problem_in_another_ready_character(imported):
    """Only "nothing READY" is tolerated for a DRAFT seed. A READY character elsewhere with a
    real validation problem must still fail the command."""
    from django.core.management import CommandError

    from apps.npcs.management.commands.seed_npc_orion import seed_orion
    from apps.npcs.models import NpcModelVariant

    seed_orion()
    NpcModelVariant.objects.filter(character__definition__npc_id="professor-orion").update(
        is_default=False
    )
    assert any("professor-orion" in p for p in preview().problems)
    with pytest.raises(CommandError, match="Validation failed"):
        run("seed_npc_bolt")


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.usefixtures("module_content")
def test_the_quest_the_lines_wait_on_exists(imported):
    from apps.catalog.models import Quest

    assert Quest.objects.filter(slug=harbor_master_content.LIGHT_THE_HARBOR).exists()
    assert harbor_master_content.LIGHT_THE_HARBOR == ticktock_content.LIGHT_THE_HARBOR


def test_the_lighthouse_lines_wait_for_the_quest_to_be_completed():
    """`lighthouseLit` is set when light-the-harbor completes, not when it starts."""
    expected = {"type": "QUEST_STATUS", "quest": "light-the-harbor", "status": "COMPLETED"}
    for content, key in (
        (harbor_master_content, "lighthouse-thanks"),
        (ticktock_content, "after-lighthouse"),
    ):
        dialogue = next(d for d in content.dialogues() if d.key == key)
        assert list(dialogue.conditions) == [expected], key
