"""Licensed sound packs delivered through the Asset Library (TR2-07)."""

import dataclasses
import hashlib
import re

import pytest
from django.core.management import CommandError, call_command

from apps.assets import sound_packs
from apps.assets.licences import PERMITTED
from apps.assets.model_packs import PackRefused
from apps.assets.models import AssetVersion
from apps.assets.sound_packs import (
    SOUND_PACKS,
    TR2_COVE_SOUNDS,
    TR2_CREEK_SOUNDS,
    SoundFile,
    import_sound_pack,
)
from apps.audio.treasure_rush_cues import TREASURE_RUSH_CUES
from apps.catalog.models import ContentAsset

from .media_files import mp3_bytes

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SHA = re.compile(r"^[0-9a-f]{64}$")
ONE = mp3_bytes(10)
TWO = mp3_bytes(12)


def _sound(asset_id, cue_id, data):
    return SoundFile(
        asset_id=asset_id,
        cue_id=cue_id,
        display_name=asset_id,
        source_url="https://freesound.org/people/test/sounds/1/",
        author="test",
        source_sha256="0" * 64,
        prepared_sha256=hashlib.sha256(data).hexdigest(),
        modifications="none",
        # D-H1: the OD-7 evidence a publish needs (synthetic test values).
        obtained_on="2026-01-01",
        licence_evidence_archive="docs/assets/licence-evidence/kenney-castle-kit/License.txt",
    )


PACK = dataclasses.replace(
    TR2_CREEK_SOUNDS,
    pack_id="test-sounds",
    files=(
        _sound("test-sfx-one", "sfx.test.one", ONE),
        _sound("test-sfx-two", "sfx.test.two", TWO),
    ),
)


@pytest.fixture
def source(tmp_path):
    (tmp_path / "test-sfx-one.mp3").write_bytes(ONE)
    (tmp_path / "test-sfx-two.mp3").write_bytes(TWO)
    return tmp_path


@pytest.fixture
def local_dev(settings):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    return settings


# --- the declared pack --------------------------------------------------------------------------


def test_the_creek_pack_is_cc0_pinned_and_matches_the_cue_catalogue():
    cues = {cue.cue_id: cue for cue in TREASURE_RUSH_CUES}
    files = TR2_CREEK_SOUNDS.files
    assert len(files) == 23
    assert len({f.asset_id for f in files}) == len(files)
    assert TR2_CREEK_SOUNDS.licence_id in PERMITTED and TR2_CREEK_SOUNDS.licence_id == "CC0-1.0"
    assert "Trello #293" in TR2_CREEK_SOUNDS.owner_confirmation
    for sound in files:
        # Every file is the audio of a cue the Sound Manager seed knows, under the id it expects.
        assert sound.cue_id in cues, sound.cue_id
        assert cues[sound.cue_id].asset_id == sound.asset_id
        assert sound.source_url.startswith("https://freesound.org/people/")
        assert SHA.match(sound.source_sha256) and SHA.match(sound.prepared_sha256)
        assert sound.author and sound.modifications
    # The three bells share one source sample but are three different files.
    bells = [f for f in files if f.cue_id.startswith("sfx.bell.")]
    assert (
        len({b.source_sha256 for b in bells}) == 1 and len({b.prepared_sha256 for b in bells}) == 3
    )
    # Doubloons get their own cue, never the coin cue (owner decision O-5).
    assert "sfx.coin.collect" not in {f.cue_id for f in files}


def test_the_cove_pack_completes_the_learning_treasure_and_ambience_cues():
    cues = {cue.cue_id: cue for cue in TREASURE_RUSH_CUES}
    files = TR2_COVE_SOUNDS.files
    assert {f.cue_id for f in files} == {
        "sfx.learning.correct",
        "sfx.learning.retry",
        "sfx.learning.complete",
        "sfx.treasure.reveal",
        "sfx.key.discover",
        "sfx.reward.collect",
        "sfx.world.bridge_open",
        "ambient.treasure_rush.ocean",
        "ambient.treasure_rush.cave",
        "ambient.treasure_rush.wind",
    }
    assert TR2_COVE_SOUNDS.licence_id == "CC0-1.0"
    for sound in files:
        assert cues[sound.cue_id].asset_id == sound.asset_id
        assert sound.source_url.startswith("https://freesound.org/people/")
        assert SHA.match(sound.source_sha256) and SHA.match(sound.prepared_sha256)
    # No file is declared twice across packs: one audio asset per id, one id per file.
    every = [f for pack in SOUND_PACKS.values() for f in pack.files]
    assert len({f.asset_id for f in every}) == len(every)
    assert len({f.prepared_sha256 for f in every}) == len(every)


