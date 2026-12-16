"""Import third-party environment model packs into the asset library (TR-PALM-03, TR-ENV-03).

A *pack* is a set of source files an administrator downloaded (GLBs, each holding one or several
models, loose or inside a ZIP), plus a declaration in code of which model in them becomes which
asset id, how it is re-posed and sized, and where it came from. The declaration is reviewed like
any code; the binaries never enter the repository. `import_pack` finds each declared model by its
node name, prepares it (`gltf_prep`), validates it with the service every upload uses, stores it
through the configured storage backend (`services.upload_version`), and, only where explicitly
allowed, publishes it.

Packs are grouped (`palms`, `barrels`, `logs`), so one command can import everything or one group
(`manage.py import_treasure_rush_environment --category logs`). The assets are ordinary asset
library assets for any region; Treasure Cove is the first to place them.

Idempotent: a model whose prepared bytes, or whose source checksum, node and preparation pipeline,
are already a non-rejected version of its asset is skipped. A definition that already exists keeps
every field an administrator may have edited; only missing definitions are created.

Publication rules (TR-PALM-04):

- `local` or `memory` storage, `DEBUG` on and the database on loopback: `publish=True` publishes
  the validated versions with `services.publish_version`.
- `s3` storage (a shared AWS environment): nothing is uploaded unless the operator passes
  `allow_shared_storage=True`, and nothing is ever published by this tool. Publishing there is an
  administrator's decision in Django Admin (docs/ASSET_LIBRARY.md section 19.2).
- Licence confirmation (owner decision D-H1, 2026-12-16, and its review): a pack registered in
  `PACKS` with `licence_confirmed=True` and a recorded `owner_confirmation` confirms its versions
  through `services.confirm_licence_declared` (`code_pack`, the pack id, no user). Any other pack
  is imported and validated, and its versions stay unconfirmed and unpublished until a person
  holding `assets.confirm_licence` confirms them in Django Admin.
- `licence_confirmed=True` with `licence_confirmation` (the `--licence-confirmed` flag, LAI-07 A6)
  only records the operator's statement in the provenance record as a note. It confirms nothing
  and publishes nothing (D-H1 review: free text is not a confirmation).
- `services.publish_version`'s licence gate still refuses a quarantined asset, a licence that is
  not permitted, a version without a server-recorded confirmation and missing or unarchived
  evidence, whatever this tool was told.
"""

import hashlib
import io
import json
import zipfile
from dataclasses import dataclass, field
from pathlib import Path

from django.conf import settings
from django.utils import timezone
from django.utils.text import slugify

from apps.catalog.models import AssetCategory, AssetOrigin, AssetStatus, ContentAsset

from . import gltf_prep, services
from .acquisition import (
    LEDGER_CHECK,
    LEDGER_DOWNLOAD,
    REVERIFIED_ON,
    acquisition_record,
    pack_licence,
    poly_pizza_capture,
)
from .collision import ensure_default_collision
from .importer import refusal_entry
from .models import AssetVersion, VersionStatus

PIPELINE_VERSION = 1
# The largest source file or archive member this reads into memory.
MAX_SOURCE_BYTES = 64 * 1024 * 1024
MODEL_SUFFIXES = (".glb", ".gltf")
# Files a .gltf may pull in by name (TR-NAT: .gltf + .bin + shared textures, possibly in other
# ZIPs).
RESOURCE_SUFFIXES = (".bin", ".png", ".jpg", ".jpeg")
# Recognised but not convertible here: there is no conversion pipeline (ASSET_LIBRARY.md s. 4).
UNSUPPORTED_SUFFIXES = (".fbx", ".obj", ".blend", ".dae", ".3ds", ".stl", ".usdz")

QUATERNIUS_LICENCE_EVIDENCE = (
    "Quaternius publishes its models as CC0 (docs/ASSET_LICENCES.md records earlier Quaternius "
    "packs). The files carry no licence text."
)

# CC0 1.0, as the owner confirmed it for every Quaternius pack below (2026-11-14).
CC0 = {
    "licenceId": "CC0-1.0",
    "licenceName": "Creative Commons Zero 1.0 Universal",
    "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "licenceLegalCode": "https://creativecommons.org/publicdomain/zero/1.0/legalcode",
    "licenceLegalCodeText": "https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt",
}
LICENCE_VERIFIED_ON = "2026-11-14"
#: The ledger: "The owner downloaded and supplied them on 2026-11-14" (ASSET-LIC-12).
OWNER_SUPPLIED_ON = "2026-11-14"
OWNER_CONFIRMATION = (
    "Owner confirmation, 2026-11-14: Quaternius assets explicitly distributed under CC0-1.0; "
    "publishing their validated versions in local development authorised (Trello WkboJVve, "
    "PR paulj3000/learning#36)."
)
CONFIRMED_EVIDENCE = (
    "Confirmed CC0-1.0 by the owner against the source listings. " + QUATERNIUS_LICENCE_EVIDENCE
)


@dataclass(frozen=True)
class PackModel:
    asset_id: str
    node: str
    display_name: str
    description: str
    source_url: str
    known_source_sha256: str
    # Preparation (gltf_prep.extract_model): the size to fit, as (axis, metres), and re-posing.
    fit: tuple[str, float] | None
    yaw_degrees: float = 0.0
    align_axis: tuple[float, float, float] | None = None
    roll_degrees: float = 0.0
    center_footprint: bool = False
    kind: str = ""  # defaults to the pack's
    category: str = ""
    tags: tuple[str, ...] = ()
    # Bake the node's child meshes in too (a Kenney campfire: the stone ring, its logs a child).
    include_children: bool = False
    # The asset's default collision profile (`CollisionProfile` fields), created only when the
    # asset has none: an administrator's own profile is never replaced.
    collision: tuple[tuple[str, object], ...] = ()
    # Fill a layout box exactly, (x, y, z) in metres, instead of `fit` (which is then None): a
    # platform model the engine fits into its collider box (TR2-07 stepping stones).
    fit_box: tuple[float, float, float] | None = None

    def prep_options(self) -> dict:
        return {
            "fit": self.fit,
            "fit_box": self.fit_box,
            "yaw_degrees": self.yaw_degrees,
            "align_axis": self.align_axis,
            "roll_degrees": self.roll_degrees,
            "center_footprint": self.center_footprint,
            "include_children": self.include_children,
        }


@dataclass(frozen=True)
class SkippedModel:
    source: str
    reason: str


@dataclass(frozen=True)
class ModelPack:
    pack_id: str
    group: str
    title: str
    author: str
    licence: str
    licence_url: str
    licence_evidence: str
    licence_confirmed: bool
    kind: str
    category: str
    tags: tuple[str, ...]
    models: tuple[PackModel, ...]
    not_imported: tuple[SkippedModel, ...] = ()
    max_texture_size: int = 512
    fixes: gltf_prep.MaterialFixes = gltf_prep.MaterialFixes()
    # Tag definitions with the author's name; off when the files name no author (TR-NAT).
    tag_author: bool = True
    # Licence confirmation (2026-11-14): when, by whom, and the pack's own source pages.
    licence_verified_on: str = ""
    owner_confirmation: str = ""
    source_pages: tuple[str, ...] = ()
    # SPDX id and the attribution a licence such as CC-BY-4.0 requires, where it is not CC0.
    licence_id: str = ""
    attribution: str = ""
    # Recorded with the provenance: what the asset is for in the game (an asset's own notes).
    usage: str = ""
    # OD-7 release evidence (D20, 2026-12-12; report only): the ISO date the files were obtained,
    # and where the archived licence evidence is kept (an archive path or object key, never a
    # secret). Empty until the owner archives it: `licence_audit.evidence_reason` reports it.
    obtained_on: str = ""
    licence_evidence_archive: str = ""
    # ASSET-LIC-12 (`acquisition.py`): whether `obtained_on` is the recorded download date or
    # the licence-check date (approximate); the date the archived evidence was taken; and, for
    # a poly.pizza pack, that each model's evidence is its own page's capture.
    obtained_on_source: str = ""
    evidence_archived_on: str = ""
    evidence_is_page_capture: bool = False

    def evidence_archive(self, model: PackModel) -> str:
        if self.evidence_is_page_capture:
            return poly_pizza_capture(model.source_url)
        return self.licence_evidence_archive

    def provenance(
        self,
        model: PackModel,
        source_sha256: str,
        *,
        confirmed: bool,
        operator_confirmation: str = "",
        confirmed_on: str = "",
    ) -> dict:
        """The provenance record. `operator_confirmation` is the owner confirmation an operator
        recorded at import time for a pack whose definition is not confirmed in code (LAI-07 A6);
        it replaces the pack's own `ownerConfirmation` and dates the confirmation."""
        operator = (
            {
                "ownerConfirmation": operator_confirmation,
                "licenceVerifiedOn": confirmed_on,
                "confirmationSource": "import --licence-confirmed",
            }
            if confirmed and operator_confirmation
            else {}
        )
        return {
            "pack": self.pack_id,
            "title": self.title,
            "author": self.author,
            "sourceUrl": model.source_url,
            "licence": self.licence,
            "licenceUrl": self.licence_url,
            "licenceEvidence": self.licence_evidence,
            "licenceStatus": "confirmed" if confirmed else "unconfirmed",
            **(CC0 if confirmed and self.licence == CC0["licenceName"] else {}),
            **({"licenceId": self.licence_id} if self.licence_id else {}),
            **({"attribution": self.attribution} if self.attribution else {}),
            **({"usage": self.usage} if self.usage else {}),
            **({"licenceVerifiedOn": self.licence_verified_on} if self.licence_verified_on else {}),
            **({"ownerConfirmation": self.owner_confirmation} if self.owner_confirmation else {}),
            **({"sourcePages": list(self.source_pages)} if self.source_pages else {}),
            **acquisition_record(
                self.obtained_on,
                self.obtained_on_source,
                self.evidence_archive(model),
                self.evidence_archived_on,
            ),
            **operator,
            "sourceSha256": source_sha256,
            "pipelineVersion": PIPELINE_VERSION,
        }


