"""`seed_cae_reference`: local or QA only, idempotent, reaches the real selection API."""

import json
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.assets.tests.helpers import TEST_EVIDENCE_ARCHIVE, glb_bytes
from apps.avatars.models import PlayerAvatar
from apps.characters.models import AppearancePart, CaeStatusEvent, RigVersion

pytestmark = pytest.mark.django_db


@pytest.fixture
def local_dev(settings, tmp_path):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    settings.LAI_CAE_ENABLED = True
    ada, bo = tmp_path / "ada.glb", tmp_path / "bo.glb"
    ada.write_bytes(glb_bytes())
    bo.write_bytes(glb_bytes())
    return {"ada": str(ada), "bo": str(bo)}


def owner_confirms(ids=("cae-ada", "cae-bo")):
    """The owner's Django Admin step, done through the real service."""
    from apps.assets import services
    from apps.assets.models import AssetVersion
    from apps.users.models import ParentAccount

    owner = ParentAccount.objects.get_or_create_for_cognito("owner-sub")
    owner.is_staff = owner.is_superuser = True
    owner.save()
    for version in AssetVersion.objects.filter(asset__asset_id__in=list(ids)):
        services.confirm_licence(version, ParentAccount.objects.get(pk=owner.pk))


def seed(paths, *extra, out=None, rights=True):
    record = ["--rights-record", TEST_EVIDENCE_ARCHIVE] if rights else []
    call_command(
        "seed_cae_reference",
        "--ada",
        paths["ada"],
        "--bo",
        paths["bo"],
        *record,
        *extra,
        stdout=out,
    )


def test_it_leaves_the_licence_to_the_owner_and_does_not_link_until_then(local_dev):
    out = StringIO()
    seed(local_dev, "--json", out=out, rights=False)
    report = json.loads(out.getvalue())
    assert {a["status"] for a in report["assets"]} == {"awaiting_owner_licence"}
    assert report["linked"] == []
    from apps.catalog.models import ContentAsset

    assets = ContentAsset.objects.filter(asset_id__in=["cae-ada", "cae-bo"])
    assert assets.count() == 2
    for asset in assets:
        assert asset.source["provenance"]["licenceStatus"] == "unconfirmed"
    assert PlayerAvatar.objects.get(avatar_key="FOX").appearance is None
    assert RigVersion.objects.get().status == "APPROVED"  # the rest is already seeded


def test_it_publishes_assets_a_rig_parts_and_linked_identities(local_dev):
    seed(local_dev)
    owner_confirms()
    seed(local_dev)
    assert RigVersion.objects.get().status == "APPROVED"
    parts = {p.key: p.status for p in AppearancePart.objects.all()}
    assert set(parts.values()) == {"PUBLISHED"} and len(parts) == 5
    fox = PlayerAvatar.objects.get(avatar_key="FOX")
    assert fox.model_asset.asset_id == "cae-ada" and fox.appearance.status == "PUBLISHED"
    assert PlayerAvatar.objects.get(avatar_key="OWL").model_asset.asset_id == "cae-bo"
    assert CaeStatusEvent.objects.filter(to_status="PUBLISHED").exists()


def test_it_is_idempotent(local_dev):
    seed(local_dev)
    owner_confirms()
    seed(local_dev)
    events = CaeStatusEvent.objects.count()
    seed(local_dev)
    assert CaeStatusEvent.objects.count() == events
    assert AppearancePart.objects.count() == 5 and RigVersion.objects.count() == 1


def test_it_reports_json(local_dev):
    seed(local_dev)
    owner_confirms()
    out = StringIO()
    seed(local_dev, "--json", out=out)
    report = json.loads(out.getvalue())
    assert len(report["assets"]) == 2 and report["linked"] == [
        "FOX -> cae-appearance-ada",
        "OWL -> cae-appearance-bo",
    ]


@pytest.mark.parametrize(
    ("overrides", "reason"),
    [({"DEBUG": False}, "DEBUG is off"), ({"LAI_ASSET_STORAGE": "s3"}, "publish shared")],
)
def test_it_refuses_outside_local_development(local_dev, settings, overrides, reason):
    for name, value in overrides.items():
        setattr(settings, name, value)
    with pytest.raises(CommandError, match=reason):
        seed(local_dev)
    assert not RigVersion.objects.exists()


