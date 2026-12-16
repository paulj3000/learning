"""`image_licence_audit` (LAI-ENV-02a, Trello #283; owner decision D-3): a read-only report of
image versions with no verified, permitted licence and where each is used. Nothing is changed.
Files are generated in the test; storage is in memory; the usage registry is replaced per test."""

import io
import json
from types import SimpleNamespace

import pytest
from django.core.management import call_command

from apps.assets import dependencies, services
from apps.assets.dependencies import Usage, register_usage_provider
from apps.assets.licence_audit import audit_image_licences, licence_reason
from apps.assets.licences import licence_problem
from apps.assets.models import AssetVersion, ImageProfile, VersionStatus
from apps.assets.services import AssetActionRefused
from apps.assets.storage import get_storage
from apps.assets.tests.helpers import (
    licence_confirmer,
    make_definition,
    make_version,
    published_before_d_h1,
)
from apps.assets.tests.media_files import png_bytes

#: Uploads carry only the provenance each test names; unlicensed versions that a test needs
#: published are fixtures published before D-H1 (`published_before_d_h1`).
pytestmark = [pytest.mark.postgres, pytest.mark.django_db, pytest.mark.no_default_provenance]

#: Confirmed, permitted, and with the OD-7 evidence a publish needs (D-H1; synthetic values).
CC0 = {
    "licenceStatus": "confirmed",
    "licenceId": "CC0-1.0",
    "ownerConfirmation": "owner",
    "author": "LAI tests",
    "sourceUrl": "https://example.org/lai-tests/sign",
    "obtainedOn": "2026-01-01",
    "licenceEvidenceArchive": "docs/assets/licence-evidence/kenney-castle-kit/License.txt",
}


@pytest.fixture(autouse=True)
def registry(monkeypatch):
    monkeypatch.setattr(dependencies, "_PROVIDERS", {})
    return dependencies._PROVIDERS


def upload(asset, size, provenance=None):
    extra = {"provenance": provenance} if provenance is not None else None
    return services.upload_version(
        asset, io.BytesIO(png_bytes(size, size)), original_filename="a.png", extra_metadata=extra
    )


def texture(asset_id="sign-board"):
    return make_definition(asset_id, kind="texture", category="texture")


def by_key(rows):
    return {(r["asset_id"], r["version"]): r for r in rows}


@pytest.mark.parametrize(
    ("metadata", "reason"),
    [
        ({}, "no_provenance"),
        ({"provenance": "CC0"}, "no_provenance"),
        ({"provenance": {}}, "no_provenance"),
        ({"provenance": {"licenceId": "CC0-1.0"}}, "unconfirmed"),
        ({"provenance": {"licenceStatus": "unconfirmed", "licenceId": "CC0-1.0"}}, "unconfirmed"),
        ({"provenance": {"licenceStatus": "confirmed"}}, "no_licence_id"),
        ({"provenance": {"licenceStatus": "confirmed", "licenceId": " "}}, "no_licence_id"),
        ({"provenance": {"licenceStatus": "confirmed", "licenceId": "CC-BY-4.0"}}, "attribution"),
        (
            {"provenance": {"licenceStatus": "confirmed", "licenceId": "cc-by-sa-4.0"}},
            "attribution",
        ),
        ({"provenance": {"licenceStatus": "confirmed", "licenceId": "MIT"}}, "not_permitted"),
        ({"provenance": CC0}, None),
        ({"provenance": {**CC0, "licenceId": "original"}}, None),
        ({"provenance": {**CC0, "licenceId": "proprietary"}}, None),
    ],
)
def test_the_reason_agrees_with_the_publish_gate(metadata, reason):
    version = SimpleNamespace(metadata=metadata)
    assert licence_reason(version) == reason
    assert (licence_problem(version) is None) == (reason is None)


def test_only_unverified_images_are_listed_with_their_licence_facts():
    asset = texture()
    bare = upload(asset, 4)
    cc_by = upload(asset, 5, {"licenceStatus": "confirmed", "licenceId": "CC-BY-4.0"})
    unconfirmed = upload(asset, 6, {"licenceId": "CC0-1.0", "licenceStatus": "unconfirmed"})
    upload(asset, 7, CC0)
    make_version(make_definition("pip-model"))  # a model is never reported
    rows = by_key(audit_image_licences())
    assert sorted(v for _, v in rows) == [bare.number, cc_by.number, unconfirmed.number]
    assert rows[("sign-board", cc_by.number)]["reason"] == "attribution"
    assert rows[("sign-board", cc_by.number)]["licence_id"] == "CC-BY-4.0"
    assert "ADR-028" in rows[("sign-board", cc_by.number)]["problem"]
    assert rows[("sign-board", unconfirmed.number)]["licence_status"] == "unconfirmed"
    assert rows[("sign-board", bare.number)]["licence_status"] == ""
    assert not any(r["environmental"] or r["is_default"] or r["in_use"] for r in rows.values())


