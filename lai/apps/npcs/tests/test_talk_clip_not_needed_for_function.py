"""OD-8 "needed for function" check (manager, 2026-12-12).

The animation standard (`docs/adventures/character-animation-standard.md`, OD-8) asks for a `Talk`
clip on every talkable NPC, but retargets nothing before release unless a missing clip is needed
for function: it breaks a required interaction or leaves an NPC unusable. A fallback to idle
counts as working.

This proves, for the five Firepeak NPCs, the ten North Pole NPCs and Professor Orion, that a model
with no `Talk` clip changes nothing a child needs:
- once the variant's animation map leaves `talk` out, the client falls back through
  `ANIMATION_FALLBACKS` to idle (`npcAnimator.ts`; the client half is
  `react/src/features/npc-manager/animation/npcAnimator.missingTalk.test.ts`), validation
  reports no problem and the release publishes;
- every character keeps its placements, its `on_interact` dialogue and a fallback line;
- but a map that still names `Talk` is refused at publish (release validation), which blocks the
  whole release: today for Firepeak whenever its model lacks `Talk` (its seed does not limit the
  map), and for any NPC whose model loses `Talk` after seeding. That is a data defect, fixed by
  an Admin map edit, not a missing animation;
- Orion, whose `main` model (`npc-professor-ticktock`) really has no `Talk`, is talked to through
  the Place route for every age band.
"""

import json
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.catalog.models import ContentAsset
from apps.npcs import firepeak_content as fp
from apps.npcs import north_pole_content as np
from apps.npcs import orion_content as orion
from apps.npcs.models import NpcModelVariant, NpcRelease
from apps.npcs.publishing import active_release, preview
from apps.npcs.tests import test_firepeak_npcs_seed as firepeak_seed
from apps.npcs.tests import test_north_pole_npcs_seed as north_pole_seed

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def run(command: str, *args) -> str:
    out = StringIO()
    call_command(command, *args, stdout=out)
    return out.getvalue()


def drop_talk(asset_ids) -> None:
    for asset in ContentAsset.objects.filter(asset_id__in=asset_ids):
        asset.clips = [clip for clip in asset.clips if clip != "Talk"]
        asset.save(update_fields=["clips"])
    assert not ContentAsset.objects.filter(asset_id__in=asset_ids, clips__contains=["Talk"])


def assert_usable_without_talk(snapshot, npc_ids) -> None:
    placed = {p["npcId"] for p in snapshot["placements"]}
    for npc_id in npc_ids:
        character = snapshot["characters"][npc_id]
        (variant,) = [v for v in character["variants"] if v["isDefault"]] or character["variants"]
        assert "talk" not in variant["animationMap"], npc_id  # the client falls back to idle
        assert variant["animationMap"].get("idle") == "Idle", npc_id
        assert npc_id in placed, f"{npc_id} has no placement"
        triggers = {d["trigger"] for d in character["dialogues"]}
        assert "on_interact" in triggers, f"{npc_id} cannot be talked to"
        assert any(d["dialogueKey"] == "fallback" for d in character["dialogues"]), npc_id


def drop_talk_from_maps(npc_ids) -> None:
    """What staff do in Django Admin: remove `talk` from each variant's animation map."""
    for variant in NpcModelVariant.objects.filter(character__definition__npc_id__in=npc_ids):
        variant.animation_map = {k: v for k, v in variant.animation_map.items() if k != "talk"}
        variant.save(update_fields=["animation_map"])


def talk_problems(npc_ids) -> list[str]:
    return [
        p
        for p in preview().problems
        if "talk uses clip 'Talk'" in p and any(p.startswith(f"{n} ") for n in npc_ids)
    ]


