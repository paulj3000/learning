"""OD-20 (owner, 2026-12-12): each poly.pizza model and each Freesound sound has a dated capture of
its source page, and the source file was downloaded again and matched by hash.

The captures are in `docs/assets/licence-evidence/poly-pizza/` and `freesound/`, one JSON file per
page. Each keeps the page's URL, retrieval time and SHA-256, the licence-bearing part of the page
verbatim, and the re-downloaded source file's URL and SHA-256. These tests hold the captures and
the pack declarations (`model_packs.py`, `sound_packs.py`) together:

1. every poly.pizza model and every Freesound sound the packs declare has a capture, and every
   capture belongs to a declaration (no orphan evidence);
2. each capture shows the licence the pack declares (CC0) and the creator the pack names;
3. each capture's re-downloaded file is byte-identical to the declared source SHA-256, so the file
   the project prepared is the file the page offers under that licence;
4. no captured sound is in a Freesound remix group, so no undeclared parent licence applies.

Read only: no database, no network.
"""

import datetime
import json
import re
from pathlib import Path

from apps.assets import model_packs, sound_packs

REPO = Path(__file__).resolve().parents[4]
ARCHIVE = REPO / "docs/assets/licence-evidence"
POLY = re.compile(r"^https://poly\.pizza/m/([A-Za-z0-9_-]+)/?$")
FREESOUND = re.compile(r"^https://freesound\.org/people/[^/]+/sounds/(\d+)/$")
SHA256 = re.compile(r"^[0-9a-f]{64}$")


def _poly_models() -> list[tuple[model_packs.ModelPack, model_packs.PackModel, str]]:
    found = []
    for pack in vars(model_packs).values():
        if not isinstance(pack, model_packs.ModelPack):
            continue
        for model in pack.models:
            match = POLY.match(model.source_url or "")
            if match:
                found.append((pack, model, match.group(1)))
    return found


def _sounds() -> list[tuple[sound_packs.SoundPack, sound_packs.SoundFile, str]]:
    return [
        (pack, sound, FREESOUND.match(sound.source_url).group(1))
        for pack in sound_packs.SOUND_PACKS.values()
        for sound in pack.files
    ]


def _capture(folder: str, page_id: str) -> dict:
    return json.loads((ARCHIVE / folder / f"{page_id}.json").read_text())


def _check_common(capture: dict) -> None:
    retrieved = datetime.datetime.fromisoformat(capture["retrievedAt"].replace("Z", "+00:00"))
    assert retrieved <= datetime.datetime.now(datetime.UTC)
    assert SHA256.match(capture["pageSha256"])
    assert SHA256.match(capture["download"]["sha256"])


def test_the_declarations_are_found():
    assert len({page for *_, page in _poly_models()}) == 14
    assert len(_poly_models()) == 17
    assert len(_sounds()) == 33
    assert all(FREESOUND.match(sound.source_url) for _, sound, _ in _sounds())


def test_every_declared_source_has_a_capture_and_no_capture_is_orphaned():
    poly = {page for *_, page in _poly_models()}
    freesound = {page for *_, page in _sounds()}
    assert {path.stem for path in (ARCHIVE / "poly-pizza").glob("*.json")} == poly
    assert {path.stem for path in (ARCHIVE / "freesound").glob("*.json")} == freesound


def test_each_poly_pizza_capture_matches_its_declaration():
    for pack, model, page in _poly_models():
        capture = _capture("poly-pizza", page)
        record = capture["pageRecord"]
        _check_common(capture)
        assert capture["pageUrl"] == f"https://poly.pizza/m/{page}"
        assert record["PublicID"] == page
        assert record["Licence"] == "CC0 1.0", model.asset_id
        assert pack.licence == "Creative Commons Zero 1.0 Universal", model.asset_id
        assert record["Creator"] == pack.author, model.asset_id
        assert capture["download"]["sha256"] == model.known_source_sha256, model.asset_id


def test_each_freesound_capture_matches_its_declaration():
    for pack, sound, page in _sounds():
        capture = _capture("freesound", page)
        _check_common(capture)
        assert capture["pageUrl"] == sound.source_url
        assert capture["soundId"] == int(page)
        assert capture["page"]["licence"] == sound_packs.FREESOUND_CC0, sound.asset_id
        assert capture["page"]["licenceUrl"].endswith("creativecommons.org/publicdomain/zero/1.0/")
        assert pack.licence_id == "CC0-1.0", sound.asset_id
        # A declared author may add a credit after the username: "sgossner (VSCO 2 CE)".
        assert sound.author.split(" ")[0] == capture["page"]["author"], sound.asset_id
        assert capture["download"]["sha256"] == sound.source_sha256, sound.asset_id
        assert capture["download"]["url"].endswith("-hq.mp3")


def test_no_captured_sound_is_in_a_remix_group():
    for _, sound, page in _sounds():
        assert _capture("freesound", page)["page"]["remixGroup"] is False, sound.asset_id
