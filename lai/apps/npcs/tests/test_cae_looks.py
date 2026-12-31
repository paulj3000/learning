"""CAE looks for the managed NPCs (ADR-097, ADR-098): create-only, local, flag off unchanged."""

from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.characters.models import AppearanceDefinition
from apps.characters.tests.test_reference_seed import local_dev, owner_confirms, seed  # noqa: F401
from apps.npcs.cae_looks import LOOKS
from apps.npcs.models import NpcModelVariant
from apps.npcs.publishing.snapshot import Built, _variant
from apps.npcs.tests.helpers import make_character, make_variant

pytestmark = [pytest.mark.django_db, pytest.mark.postgres]

LEGACY_MAP = {"idle": "Idle", "talk": "Talk", "wave": "Wave"}


@pytest.fixture
def npcs():
    out = {}
    for look in LOOKS:
        character = make_character(look.npc_id, with_variant=False)
        out[look.npc_id] = make_variant(
            character, look.variant_key, animation_map=dict(LEGACY_MAP), is_default=True
        )
    return out


@pytest.fixture
def bodies(local_dev):  # noqa: F811
    seed(local_dev)
    owner_confirms()
    seed(local_dev)


def run(*args) -> str:
    out = StringIO()
    call_command("seed_npc_cae_looks", *args, stdout=out)
    return out.getvalue()


def snapshot(variant) -> dict:
    variant.refresh_from_db()
    return _variant(variant, variant.character.definition.npc_id, Built(snapshot={}))


def test_it_links_each_npc_to_its_own_published_look_on_a_reference_body(npcs, bodies):
    output = run()
    assert output.count("created appearance") == 3 and output.count("created link") == 3
    keys = {}
    for look in LOOKS:
        variant = NpcModelVariant.objects.get(
            character__definition__npc_id=look.npc_id, variant_key=look.variant_key
        )
        assert variant.appearance.key == look.key and variant.appearance.status == "PUBLISHED"
        assert variant.appearance.base_asset.asset_id == (
            "cae-ada" if "ada" in look.base_key else "cae-bo"
        )
        keys[look.npc_id] = (variant.appearance.base_asset_id, variant.appearance.default_parts)
    assert len({str(v) for v in keys.values()}) == 3  # three distinct looks (body and parts)


def test_the_legacy_model_and_clip_map_are_kept(npcs, bodies):
    before = {k: (v.model_asset_id, dict(v.animation_map)) for k, v in npcs.items()}
    run()
    for npc_id, variant in npcs.items():
        variant.refresh_from_db()
        assert (variant.model_asset_id, dict(variant.animation_map)) == before[npc_id]


def test_flag_off_the_release_document_is_exactly_what_it_was(npcs, bodies, settings):
    settings.LAI_CAE_ENABLED = False
    before = {k: snapshot(v) for k, v in npcs.items()}
    run()
    assert {k: snapshot(v) for k, v in npcs.items()} == before
    assert all("appearance" not in doc for doc in before.values())


def test_flag_on_the_release_document_names_the_rig_and_the_parts(npcs, bodies, settings):
    settings.LAI_CAE_ENABLED = True
    run()
    for variant in npcs.values():
        document = snapshot(variant)
        assert document["appearance"]["key"].startswith("cae-appearance-npc-")
        # The look is drawn on its own body; the legacy model's clip map is not served with it.
        assert document["model"]["assetId"] in {"cae-ada", "cae-bo"}
        assert document["animationMap"] == {}
        assert document["appearance"]["rig"]["clips"]


def test_it_is_idempotent_and_never_replaces_a_look_staff_chose(npcs, bodies):
    run()
    assert "every row already exists" in run()
    chosen = AppearanceDefinition.objects.get(key="cae-appearance-ada")
    variant = npcs["professor-orion"]
    variant.appearance = chosen
    variant.save(update_fields=["appearance"])
    run()
    variant.refresh_from_db()
    assert variant.appearance_id == chosen.pk


@pytest.mark.parametrize("state", ["DRAFT", "IN_REVIEW", "APPROVED", "ARCHIVED"])
def test_a_part_that_is_not_published_is_never_put_in_a_look(npcs, bodies, state):
    """A look recipe names parts, but only a published part may enter the appearance's defaults."""
    from apps.characters.models import AppearancePart
    from apps.characters.tests.helpers import force_status

    orion = next(look for look in LOOKS if look.npc_id == "professor-orion")
    skin_key = orion.parts["skin"]  # umber: different from the base body's own default skin
    assert AppearancePart.objects.get(key=skin_key).status == "PUBLISHED"  # the fixture's start
    force_status(AppearancePart.objects.filter(key=skin_key), state)
    run()
    look = AppearanceDefinition.objects.get(key=orion.key)
    assert look.default_parts["skin"] != skin_key
    # the published parts of the same recipe are still used
    assert look.default_parts["top"] == orion.parts["top"]


def test_an_npc_that_is_not_authored_yet_is_skipped(bodies):
    assert "every row already exists" in run()
    assert not AppearanceDefinition.objects.filter(key__startswith="cae-appearance-npc-").exists()


def test_it_refuses_without_the_reference_bodies(npcs, local_dev):  # noqa: F811
    with pytest.raises(CommandError, match="not published"):
        run()


@pytest.mark.parametrize(
    ("overrides", "reason"),
    [({"DEBUG": False}, "DEBUG is off"), ({"LAI_ASSET_STORAGE": "s3"}, "publish shared")],
)
def test_it_refuses_outside_local_development(npcs, bodies, settings, overrides, reason):
    for name, value in overrides.items():
        setattr(settings, name, value)
    with pytest.raises(CommandError, match=reason):
        run()
    assert not AppearanceDefinition.objects.filter(key__startswith="cae-appearance-npc-").exists()
