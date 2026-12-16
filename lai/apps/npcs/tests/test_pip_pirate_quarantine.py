"""`npc-pip-pirate` is not shippable until the owner supplies its provenance (owner decision
D-LIC-2, 2026-12-07; ASSET-LIC-01).

The mesh's source and licence are not recorded (docs/ASSET_LICENCES.md). These guards prove that
no seed, release, export or default path publishes it, that Pirate Pip falls back to the bundled,
licensed `npc-pip`, and that nothing was deleted: the binary stays where it is.
"""

import json
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command

from apps.assets import licences
from apps.assets.models import VersionStatus
from apps.assets.services import (
    AssetActionRefused,
    publish_refusal,
    publish_version,
    upload_version,
)
from apps.catalog.models import ContentAsset
from apps.npcs import pip_content as pip
from apps.npcs.management.commands.add_pip_pirate_variant import ensure_asset, repo_root
from apps.npcs.models import NpcModelVariant, NpcPlacement, NpcRelease
from apps.npcs.publishing import PublishError, active_release, preview, rollback
from apps.npcs.publishing import publish as publish_release

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NAMES = ("npc-pip-pirate", "PIRATE_ASSET_ID", "PIRATE_MODEL_FILE", "PIRATE_VARIANT_KEY")


@pytest.fixture(autouse=True)
def pirate_provenance(monkeypatch):
    """D-H1: the command uploads the pirate with no provenance (none is recorded), so it can
    never be published. These tests simulate the owner having supplied it with a stand-in
    record; quarantine still refuses wherever it applies."""
    from apps.assets.tests.helpers import STAND_IN_PROVENANCE, with_provenance
    from apps.npcs.management.commands import add_pip_pirate_variant as command

    monkeypatch.setattr(
        command, "upload_version", with_provenance(command.upload_version, STAND_IN_PROVENANCE)
    )


def run(command: str, *args) -> str:
    out = StringIO()
    call_command(command, *args, stdout=out)
    return out.getvalue()


def test_quarantined_and_the_binary_is_kept():
    assert licences.quarantine_reason(pip.PIRATE_ASSET_ID)
    path = repo_root() / pip.PIRATE_MODEL_FILE
    assert path.is_file() and path.read_bytes()[:4] == b"glTF"


def test_the_manual_command_refuses_and_changes_nothing(treasure):
    run("seed_npc_pip")
    with pytest.raises(CommandError, match="not shippable"):
        run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    assert not ContentAsset.objects.filter(asset_id=pip.PIRATE_ASSET_ID).exists()
    assert not NpcModelVariant.objects.filter(variant_key=pip.PIRATE_VARIANT_KEY).exists()
    placement = NpcPlacement.objects.get(placement_key=pip.PLACEMENT_KEY)
    assert placement.variant.variant_key == pip.VARIANT_KEY
    assert placement.variant.model_asset.asset_id == pip.MODEL_ASSET_ID


def test_no_asset_library_path_publishes_a_version(treasure):
    """The gate sits in `publish_version`, which the Admin, commands and imports all use."""
    asset, _ = ensure_asset()
    path = repo_root() / pip.PIRATE_MODEL_FILE
    with path.open("rb") as upload:
        version = upload_version(asset, upload, original_filename=path.name)
    assert version.status == VersionStatus.VALIDATED

    assert publish_refusal(version).code == "provenance_required"  # what the Admin shows
    with pytest.raises(AssetActionRefused) as refused:
        publish_version(version)
    assert refused.value.code == "provenance_required"
    version.refresh_from_db()
    asset.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED and asset.default_version is None


def test_the_seed_and_its_release_ship_the_classic_npc_pip(treasure):
    run("seed_npc_pip", "--publish")
    release = active_release()
    assert pip.PIRATE_ASSET_ID not in json.dumps(release.snapshot)
    character = release.snapshot["characters"][pip.NPC_ID]
    [classic] = character["variants"]
    assert character["defaultVariant"] == pip.VARIANT_KEY
    assert classic["model"]["assetId"] == pip.MODEL_ASSET_ID


def test_a_pirate_added_before_the_quarantine_falls_back_to_npc_pip(treasure, api, monkeypatch):
    """An environment where the pirate was published and placed before D-LIC-2: the next NPC
    release leaves it out, the cove placement takes the default `npc-pip`, and the earlier
    release that used the pirate cannot be rolled back to."""
    run("seed_npc_pip", "--publish")
    quarantined = licences.QUARANTINED
    monkeypatch.setattr(licences, "QUARANTINED", {})
    run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    with_pirate = active_release()
    assert pip.PIRATE_ASSET_ID in json.dumps(with_pirate.snapshot)
    monkeypatch.setattr(licences, "QUARANTINED", quarantined)

    release = publish_release(None, notes="quarantine")
    assert pip.PIRATE_ASSET_ID not in json.dumps(release.snapshot)
    assert not release.asset_links.filter(asset__asset_id=pip.PIRATE_ASSET_ID).exists()

    child = treasure.families.a1
    url = f"/api/v1/children/{child.pk}/regions/{pip.AREA_ID}/npcs/"
    body = api(treasure.families.a).get(url).json()
    [placement] = body["placements"]
    assert placement["variant"] == pip.VARIANT_KEY
    variants = body["characters"][pip.NPC_ID]["variants"]
    assert [v["model"]["assetId"] for v in variants] == [pip.MODEL_ASSET_ID]

    with pytest.raises(PublishError) as refused:
        rollback(with_pirate, None)
    assert refused.value.code == "invalid"
    assert any("not shippable" in problem for problem in refused.value.problems)
    assert NpcRelease.objects.get(pk=release.pk).status == "ACTIVE"
    # Nothing was deleted: the asset, its version and the variant row are all still there.
    assert ContentAsset.objects.get(asset_id=pip.PIRATE_ASSET_ID).versions.count() == 1
    assert NpcModelVariant.objects.filter(variant_key=pip.PIRATE_VARIANT_KEY).exists()


