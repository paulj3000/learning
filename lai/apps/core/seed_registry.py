"""The one ordered list of setup steps behind `manage.py seed_all`.

Every `seed_*`, `publish_*`, `ensure_*_roles`, `load_content` and similar setup command in
`lai/apps` is either an entry in `STEPS` (in dependency order) or in `EXCLUDED` with the reason it
is not run automatically. `test_seed_all.py` fails when a new setup command is in neither.

Adding a step (for example the CAE reference seed, once it is on `main`): add one `Step(...)` in
the position after everything it `requires`, and if it is a new command, nothing else. Nothing
here reads or writes the database; `seed_all` does that.

Words used:

- **seed**: create the rows a command owns when they do not exist yet. Never edits, never deletes.
  Content is created as DRAFT (regions) or READY with no release (NPC Manager).
- **publish**: make seeded content live. `stage="region-publish"` steps are the local-development
  region publishers (refused unless DEBUG is on and the database is on loopback); `stage=
  "release"` steps are the NPC Manager commands that can also publish a release when given
  `--publish`. `seed_all --publish` passes `--publish` to those.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass

# The ran / unchanged label is a report only: it is read from a step's output after the step has
# finished and gates nothing, so a wrong label can mislead a reader but never change data. Output
# that shows something changed wins over output that says nothing did (a mixed run is "ran").
# Output that means "this step changed nothing" (the commands print these on a rerun).
_NOTHING = (
    r"\b0 row\(s\) created\b",
    r"\balready published\b",
    r"\bNo changes\b",
    r"\bNo migrations to apply\b",
    r"\b0 row\(s\) published\b",
    r"\bCreated: none\b",
    r"\bCreated 0 (line|cue|assignment)",
    r"\bcreated 0, updated 0\b",
    r"\bnothing to create\b",
    r"\bevery row already exists\b",
    r"^unchanged: release",  # load_content: the release is already imported
    r"\balready exists, left unchanged\b",  # seed_seasonal_events
)


# Output that means a step changed something, whatever else it printed: an NPC step reports
# "every row already exists" and, in the same run, publishes a release.
_CHANGED = (
    r"\bNPC release \d+ is ACTIVE\b",
    r"\b[1-9]\d* row\(s\) (created|published)\b",
    r"^(created|published) (?!0\b)\S",  # "created <row>" lines (the region and NPC seeds)
    r"\bCreated [1-9]\d* ",
    r"\bcreated [1-9]\d*,",
    r"^[a-z-]+: created$",  # seed_seasonal_events
)


@dataclass(frozen=True)
class Step:
    name: str
    command: str
    purpose: str
    requires: tuple[str, ...] = ()
    args: tuple[str, ...] = ()
    #: "seed" (create-only), "publish" (region publish, local only), "release" (can publish a
    #: NPC release with --publish), "roles" (staff groups), "schema", "content", "fixture" and
    #: "reference" (both local only: never run in the --allow-nonlocal-i-understand path).
    stage: str = "seed"
    #: Extra args added only when `seed_all --publish` is given.
    publish_args: tuple[str, ...] = ()
    #: Patterns in the step's output that mean nothing changed.
    unchanged: tuple[str, ...] = _NOTHING
    #: Staff groups this step resets. A step with groups runs only while none of them exist, so a
    #: hand-edited group is never reset (run the command yourself to reset one on purpose).
    groups: tuple[str, ...] = ()
    #: A predicate returning True when the step has nothing to do (idempotence for a command that
    #: is not idempotent by itself).
    already_done: Callable[[], bool] | None = None
    #: The step runs only when `seed_all --with <opt_in>` names it.
    opt_in: str = ""
    #: Arguments worked out when the step runs (a path under the repository, for example).
    args_factory: Callable[[], tuple[str, ...]] | None = None

    def is_unchanged(self, output: str) -> bool:
        if any(re.search(pattern, output, re.MULTILINE) for pattern in _CHANGED):
            return False
        return any(re.search(pattern, output, re.MULTILINE) for pattern in self.unchanged)


def _environment_fixture_exists() -> bool:
    from apps.assets import environment_fixture
    from apps.catalog.models import ContentAsset

    wanted = set(environment_fixture.ASSET_IDS) | set(environment_fixture.material_bodies())
    return ContentAsset.objects.filter(asset_id__in=wanted).count() == len(wanted)


def _cae_reference_linked() -> bool:
    from apps.avatars.models import AvatarStatus, PlayerAvatar

    wanted = {"FOX": "cae-appearance-ada", "OWL": "cae-appearance-bo"}
    found = {
        avatar.avatar_key: avatar.appearance.key
        for avatar in PlayerAvatar.objects.filter(
            avatar_key__in=wanted, status=AvatarStatus.AVAILABLE, appearance__isnull=False
        ).select_related("appearance")
    }
    return found == wanted


def _cae_reference_args() -> tuple[str, ...]:
    """The generated reference humanoids the e2e harness uses (original, dev and Owner QA only)."""
    from django.conf import settings

    folder = settings.BASE_DIR.parent / "react" / "src" / "test" / "fixtures" / "models" / "cae"
    return (
        "--ada",
        str(folder / "explorer-ada.gltf"),
        "--bo",
        str(folder / "explorer-bo.gltf"),
        "--clips",
        str(folder / "explorer-clips.gltf"),
        "--hat",
        str(folder / "hat-captain.gltf"),
    )


def _cae_npc_looks_linked() -> bool:
    """Every NPC look that can be linked is: nothing is left for `seed_npc_cae_looks` to do."""
    from apps.npcs.cae_looks import LOOKS
    from apps.npcs.models import NpcModelVariant

    variants = NpcModelVariant.objects.filter(
        character__definition__npc_id__in={look.npc_id for look in LOOKS}
    )
    wanted = {(look.npc_id, look.variant_key) for look in LOOKS}
    found = {
        (v.character.definition.npc_id, v.variant_key): v.appearance_id
        for v in variants.select_related("character__definition")
        if (v.character.definition.npc_id, v.variant_key) in wanted
    }
    return bool(found) and all(found.values())


def _dev_policy_exists() -> bool:
    from apps.scoring.models import ScoringPolicy

    return ScoringPolicy.objects.filter(is_development_fixture=True).exists()


STEPS: tuple[Step, ...] = (
    Step("migrate", "migrate", "Apply the schema.", stage="schema", args=("--noinput",)),
    Step(
        "load-content",
        "load_content",
        "Import the versioned content export (Realms, Places, adventures, quests, NPC catalog).",
        requires=("migrate",),
        stage="content",
    ),
    # Staff groups. `ensure_*_roles` reset a group to exactly its listed permissions, which
    # would remove grants an administrator added by hand, so they run only while the group does
    # not exist yet.
    Step(
        "roles-content",
        "ensure_content_roles",
        "Content authoring groups.",
        requires=("migrate",),
        stage="roles",
        groups=("Content editors", "Content publishers", "Content developers"),
    ),
    Step(
        "roles-assets",
        "ensure_asset_roles",
        "Asset library groups.",
        requires=("migrate",),
        stage="roles",
        groups=("Asset editors", "Asset publishers", "Asset licence confirmers"),
    ),
    Step(
        "roles-sound",
        "ensure_sound_roles",
        "Sound library groups.",
        requires=("migrate",),
        stage="roles",
        groups=("Sound editors", "Sound publishers"),
    ),
    Step(
        "roles-speech",
        "ensure_speech_roles",
        "Spoken dialogue group.",
        requires=("migrate",),
        stage="roles",
        groups=("Speech editors",),
    ),
    Step(
        "roles-npc",
        "ensure_npc_roles",
        "NPC Manager groups.",
        requires=("migrate",),
        stage="roles",
        groups=("NPC editors", "NPC publishers"),
    ),
    Step(
        "roles-studio",
        "ensure_studio_roles",
        "AI Question Studio staff groups.",
        requires=("migrate",),
        stage="roles",
        groups=("Question authors", "Question reviewers", "Question publishers", "Pool managers"),
    ),
    # Regions: seed (DRAFT rows), then the local publisher. Treasure Cove first because Pip and
    # Crocodile Creek hang off it.
    Step(
        "seed-treasure-rush",
        "seed_treasure_rush",
        "Treasure Cove 3D Area rows (DRAFT).",
        requires=("load-content",),
    ),
    Step(
        "publish-treasure-rush",
        "publish_treasure_rush",
        "Validate and publish Treasure Cove (local development only).",
        requires=("seed-treasure-rush",),
        stage="publish",
    ),
    Step(
        "seed-crocodile-creek",
        "seed_crocodile_creek",
        "Crocodile Creek rows (DRAFT).",
        requires=("publish-treasure-rush",),
    ),
    Step(
        "publish-crocodile-creek",
        "publish_crocodile_creek",
        "Publish Crocodile Creek (local development only).",
        requires=("seed-crocodile-creek",),
        stage="publish",
    ),
    Step(
        "seed-firepeak",
        "seed_firepeak",
        "Firepeak Volcano rows (DRAFT).",
        requires=("load-content",),
    ),
    Step(
        "publish-firepeak",
        "publish_firepeak",
        "Publish Firepeak Volcano (local development only).",
        requires=("seed-firepeak",),
        stage="publish",
    ),
    Step(
        "seed-firepeak-heart",
        "seed_firepeak_heart",
        "The Heart of Firepeak rows (DRAFT).",
        requires=("load-content",),
    ),
    Step(
        "publish-firepeak-heart",
        "publish_firepeak_heart",
        "Publish the Heart of Firepeak (local development only).",
        requires=("seed-firepeak-heart",),
        stage="publish",
    ),
    Step(
        "seed-bolts-workshop",
        "seed_bolts_workshop",
        "Bolt's Workshop area and spawn point (DRAFT).",
        requires=("load-content",),
    ),
    Step(
        "publish-bolts-workshop",
        "publish_bolts_workshop",
        "Publish Bolt's Workshop (local development only).",
        requires=("seed-bolts-workshop",),
        stage="publish",
    ),
    Step(
        "seed-north-pole",
        "seed_north_pole",
        "North Pole village rows and character assets (DRAFT).",
        requires=("load-content",),
    ),
    Step(
        "publish-north-pole",
        "publish_north_pole",
        "Publish North Pole (local development only).",
        requires=("seed-north-pole",),
        stage="publish",
    ),
    Step(
        "import-castle-events",
        "import_castle_events",
        "Castle Director events (create-only; an edited event is never changed).",
        requires=("load-content",),
    ),
    Step(
        "seed-seasonal-events",
        "seed_seasonal_events",
        "The Christmas at the North Pole event (needs the North Pole Realm).",
        requires=("load-content",),
    ),
    # Asset library: the environment test fixture the e2e harness stores (local only).
    Step(
        "seed-environment-fixture",
        "seed_environment_fixture",
        "Original test textures and materials through the real publish path (local only).",
        requires=("roles-assets",),
        stage="fixture",
        already_done=_environment_fixture_exists,
    ),
    # Speech and NPC Manager.
    Step(
        "seed-speech-voices",
        "seed_speech_voices",
        "Starter voice profiles (keeper-quill, chatty, pirate-pip, narrator, tutor).",
        requires=("migrate",),
    ),
    Step(
        "seed-adventure-entry-speech",
        "seed_adventure_entry_speech_lines",
        "Narration for the adventure entry dialog (synthesizes nothing).",
        requires=("seed-speech-voices", "load-content"),
    ),
    Step(
        "seed-castle-speech",
        "seed_castle_speech_lines",
        "Storykeeper Castle narration lines (synthesizes nothing).",
        requires=("seed-speech-voices", "load-content"),
    ),
    Step(
        "seed-npc-pip",
        "seed_npc_pip",
        "Pirate Pip: character, dialogues (including the Pirate's Leap offer, TR17).",
        requires=("seed-treasure-rush", "seed-speech-voices"),
        stage="release",
        publish_args=("--publish",),
    ),
    Step(
        "seed-npc-quill",
        "seed_npc_quill",
        "Keeper Quill, Storykeeper's Castle.",
        requires=("load-content", "seed-speech-voices"),
        stage="release",
        publish_args=("--publish",),
    ),
    Step(
        "seed-npc-ember",
        "seed_npc_ember",
        "Ember's castle visit.",
        requires=("load-content",),
        stage="release",
        publish_args=("--publish",),
    ),
    Step(
        "seed-npc-orion",
        "seed_npc_orion",
        "Professor Orion, Storykeeper's Castle.",
        requires=("load-content",),
        stage="release",
        publish_args=("--publish",),
    ),
    Step(
        "seed-npc-firepeak",
        "seed_npc_firepeak",
        "Heart of Firepeak NPCs.",
        requires=("seed-firepeak-heart", "seed-speech-voices"),
        stage="release",
        publish_args=("--publish",),
    ),
    Step(
        "seed-npc-north-pole",
        "seed_npc_north_pole",
        "North Pole NPCs.",
        requires=("seed-north-pole", "seed-speech-voices"),
        stage="release",
        publish_args=("--publish",),
    ),
    # Sound cues: create only where the audio already exists in the Asset Library, never publish.
    Step(
        "seed-treasure-rush-sound",
        "seed_treasure_rush_sound",
        "Treasure Rush sound cues for audio that exists.",
        requires=("seed-treasure-rush", "roles-sound"),
    ),
    Step(
        "seed-castle-sound",
        "seed_castle_sound",
        "Storykeeper Castle sound cues for audio that exists.",
        requires=("load-content", "roles-sound"),
    ),
    Step(
        "seed-firepeak-sound",
        "seed_firepeak_sound",
        "Heart of Firepeak sound cues and assignments for audio that exists.",
        requires=("seed-firepeak-heart", "roles-sound"),
    ),
    Step(
        "seed-north-pole-sound",
        "seed_north_pole_sound",
        "North Pole sound cues and assignments for audio that exists.",
        requires=("seed-north-pole", "roles-sound"),
    ),
    # CAE (ADR-098): Ada and Bo, the byte-pinned limited-use reference humanoids, a rig, parts and
    # appearances. Development and Owner QA only: the command itself refuses S3 storage, DEBUG
    # off and a remote database, `seed_all` never runs it in the --allow-nonlocal path, and it
    # never confirms a licence (the gate stays; ADR-098 permits the unconfirmed local use).
    Step(
        "seed-cae-reference",
        "seed_cae_reference",
        "Ada and Bo (limited-use reference humanoids), the lai-humanoid rig, parts, appearances.",
        requires=("roles-assets", "load-content"),
        stage="reference",
        args_factory=_cae_reference_args,
        opt_in="cae-reference",
        # Done only when both player identities are linked to their appearance and AVAILABLE. No
        # licence is confirmed by anyone (ADR-098): the identities link in one run. If one is not
        # linked (a partial earlier run) the step runs again and is reported "ran".
        already_done=_cae_reference_linked,
    ),
    # CAE (ADR-097): Pirate Pip, Keeper Quill and Professor Orion get a CAE look on the reference
    # bodies, beside their legacy model. Local only, create-only; with the server flag off the NPC
    # release does not change, so `--publish` reports it unchanged.
    Step(
        "seed-npc-cae-looks",
        "seed_npc_cae_looks",
        "CAE looks for Pirate Pip, Keeper Quill and Professor Orion (reference bodies, ADR-098).",
        requires=("seed-cae-reference", "seed-npc-pip", "seed-npc-quill", "seed-npc-orion"),
        stage="reference",
        publish_args=("--publish",),
        opt_in="cae-npc-looks",
        already_done=_cae_npc_looks_linked,
    ),
    Step(
        "scoring-dev-policy",
        "scoring_load_dev_policy",
        "A DRAFT scoring policy from provisional development fixtures. Never economy-approved.",
        requires=("migrate",),
        stage="fixture",
        already_done=_dev_policy_exists,
        opt_in="dev-scoring-policy",
    ),
)

_DRAFT_HARBOUR = "DRAFT only (NBDE-16 phase 1): staff promote it; no runtime switch yet."

#: Setup-looking commands that `seed_all` never runs, each with the reason.
EXCLUDED: dict[str, str] = {
    "import_assets": "Needs a source (--from-bundled or --from-amplify) the operator names.",
    "import_sound_pack": "Needs a prepared sound pack on disk (--source).",
    "import_treasure_rush_environment": "Needs the licensed environment packs on disk (--source).",
    "import_treasure_rush_palm_trees": "Needs the Quaternius pack on disk (--source).",
    "import_amplify_profiles": "Imports an operator-supplied export of real parent and child data.",
    "migrate_amplify_asset_objects": "Copies objects out of the retired Amplify bucket (AWS).",
    "migrate_amplify_child_photos": "Copies child photos out of the retired Amplify bucket (AWS).",
    "create_admin_account": "Creates a staff login: needs a credential the operator chooses.",
    "set_admin_role": "Changes a named staff account's role: an operator decision.",
    "add_pip_pirate_variant": "Needs the owner's model file (--file); a one-off.",
    "backfill_castle_keepsakes": "Writes child progress records; an operator decision (--apply).",
    "backfill_bridge_repairs": "Writes child progress records; an operator decision (--apply).",
    "seed_npc_bolt": _DRAFT_HARBOUR,
    "seed_npc_harbor_master": _DRAFT_HARBOUR,
    "seed_npc_ticktock": _DRAFT_HARBOUR,
    "seed_my_island": "Flag-off, local only; dry run unless --apply.",
}

#: Prefixes that make a command a setup command the completeness test must account for.
SETUP_PREFIXES = (
    "seed_",
    "publish_",
    "ensure_",
    "import_",
    "backfill_",
    "add_",
    "load_",
    "migrate_",
    "create_",
    "set_",
)
SETUP_EXACT = ("scoring_load_dev_policy",)


def order_problems(steps: tuple[Step, ...] = STEPS) -> list[str]:
    """Empty when every `requires` names an earlier step and every name is unique."""
    seen: set[str] = set()
    problems = []
    for step in steps:
        if step.name in seen:
            problems.append(f"duplicate step {step.name}")
        for needed in step.requires:
            if needed not in seen:
                problems.append(f"{step.name} requires {needed}, which is not earlier")
        seen.add(step.name)
    return problems