_FBX_PBR = gltf_prep.MaterialFixes(metallic=0.0, roughness=1.0)

QUATERNIUS_PALM_TREES = ModelPack(
    pack_id="quaternius-palm-trees",
    group="palms",
    title="Palm Trees",
    author="Quaternius",
    licence=CC0["licenceName"],
    licence_url=CC0["licenceUrl"],
    licence_evidence=CONFIRMED_EVIDENCE,
    licence_confirmed=True,
    licence_verified_on=LICENCE_VERIFIED_ON,
    obtained_on=OWNER_SUPPLIED_ON,
    obtained_on_source=LEDGER_DOWNLOAD,
    evidence_archived_on=REVERIFIED_ON,
    evidence_is_page_capture=True,
    owner_confirmation=OWNER_CONFIRMATION,
    kind="kit-piece",
    category=AssetCategory.SCENERY,
    tags=("nature", "vegetation", "trees", "tropical", "environment", "treasure-rush", "cc0"),
    models=tuple(
        PackModel(
            asset_id,
            node,
            display_name,
            description,
            source_url="https://poly.pizza/m/VYslw9DEi6",
            known_source_sha256="70275b7159f1790e2997113ce1373a6abc93dd609a2fa778e6edd5c0d4ba2904",
            fit=("y", height),
        )
        for asset_id, node, display_name, description, height in (
            (
                "nature-palm-tree-small",
                "PalmTree_5",
                "Palm tree, small",
                "A short, bushy palm (about 2.8 m). Quaternius Palm Trees, PalmTree_5.",
                2.8,
            ),
            (
                "nature-palm-tree-standard",
                "PalmTree_3",
                "Palm tree, standard",
                "A slender palm with a gentle bend (about 4.6 m). Quaternius Palm Trees, "
                "PalmTree_3.",
                4.6,
            ),
            (
                "nature-palm-tree-tall",
                "PalmTree_1",
                "Palm tree, tall",
                "A tall, thin palm with a wide crown (about 6.5 m). Quaternius Palm Trees, "
                "PalmTree_1.",
                6.5,
            ),
            (
                "nature-palm-tree-curved",
                "PalmTree_2",
                "Palm tree, curved",
                "A thick palm whose trunk sweeps to one side (about 5.3 m). Quaternius Palm "
                "Trees, PalmTree_2.",
                5.3,
            ),
        )
    ),
    not_imported=(
        SkippedModel(
            "PalmTree_4",
            "A short palm leaning low from the base; four shapes give enough variety, and every "
            "extra model is another download on a phone.",
        ),
    ),
    max_texture_size=512,
    fixes=gltf_prep.MaterialFixes(
        blend_to_mask=True,
        alpha_cutoff=0.5,
        double_sided_cutouts=True,
        metallic=0.0,
        roughness=1.0,
    ),
)


QUATERNIUS_BARRELS = ModelPack(
    pack_id="quaternius-barrel",
    group="barrels",
    title="Barrel",
    author="Quaternius",
    licence=CC0["licenceName"],
    licence_url=CC0["licenceUrl"],
    licence_evidence=CONFIRMED_EVIDENCE,
    licence_confirmed=True,
    licence_verified_on=LICENCE_VERIFIED_ON,
    obtained_on=OWNER_SUPPLIED_ON,
    obtained_on_source=LEDGER_DOWNLOAD,
    evidence_archived_on=REVERIFIED_ON,
    evidence_is_page_capture=True,
    owner_confirmation=OWNER_CONFIRMATION,
    kind="prop",
    category=AssetCategory.PROP,
    tags=("environment", "props", "wood", "pirate", "treasure-rush"),
    models=(
        PackModel(
            "prop-wooden-barrel",
            "Barrel",
            "Wooden barrel",
            "An upright banded wooden barrel, 1 m tall, origin at the middle of its base. "
            "Quaternius Barrel.",
            source_url="https://poly.pizza/m/zjCQP1TAci",
            known_source_sha256="acf56e7eb64e37ea4ab2a6b072dbbcfd315ba45a511bee141e5541421e2f2238",
            fit=("y", 1.0),
            center_footprint=True,
        ),
    ),
    not_imported=(
        SkippedModel(
            "Barrel.fbx",
            "The same barrel as Barrel.glb, in FBX, with no author recorded; the project has no "
            "FBX converter and the GLB needs none.",
        ),
    ),
    fixes=_FBX_PBR,
)

QUATERNIUS_LOGS = ModelPack(
    pack_id="quaternius-wood",
    group="logs",
    title="Wood Log, Wood Log with Moss, Wood",
    author="Quaternius",
    licence=CC0["licenceName"],
    licence_url=CC0["licenceUrl"],
    licence_evidence=CONFIRMED_EVIDENCE,
    licence_confirmed=True,
    licence_verified_on=LICENCE_VERIFIED_ON,
    obtained_on=OWNER_SUPPLIED_ON,
    obtained_on_source=LEDGER_DOWNLOAD,
    evidence_archived_on=REVERIFIED_ON,
    evidence_is_page_capture=True,
    owner_confirmation=OWNER_CONFIRMATION,
    kind="kit-piece",
    category=AssetCategory.SCENERY,
    tags=("environment", "nature", "wood", "treasure-rush"),
    models=(
        PackModel(
            "nature-wood-log",
            "WoodLog",
            "Wood log",
            "A fallen log lying along X, 2.3 m long, resting on its origin. Quaternius Wood Log.",
            source_url="https://poly.pizza/m/L4E32Wee6C",
            known_source_sha256="7c3489a6d7f39025dc86278f17ba005a62466061067a385fec88a61f79d03844",
            fit=("x", 2.3),
            center_footprint=True,
        ),
        PackModel(
            "nature-wood-log-moss",
            "WoodLog_Moss",
            "Wood log with moss",
            "A fallen log with moss and mushrooms, lying along X, 2.6 m long. Quaternius Wood Log "
            "with Moss.",
            source_url="https://poly.pizza/m/nwsYvcI0bC",
            known_source_sha256="d148deb20a31a76b2afbc09b9f91af2433918f8ccbde2ecffce5783ad396e5b0",
            fit=("x", 2.6),
            yaw_degrees=90.0,
            center_footprint=True,
        ),
        PackModel(
            "prop-wood-pile",
            "UI_Wood",
            "Wood pile",
            "Three cut logs stacked two and one, lying along X, 1.4 m long. Quaternius Wood, "
            "re-posed from its icon angle.",
            source_url="https://poly.pizza/m/ajBNpMsQ8z",
            known_source_sha256="9ef528dc806a1ec65e4fc65f2cc581849b73cedfb82636bd1f6560d482c1f8d8",
            fit=("x", 1.4),
            # The source is posed for an inventory icon: its logs point up and away at an angle.
            align_axis=(0.679, -0.352, 0.644),
            roll_degrees=-19.0,
            center_footprint=True,
            kind="prop",
            category=AssetCategory.PROP,
            tags=("props", "pirate"),
        ),
    ),
    fixes=_FBX_PBR,
)

