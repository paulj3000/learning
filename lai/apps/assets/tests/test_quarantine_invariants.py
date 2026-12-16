"""ASSET-QUAR-01 (Engine Completion Directive, 2026-12-13): a quarantined asset cannot be
published, delivered or referenced by any shipped manifest.

Every test is parametrised over `licences.QUARANTINED` as it stands, so an asset added to the
quarantine later (ASSET-LIC-07 adds the ten Quaternius nature models) is covered with no change
here. The per-asset tests (`test_feather_quarantine.py`, `npcs/tests/test_pip_pirate_quarantine.py`)
stay: they cover what is particular to each asset.

The three promises, and where each is enforced:
- **published**: `services.publish_version` asks `licences.publish_refusal` (Admin, commands and
  pack imports all go through it);
- **delivered**: `resolver.resolve`, the only place a client gets a file URL, and
  `play_state._deliverable`, the flag a region's play state carries. Both refuse a quarantined
  asset even when it holds a version published before the quarantine, or a bundled file;
- **referenced**: no shipped manifest names it. The scan below matches exact ids, not words, so
  the procedural "feather" pickup is not a reference to the `feather` model.
"""

from __future__ import annotations

import io
import json
import re
from pathlib import Path

import pytest

from apps.assets import licences, resolver
from apps.assets.models import VersionStatus
from apps.assets.services import (
    AssetActionRefused,
    publish_refusal,
    publish_version,
    upload_version,
)
from apps.assets.tests.helpers import glb_bytes
from apps.catalog.models import ContentAsset
from apps.game_sessions.play_state import _deliverable

ROOT = Path(__file__).resolve().parents[4]
QUARANTINED_IDS = sorted(licences.QUARANTINED)
#: The strongest provenance an operator can give: confirmed and permitted. Quarantine still wins.
#: It carries the OD-7 evidence a publish needs (D-H1; synthetic values).
CC0_CONFIRMED = {
    "provenance": {
        "licenceId": "CC0-1.0",
        "licenceStatus": "confirmed",
        "author": "LAI tests",
        "sourceUrl": "https://example.org/lai-tests/model",
        "obtainedOn": "2026-01-01",
        "licenceEvidenceArchive": "docs/assets/licence-evidence/kenney-castle-kit/License.txt",
    }
}


def _asset(asset_id: str) -> ContentAsset:
    return ContentAsset.objects.create(
        asset_id=asset_id, kind="prop", category="prop", display_name=asset_id, origin="DJANGO"
    )


def _upload(asset: ContentAsset):
    return upload_version(
        asset,
        io.BytesIO(glb_bytes()),
        original_filename=f"{asset.asset_id}.glb",
        extra_metadata=CC0_CONFIRMED,
    )


def _resolved(reference: str) -> dict:
    [entry] = resolver.resolve(resolver.parse_references(reference))
    return entry


def test_the_quarantine_is_not_empty_and_every_entry_says_why():
    assert QUARANTINED_IDS
    assert all(licences.quarantine_reason(i) for i in QUARANTINED_IDS)


# -- published ------------------------------------------------------------------------------------


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("asset_id", QUARANTINED_IDS)
def test_no_path_publishes_a_quarantined_asset(asset_id):
    asset = _asset(asset_id)
    version = _upload(asset)
    assert version.status == VersionStatus.VALIDATED  # validated, so only the quarantine stops it

    assert publish_refusal(version).code == "provenance_required"
    with pytest.raises(AssetActionRefused) as refused:
        publish_version(version)
    assert refused.value.code == "provenance_required"

    version.refresh_from_db()
    asset.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert asset.default_version is None
    assert _resolved(asset_id) == {"ref": asset_id, "id": asset_id, "status": "unavailable"}
    assert _deliverable(asset) is False


# -- delivered ------------------------------------------------------------------------------------


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("asset_id", QUARANTINED_IDS)
def test_a_version_published_before_the_quarantine_is_never_delivered(asset_id, monkeypatch):
    """The case publishing cannot catch: a library where the asset was published first (the
    ledger records the nature models as published locally before OD-18 quarantined them)."""
    reason = licences.QUARANTINED[asset_id]
    monkeypatch.delitem(licences.QUARANTINED, asset_id)
    asset = _asset(asset_id)
    published = publish_version(_upload(asset))
    assert published.status == VersionStatus.PUBLISHED
    asset.refresh_from_db()
    before = _resolved(asset_id)
    assert before["status"] == "resolved" and before["url"]  # the control: it was delivered
    assert _deliverable(asset) is True

    monkeypatch.setitem(licences.QUARANTINED, asset_id, reason)  # now quarantined
    for reference in (asset_id, f"{asset_id}@{published.number}"):  # default and pinned
        entry = _resolved(reference)
        assert entry["status"] == "unavailable"
        assert not {"url", "versionId", "sha256", "cache"} & set(entry)
    assert _deliverable(asset) is False


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("asset_id", QUARANTINED_IDS)
def test_a_bundled_file_does_not_make_a_quarantined_asset_deliverable(asset_id):
    asset = _asset(asset_id)
    asset.bundled_path = f"/models/{asset_id}.glb"
    asset.save(update_fields=["bundled_path"])
    assert _deliverable(asset) is False