# --- the import ---------------------------------------------------------------------------------


def test_imports_and_publishes_locally_with_the_licence_record(source, local_dev):
    report = import_sound_pack(PACK, source, publish=True)
    assert [i["asset"] for i in report.imported] == ["test-sfx-one", "test-sfx-two"]
    assert len(report.published) == 2 and report.unresolved == []
    version = AssetVersion.objects.get(asset__asset_id="test-sfx-one")
    assert version.status == "PUBLISHED" and version.family == "audio"
    provenance = version.metadata["provenance"]
    assert provenance["licenceStatus"] == "confirmed" and provenance["licenceId"] == "CC0-1.0"
    assert provenance["cueId"] == "sfx.test.one" and provenance["sourceSha256"] == "0" * 64
    asset = ContentAsset.objects.get(asset_id="test-sfx-one")
    assert asset.kind == "audio" and asset.category == "sound"
    assert asset.default_version_id == version.pk


def test_a_rerun_stores_nothing_new(source, local_dev):
    import_sound_pack(PACK, source, publish=True)
    again = import_sound_pack(PACK, source, publish=True)
    assert again.imported == [] and again.published == [] and len(again.skipped) == 2
    assert AssetVersion.objects.count() == 2


def test_different_bytes_are_never_uploaded(source, local_dev):
    (source / "test-sfx-two.mp3").write_bytes(mp3_bytes(14))
    report = import_sound_pack(PACK, source, publish=True)
    assert [(u["asset"], u["reason"]) for u in report.unresolved] == [
        ("test-sfx-two", "checksum_mismatch")
    ]
    assert not AssetVersion.objects.filter(asset__asset_id="test-sfx-two").exists()
    assert not ContentAsset.objects.filter(asset_id="test-sfx-two").exists()


def test_a_missing_file_is_reported(source, local_dev):
    (source / "test-sfx-one.mp3").unlink()
    report = import_sound_pack(PACK, source)
    assert [(u["asset"], u["reason"]) for u in report.unresolved] == [
        ("test-sfx-one", "missing_file")
    ]
    assert [i["asset"] for i in report.imported] == ["test-sfx-two"]


def test_a_dry_run_writes_nothing(source, local_dev):
    report = import_sound_pack(PACK, source, dry_run=True)
    assert len(report.imported) == 2 and report.created_definitions == [
        "test-sfx-one",
        "test-sfx-two",
    ]
    assert AssetVersion.objects.count() == 0 and ContentAsset.objects.count() == 0


def test_an_existing_definition_of_another_kind_is_not_touched(source, local_dev):
    ContentAsset.objects.create(
        asset_id="test-sfx-one",
        kind="prop",
        category="prop",
        display_name="Not a sound",
        origin="DJANGO",
    )
    report = import_sound_pack(PACK, source)
    assert ("test-sfx-one", "asset_kind_conflict") in [
        (u["asset"], u["reason"]) for u in report.unresolved
    ]
    assert not AssetVersion.objects.filter(asset__asset_id="test-sfx-one").exists()


@pytest.mark.parametrize(
    ("changes", "message"),
    [({"DEBUG": False}, "DEBUG is off"), ({"LAI_ASSET_STORAGE": "s3"}, "publish shared")],
)
def test_publishing_is_refused_outside_local_development(source, settings, changes, message):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    for key, value in changes.items():
        setattr(settings, key, value)
    with pytest.raises(PackRefused, match=message):
        import_sound_pack(PACK, source, publish=True)
    assert AssetVersion.objects.count() == 0


def test_shared_storage_needs_the_explicit_flag(source, settings):
    settings.LAI_ASSET_STORAGE = "s3"
    with pytest.raises(PackRefused, match="allow-shared-storage"):
        import_sound_pack(PACK, source)
    assert AssetVersion.objects.count() == 0


def test_the_command_reports_and_fails_on_unresolved_files(source, local_dev, monkeypatch):
    monkeypatch.setitem(sound_packs.SOUND_PACKS, "tr2-creek-sounds", PACK)
    from apps.assets.management.commands import import_sound_pack as command

    monkeypatch.setattr(command, "SOUND_PACKS", {"tr2-creek-sounds": PACK})
    with pytest.raises(CommandError, match="Not in test-sounds: nope"):
        call_command(
            "import_sound_pack", pack="tr2-creek-sounds", source=str(source), only=["nope"]
        )
    (source / "test-sfx-two.mp3").write_bytes(mp3_bytes(14))
    with pytest.raises(CommandError, match="1 file\\(s\\) unresolved"):
        call_command("import_sound_pack", pack="tr2-creek-sounds", source=str(source))
    assert AssetVersion.objects.filter(asset__asset_id="test-sfx-one").exists()