# --- ENV-2: natural vegetation (TR-NAT) ---------------------------------------------------------
# One owner-supplied stylised nature kit, delivered as three ZIPs: the .gltf files with their .bin
# buffers (MapleTree_5_2.zip) and two texture sets (png.zip, PalmTree_Leaves.zip). Only the
# bushes, flower clumps and grass suit a tropical island; the birch, maple and dead trees do not.
# The files themselves name no author and carry no licence; the owner identified them as
# Quaternius' Ultimate Stylized Nature Pack and confirmed it CC0-1.0 (2026-11-14).

_NATURE_SOURCE = "https://quaternius.com/packs/ultimatestylizednature.html"
_NATURE_PAGES = (
    "https://quaternius.com/packs/ultimatestylizednature.html",
    "https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr",
)
_NATURE_EVIDENCE = (
    "Owner-supplied files (MapleTree_5_2.zip with png.zip) identified by the owner as Quaternius' "
    "Ultimate Stylized Nature Pack and confirmed CC0-1.0. The files carry no author or licence "
    "text; the License.txt the owner supplied names Quaternius' Ultimate Platformer Pack, CC0 1.0."
)
_VEGETATION_FIXES = gltf_prep.MaterialFixes(
    blend_to_mask=True, alpha_cutoff=0.5, double_sided_cutouts=True, metallic=0.0, roughness=1.0
)


def _nature_pack(pack_id: str, group: str, title: str, tags: tuple, models) -> ModelPack:
    return ModelPack(
        pack_id=pack_id,
        group=group,
        title=f"Ultimate Stylized Nature Pack: {title}",
        author="Quaternius",
        licence=CC0["licenceName"],
        licence_url=CC0["licenceUrl"],
        licence_evidence=_NATURE_EVIDENCE,
        licence_confirmed=True,
        licence_verified_on=LICENCE_VERIFIED_ON,
        owner_confirmation=OWNER_CONFIRMATION,
        source_pages=_NATURE_PAGES,
        kind="kit-piece",
        category=AssetCategory.SCENERY,
        tags=("nature", "environment", "vegetation", "tropical", "treasure-rush", *tags),
        models=tuple(
            PackModel(
                asset_id,
                node,
                display_name,
                description,
                source_url=_NATURE_SOURCE,
                known_source_sha256=digest,
                fit=("y", height),
                center_footprint=True,
            )
            for asset_id, node, display_name, description, height, digest in models
        ),
        # Small on screen: 256 px keeps the shared leaf, flower and grass sheets sharp enough
        # and every model under about 60 KB.
        max_texture_size=256,
        fixes=_VEGETATION_FIXES,
    )


NATURE_BUSHES = _nature_pack(
    "nature-kit-bushes",
    "bushes",
    "Bushes",
    ("bushes",),
    (
        (
            "nature-bush-small",
            "Bush",
            "Bush, small",
            "A round leafy bush, 0.8 m tall.",
            0.8,
            "1a1e2fc0a08ed1160f49cdf9227d1304a1344fc0b9ff8f3ada7df59d016634e9",
        ),
        (
            "nature-bush-medium",
            "Bush_Flowers",
            "Bush, flowering",
            "A round bush with pink flowers, 1 m tall.",
            1.0,
            "1ea57104dadd52c678b5eb097170adc964a1637ee16ff381d4c0d590eadbf7cf",
        ),
        (
            "nature-bush-large",
            "Bush_Large_Flowers",
            "Bush, large flowering",
            "A long, tall flowering bush, 1.3 m tall, good for edging a clearing.",
            1.3,
            "e9ddbe65ba2766829c0bf506e599870bfe13b12fff633484fca8942588a4e320",
        ),
    ),
)
NATURE_FLOWERS = _nature_pack(
    "nature-kit-flowers",
    "flowers",
    "Flower clumps",
    ("flowers",),
    (
        (
            "nature-flower-tropical-yellow",
            "Flower_2_Clump",
            "Flowers, yellow",
            "A clump of yellow flowers, 0.55 m tall.",
            0.55,
            "e15632d5e7bb83320c111223aba50a012d9f45c594bc2ae16c9dc42987f0e90d",
        ),
        (
            "nature-flower-tropical-blue",
            "Flower_3_Clump",
            "Flowers, blue",
            "A clump of blue flowers, 0.55 m tall.",
            0.55,
            "a551f245fce387decd368fe3017a583855517ef70ea67bfc7bab06b761239fe9",
        ),
        (
            "nature-flower-tropical-pink",
            "Flower_4_Clump",
            "Flowers, pink",
            "A clump of large pink flowers, 0.6 m tall.",
            0.6,
            "a6a0983a625ee0680408b91319ceca5bd0dfbca505729dafe11e34918eeab94b",
        ),
        (
            "nature-flower-tropical-purple",
            "Flower_5_Clump",
            "Flowers, purple",
            "A clump of purple flowers, 0.55 m tall.",
            0.55,
            "89e23f88bf6b9f00b9b75ff8dbfd0f29a5fbb642160bd4eb0dbd44f36733a2a4",
        ),
    ),
)
NATURE_GRASS = _nature_pack(
    "nature-kit-grass",
    "grass",
    "Grass",
    ("grass",),
    (
        (
            "nature-grass-short",
            "Grass_Small",
            "Grass, short",
            "A low tuft of grass.",
            0.35,
            "15a2407cf53220ca43d9adcf9bcf9d33b8a9ade47cbf3aac896e76718e1f95aa",
        ),
        (
            "nature-grass-medium",
            "Grass_Large",
            "Grass, medium",
            "A tuft of grass, 0.5 m.",
            0.5,
            "b85988199e3d3e3c325985642fadbe1ecfa7696c9deb7dbc6ac66bba8219faf7",
        ),
        (
            "nature-grass-tall",
            "Grass_Large_Extruded",
            "Grass, tall",
            "A tall clump of grass blades, 0.9 m.",
            0.9,
            "940069c9edbc6bab3f6789dde3bd0186a56f1ef9fa160f3cf18557641490ccd2",
        ),
    ),
)

# --- Gameplay props (2026-11-15): the campfire and the Pirate's Leap feather ---------------------
# Kenney's Survival Kit 2.0 ships its own License.txt: Creative Commons Zero (CC0), "personal,
# educational, and commercial purposes", crediting Kenney optional. Only `campfire-pit` (a stone
# ring with crossed logs, no flames: the game adds a small flickering flame) is imported; its GLB
# names its texture by file (`Textures/colormap.png`), embedded from the same ZIP.
KENNEY_SURVIVAL_LICENCE_EVIDENCE = (
    "License.txt in the owner-supplied kenney_survival-kit.zip (Survival Kit 2.0, created "
    "03-04-2024): 'License: (Creative Commons Zero, CC0) "
    "http://creativecommons.org/publicdomain/zero/1.0/'."
)
KENNEY_CAMPFIRE = ModelPack(
    pack_id="kenney-survival-campfire",
    group="campfire",
    title="Survival Kit 2.0: campfire pit",
    author="Kenney",
    licence=CC0["licenceName"],
    licence_url=CC0["licenceUrl"],
    licence_evidence=KENNEY_SURVIVAL_LICENCE_EVIDENCE,
    licence_confirmed=True,
    licence_verified_on="2026-11-15",
    # The ledger: "Supplied by the owner on 2026-11-15"; the zip is dated 2026-11-15 in the
    # owner's downloads. Its License.txt was archived on 2026-12-12 (ASSET-LIC-06).
    obtained_on="2026-11-15",
    obtained_on_source=LEDGER_DOWNLOAD,
    licence_evidence_archive=pack_licence("kenney-survival-kit"),
    evidence_archived_on="2026-12-12",
    source_pages=("https://kenney.nl/assets/survival-kit",),
    usage="Treasure Cove's campfire at Pip's camp (cove-campfire); flames are drawn by the game.",
    kind="prop",
    category=AssetCategory.PROP,
    tags=("environment", "props", "camp", "fire", "treasure-rush", "cc0"),
    models=(
        PackModel(
            "campfire",
            "campfire-pit",
            "Campfire",
            "A ring of stones round crossed logs, about 1.1 m across and 0.43 m tall, origin at "
            "the middle of its base. No flames in the model: the game draws a small flickering "
            "flame on top. Kenney Survival Kit 2.0, campfire-pit.",
            source_url="https://kenney.nl/assets/survival-kit",
            # The GLB with its embedded colormap.png, as the importer digests them.
            known_source_sha256="42950786baaa0e4b0b70ccf79143c58303f07d8f1d09af12911677443666e213",
            fit=("x", 1.1),
            center_footprint=True,
            include_children=True,
            # Solid, never jumpable, round the stones and logs only (the flames add no height).
            collision=(
                ("shape", "CYLINDER"),
                ("behavior", "SOLID"),
                ("axis", "Y"),
                ("radius", 0.55),
                ("height", 0.45),
            ),
        ),
    ),
    not_imported=(
        SkippedModel(
            "campfire-stand, campfire-fishing-stand and the rest of the Survival Kit",
            "Only the campfire pit was asked for; the kit's other models stay out of the library.",
        ),
    ),
    max_texture_size=512,
)

