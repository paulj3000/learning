"""Licensed sound packs: prepared audio files delivered through the Asset Library (TR2-07).

The audio counterpart of `model_packs`. A pack declares each prepared file (its asset id, the
Sound Manager cue that will play it, its source page, author, licence and the SHA-256 of both the
downloaded source and the prepared file). `import_sound_pack` reads a directory holding the
prepared files (outside the repository, never in Git), refuses any file whose bytes differ from
the declaration, and stores each through `services.upload_version`, the same validation as a
Django Admin upload, with the provenance the licence gate reads (`licences.py`).

The environment rules are the model packs' (`model_packs.check_environment`):

- local or memory storage, `DEBUG` on and a loopback database: `publish=True` publishes;
- S3 storage (a shared environment): nothing is uploaded without `allow_shared_storage`, and
  nothing is ever published by the command (staff publish in Django Admin).

Idempotent: a file that is already a non-rejected version of its asset is skipped. A definition
that already exists keeps every field an administrator set. Cues are created afterwards by the
region's sound seed (`seed_treasure_rush_sound`), and a sound release is published by staff.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field, replace
from pathlib import Path

from apps.catalog.models import AssetOrigin, AssetStatus, ContentAsset

from . import services
from .acquisition import LEDGER_CHECK, REVERIFIED_ON, acquisition_record, freesound_capture
from .importer import refusal_entry
from .model_packs import PackRefused, check_environment
from .models import AssetVersion, VersionStatus

#: The largest prepared file read into memory.
MAX_SOUND_BYTES = 8 * 1024 * 1024
FREESOUND_CC0 = "Creative Commons 0"
SOUND_KIND = "audio"
SOUND_CATEGORY = "sound"


@dataclass(frozen=True)
class SoundFile:
    asset_id: str
    cue_id: str
    display_name: str
    source_url: str
    author: str
    source_sha256: str
    prepared_sha256: str
    modifications: str
    # ASSET-LIC-12: the sound's own archived page capture, and its acquisition date where it
    # differs from the pack's (the creek pack's first batch was checked a day earlier).
    licence_evidence_archive: str = ""
    obtained_on: str = ""
    # ASSET-LIC-13 (licence audit C3): the day this sound's licence page was checked, where it
    # differs from the pack's `licence_verified_on`. Empty means the pack's date.
    licence_verified_on: str = ""

    @property
    def file_name(self) -> str:
        return f"{self.asset_id}.mp3"


@dataclass(frozen=True)
class SoundPack:
    pack_id: str
    title: str
    licence_id: str
    licence_evidence: str
    licence_verified_on: str
    owner_confirmation: str
    tags: tuple[str, ...]
    files: tuple[SoundFile, ...]
    # OD-7 release evidence (D20, 2026-12-12; report only): see `model_packs.ModelPack`.
    obtained_on: str = ""
    licence_evidence_archive: str = ""
    # ASSET-LIC-12 (`acquisition.py`): see `model_packs.ModelPack`.
    obtained_on_source: str = ""
    evidence_archived_on: str = ""

    def provenance(self, sound: SoundFile) -> dict:
        evidence = acquisition_record(
            sound.obtained_on or self.obtained_on,
            self.obtained_on_source,
            sound.licence_evidence_archive or self.licence_evidence_archive,
            self.evidence_archived_on,
        )
        return {
            **evidence,
            "sourceUrl": sound.source_url,
            "author": sound.author,
            "licenceId": self.licence_id,
            "licenceEvidence": self.licence_evidence,
            "licenceVerifiedOn": sound.licence_verified_on or self.licence_verified_on,
            "licenceStatus": "confirmed",
            "ownerConfirmation": self.owner_confirmation,
            "confirmationSource": f"Sound pack {self.pack_id}",
            "modifications": sound.modifications,
            "sourceSha256": sound.source_sha256,
            "cueId": sound.cue_id,
        }


@dataclass
class SoundPackReport:
    pack_id: str
    storage: str
    imported: list[dict] = field(default_factory=list)
    skipped: list[dict] = field(default_factory=list)
    published: list[dict] = field(default_factory=list)
    unresolved: list[dict] = field(default_factory=list)
    created_definitions: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "pack": self.pack_id,
            "storage": self.storage,
            "imported": self.imported,
            "skipped": self.skipped,
            "published": self.published,
            "unresolved": self.unresolved,
            "createdDefinitions": self.created_definitions,
        }


# --- the Treasure Rush 2.0 Crocodile Creek sounds (TR2-07) --------------------------------------

TR2_SOUND_OWNER_APPROVAL = (
    "Owner approval, 2026-11-29: all recommended CC0 sound cues for TR2-07 (Trello #293, GitHub "
    "#137 shortlist), LAI 07 authorised to select within the guidelines. Listening acceptance is "
    "separate and still due."
)
_MP3 = "mono, peak -3 dBFS, MP3 128 kbps 44.1 kHz, metadata stripped"
_LOOP = (
    "trimmed, the end crossfaded into the start over 2 s so it loops seamlessly, loudness "
    "normalised to -20 LUFS (true peak -3 dB), MP3 128 kbps 44.1 kHz, metadata stripped"
)


def _fs(user: str, sound_id: int) -> str:
    return f"https://freesound.org/people/{user}/sounds/{sound_id}/"


def _s(asset_id, cue_id, name, user, sound_id, source_sha, prepared_sha, mods, author=""):
    return SoundFile(
        asset_id=asset_id,
        cue_id=cue_id,
        display_name=name,
        source_url=_fs(user, sound_id),
        author=author or user,
        source_sha256=source_sha,
        prepared_sha256=prepared_sha,
        modifications=mods,
        licence_evidence_archive=freesound_capture(sound_id),
    )


def _checked_on(date: str, *files: SoundFile) -> tuple[SoundFile, ...]:
    """`files`, whose licence pages were checked on `date` rather than on their pack's date.
    The ledger records only that check, so it is also their (approximate) date obtained."""
    return tuple(replace(f, licence_verified_on=date, obtained_on=date) for f in files)


TR2_CREEK_SOUNDS = SoundPack(
    pack_id="tr2-creek-sounds",
    title="Treasure Rush 2.0 Crocodile Creek sounds",
    licence_id="CC0-1.0",
    licence_evidence=(
        "Each Freesound page shows 'License: Creative Commons 0' and no AI or unverifiable remix "
        "note (checked 2026-11-29 for the P0 cues, 2026-11-30 for the rest). The source is each "
        "page's high-quality preview MP3. docs/ASSET_LICENCES.md, Audio (TR2-07), has every row."
    ),
    licence_verified_on="2026-11-30",
    # ASSET-LIC-12. The ledger records only the page checks (2026-11-29 for the P0 cues,
    # 2026-11-30 for the rest), not the downloads: approximate dates.
    obtained_on="2026-11-30",
    obtained_on_source=LEDGER_CHECK,
    evidence_archived_on=REVERIFIED_ON,
    owner_confirmation=TR2_SOUND_OWNER_APPROVAL,
    tags=("audio", "treasure-rush-2", "crocodile-creek", "cc0"),
    files=(
        *_checked_on(
            "2026-11-29",
            # P0 (sourced 2026-11-29, PR #163).
            _s(
                "sfx-player-jump",
                "sfx.player.jump",
                "Jump",
                "qubodup",
                331381,
                "ff02862116be11610e267acbebac1dbaf077c2d14d6c7da4e6997524ab1e19b0",
                "337e6d70e7b3ed081e02e989a5d36745a7ef37bad8a9c1e418aa483b423f1df1",
                f"Downmixed to {_MP3}",
            ),
            _s(
                "sfx-player-land",
                "sfx.player.land",
                "Land",
                "BenjaminNelan",
                584442,
                "9d5d8e1853ce1d8ddc919a327c91e565e52f16259f469dd59e93935546c42bca",
                "bef72b4cf0dd4878876eae62d806e33ccdeb3c37a24de19a38c1e673287badcd",
                f"Cut 0.4 s round the thud, faded, {_MP3}",
            ),
            _s(
                "sfx-platform-bounce",
                "sfx.platform.bounce",
                "Bounce",
                "Slanted",
                510496,
                "4af2d29b1e8033505f0ef9f06006347b1421220764d465ba746b63f039ecb1ea",
                "e9052b0f99b50418a058d75026dd589139e42cd261a0323abb695f12d1085cd0",
                f"Cut to 0.9 s, faded, {_MP3}",
            ),
            _s(
                "sfx-platform-checkpoint",
                "sfx.platform.checkpoint",
                "Checkpoint",
                "Qvantor",
                879785,
                "41faf9025e8c6208b776b4480ea2b4ff8c2790376772e27122d905a9c9e664ba",
                "cde96d611f5c3fa3dd4cd09fb1032980d48ddb4e915559be81238a8b21cd0b94",
                f"Cut to 1.0 s, faded, {_MP3}",
            ),
            _s(
                "sfx-player-recover",
                "sfx.player.recover",
                "Recover",
                "Qvantor",
                878621,
                "5753ee99419e736c1d20234f3c701e0b6d1f7ea00e2abe3ca3085dc81aea13f5",
                "14b9d4865042db38974f661ce3965c7cd52a08230b24d1f9432cda129adc701a",
                f"Cut to 1.0 s, faded, {_MP3}",
            ),
            _s(
                "sfx-collect-doubloon",
                "sfx.collect.doubloon",
                "Doubloon",
                "Qvantor",
                878614,
                "3a9a66f219575994e09af1874756fe56176d033f06a7de7213f5bd2106d2416e",
                "6589d4c5efe8fd2d467349c4cfa9ddb7bbcc28a2212d73d89f0634dcf1239689",
                f"Cut to 0.5 s, faded, {_MP3}",
            ),
            _s(
                "sfx-water-splash",
                "sfx.water.splash",
                "Splash",
                "Robo9418",
                841834,
                "fff26f5cbc55d426cb3f6cde0f57fbea9f9946f4284cde8f5b22ec93e0e94956",
                "2525adc2c7884e64d3a7cba8508bea824f9c88a4f37076c07c8661a69b298275",
                f"Downmixed to {_MP3}",
            ),
            _s(
                "sfx-crate-break",
                "sfx.crate.break",
                "Crate break",
                "DeltaCode",
                667653,
                "bade1a23fe64f7d573879e4ccfcabe6c31935c40cf0ea0cb0396001c42beb565",
                "bb4339f25756fcf7408775791d33c0502aa20520b9607b1d48e40ad238be7a2f",
                f"Faded, {_MP3}",
            ),
            _s(
                "sfx-target-commit",
                "sfx.target.commit",
                "Choice made",
                "Qvantor",
                878249,
                "c77cc5b681fa5ce2dbc5eb4c56294aeec2e039b1deef101c8867a11bb9b58d11",
                "723ac05811b86f6b72b71335f2011599cfc557922030f68245deb50092dc0705",
                f"Faded, {_MP3}",
            ),
            _s(
                "sfx-bell-ring-1",
                "sfx.bell.ring_1",
                "Grotto bell (low)",
                "sgossner",
                373580,
                "90b0b4b3fec1fda38bc151ca59da37626802ae17abb4931e09c28301967da78c",
                "c9a525bc32ee944172483fa9760e58d3c3b9e4f6167e742ab458559d230cf0af",
                f"Cut to 1.6 s, faded, {_MP3}",
                author="sgossner (VSCO 2 CE)",
            ),
            _s(
                "sfx-bell-ring-2",
                "sfx.bell.ring_2",
                "Grotto bell (middle)",
                "sgossner",
                373580,
                "90b0b4b3fec1fda38bc151ca59da37626802ae17abb4931e09c28301967da78c",
                "e519a8d08679fcbcbe9c769e64060662ae978081f77a0bc17dd6db1770a67919",
                f"Pitched up 4 semitones (E), cut to 1.6 s, faded, {_MP3}",
                author="sgossner (VSCO 2 CE)",
            ),
            _s(
                "sfx-bell-ring-3",
                "sfx.bell.ring_3",
                "Grotto bell (high)",
                "sgossner",
                373580,
                "90b0b4b3fec1fda38bc151ca59da37626802ae17abb4931e09c28301967da78c",
                "c4e135a671917487ee6cd5eb98438384ee98e18879d84e145f05881a14870065",
                f"Pitched up 7 semitones (G), cut to 1.6 s, faded, {_MP3}",
                author="sgossner (VSCO 2 CE)",
            ),
        ),
        # The second batch (2026-11-30): chest, completion, ambience (cove cues tracked on
        # Trello #252), and the P1 creek cues.
        _s(
            "sfx-chest-open",
            "sfx.chest.open",
            "Chest open",
            "steprock",
            771164,
            "59dafdee19c73dcb9a2fb03ce2efee9fe683acb972e779d1db102a0651445874",
            "31c4f859e795cdc531e2a4f8105982df1cba405ffa4dc06c81d779c52ee0fc32",
            f"Cut to 1.1 s, faded, {_MP3}. Remixed by its author from their own CC0 sound 760393",
        ),
        _s(
            "sfx-quest-complete",
            "sfx.quest.complete",
            "Quest complete",
            "Qvantor",
            878610,
            "ca41df3d70940a1f6c714c548952b68a38654091a8f4c7f9a50413773c4ee29f",
            "d5dced88a7922402bf302b98430d89cbe81ec343f33165a8e0f200ce720ee73c",
            f"Cut to 2.5 s, tail faded, {_MP3}",
        ),
        _s(
            "ambient-treasure-rush-jungle",
            "ambient.treasure_rush.jungle",
            "Jungle ambience",
            "myrinvp",
            423711,
            "b4a65118fe111b891dfaeb3773479867008fce39d40ef8484eb38a60a3cd7ab2",
            "3ea55493972ddcc80d35e48e2421f74dc7c25f7120df186e4e7fd495e39f4728",
            f"Stereo, 39.9 s {_LOOP}",
        ),
        _s(
            "ambient-treasure-rush-creek",
            "ambient.treasure_rush.creek",
            "Creek ambience",
            "SduggySounds",
            721616,
            "bc2d30294d955360832deaec81cf88d30cc6712b78c26a676af045de1855be8d",
            "27a50725de2803c407ed37f67d4ce0e903161f28d368161828878f02755cfa90",
            f"Mono (as previewed), 35 s {_LOOP}",
        ),
        _s(
            "ambient-treasure-rush-waterfall",
            "ambient.treasure_rush.waterfall",
            "Waterfall ambience",
            "WhisperingEarth",
            800738,
            "cb2ad207c9335d1fae3e8b32e361c2a9f2442088433d4410a784e72a20a4b56e",
            "e9726d4b4b5e6ce18bdaceacf6f8674257aeacf4781dce1753d3ff5f91257e69",
            f"Stereo, 42 s from 5 s, {_LOOP}",
        ),
        _s(
            "sfx-hazard-log-warn",
            "sfx.hazard.log_warn",
            "Log warning",
            "deadrobotmusic",
            610007,
            "f9d87d468ed4b84a5761f24444c8a277f8af6ea126e766d4efe0ce5aaf8b6941",
            "1f8c0949c17d0f85551a53a71e88816ee545fae1d735653166c62b43c883e49d",
            f"The first three wooden knocks (0.65 s), faded, {_MP3}",
        ),
        _s(
            "sfx-hazard-log-roll",
            "sfx.hazard.log_roll",
            "Log rolling",
            "Ayliffe",
            94161,
            "9b5c023501b3f2b2d199f24bb8de2026c2821129f6f66ab6ad945e5cb7a4acf7",
            "17dd36d4886c5c1df5b12a06454501d946c073a3fe1bac31e53babb3719ede2b",
            f"2.0 s from 0.3 s, faded, {_MP3}",
        ),
        _s(
            "sfx-powerup-gain",
            "sfx.powerup.gain",
            "Power-up",
            "Joao_Janz",
            478343,
            "f9caf47ec56143f0bc38a6a6408f2e71cb95d522fcb39ea1776ed9cad53af8bc",
            "20f23554b6aa9c542bae461f2c5a68d3b954d4d1a98896faa39cd21546927dcd",
            f"Cut to 0.7 s, faded, {_MP3}",
        ),
        _s(
            "sfx-powerup-end",
            "sfx.powerup.end",
            "Power-up ends",
            "JustInvoke",
            138488,
            "ec1e17b47a6d32035426a7d8a43b2e3e8083590a34f1663ac86c58be182091b3",
            "5b07ae58ab200b5a5d446626bd48e042206a7313bce24b786655defdec4c8903",
            f"Faded, level reduced, {_MP3}",
        ),
        _s(
            "sfx-snappy-yawn",
            "sfx.snappy.yawn",
            "Snappy yawns",
            "tnorr6969",
            511188,
            "d6413f80ac0bfb322d81f24b1325888bcc2158bf84c29b3aba989454bf783deb",
            "5cbbfaf9c5ef22323129e7076cc169153388aee2b3ea678ae0dc14633ba511d7",
            f"Cut to 2.5 s, faded, {_MP3}",
        ),
        _s(
            "sfx-snappy-splash",
            "sfx.snappy.splash",
            "Snappy splashes",
            "swordofkings128",
            398032,
            "76551fa32cc72ec86f01b6385008ad27993a05036eae75d1d7a662c3f7445324",
            "88af4ae13e21ab76c02d36e5d89a704df03cd98dbbf38f3afd02f9f948891578",
            f"Faded, {_MP3}",
        ),
    ),
)

# --- the Treasure Cove cues the Creek also plays (Trello #252; TR2-07, 2026-12-01) ----------------

TR2_COVE_SOUND_OWNER_APPROVAL = (
    "Owner instruction, 2026-12-01 (LAI 07 assignment): complete the Treasure Rush audio "
    "inventory, including correct and incorrect feedback, environmental ambience, treasure "
    "discovery and completion, with original or verified appropriately licensed assets. CC0 only, "
    "no cost. Listening acceptance is separate and still due."
)

TR2_COVE_SOUNDS = SoundPack(
    pack_id="tr2-cove-sounds",
    title="Treasure Rush learning, treasure and cove ambience sounds",
    licence_id="CC0-1.0",
    licence_evidence=(
        "Each Freesound page links 'Creative Commons 0' to creativecommons.org/publicdomain/zero/"
        "1.0/ (checked 2026-12-01). The source is each page's high-quality preview MP3. "
        "docs/ASSET_LICENCES.md, Audio (TR2-07, third batch), has every row."
    ),
    licence_verified_on="2026-12-01",
    # ASSET-LIC-12: the ledger records only the page check: an approximate date.
    obtained_on="2026-12-01",
    obtained_on_source=LEDGER_CHECK,
    evidence_archived_on=REVERIFIED_ON,
    owner_confirmation=TR2_COVE_SOUND_OWNER_APPROVAL,
    tags=("audio", "treasure-rush", "treasure-rush-2", "cc0"),
    files=(
        _s(
            "sfx-learning-correct",
            "sfx.learning.correct",
            "Correct answer",
            "SignatureSoundsOrg",
            882967,
            "30459b3c88c6fde28cb7f57e31d4fd9677d36f8720b13fdacb460344d5562b6b",
            "9d762ec3d32f52991ec851598c1891d8c1db4f9b03baadc01e5d3bd41231eddf",
            f"0.62 s, faded, {_MP3}",
        ),
        _s(
            "sfx-learning-retry",
            "sfx.learning.retry",
            "Try again",
            "SignatureSoundsOrg",
            882968,
            "022434cf84ed20a4eb578e02c85a052c22ddf63ab92781ab299d6edd27051df2",
            "d6ff4a97434f6bc4a17d0068c037922d1b4c94416438c5299baa1395244ea015",
            f"0.48 s, faded, {_MP3}",
        ),
        _s(
            "sfx-learning-complete",
            "sfx.learning.complete",
            "Challenge complete",
            "el_boss",
            631983,
            "761e2c194cd0665cbfb3a5103052ed339bc5116f6f6e4797cfdeb11f59db7b29",
            "5d909ccc6d9708d81560623a8697efe9dee815e767cca401ac0b0f59de75f69b",
            f"Cut to 2.0 s, faded, {_MP3}",
        ),
        _s(
            "sfx-treasure-reveal",
            "sfx.treasure.reveal",
            "Treasure revealed",
            "nomiqbomi",
            578803,
            "f1f4edfba076fcf2aeb139d8494d2ea72d078dec5a7faec2c3c83b81106e5042",
            "2017fac80985a8ffc56327e166276adb0d376d72293741ee391fc77c15613ce8",
            f"2.0 s from 0.07 s, faded, {_MP3}",
        ),
        _s(
            "sfx-key-discover",
            "sfx.key.discover",
            "Key found",
            "ernyall",
            785683,
            "f5085a68ac3eb62dff121440f83da0aa9496fadd6a727711ba74d820a924d1d2",
            "9166a8e8e201b7b538081dd92d8e5eefbdfd266dccf7a482e99f774aedcb2081",
            f"0.32 s from 0.24 s, faded, {_MP3}",
        ),
        _s(
            "sfx-reward-collect",
            "sfx.reward.collect",
            "Reward collected",
            "Banzai_Bonsai",
            447581,
            "130f3e04636f59379b43f8e2227ca29bbe72fa98573ed293d3e5bad2104b8691",
            "4d7be0cdf586d69b16a18889bf6a5c1a1a27a146e5eb0eb49a8cdabd13db0864",
            f"Cut to 0.85 s, faded, {_MP3}",
        ),
        _s(
            "sfx-world-bridge-open",
            "sfx.world.bridge_open",
            "Bridge opens",
            "RealSquink",
            788015,
            "545f18a79d18022f825957f607ffdc598eafb05903283822a1bd4860e123ca35",
            "6615a494f8b0aba863da0b9c64e4242e505a3e7eec42535b79cdb8de90e7e815",
            f"2.85 s from 0.2 s, faded, {_MP3}",
        ),
        _s(
            "ambient-treasure-rush-ocean",
            "ambient.treasure_rush.ocean",
            "Ocean ambience",
            "jackmichaelking",
            518637,
            "8b6c1785953eccb1d79388a036cc83c9d4b8385d3e81a603cd936646e33b0817",
            "397c9017c9dc1815fdb6a8ee23ce594687f50d29b7ae2dc5f3855f539aded5cf",
            f"42 s from 20 s, {_LOOP}; stereo, 40 s",
        ),
        _s(
            "ambient-treasure-rush-cave",
            "ambient.treasure_rush.cave",
            "Cave ambience",
            "nomadas",
            609161,
            "61e2afed409f0db538dd38770cbf1dfe617e9908b5f4054454c781a2c29acf32",
            "35e552cea6d6c39a60585e921a391116253b892aae4a131159496dd3f8904cec",
            f"42 s from 3 s, {_LOOP}; stereo, 40 s (about +21 dB of gain)",
        ),
        _s(
            "ambient-treasure-rush-wind",
            "ambient.treasure_rush.wind",
            "Wind ambience",
            "dhallcomposer",
            697217,
            "cf0ee0f0ac5a8b9e90e389de33446b7c70f0e18f162b86ae1ecc361199a87b8a",
            "9167b41f12c9b6049601aa59b980f529f5ea06a09d39047a29703935c5592f7a",
            f"41 s from the start, {_LOOP}; stereo, 39 s",
        ),
    ),
)

SOUND_PACKS = {pack.pack_id: pack for pack in (TR2_CREEK_SOUNDS, TR2_COVE_SOUNDS)}


# --- the import ----------------------------------------------------------------------------------


def import_sound_pack(
    pack: SoundPack,
    source: Path,
    *,
    dry_run: bool = False,
    publish: bool = False,
    allow_shared_storage: bool = False,
    only: tuple[str, ...] = (),
    user=None,
) -> SoundPackReport:
    """Store each prepared file of `pack` found in the directory `source` (see the module doc)."""
    if dry_run and publish:
        raise PackRefused("--dry-run and --publish cannot be combined.")
    check_environment(dry_run=dry_run, publish=publish, allow_shared_storage=allow_shared_storage)
    from .model_packs import storage_backend

    report = SoundPackReport(pack_id=pack.pack_id, storage=storage_backend())
    source = Path(source)
    if not source.is_dir():
        raise PackRefused(f"{source} is not a directory.")
    for sound in pack.files:
        if only and sound.asset_id not in only:
            continue
        entry = {"asset": sound.asset_id, "cue": sound.cue_id}
        path = source / sound.file_name
        if not path.is_file() or path.is_symlink():
            report.unresolved.append({**entry, "reason": "missing_file"})
            continue
        if path.stat().st_size > MAX_SOUND_BYTES:
            report.unresolved.append({**entry, "reason": "too_large"})
            continue
        data = path.read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        if digest != sound.prepared_sha256:
            # Never upload bytes other than the ones whose licence and preparation were recorded.
            report.unresolved.append({**entry, "reason": "checksum_mismatch", "sha256": digest})
            continue
        asset = _definition(pack, sound, report, dry_run=dry_run)
        if asset is None:
            continue
        existing = _existing(asset, digest)
        if existing is not None:
            report.skipped.append({**entry, "version": existing.number, "status": existing.status})
            version = existing
        else:
            try:
                with path.open("rb") as handle:
                    version = services.upload_version(
                        asset,
                        handle,
                        original_filename=sound.file_name,
                        user=user,
                        extra_metadata={"provenance": pack.provenance(sound)},
                        notes=f"Sound pack {pack.pack_id}: {sound.author}, {pack.licence_id}.",
                        dry_run=dry_run,
                    )
            except services.AssetActionRefused as refused:
                report.unresolved.append({**entry, **refusal_entry(refused)})
                continue
            if dry_run:
                report.imported.append({**entry, "sha256": digest, "version": None})
                continue
            report.imported.append(
                {**entry, "sha256": digest, "version": version.number, "bytes": version.size_bytes}
            )
        if not dry_run:
            # D-H1: a sound pack registered in `SOUND_PACKS` with its owner approval confirms its
            # versions (`services.confirm_licence_declared`); any other stays unconfirmed.
            from .model_packs import confirm_declared

            version = confirm_declared(version)
        if not publish or dry_run or version.status != VersionStatus.VALIDATED:
            continue
        try:
            version = services.publish_version(version, user=user)
        except services.AssetActionRefused as refused:
            report.unresolved.append({**entry, **refusal_entry(refused)})
            continue
        report.published.append({**entry, "version": version.number})
    return report


def _definition(pack, sound, report, *, dry_run) -> ContentAsset | None:
    asset = ContentAsset.objects.filter(asset_id=sound.asset_id).first()
    entry = {"asset": sound.asset_id, "cue": sound.cue_id}
    if asset is not None:
        if asset.status != AssetStatus.ACTIVE:
            report.unresolved.append({**entry, "reason": "asset_retired"})
            return None
        if asset.kind != SOUND_KIND:
            report.unresolved.append({**entry, "reason": "asset_kind_conflict"})
            return None
        return asset  # an administrator's definition is never edited
    asset = ContentAsset(
        asset_id=sound.asset_id,
        kind=SOUND_KIND,
        category=SOUND_CATEGORY,
        origin=AssetOrigin.DJANGO,
        display_name=sound.display_name,
        description=(
            f"{pack.title}: the audio for the Sound Manager cue {sound.cue_id}. "
            f"Freesound, {sound.author}, {pack.licence_id}."
        ),
        tags=list(pack.tags),
        source={"provenance": pack.provenance(sound)},
    )
    asset.full_clean()
    if not dry_run:
        asset.save()
    report.created_definitions.append(sound.asset_id)
    return asset


def _existing(asset, sha256: str) -> AssetVersion | None:
    if asset.pk is None:
        return None
    return (
        asset.versions.exclude(status=VersionStatus.REJECTED)
        .filter(sha256=sha256)
        .order_by("number")
        .first()
    )