def _pirate_made_default_before_the_quarantine(monkeypatch):
    """An environment where staff made the pirate Pip's default before D-LIC-2 and published."""
    run("seed_npc_pip", "--publish")
    quarantined = licences.QUARANTINED
    monkeypatch.setattr(licences, "QUARANTINED", {})
    run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    variants = NpcModelVariant.objects.filter(character__definition__npc_id=pip.NPC_ID)
    variants.update(is_default=False)
    variants.filter(variant_key=pip.PIRATE_VARIANT_KEY).update(is_default=True)
    earlier = publish_release(None, notes="pirate default")
    assert earlier.snapshot["characters"][pip.NPC_ID]["defaultVariant"] == pip.PIRATE_VARIANT_KEY
    monkeypatch.setattr(licences, "QUARANTINED", quarantined)
    return earlier


def test_a_quarantined_default_variant_refuses_the_release_by_name(treasure, monkeypatch):
    """LAI-14's #439 review: a quarantined default would leave players a generic placeholder. The
    release is refused with a message naming the variant, the model and the fix; nothing is
    substituted and the earlier release stays active."""
    earlier = _pirate_made_default_before_the_quarantine(monkeypatch)
    expected = (
        f"{pip.NPC_ID} default variant {pip.PIRATE_VARIANT_KEY} uses {pip.PIRATE_ASSET_ID}, "
        "which is quarantined ("
    )
    problems = preview().problems
    [problem] = [p for p in problems if p.startswith(expected)]
    assert "Make a variant with a shippable model the default" in problem
    assert "—" not in problem
    assert f"{pip.NPC_ID} has no default model variant" not in problems  # one clear message
    # Deterministic, no silent substitution: the build names no default rather than picking one.
    assert preview().built.snapshot["characters"][pip.NPC_ID]["defaultVariant"] is None
    with pytest.raises(PublishError) as refused:
        publish_release(None, notes="should be refused")
    assert refused.value.code == "invalid" and problem in refused.value.problems
    assert active_release().pk == earlier.pk


def test_once_staff_make_a_shippable_variant_the_default_the_release_publishes(
    treasure, monkeypatch
):
    _pirate_made_default_before_the_quarantine(monkeypatch)
    variants = NpcModelVariant.objects.filter(character__definition__npc_id=pip.NPC_ID)
    variants.update(is_default=False)
    variants.filter(variant_key=pip.VARIANT_KEY).update(is_default=True)  # the Admin edit
    release = publish_release(None, notes="classic default")
    character = release.snapshot["characters"][pip.NPC_ID]
    assert character["defaultVariant"] == pip.VARIANT_KEY
    assert pip.PIRATE_ASSET_ID not in json.dumps(release.snapshot)


def test_no_npc_seeded_on_main_has_a_quarantined_default(treasure):
    """Pip, the only NPC with a quarantined model (`npc-pip-pirate`), defaults to the classic
    `npc-pip`; its seed publishes with no problem."""
    run("seed_npc_pip", "--publish")
    for variant in NpcModelVariant.objects.filter(is_default=True).select_related("model_asset"):
        assert licences.quarantine_reason(variant.model_asset.asset_id) is None, variant
    assert not [p for p in preview().problems if "quarantined" in p]


def _text_files(root: Path, suffixes: tuple[str, ...]):
    if root.is_file():
        yield root
        return
    for path in root.rglob("*"):
        if path.is_file() and path.suffix in suffixes and "node_modules" not in path.parts:
            yield path


def test_no_seed_export_release_or_default_path_names_the_pirate():
    """Only the manual command, its content constants and the quarantine itself may name it."""
    root = repo_root()
    allowed = {
        root / "lai/apps/npcs/management/commands/add_pip_pirate_variant.py",
        root / "lai/apps/npcs/pip_content.py",
        root / "lai/apps/assets/licences.py",
        # ASSET-BUDGET-01: the budget allowlist names it to track its known size and triangle
        # breach on a Trello card (ASSET-BUDGET-EX-01). It never ships or seeds the model.
        root / "lai/apps/assets/budgets.py",
    }
    scanned = (
        (root / "lai", (".py", ".json", ".yaml", ".yml")),
        (root / "content/exported", (".json",)),
        (root / "content/schema", (".json",)),
        (root / "react/src", (".ts", ".tsx", ".js", ".json")),
        (root / "react/public", (".json", ".js")),
        (root / "scripts/export-content.ts", ()),
        (root / "scripts/release", (".ts", ".py", ".sh", ".json")),
        (root / "deploy", (".py", ".sh", ".json", ".yml", ".yaml", ".toml")),
        (root / "infra", (".py", ".ts", ".sh", ".json", ".yml", ".yaml")),
        (root / "Makefile", ()),
    )
    found = []
    for base, suffixes in scanned:
        if not base.exists():
            continue
        for path in _text_files(base, suffixes):
            if path in allowed or "tests" in path.relative_to(root).parts:
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            found += [f"{path.relative_to(root)}: {name}" for name in NAMES if name in text]
    assert found == []
    # Nothing bundles it: the React client's models are the only default path.
    assert not list((root / "react/public").rglob("*pip-pirate*"))