def test_usages_come_from_the_registry_and_the_default_carries_the_asset_usages():
    asset = texture()
    old = upload(asset, 4)
    published_before_d_h1(old)  # first publish becomes the default
    pinned = upload(asset, 5)

    def provider(a, version):
        if version is None:
            return [Usage("regions", "", "Region harbor (sign)")]
        if version.pk == pinned.pk:
            return [Usage("npcs", "", "NPC release 3 (pip)", historical=True)]
        return []

    register_usage_provider("regions", provider)
    rows = by_key(audit_image_licences())
    default = rows[("sign-board", old.number)]
    assert default["is_default"] and default["in_use"]
    assert [(u["scope"], u["label"]) for u in default["usages"]] == [
        ("asset", "Region harbor (sign)")
    ]
    other = rows[("sign-board", pinned.number)]
    assert not other["is_default"]
    assert [(u["scope"], u["historical"]) for u in other["usages"]] == [("version", True)]
    assert other["in_use"] is False  # a historical usage alone is not current use


def test_a_failed_check_is_reported_and_assumed_in_use():
    asset = texture()
    upload(asset, 4)

    def broken(a, version):
        raise RuntimeError("down")

    register_usage_provider("regions", broken)
    (row,) = audit_image_licences()
    assert row["failed_sources"] == ["regions"] and row["in_use"] is True


def test_environmental_images_are_flagged():
    asset = texture("tr-sand")
    ImageProfile.objects.create(asset=asset, role="SURFACE", colour_space="SRGB")
    upload(asset, 4)
    (row,) = audit_image_licences()
    assert row["environmental"] is True


def test_the_status_filter():
    asset = texture()
    published = published_before_d_h1(upload(asset, 4))
    upload(asset, 5)
    rows = list(audit_image_licences(statuses=[VersionStatus.PUBLISHED]))
    assert [(r["version"], r["status"]) for r in rows] == [(published.number, "PUBLISHED")]


def test_the_report_changes_nothing():
    asset = texture()
    published_before_d_h1(upload(asset, 4))
    upload(asset, 5, {"licenceId": "CC-BY-4.0"})
    register_usage_provider("regions", lambda a, v: [Usage("regions", "", "Region harbor")])
    before = list(AssetVersion.objects.order_by("pk").values())
    definition = list(type(asset).objects.filter(pk=asset.pk).values())
    objects = dict(get_storage().objects)
    list(audit_image_licences())
    call_command("image_licence_audit", stdout=io.StringIO())
    call_command("image_licence_audit", "--json", stdout=io.StringIO())
    assert list(AssetVersion.objects.order_by("pk").values()) == before
    assert list(type(asset).objects.filter(pk=asset.pk).values()) == definition
    assert dict(get_storage().objects) == objects


def test_the_command_prints_a_summary_and_usages(capsys):
    asset = texture()
    published_before_d_h1(upload(asset, 4))
    upload(asset, 5, {"licenceStatus": "confirmed", "licenceId": "CC-BY-4.0"})
    upload(asset, 6, CC0)
    register_usage_provider(
        "regions", lambda a, v: [Usage("regions", "", "Region harbor")] if v is None else []
    )
    call_command("image_licence_audit")
    out = capsys.readouterr().out
    assert "images: 3  verified: 1  unverified: 2  in use: 1" in out
    assert "no_provenance: 1" in out and "attribution: 1" in out
    assert "sign-board v1 PUBLISHED png no_provenance licence=- status=- [default]" in out
    assert "    [asset] regions: Region harbor" in out
    assert "sign-board v2 VALIDATED png attribution licence=CC-BY-4.0 status=confirmed" in out
    assert "owner" not in out  # who confirmed a licence is never printed


def test_json_and_in_use_only(capsys):
    asset = texture()
    published_before_d_h1(upload(asset, 4))
    upload(asset, 5)
    register_usage_provider(
        "regions", lambda a, v: [Usage("regions", "", "Region harbor")] if v is None else []
    )
    call_command("image_licence_audit", "--json", "--in-use-only")
    document = json.loads(capsys.readouterr().out)
    assert document["summary"]["unverified"] == 2 and document["summary"]["in_use"] == 1
    assert [v["version"] for v in document["versions"]] == [1]
    assert document["versions"][0]["usages"][0]["source"] == "regions"


def test_the_runbook_back_fill_clears_the_in_use_list_and_keeps_the_original():
    """docs/ENVIRONMENT_ASSETS.md, "Legacy licence back-fill runbook": the same bytes cannot be
    uploaded again, so the back-fill is a byte-different file (re-exported or sanitized) with
    confirmed provenance, published and made the default. The original stays for rollback."""
    asset = texture()
    original = published_before_d_h1(upload(asset, 4))
    register_usage_provider(
        "regions", lambda a, v: [Usage("regions", "", "Region harbor")] if v is None else []
    )
    assert [r["version"] for r in audit_image_licences() if r["in_use"]] == [original.number]

    with pytest.raises(AssetActionRefused) as refused:
        upload(asset, 4, CC0)
    assert refused.value.code == "duplicate_version"

    replacement = upload(asset, 8, {**CC0, "sourceUrl": "https://example.org/sign"})
    services.confirm_licence(replacement, licence_confirmer())  # D-H1: the owner confirms it
    services.publish_version(replacement)
    services.set_default_version(replacement)

    rows = list(audit_image_licences())
    assert [r["version"] for r in rows] == [original.number]  # still listed, for the record
    assert rows[0]["in_use"] is False and rows[0]["is_default"] is False
    original.refresh_from_db()
    assert original.status == VersionStatus.PUBLISHED  # kept for rollback