@pytest.mark.postgres
@pytest.mark.django_db
def test_an_asset_that_is_not_quarantined_is_still_delivered():
    asset = _asset("prop-not-quarantined")
    publish_version(_upload(asset))
    assert _resolved("prop-not-quarantined")["status"] == "resolved"
    asset.refresh_from_db()
    assert _deliverable(asset) is True


# -- referenced by a shipped manifest -------------------------------------------------------------

#: Code that may name a quarantined id, and why. Anything else that does is a failure.
ALLOWED_TO_NAME = {
    "lai/apps/assets/licences.py": "the quarantine itself",
    "lai/apps/assets/model_packs.py": "pack declarations are kept; the gate refuses to publish",
    "lai/apps/assets/budgets.py": "the budget allow-list names the pirate as a known breach (#381)",
    "lai/apps/npcs/pip_content.py": "the manual command's constants; the command refuses",
    "lai/apps/npcs/management/commands/add_pip_pirate_variant.py": "the manual command",
    "lai/apps/regions/pirates_leap_seed.py": "LEAP_FEATHER_ASSET; never linked while quarantined",
}


def _strings(node):
    if isinstance(node, dict):
        for value in node.values():
            yield from _strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from _strings(value)
    elif isinstance(node, str):
        yield node


def _names_an_id(value: str) -> str | None:
    """The quarantined id `value` refers to: the id itself, or a file named after it."""
    if value in licences.QUARANTINED:
        return value
    stem = Path(value.split("?")[0]).stem
    if stem in licences.QUARANTINED and "/" in value:
        return stem
    return None


def test_the_content_export_names_no_quarantined_asset():
    """`content/exported/` is what `load_content` imports: an id here would become a row."""
    found = []
    for path in sorted((ROOT / "content/exported").rglob("*.json")):
        for value in _strings(json.loads(path.read_text(encoding="utf-8"))):
            if (asset_id := _names_an_id(value)) is not None:
                found.append(f"{path.relative_to(ROOT)}: {asset_id}")
    assert found == []


def test_the_bundled_client_ships_no_quarantined_asset():
    manifest = (ROOT / "react/src/features/island-map/three/assets/manifest.ts").read_text()
    ids = set(re.findall(r"^\s+id: '([a-z0-9-]+)'", manifest, re.M))
    assert ids  # the pattern still matches the manifest's entries
    assert ids.isdisjoint(licences.QUARANTINED)
    files = [p for p in (ROOT / "react/public").rglob("*") if p.is_file()]
    assert files
    assert [str(p.relative_to(ROOT)) for p in files if p.stem in licences.QUARANTINED] == []


def _quoted(asset_id: str) -> re.Pattern:
    return re.compile(r"""(['"])""" + re.escape(asset_id) + r"\1")


@pytest.mark.parametrize(
    "base, suffixes",
    [
        ("lai/apps", (".py", ".json")),
        ("react/src", (".ts", ".tsx", ".json")),
        ("scripts", (".ts", ".py")),
    ],
)
def test_no_seed_or_client_code_names_a_quarantined_asset(base, suffixes):
    """An exact quoted id, outside tests, migrations and `ALLOWED_TO_NAME`."""
    patterns = {asset_id: _quoted(asset_id) for asset_id in licences.QUARANTINED}
    found = []
    for path in sorted((ROOT / base).rglob("*")):
        relative = path.relative_to(ROOT)
        if (
            not path.is_file()
            or path.suffix not in suffixes
            or {"tests", "test", "migrations", "node_modules", "fixtures"} & set(relative.parts)
            or ".test." in path.name
            or str(relative) in ALLOWED_TO_NAME
        ):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        found += [f"{relative}: {i}" for i, pattern in patterns.items() if pattern.search(text)]
    assert found == []


#: Allowed files another open PR adds; drop the entry here once it is on `main`.
NOT_YET_ON_MAIN: set[str] = set()  # budgets.py arrives with #381 itself


def test_every_allowed_file_exists():
    """An allow-list entry for a file that moved would silently stop meaning anything."""
    missing = [p for p in ALLOWED_TO_NAME if not (ROOT / p).is_file()]
    assert set(missing) <= NOT_YET_ON_MAIN