def test_it_refuses_a_missing_file(local_dev):
    with pytest.raises(CommandError, match="not a file"):
        seed({**local_dev, "bo": "/nonexistent.glb"})


def test_it_works_with_the_flag_off_and_the_routes_then_404(
    local_dev, settings, api, families, cognito
):
    settings.LAI_CAE_ENABLED = False
    seed(local_dev)
    owner_confirms()
    seed(local_dev)
    child = families.a1
    child.avatar_key = "FOX"
    child.save()
    assert api(families.a).get(f"/api/v1/children/{child.pk}/avatar/options/").status_code == 404


def test_the_seeded_data_drives_options_selection_and_the_resolved_avatar(
    local_dev, api, families, cognito
):
    seed(local_dev)
    owner_confirms()
    seed(local_dev)
    child = families.a1
    child.avatar_key = "FOX"
    child.save()
    client = api(families.a)
    options = client.get(f"/api/v1/children/{child.pk}/avatar/options/").json()
    offered = {o["key"] for slot in options["slots"] for o in slot["options"]}
    assert "cae-hat-red" in offered and "cae-hat-gold" not in offered  # the locked one is hidden
    put = client.put(
        f"/api/v1/children/{child.pk}/avatar/selection/",
        data=json.dumps({"parts": {"skin": "cae-skin-umber"}}),
        content_type="application/json",
    )
    assert put.status_code == 200
    body = client.get(f"/api/v1/children/{child.pk}/avatar/").json()
    assert body["model"]["ref"] == "cae-ada"
    keys = {p["key"] for p in body["appearance"]["parts"]}
    assert keys == {"cae-skin-umber", "cae-hat-red", "cae-top-blue"}


def test_a_shared_clip_library_and_a_worn_hat_wait_for_the_owner_then_publish(local_dev, tmp_path):
    clips, hat = tmp_path / "clips.glb", tmp_path / "hat.glb"
    clips.write_bytes(glb_bytes())
    hat.write_bytes(glb_bytes())
    extra = ("--clips", str(clips), "--hat", str(hat))
    ids = ("cae-ada", "cae-bo", "cae-reference-clips", "cae-hat-captain")

    seed(local_dev, *extra)
    rig = RigVersion.objects.get()
    assert rig.status == "DRAFT"  # the library is not published, so the rig cannot be approved
    assert AppearancePart.objects.count() == 0

    owner_confirms(ids)
    seed(local_dev, *extra)
    rig = RigVersion.objects.get()
    assert rig.status == "APPROVED"
    assert rig.spec["clips"]["library_ref"] == "cae-reference-clips"
    assert "wave" in rig.spec["clips"]["optional"]
    hat_part = AppearancePart.objects.get(key="cae-hat-captain")
    assert (hat_part.status, hat_part.kind, hat_part.socket) == ("PUBLISHED", "MESH", "head")


def test_it_refuses_to_add_a_clip_library_to_an_already_approved_rig(local_dev, tmp_path):
    seed(local_dev)
    clips = tmp_path / "clips.glb"
    clips.write_bytes(glb_bytes())
    with pytest.raises(CommandError, match="already exists without clip library"):
        seed(local_dev, "--clips", str(clips))


@pytest.mark.no_default_provenance
def test_registered_reference_files_publish_in_local_dev_and_stay_unconfirmed(
    local_dev, settings, monkeypatch
):
    """ADR-098: with the exception on and the exact registered bytes, no owner step is needed."""
    import hashlib

    from apps.assets import limited_use
    from apps.assets.models import AssetVersion, VersionStatus

    digest = hashlib.sha256(glb_bytes()).hexdigest()
    for asset_id in ("cae-ada", "cae-bo"):
        monkeypatch.setitem(limited_use.REFERENCE_FILES, asset_id, digest)
    settings.LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS = True
    seed(local_dev, rights=False)
    assert PlayerAvatar.objects.get(avatar_key="FOX").appearance is not None
    for version in AssetVersion.objects.filter(asset__asset_id__in=["cae-ada", "cae-bo"]):
        assert version.status == VersionStatus.PUBLISHED
        assert version.licence_confirmed_at is None
        assert version.metadata["provenance"]["licenceStatus"] == "unconfirmed"