def test_firepeak_defect_its_seed_keeps_talk_so_a_talkless_model_blocks_the_release():
    """FINDING (2026-12-12): unlike North Pole and the castle seeds, `seed_npc_firepeak` copies
    `ANIMATION_MAP` without limiting it to the model's clips. On a model with no `Talk`, release
    validation refuses each map, so none of the five can be published. Dropping `talk` from the
    map (an Admin edit, or the seed limiting the map like the others) is enough: no clip is needed,
    and every NPC then publishes and stays talkable."""
    firepeak_seed.catalog_npcs()
    firepeak_seed.models_live()
    firepeak_seed.area()
    drop_talk([npc.asset_id for npc in fp.NPCS])

    with pytest.raises(CommandError, match="Validation failed with 5 problem"):
        run("seed_npc_firepeak", "--publish")
    assert len(talk_problems(fp.NPC_IDS)) == 5
    assert not NpcRelease.objects.exists()

    drop_talk_from_maps(fp.NPC_IDS)
    out = run("seed_npc_firepeak", "--publish")
    assert "Validation: no problems." in out and "NPC release 1 is ACTIVE" in out
    assert len(fp.NPC_IDS) == 5
    assert_usable_without_talk(active_release().snapshot, fp.NPC_IDS)


def test_a_talkless_model_arriving_after_the_seed_blocks_the_release_until_the_map_changes():
    """The same refusal for any seed: North Pole limits the map to the clips declared when it
    runs, and the stand-in declares `Talk`, so a real model without `Talk` uploaded later is
    refused at the next publish. Again an Admin map edit fixes it; no clip is needed."""
    north_pole_seed.catalog_npcs()
    north_pole_seed.model_assets()
    north_pole_seed.area()
    assert "NPC release 1 is ACTIVE" in run("seed_npc_north_pole", "--promote", "--publish")
    talkable = [npc.npc_id for npc in np.NPCS if "Talk" in npc.clips]
    assert len(talkable) == 9  # Snowball, the reindeer calf, never had Talk

    drop_talk([npc.asset_id for npc in np.NPCS])
    assert len(talk_problems(talkable)) == 9

    drop_talk_from_maps(talkable)
    assert "NPC release 2 is ACTIVE" in run("seed_npc_north_pole", "--publish")
    assert_usable_without_talk(active_release().snapshot, np.NPC_IDS)


def test_the_ten_north_pole_npcs_publish_and_stay_talkable_without_talk():
    north_pole_seed.catalog_npcs()
    north_pole_seed.model_assets()
    north_pole_seed.area()
    drop_talk([npc.asset_id for npc in np.NPCS])

    out = run("seed_npc_north_pole", "--promote", "--publish")
    assert "Validation: no problems." in out and "NPC release 1 is ACTIVE" in out
    assert len(np.NPC_IDS) == 10
    assert_usable_without_talk(active_release().snapshot, np.NPC_IDS)


@pytest.mark.usefixtures("module_content")
@pytest.mark.parametrize("band", ["SPROUT", "PATHFINDER", "EXPLORER"])
def test_orion_on_his_talkless_model_greets_every_band(families, api, band):
    from apps.catalog.importer import import_content

    import_content()
    model = ContentAsset.objects.get(asset_id=orion.MODEL_ASSET_ID)
    if "Talk" in model.clips:  # a model with Talk (ASSET-LIC-04's npc-pip): test the worst case
        drop_talk([orion.MODEL_ASSET_ID])
    run("seed_npc_orion", "--publish")
    assert_usable_without_talk(active_release().snapshot, [orion.NPC_ID])

    child = families.a1
    child.age_band = band
    child.save(update_fields=["age_band"])
    client = api(families.a)
    talk = (
        f"/api/v1/children/{child.pk}/places/{orion.PLACE_SLUG}/npcs/{orion.NPC_ID}/interactions/"
    )
    reply = client.post(talk, json.dumps({"trigger": "on_interact"}), "application/json")
    assert reply.status_code == 200, reply.content
    body = reply.json()
    assert body["dialogueKey"] == f"greeting-{band.lower()}"
    assert body["node"]["text"] == orion.GREETING_LINES[band]
