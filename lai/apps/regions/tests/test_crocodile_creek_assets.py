"""Crocodile Creek's asset rows come from the registry (LAI-16, queue item 4).

A model a creek pack delivers (`model_packs.TR2_CREEK_PACKS`) is defined by its pack, never by the
creek's stand-in table, so the seed and a later pack import agree on its row. Before this, the seed
created six pack models as "not delivered" props: the pack import then refused the doubloon (a
collectible) with `asset_kind_conflict`, and a pack-first database refused the creek's publish,
because the Bouncing Coconut is placed as SCENERY and its pack called it a collectible.
"""

import json

import pytest
from django.conf import settings

from apps.assets import model_packs
from apps.catalog.models import AssetOrigin, ContentAsset
from apps.regions import crocodile_creek_layout as layout
from apps.regions import crocodile_creek_seed as seed
from apps.regions.models import _PLACEMENT_ASSET_KINDS

PACKS = model_packs.pack_models(seed.PACK_GROUP)


def _bundled_kinds():
    """The bundled catalogue's ids and kinds: `load_content` creates these rows, not the seed."""
    exported = json.loads((settings.CONTENT_DIR / "exported" / "assets.json").read_text())
    return {asset["id"]: asset["kind"] for asset in exported["assets"]}


def _placed():
    return {p["asset"]: p["kind"] for p in layout.placements() if p["asset"]}


def _creek_owned():
    """The placed models whose rows the seed creates (everything not bundled)."""
    bundled = _bundled_kinds()
    return {asset_id: kind for asset_id, kind in _placed().items() if asset_id not in bundled}


def test_the_stand_in_table_holds_no_pack_model():
    assert set(layout.ASSET_DEFS).isdisjoint(PACKS), set(layout.ASSET_DEFS) & PACKS.keys()


def test_every_placed_model_has_a_seed_row_or_a_bundled_one():
    rows = seed.seed_asset_rows()
    assert set(rows).isdisjoint(_bundled_kinds())
    assert set(rows) == set(_creek_owned()) | set(layout.ASSET_DEFS)


def test_a_pack_model_row_is_the_definition_its_import_creates():
    rows = seed.seed_asset_rows()
    delivered = set(rows) & PACKS.keys()
    assert delivered == {
        "tr2-bouncing-coconut",
        "tr2-coconut-bell",
        "tr2-doubloon",
        "tr2-nest-gem",
        "tr2-pattern-pad",
        "tr2-ravine-rock",
    }
    for asset_id in delivered:
        assert rows[asset_id] == model_packs.definition_fields(*PACKS[asset_id]), asset_id
        assert "Not delivered yet" not in rows[asset_id]["description"]


def test_every_row_kind_suits_its_placement_kind():
    kinds = {**_bundled_kinds(), **{a: row["kind"] for a, row in seed.seed_asset_rows().items()}}
    for asset_id, placement_kind in _placed().items():
        allowed = _PLACEMENT_ASSET_KINDS[placement_kind]
        assert kinds[asset_id] in allowed, (asset_id, placement_kind, allowed)


def test_the_snapshot_lists_each_row_with_its_kind():
    rows = seed.seed_asset_rows()
    assert seed.snapshot()["assets"] == [
        {"assetId": asset_id, "kind": rows[asset_id]["kind"]} for asset_id in sorted(rows)
    ]


def _import_conflicts():
    """What the pack import's definition step refuses for each creek model, dry run (no file)."""
    refused = []
    for pack, model in PACKS.values():
        report = model_packs.PackReport(pack=pack.pack_id, dry_run=True, storage="test")
        model_packs._definition(pack, model, {}, report, dry_run=True)
        refused.extend(report.unresolved)
    return refused


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_pack_import_after_the_seed_keeps_every_creek_row():
    for asset_id, values in seed.seed_asset_rows().items():
        ContentAsset.objects.create(asset_id=asset_id, **values)
    assert _import_conflicts() == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_import_check_catches_the_old_stand_in_rows():
    # The old seed's row for a pack model: a "not delivered" prop.
    ContentAsset.objects.create(
        asset_id="tr2-doubloon",
        kind="prop",
        origin=AssetOrigin.DJANGO,
        category="prop",
        display_name="Doubloon",
        description="Crocodile Creek model. Not delivered yet; the game draws a stand-in.",
        tags=[seed.ASSET_TAG],
    )
    assert [r["reason"] for r in _import_conflicts()] == ["asset_kind_conflict"]