# The owner supplied light_princess_feather_lowpoly.zip for the Pirate's Leap Parrot Feather.
# The brief named Pixor's CC0 feather, but this file is a different model: its own license.txt
# and glTF `asset.extras` say "Light Princess Feather LowPoly" by dudecon on Sketchfab,
# CC-BY-4.0 (attribution required, commercial use allowed). So it is imported and validated but
# NOT published unless the owner accepts CC-BY-4.0 with the credit below
# (`--licence-confirmed`). Until then the game draws its procedural feather, never a key.
DUDECON_FEATHER_ATTRIBUTION = (
    'This work is based on "Light Princess Feather LowPoly" '
    "(https://sketchfab.com/3d-models/"
    "light-princess-feather-lowpoly-d423b5a3e60c43faa21953c9b14e105b) "
    "by dudecon (https://sketchfab.com/dudecon) licensed under CC-BY-4.0 "
    "(http://creativecommons.org/licenses/by/4.0/)"
)
DUDECON_FEATHER = ModelPack(
    pack_id="dudecon-light-princess-feather",
    group="feather",
    title="Light Princess Feather LowPoly",
    author="dudecon",
    licence="Creative Commons Attribution 4.0 International",
    licence_url="https://creativecommons.org/licenses/by/4.0/",
    licence_id="CC-BY-4.0",
    attribution=DUDECON_FEATHER_ATTRIBUTION,
    licence_evidence=(
        "license.txt and the glTF asset.extras in the owner-supplied "
        "light_princess_feather_lowpoly.zip: 'CC-BY-4.0 (http://creativecommons.org/licenses/by/"
        "4.0/)', 'Author must be credited. Commercial use is allowed.' Not the Pixor CC0 feather "
        "the brief named; the owner pointed to a further licence page that could not be reached "
        "from the development environment."
    ),
    licence_confirmed=False,
    source_pages=(
        "https://sketchfab.com/3d-models/"
        "light-princess-feather-lowpoly-d423b5a3e60c43faa21953c9b14e105b",
    ),
    usage="Pirate's Leap Parrot Feather collectible (cove-leap-feather).",
    kind="prop",
    category=AssetCategory.PROP,
    tags=("collectible", "feather", "pirates-leap", "treasure-rush", "cc-by"),
    models=(
        PackModel(
            "feather",
            "Object_2",
            "Feather",
            "A single low-poly feather standing upright, 0.55 m tall: big enough for a child to "
            "spot as a pickup. Golden, untextured. dudecon, Light Princess Feather LowPoly "
            "(CC-BY-4.0).",
            source_url=(
                "https://sketchfab.com/3d-models/"
                "light-princess-feather-lowpoly-d423b5a3e60c43faa21953c9b14e105b"
            ),
            # scene.gltf with its scene.bin, as the importer digests them.
            known_source_sha256="e9daf3bea8bccea5f129516300e2162220ae6650df7378fd58a8d3539cc5c0ea",
            fit=("y", 0.55),
            center_footprint=True,
            # A collectible: picked up, never walked into.
            collision=(("shape", "NONE"), ("behavior", "DECORATIVE")),
        ),
    ),
    max_texture_size=256,
)

# Treasure Rush 2.0, Crocodile Creek slice (TR2-07, GitHub #137, Trello #293). The owner approved
# the recommended CC0 shortlist on 2026-11-29 and let LAI 07 pick within it; the files are the
# Poly Pizza downloads, each page checked on 2026-11-29 ("Licence: CC0 1.0"). Gameplay colliders
# come from the course layout (ADR-028), so every model here is drawn only: NONE, DECORATIVE.
# Stone and pad faces (dots, numbers, symbols) are drawn by the engine, never baked in.
TR2_VERIFIED_ON = "2026-11-29"
TR2_OWNER_APPROVAL = (
    "Owner approval, 2026-11-29: all recommended CC0 props for TR2-07 (Trello #293, GitHub #137 "
    "shortlist), LAI 07 authorised to select within the guidelines."
)
_DRAWN_ONLY = (("shape", "NONE"), ("behavior", "DECORATIVE"))


# The second batch (P1 props for the slice: power-up, checkpoint flags, rafts), checked 2026-11-30
# under the same approval.
TR2_P1_VERIFIED_ON = "2026-11-30"
TR2_P2_VERIFIED_ON = "2026-12-01"


def _poly_pizza_evidence(author: str, page: str, verified_on: str = TR2_VERIFIED_ON) -> str:
    return (
        f"The Poly Pizza page {page} shows the creator {author} and 'Licence: CC0 1.0', checked "
        f"on {verified_on}. The GLB carries no licence text."
    )


def _tr2_pack(
    pack_id: str,
    title: str,
    author: str,
    model: PackModel,
    *,
    usage: str,
    verified_on: str = TR2_VERIFIED_ON,
    evidence: str = "",
    max_texture_size: int = 512,
    **extra,
):
    # ASSET-LIC-12. The ledger records the first batch's download ("LAI 07 downloaded the GLBs
    # from Poly Pizza on 2026-11-29"); for the later batches it records only the licence check,
    # so that date is used and marked approximate. A poly.pizza model's evidence is its page's
    # OD-20 capture; a Kenney pack passes its archived licence instead.
    acquisition = {
        "obtained_on": verified_on,
        "obtained_on_source": LEDGER_DOWNLOAD if verified_on == TR2_VERIFIED_ON else LEDGER_CHECK,
        "evidence_archived_on": REVERIFIED_ON,
        "evidence_is_page_capture": model.source_url.startswith("https://poly.pizza/m/"),
    }
    return ModelPack(
        pack_id=pack_id,
        group="tr2-creek",
        title=title,
        author=author,
        licence=CC0["licenceName"],
        licence_url=CC0["licenceUrl"],
        licence_evidence=evidence or _poly_pizza_evidence(author, model.source_url, verified_on),
        licence_confirmed=True,
        licence_verified_on=verified_on,
        owner_confirmation=TR2_OWNER_APPROVAL,
        source_pages=(model.source_url,),
        usage=usage,
        kind="prop",
        category=AssetCategory.PROP,
        tags=("treasure-rush-2", "crocodile-creek", "platforming", "cc0"),
        models=(model,),
        max_texture_size=max_texture_size,
        **{**acquisition, **extra},
    )


TR2_DOUBLOON = _tr2_pack(
    "quaternius-coin-tr2",
    "Coin",
    "Quaternius",
    PackModel(
        "tr2-doubloon",
        "Coin",
        "Doubloon (course pickup)",
        "A gold coin with a star on its face, 0.3 m across, origin at the middle of its base. "
        "Spun by the game; no clips. A course pickup counted per course: not the golden-doubloon "
        "inventory reward. Quaternius, Coin.",
        source_url="https://poly.pizza/m/QHZtj94fvh",
        known_source_sha256="7b4e95e9f9ec58e4ca0334759ceb7dc63ac0db4666dc443d0f07058298569944",
        fit=("x", 0.3),
        center_footprint=True,
        kind="collectible",
        category=AssetCategory.COLLECTIBLE,
        tags=("collectible", "doubloon"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek doubloon trails (about 20 a course). Reusable by any realm.",
    fixes=_FBX_PBR,
)
TR2_STEPPING_STONE = _tr2_pack(
    "quaternius-pebble-square-tr2",
    "Pebble Square",
    "Quaternius",
    PackModel(
        "tr2-stepping-stone",
        "Pebble_Square_3",
        "Stepping stone",
        "A squarish, mossy river stone with a flat top, 1.2 x 1.2 m and 0.3 m tall: the "
        "creek's stone platform box, so the drawn top is the walkable top. The numeral, dots "
        "or picture on top is drawn by the game. Quaternius, Pebble Square.",
        source_url="https://poly.pizza/m/2YtLzwgsWp",
        known_source_sha256="a22dcb68e335ab89c874f56cbc6d4ea0a390d282247ea9604d83babb23d47b8c",
        fit=None,
        fit_box=(1.2, 0.3, 1.2),
        center_footprint=True,
        tags=("nature", "rock", "stepping-stone"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek L1 number stones (5 plus 2 decoys). Reusable as a stepping stone.",
    # Placed 7 times in the creek (and reused for the cove's creek stones): 256 px keeps its
    # one moss texture under the repeated-prop budget of 150 KB (ASSET_PERFORMANCE_BUDGETS,
    # section 1). At 512 px the prepared file was 298.6 KB, almost all texture.
    max_texture_size=256,
)
TR2_SPRING_LILY = _tr2_pack(
    "quaternius-lilypad-tr2",
    "Lilypad",
    "Quaternius",
    PackModel(
        "tr2-spring-lily",
        "Lilypad",
        "Spring lily pad",
        "A lily pad with a pink flower, 1.2 m across, origin at the middle of its base. A bounce "
        "pad: the squash is drawn by the game. Quaternius, Lilypad.",
        source_url="https://poly.pizza/m/TI6ukUlsLh",
        known_source_sha256="6982fa8504bb22b62cfafe8e03d749ffb79b5e905620844665cc37946c1bd62e",
        fit=("x", 1.2),
        center_footprint=True,
        tags=("nature", "lily", "bounce-pad"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek spring lily bounce pads.",
    fixes=_FBX_PBR,
)
TR2_PATTERN_PAD = _tr2_pack(
    "kaykit-landing-pad-tr2",
    "Landing Pad",
    "Kay Lousberg",
    PackModel(
        "tr2-pattern-pad",
        "landingpad_large",
        "Pattern pad",
        "A low octagonal stone pad on a brick base, 1.0 m across (the creek's pad placement, "
        "drawn at scale 1). The number or symbol group is drawn by the game above its face. "
        "KayKit (Kay Lousberg), Landing Pad.",
        source_url="https://poly.pizza/m/R5tsCpWwD2",
        known_source_sha256="13f6b1d52c0796024cf40d3c3c16e55ffd9b1254490bef6f60ce4ca1ee10ccb1",
        fit=("x", 1.0),
        center_footprint=True,
        tags=("platform", "bounce-pad", "pattern"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek L2 pattern bounce pads (three).",
)
TR2_COCONUT_BELL = _tr2_pack(
    "kenney-coconut-half-tr2",
    "Coconut Half",
    "Kenney",
    PackModel(
        "tr2-coconut-bell",
        "coconutHalf",
        "Coconut bell",
        "Half a coconut shell turned dome up, 0.6 m across: a bell hanging above a stump. The "
        "rope and the swing are drawn by the game. Kenney, Coconut Half.",
        source_url="https://poly.pizza/m/ufT2tXnLFc",
        known_source_sha256="3bb9a52efdb70c76d6b660cf7f398c6e4dbfcbd13b9380db8e3688387a473c86",
        fit=("x", 0.6),
        roll_degrees=180.0,
        center_footprint=True,
        tags=("bell", "coconut", "grotto"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek L3 grotto bells (three, told apart by sound and by the drawn face).",
)
TR2_BOUNCING_COCONUT = _tr2_pack(
    "kenney-food-kit-coconut-tr2",
    "Food Kit 2.0",
    "Kenney",
    PackModel(
        "tr2-bouncing-coconut",
        "coconut",
        "Bouncing Coconut",
        "A whole coconut, 0.5 m across: the Bouncing Coconut power-up pickup. The bob, glow and "
        "sparkle are drawn by the game. Kenney, Food Kit 2.0, coconut.",
        source_url="https://kenney.nl/assets/food-kit",
        # The digest of the GLB and the Textures/colormap.png it names (Food Kit 2.0 zip):
        # GLB 83b11a82...5608c6c5, colormap.png 75baf74d...802e1153.
        known_source_sha256="3c6312167676d7c57a2b710b9b4b6bd54febba3fd9b4a6b9f9f1d8754dc86bf1",
        fit=("x", 0.5),
        center_footprint=True,
        # A prop, as the pack's kind: the creek places it as SCENERY (the engine collectible
        # grants the ability), and a SCENERY placement takes a kit piece or a prop, never a
        # collectible, so a "collectible" definition refused the creek's publish.
        tags=("coconut", "power-up", "pickup"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek Bouncing Coconut power-up (ER-04), one to three placements.",
    verified_on=TR2_P1_VERIFIED_ON,
    licence_evidence_archive=pack_licence("kenney-food-kit"),  # archived 2026-12-13 (OD-21)
    evidence=(
        "Kenney's Food Kit 2.0 zip (sha256 cdad90853682499b94c9fda2f87678b24bfd8f3264e0ed323f6b6a27"
        "fd7c6f6f, from https://kenney.nl/assets/food-kit) holds License.txt: 'License: (Creative "
        "Commons Zero, CC0) ... You can use this content for personal, educational, and commercial "
        "purposes.' The asset page's licence row reads 'Creative Commons CC0'. Checked on "
        f"{TR2_P1_VERIFIED_ON}."
    ),
)
TR2_CHECKPOINT_FLAG = _tr2_pack(
    "quaternius-flag-tr2",
    "Flag",
    "Quaternius",
    PackModel(
        "tr2-checkpoint-flag",
        "Flag",
        "Checkpoint flag",
        "A wooden pole with a plain red pennant, 1.8 m tall, no emblem. The pennant is its own "
        "primitive (material LightRed), so the game can unfurl it. Quaternius, Flag.",
        source_url="https://poly.pizza/m/FuOkF3WBrx",
        known_source_sha256="ac75a6cb5328baf68fb1cad86204191f9717e20cfcccc600b3f10c4a1d260cbd",
        fit=("y", 1.8),
        tags=("flag", "checkpoint"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek checkpoint flags (five). Reusable for any course checkpoint.",
    verified_on=TR2_P1_VERIFIED_ON,
    fixes=_FBX_PBR,
)
TR2_LILY_RAFT = _tr2_pack(
    "kenney-floor-raft-tr2",
    "Floor",
    "Kenney",
    PackModel(
        "tr2-lily-raft",
        "floor",
        "Plank raft",
        "A square plank raft on cross-beams, 2.4 x 2.4 m and 0.4 m deep: the creek's raft "
        "platform box, so the drawn top is the walkable top. Clearly not a lily, so it never "
        "reads as a bounce pad. Kenney, Floor.",
        source_url="https://poly.pizza/m/WkspOiggXw",
        known_source_sha256="e7fcce908ac95aad7db98e9eb49c32aa485776e3be7f4267a8f003d710cdd268",
        fit=None,
        fit_box=(2.4, 0.4, 2.4),
        center_footprint=True,
        tags=("raft", "platform", "moving-platform"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek moving rafts (two). Reusable as a raft or a deck.",
    verified_on=TR2_P1_VERIFIED_ON,
)
TR2_NEST_GEM = _tr2_pack(
    "ipoly3d-crystal-tr2",
    "Crystal",
    "iPoly3D",
    PackModel(
        "tr2-nest-gem",
        "crystal_26",
        "High nest gem",
        "A small cyan crystal cluster, 0.5 m tall, flat base: the sparkle at the end of the high "
        "nest route (scenery; the engine collectible is what counts). iPoly3D, Crystal.",
        source_url="https://poly.pizza/m/Wj8Qjq38T8",
        known_source_sha256="28c7a6d9f04c83cc8545c95c2f6c6fb798692711ec39c9f5653dd801f28765b3",
        fit=("y", 0.5),
        center_footprint=True,
        tags=("gem", "crystal", "reward", "scenery"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek high nest gem (LAI 01, 2026-12-01). Reusable as any small gem.",
    verified_on=TR2_P2_VERIFIED_ON,
)
TR2_RAVINE_ROCK = _tr2_pack(
    "quaternius-wall-modular-tr2",
    "Wall Modular",
    "Quaternius",
    PackModel(
        "tr2-ravine-rock",
        "Wall_Modular",
        "Ravine rock wall segment",
        "A chunky rock wall segment, 3 m long, 3 m high and 1 m deep, made to repeat along the "
        "ravine and cavern walls. The wall colliders are the layout's; this is only their look. "
        "Quaternius, Wall Modular (flat colours, no texture).",
        source_url="https://poly.pizza/m/itasw0GWNf",
        known_source_sha256="052a5ff5a468c946dcfe170d907a0c4554a96c7f253c89ff54e72fdf048d22c6",
        fit=None,
        fit_box=(3.0, 3.0, 1.0),
        center_footprint=True,
        tags=("rock", "wall", "cliff", "modular", "scenery"),
        collision=_DRAWN_ONLY,
    ),
    usage="Crocodile Creek ravine and cavern walls (LAI 01, 2026-12-01), one per 3 m of wall. "
    "Reusable for any rock wall.",
    verified_on=TR2_P2_VERIFIED_ON,
)
TR2_CREEK_PACKS = (
    TR2_DOUBLOON,
    TR2_STEPPING_STONE,
    TR2_SPRING_LILY,
    TR2_PATTERN_PAD,
    TR2_COCONUT_BELL,
    TR2_BOUNCING_COCONUT,
    TR2_CHECKPOINT_FLAG,
    TR2_LILY_RAFT,
    TR2_NEST_GEM,
    TR2_RAVINE_ROCK,
)

PACKS = {
    pack.pack_id: pack
    for pack in (
        QUATERNIUS_PALM_TREES,
        QUATERNIUS_BARRELS,
        QUATERNIUS_LOGS,
        NATURE_BUSHES,
        NATURE_FLOWERS,
        NATURE_GRASS,
        KENNEY_CAMPFIRE,
        DUDECON_FEATHER,
        *TR2_CREEK_PACKS,
    )
}
GROUPS = tuple(dict.fromkeys(pack.group for pack in PACKS.values()))
# Combined categories for the command.
GROUP_ALIASES = {"vegetation": ("bushes", "flowers", "grass")}
# Asked for in ENV-2 but in none of the supplied files: a clear refusal beats importing nothing.
ABSENT_GROUPS = {
    "rocks": "no rock models were supplied (only a Rocks.jpg texture)",
    "ferns": "no fern models were supplied",
    "coconuts": "no coconut models were supplied",
}
CATEGORIES = (*GROUPS, *GROUP_ALIASES, *ABSENT_GROUPS)


def packs_for(group: str | None) -> list[ModelPack]:
    if group is None or group == "all":
        return list(PACKS.values())
    if group in ABSENT_GROUPS:
        raise PackRefused(f"Nothing to import for {group!r}: {ABSENT_GROUPS[group]}.")
    if group in GROUP_ALIASES:
        return [pack for pack in PACKS.values() if pack.group in GROUP_ALIASES[group]]
    if group not in GROUPS:
        raise PackRefused(f"Unknown category {group!r}; choose one of: {', '.join(GROUPS)}.")
    return [pack for pack in PACKS.values() if pack.group == group]


class PackRefused(Exception):
    """The import cannot run as asked (wrong environment, unreadable source). Safe to show."""


@dataclass
class PackReport:
    pack: str
    dry_run: bool
    storage: str
    sources: list[dict] = field(default_factory=list)
    discovered: list[dict] = field(default_factory=list)
    imported: list[dict] = field(default_factory=list)
    skipped: list[dict] = field(default_factory=list)
    published: list[dict] = field(default_factory=list)
    unpublished: list[dict] = field(default_factory=list)
    unresolved: list[dict] = field(default_factory=list)
    created_definitions: list[str] = field(default_factory=list)
    collision: list[dict] = field(default_factory=list)
    ignored_files: list[dict] = field(default_factory=list)
    refreshed: list[dict] = field(default_factory=list)
    provenance_updated: list[str] = field(default_factory=list)
    # Published versions whose frozen licence record differs from the pack's current one (A6).
    licence_record_frozen: list[dict] = field(default_factory=list)

    @property
    def source(self) -> dict:
        """The first source file found (palm imports have exactly one)."""
        return self.sources[0] if self.sources else {}

    def as_dict(self) -> dict:
        return {key: getattr(self, key) for key in self.__dataclass_fields__}


# --- environment ---------------------------------------------------------------------------------


def storage_backend() -> str:
    return str(getattr(settings, "LAI_ASSET_STORAGE", "local"))


def local_publication_problems() -> list[str]:
    """Why this environment may not publish from the command line; empty when it may."""
    problems = []
    if storage_backend() not in ("local", "memory"):
        problems.append(
            f"asset storage is {storage_backend()!r}: publish shared environments in Django Admin"
        )
    if not settings.DEBUG:
        problems.append("DEBUG is off: command-line publishing is for local development only")
    host = settings.DATABASES["default"].get("HOST", "")
    if host not in getattr(settings, "LOOPBACK_HOSTS", ("127.0.0.1", "localhost", "::1")):
        problems.append("the database is not on this machine: publishing is for local development")
    return problems


def check_environment(*, dry_run: bool, publish: bool, allow_shared_storage: bool) -> None:
    if publish:
        problems = local_publication_problems()
        if problems:
            raise PackRefused("Refusing to publish: " + "; ".join(problems) + ".")
    if storage_backend() == "s3" and not dry_run and not allow_shared_storage:
        raise PackRefused(
            "Asset storage is S3 (a shared environment). Run with --dry-run first, then again "
            "with --allow-shared-storage once uploading there is approved."
        )


# --- finding the sources -------------------------------------------------------------------------


@dataclass
class _File:
    """A file under the source, on disk or inside a ZIP, read only when needed."""

    label: str
    name: str
    size: int
    reader: object  # () -> bytes

    def read(self) -> bytes:
        data = self.reader()
        if len(data) > MAX_SOURCE_BYTES:
            raise gltf_prep.PrepError(f"{self.name!r} is too large.")
        return data


@dataclass
class _Source:
    """One model file (.glb, or .gltf with its sibling .bin and images), loaded on first use."""

    label: str
    model: _File
    resources: dict
    _loaded: tuple | None = None

    def load(self) -> tuple[dict, bytes, int, str, list[dict]]:
        """(document, binary, total bytes, digest, files) or PrepError."""
        if self._loaded is None:
            data = self.model.read()
            if self.model.name.lower().endswith(".glb"):
                document, binary = gltf_prep.read_glb(data)
                files = [{"file": self.model.name, "sizeBytes": len(data)}]
                digest = hashlib.sha256(data).hexdigest()
                total = len(data)
                # A GLB may still name its texture by file (Kenney's `Textures/colormap.png`).
                external: dict[str, bytes] = {}

                def from_source(name: str):
                    entry = self.resources.get(name)
                    if entry is None:
                        return None
                    external[name] = external.get(name) or entry.read()
                    return external[name]

                if any(isinstance(image.get("uri"), str) for image in document.get("images", [])):
                    binary = gltf_prep.embed_external_images(document, binary, from_source)
                    digest_input = hashlib.sha256(data)
                    for name in sorted(external):
                        digest_input.update(
                            name.encode() + b"\0" + hashlib.sha256(external[name]).digest()
                        )
                        files.append({"file": name, "sizeBytes": len(external[name])})
                    digest = digest_input.hexdigest()
                    total += sum(len(content) for content in external.values())
            else:
                used: dict[str, bytes] = {}

                def resolve(name: str):
                    entry = self.resources.get(name)
                    if entry is None:
                        return None
                    used[name] = used.get(name) or entry.read()
                    return used[name]

                document, binary = gltf_prep.read_gltf(data, resolve)
                # The digest covers the .gltf and every file it pulled in, in a fixed order.
                digest_input = hashlib.sha256(data)
                files = [{"file": self.model.name, "sizeBytes": len(data)}]
                for name in sorted(used):
                    digest_input.update(name.encode() + b"\0" + hashlib.sha256(used[name]).digest())
                    files.append({"file": name, "sizeBytes": len(used[name])})
                digest = digest_input.hexdigest()
                total = len(data) + sum(len(content) for content in used.values())
            self._loaded = (document, binary, total, digest, files)
        return self._loaded


def _files(source: Path, report: PackReport) -> list[_File]:
    """Every file under `source` (itself, a ZIP's members, a directory's files and ZIPs), sorted."""
    if not source.exists():
        raise PackRefused(f"The source {source.name!r} does not exist.")
    paths = sorted(p for p in source.rglob("*") if p.is_file()) if source.is_dir() else [source]
    found = []
    for path in paths:
        label = path.name if source.is_file() else str(path.relative_to(source))
        if path.suffix.lower() == ".zip":
            found += _zip_members(path, label, report)
        else:
            found.append(
                _File(label, path.name, path.stat().st_size, lambda path=path: path.read_bytes())
            )
    return found


def _zip_members(path: Path, label: str, report: PackReport) -> list[_File]:
    found = []
    try:
        with zipfile.ZipFile(path) as archive:
            for info in sorted(archive.infolist(), key=lambda i: i.filename):
                if info.is_dir():
                    continue

                # Read into memory only: nothing is extracted to disk, so no path traversal.
                def read(path=path, info=info) -> bytes:
                    with zipfile.ZipFile(path) as again:
                        return again.read(info)

                found.append(
                    _File(
                        f"{label}:{info.filename}", Path(info.filename).name, info.file_size, read
                    )
                )
    except (zipfile.BadZipFile, OSError):
        report.ignored_files.append({"file": label, "reason": "unreadable_archive"})
    return found


def _index_sources(source: Path, report: PackReport) -> dict[str, _Source]:
    """Node name to the first (sorted) model file that holds it; .gltf siblings found by name."""
    files = _files(source, report)
    resources: dict[str, _File] = {}
    for entry in files:
        if Path(entry.name).suffix.lower() in RESOURCE_SUFFIXES:
            resources.setdefault(entry.name, entry)
    by_node: dict[str, _Source] = {}
    for entry in files:
        suffix = Path(entry.name).suffix.lower()
        if suffix in RESOURCE_SUFFIXES:
            continue
        if suffix in UNSUPPORTED_SUFFIXES:
            report.ignored_files.append({"file": entry.label, "reason": "unsupported_format"})
            continue
        if suffix not in MODEL_SUFFIXES:
            if source.is_file():
                report.ignored_files.append({"file": entry.label, "reason": "not_a_model"})
            continue
        if entry.size > MAX_SOURCE_BYTES:
            report.ignored_files.append({"file": entry.label, "reason": "too_large"})
            continue
        try:
            names = _node_names_of(entry)
        except gltf_prep.PrepError:
            report.ignored_files.append({"file": entry.label, "reason": "not_a_model"})
            continue
        found = _Source(entry.label, entry, resources)
        for name in names:
            by_node.setdefault(name, found)
    return by_node


def _node_names_of(entry: _File) -> list[str]:
    """Node names without loading buffers or images (cheap for the many models never imported)."""
    data = entry.read()
    if entry.name.lower().endswith(".glb"):
        document, _binary = gltf_prep.read_glb(data)
    else:
        try:
            document = json.loads(data.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            raise gltf_prep.PrepError("not JSON") from None
        if not isinstance(document, dict):
            raise gltf_prep.PrepError("not a glTF document")
    return gltf_prep.node_names(document)


def _describe(found: _Source, pack: ModelPack) -> dict:
    document, _binary, total, digest, files = found.load()
    known = {model.known_source_sha256 for model in pack.models}
    return {
        "file": found.label,
        "files": files,
        "sizeBytes": total,
        "sha256": digest,
        "matchesKnownDownload": digest in known,
        "generator": str(document.get("asset", {}).get("generator", "")),
        "nodes": gltf_prep.node_names(document),
        "cameras": len(document.get("cameras", [])),
        "lights": len(
            document.get("extensions", {}).get("KHR_lights_punctual", {}).get("lights", [])
        ),
        "animations": len(document.get("animations", [])),
    }


# --- the import ----------------------------------------------------------------------------------


def import_pack(
    pack: ModelPack,
    source: Path,
    *,
    dry_run: bool = False,
    publish: bool = False,
    allow_shared_storage: bool = False,
    licence_confirmed: bool = False,
    licence_confirmation: str = "",
    user=None,
) -> PackReport:
    """Import one pack. `licence_confirmed` with `licence_confirmation` (LAI-07 A6) records an
    operator's statement for a pack whose definition is not confirmed; it must name who, when and
    where, and it is a note only: it never confirms the licence on the server or publishes (D-H1).
    A pack already confirmed in code ignores both. Versions of an owner-approved pack registered
    in code are confirmed by `confirm_declared`."""
    check_environment(dry_run=dry_run, publish=publish, allow_shared_storage=allow_shared_storage)
    operator_confirmed = licence_confirmed and not pack.licence_confirmed
    licence_confirmation = (licence_confirmation or "").strip()
    if operator_confirmed and not licence_confirmation:
        raise PackRefused(
            f"The {pack.title} licence ({pack.licence}) is not confirmed in its pack definition. "
            "Record who confirmed it, when and where with --licence-confirmation."
        )
    confirmed_on = timezone.localdate().isoformat() if operator_confirmed else ""
    report = PackReport(pack=pack.pack_id, dry_run=dry_run, storage=storage_backend())
    by_node = _index_sources(Path(source), report)
    if not any(model.node in by_node for model in pack.models):
        raise PackRefused(
            f"No GLB under the source contains the {pack.title} models "
            f"({', '.join(sorted(model.node for model in pack.models))})."
        )
    confirmed = pack.licence_confirmed or licence_confirmed
    texture_cache: dict = {}
    described: set[str] = set()

    for skipped in pack.not_imported:
        report.discovered.append(
            {"node": skipped.source, "selected": False, "reason": skipped.reason}
        )

    for model in pack.models:
        entry = {"asset": model.asset_id, "node": model.node}
        found = by_node.get(model.node)
        if found is None:
            report.unresolved.append({**entry, "reason": "source_missing"})
            continue
        try:
            document, binary, source_size, source_sha256, _files_used = found.load()
            if found.label not in described:
                report.sources.append(_describe(found, pack))
                described.add(found.label)
            prepared = gltf_prep.extract_model(
                document,
                binary,
                model.node,
                max_texture_size=pack.max_texture_size,
                fixes=pack.fixes,
                asset_copyright=_credit(pack, confirmed),
                texture_cache=texture_cache,
                **model.prep_options(),
            )
            source_triangles = _source_triangles(document, model.node, model.include_children)
        except gltf_prep.PrepError as error:
            report.unresolved.append({**entry, "reason": "prep_failed", "detail": str(error)})
            continue
        except (KeyError, IndexError, TypeError, ValueError, StopIteration) as error:
            # Malformed source data the explicit checks did not foresee: report this model and
            # carry on with the rest of the pack, as for any other preparation failure (A4).
            report.unresolved.append(
                {
                    **entry,
                    "reason": "prep_failed",
                    "detail": f"malformed source ({type(error).__name__})",
                }
            )
            continue
        stats = {
            "triangles": prepared.triangles,
            "vertices": prepared.vertices,
            "dimensions": prepared.dimensions,
            "sizeBytes": len(prepared.data),
            "sourceSizeBytes": source_size,
            "sha256": hashlib.sha256(prepared.data).hexdigest(),
            "sourceTriangles": source_triangles,
        }
        report.discovered.append(
            {"node": model.node, "selected": True, "asset": model.asset_id, **stats}
        )
        provenance = pack.provenance(
            model,
            source_sha256,
            confirmed=confirmed,
            operator_confirmation=licence_confirmation if operator_confirmed else "",
            confirmed_on=confirmed_on,
        )
        asset = _definition(pack, model, provenance, report, dry_run=dry_run)
        if asset is None:
            continue
        _default_collision(asset, model, report, dry_run=dry_run)
        metadata = {
            "provenance": provenance,
            "preparation": {
                "sourceNode": model.node,
                "sourceFile": Path(found.label).name,
                "modifications": prepared.modifications,
                "textures": prepared.textures,
                "triangles": prepared.triangles,
                "vertices": prepared.vertices,
                "sourceTriangles": stats["sourceTriangles"],
                "sourceSizeBytes": source_size,
                "sourceFiles": _files_used,
            },
        }
        existing = _existing_version(
            asset, stats["sha256"], source_sha256, model.node, prepared.dimensions
        )
        stale = None
        if (
            existing is not None
            and existing.status == VersionStatus.VALIDATED
            and existing.sha256 != stats["sha256"]
        ):
            # Never published, and prepared before something it embeds changed (the licence
            # credit once the owner confirmed it): replace it, so the version that is published,
            # and then frozen, carries the right credit. Published versions are never touched.
            # The stale version is deleted only after its replacement is stored (LAI-07 A5): if
            # the new upload is refused, the asset keeps the version it had.
            if dry_run:
                report.refreshed.append({**entry, "version": existing.number})
                report.skipped.append({**entry, "version": existing.number, "status": "STALE"})
                continue
            stale, existing = existing, None
        if existing is not None:
            if existing.status == VersionStatus.VALIDATED and not dry_run:
                _refresh_provenance(existing, metadata)
            elif existing.was_published:
                frozen = (existing.metadata or {}).get("provenance", {})
                if frozen.get("licenceStatus") != provenance["licenceStatus"]:
                    # Published metadata never changes, so the version keeps the licence record
                    # it shipped with while the definition now says otherwise. Say so, so an
                    # administrator can publish a new version (LAI-07 A6).
                    report.licence_record_frozen.append(
                        {
                            **entry,
                            "version": existing.number,
                            "versionLicenceStatus": frozen.get("licenceStatus", ""),
                            "packLicenceStatus": provenance["licenceStatus"],
                        }
                    )
            report.skipped.append({**entry, "version": existing.number, "status": existing.status})
            version = existing
        else:
            stream = io.BytesIO(prepared.data)
            try:
                version = services.upload_version(
                    asset,
                    stream,
                    original_filename=f"{model.asset_id}.glb",
                    user=user,
                    extra_metadata=metadata,
                    notes=f"Imported from {pack.author} {pack.title} ({model.node}), "
                    f"{pack.licence}, licence {provenance['licenceStatus']}; prepared by "
                    f"pipeline v{PIPELINE_VERSION}.",
                    dry_run=dry_run,
                )
            except services.AssetActionRefused as refused:
                kept = {"keptVersion": stale.number} if stale is not None else {}
                report.unresolved.append({**entry, **refusal_entry(refused), **kept})
                continue
            if dry_run:
                report.imported.append({**entry, **stats, "version": None})
                continue
            if stale is not None:
                report.refreshed.append({**entry, "version": stale.number})
                try:
                    services.delete_unpublished_version(stale)
                except services.AssetActionRefused:
                    # Published meanwhile by an administrator: published versions are kept.
                    report.skipped.append({**entry, "version": stale.number, "status": "KEPT"})
            report.imported.append(
                {**entry, **stats, "version": version.number, "storageKey": version.storage_key}
            )
        if not dry_run:
            # D-H1: an owner-approved pack declared in code confirms its own versions' licence;
            # any other pack (the `--licence-confirmed` statement included) leaves them for the
            # owner to confirm in Django Admin.
            version = confirm_declared(version)
        if not publish or dry_run or version.status != VersionStatus.VALIDATED:
            continue
        if not pack.licence_confirmed or not licence_confirmed_on_server(version):
            report.unpublished.append(
                {**entry, "version": version.number, "reason": "licence_unconfirmed"}
            )
            continue
        try:
            version = services.publish_version(version, user=user)
        except services.AssetActionRefused as refused:
            report.unresolved.append({**entry, "reason": f"publish_{refused.code}"})
            continue
        report.published.append({**entry, "version": version.number})
    return report


def licence_confirmed_on_server(version: AssetVersion) -> bool:
    """Whether `version` carries a valid server-recorded licence confirmation (D-H1)."""
    from .licence_audit import confirmation_problem

    return confirmation_problem(version.asset.asset_id, version) is None


def confirm_declared(version: AssetVersion) -> AssetVersion:
    """`services.confirm_licence_declared` for an importer: a version already confirmed, or one
    no owner-approved pack in code covers, is returned unchanged (it stays unconfirmed)."""
    if version.status not in (VersionStatus.DRAFT, VersionStatus.VALIDATED):
        return version
    if licence_confirmed_on_server(version):
        return version
    try:
        return services.confirm_licence_declared(version)
    except services.AssetActionRefused:
        return version


def _credit(pack: ModelPack, confirmed: bool) -> str:
    """The `asset.copyright` written into each prepared file."""
    if confirmed and pack.licence == CC0["licenceName"]:
        return f"{pack.author}, {CC0['licenceId']}"
    if pack.attribution:
        # CC-BY: the credit the licence requires travels inside the file itself.
        return pack.attribution
    return f"{pack.author}, {pack.licence}"


def _refresh_provenance(version: AssetVersion, metadata: dict) -> None:
    """A never-published version's provenance follows the pack (metadata freezes at publish)."""
    current = version.metadata or {}
    if current.get("provenance") == metadata["provenance"]:
        return
    version.metadata = {**current, "provenance": metadata["provenance"]}
    version.save(update_fields=["metadata"])


def _source_triangles(document: dict, node_name: str, include_children: bool = False) -> int:
    """Triangles in the source node (and, if asked, every node below it), for the report.

    Called only after `gltf_prep.extract_model` accepted the same node, but walks the source on
    its own, so it keeps a visited set and checks children like the preparation does (LAI-07 A4).
    """
    nodes = document["nodes"]
    start = next(i for i, n in enumerate(nodes) if n.get("name") == node_name)
    pending, visited = [start], set()
    triangles = 0
    while pending:
        index = pending.pop()
        if index in visited:
            raise gltf_prep.PrepError(f'Node {index} appears twice below "{node_name}".')
        visited.add(index)
        node = nodes[index]
        if "mesh" in node:
            for primitive in document["meshes"][node["mesh"]].get("primitives", []):
                accessor = primitive.get("indices", primitive["attributes"]["POSITION"])
                triangles += int(document["accessors"][accessor]["count"]) // 3
        if include_children:
            pending.extend(gltf_prep.child_indices(nodes, index))
    return triangles


def _default_collision(asset, model: PackModel, report, *, dry_run: bool) -> None:
    """Gives a new asset the pack's collision profile; one an administrator made is kept."""
    if not model.collision:
        return
    fields = dict(model.collision)
    status = ensure_default_collision(
        asset, fields, notes=f"Default from the {model.asset_id} import.", dry_run=dry_run
    )
    if status == "kept":
        report.collision.append({"asset": model.asset_id, "status": "kept"})
    else:
        report.collision.append({"asset": model.asset_id, "status": "created", **fields})


def definition_fields(pack: ModelPack, model: PackModel) -> dict:
    """The ContentAsset fields an import gives a new definition of `model`. A realm seed that
    must create the row before the pack is imported (a placement needs it to validate) uses the
    same fields, so the later import finds a matching definition instead of a kind conflict."""
    return {
        "kind": model.kind or pack.kind,
        "category": model.category or pack.category,
        "origin": AssetOrigin.DJANGO,
        "display_name": model.display_name,
        "description": model.description,
        "tags": list(
            dict.fromkeys(
                (*pack.tags, *model.tags, *((slugify(pack.author),) if pack.tag_author else ()))
            )
        ),
    }


def pack_models(group: str) -> dict[str, tuple[ModelPack, PackModel]]:
    """Each model of a group's packs, by asset id, with the pack it comes from."""
    return {model.asset_id: (pack, model) for pack in packs_for(group) for model in pack.models}


def _definition(pack, model, provenance, report, *, dry_run) -> ContentAsset | None:
    kind = model.kind or pack.kind
    asset = ContentAsset.objects.filter(asset_id=model.asset_id).first()
    if asset is not None:
        if asset.status != AssetStatus.ACTIVE:
            report.unresolved.append(
                {"asset": model.asset_id, "node": model.node, "reason": "asset_retired"}
            )
            return None
        if asset.kind != kind:
            report.unresolved.append(
                {"asset": model.asset_id, "node": model.node, "reason": "asset_kind_conflict"}
            )
            return None
        # An existing definition keeps whatever an administrator set; only its provenance
        # record follows the pack (licence confirmed, source pages added).
        if not dry_run and (asset.source or {}).get("provenance") != provenance:
            asset.source = {**(asset.source or {}), "provenance": provenance}
            asset.save(update_fields=["source", "updated_at"])
            report.provenance_updated.append(model.asset_id)
        return asset
    asset = ContentAsset(
        asset_id=model.asset_id,
        **definition_fields(pack, model),
        source={"provenance": provenance, "sourceNode": model.node},
    )
    asset.full_clean()
    if not dry_run:
        asset.save()
    report.created_definitions.append(model.asset_id)
    return asset


def _existing_version(
    asset, sha256: str, source_sha256: str, node: str, dimensions: dict | None = None
) -> AssetVersion | None:
    """A non-rejected version with these bytes, or made by this pipeline from this source at the
    same size. A pack whose preparation now gives the model another size (TR2-07: a stone refitted
    to its collider box) is new geometry, so it becomes a new version beside the old one."""
    if asset.pk is None:
        return None
    versions = asset.versions.exclude(status=VersionStatus.REJECTED).order_by("number")
    for version in versions:
        if version.sha256 == sha256:
            return version
        provenance = (version.metadata or {}).get("provenance", {})
        preparation = (version.metadata or {}).get("preparation", {})
        if (
            provenance.get("sourceSha256") == source_sha256
            and provenance.get("pipelineVersion") == PIPELINE_VERSION
            and preparation.get("sourceNode") == node
            and _same_size(version.dimensions, dimensions)
        ):
            return version
    return None


def _same_size(recorded: dict | None, prepared: dict | None, tolerance: float = 1e-3) -> bool:
    """Whether two `{x, y, z}` sizes agree to a millimetre (an unknown size never differs)."""
    if not recorded or not prepared:
        return True
    try:
        return all(abs(float(recorded[k]) - float(prepared[k])) <= tolerance for k in "xyz")
    except (KeyError, TypeError, ValueError):
        return True
