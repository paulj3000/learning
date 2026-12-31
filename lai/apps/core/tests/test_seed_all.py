"""`manage.py seed_all` and its registry (docs/SEED_ALL.md)."""

import io
import re
from pathlib import Path

import pytest
from django.conf import settings
from django.contrib.auth.models import Group
from django.core.management import call_command, get_commands
from django.core.management.base import CommandError
from django.test import override_settings

from apps.catalog.models import ContentAsset
from apps.core import seed_registry
from apps.core.management.commands import seed_all
from apps.scoring.models import ScoringPolicy

REPO = Path(settings.BASE_DIR).parent
APPS = Path(settings.BASE_DIR) / "apps"
SEED_ALL_MODULE = "apps.core.management.commands.seed_all"


def run(*args: str, **kwargs) -> str:
    out = io.StringIO()
    call_command("seed_all", *args, stdout=out, stderr=io.StringIO(), **kwargs)
    return out.getvalue()


def setup_command_names() -> set[str]:
    names = set()
    for path in APPS.glob("*/management/commands/*.py"):
        name = path.stem
        if name.startswith("_") or name == "seed_all":
            continue
        if name.startswith(seed_registry.SETUP_PREFIXES) or name in seed_registry.SETUP_EXACT:
            names.add(name)
    return names


# --- the registry ---------------------------------------------------------------------------


def test_every_setup_command_is_a_step_or_excluded_with_a_reason():
    accounted = {step.command for step in seed_registry.STEPS} | set(seed_registry.EXCLUDED)
    missing = sorted(setup_command_names() - accounted)
    assert not missing, (
        f"Setup command(s) {missing} are in neither seed_registry.STEPS nor EXCLUDED. "
        "Add a Step in dependency order, or an EXCLUDED entry with the reason."
    )


def test_exclusions_are_real_commands_with_a_reason_and_are_not_also_steps():
    steps = {step.command for step in seed_registry.STEPS}
    for name, reason in seed_registry.EXCLUDED.items():
        assert reason.strip(), name
        assert name in setup_command_names(), f"stale exclusion {name}"
        assert name not in steps, f"{name} is both a step and excluded"


def test_every_step_command_exists():
    known = set(get_commands())
    for step in seed_registry.STEPS:
        assert step.command in known, step.command


def test_steps_are_unique_and_in_dependency_order():
    assert seed_registry.order_problems() == []


def test_order_check_catches_a_step_before_its_requirement():
    first, second = seed_registry.STEPS[0], seed_registry.STEPS[1]
    swapped = (second, first, *seed_registry.STEPS[2:])
    assert seed_registry.order_problems(swapped)
    dupe = (first, first)
    assert any("duplicate" in problem for problem in seed_registry.order_problems(dupe))


def test_the_e2e_harness_order_is_kept():
    """The harness's own sequence is a subsequence of the registry (the real order used today)."""
    source = (REPO / "tests" / "e2e" / "django_server.py").read_text()
    # Only seed() is the harness's order; helpers such as _pip_as_bo are opt-in test setups.
    body = source[source.index("def seed() -> None:") :]
    body = body[: body.index("\ndef ", 1)]
    in_harness = re.findall(r'call_command\("([a-z_]+)"', body)
    # Role groups depend on nothing the harness seeds, so where it runs them is not an order.
    in_harness = [n for n in in_harness if n != "runserver" and not n.startswith("ensure_")]
    registry = [step.command for step in seed_registry.STEPS]
    position = -1
    for name in in_harness:
        assert name in registry, f"harness runs {name}, which seed_all does not"
        assert registry.index(name) > position, f"{name} is out of the harness's order"
        position = registry.index(name)


def test_every_step_is_documented():
    text = (REPO / "docs" / "SEED_ALL.md").read_text()
    for step in seed_registry.STEPS:
        assert step.command in text, f"{step.command} is not in docs/SEED_ALL.md"
    for name in seed_registry.EXCLUDED:
        assert name in text, f"{name} is not in docs/SEED_ALL.md"


def test_a_published_release_is_never_reported_unchanged():
    step = next(s for s in seed_registry.STEPS if s.command == "seed_npc_pip")
    rerun = (
        "Pirate Pip: unchanged (every row already exists).\nPublish: unchanged (the ACTIVE release"
    )
    assert step.is_unchanged(rerun)
    assert not step.is_unchanged(
        "Pirate Pip: unchanged (every row already exists).\n"
        + ("Publish: NPC release 3 is ACTIVE.")
    )


def test_mixed_created_and_already_present_output_is_ran():
    step = next(s for s in seed_registry.STEPS if s.command == "seed_treasure_rush")
    assert step.is_unchanged("0 row(s) created")
    assert not step.is_unchanged("created Area x\n2 row(s) created")
    assert not step.is_unchanged("Already present (untouched): 4\nCreated 2 line(s).")
    assert not step.is_unchanged("created 3, updated 0, unchanged 22")
    assert not step.is_unchanged("0 row(s) created\n1 row(s) published")


# --- refusals -------------------------------------------------------------------------------


@pytest.mark.django_db
def test_refuses_with_debug_off_and_writes_nothing():
    assert settings.DEBUG is False
    with pytest.raises(CommandError, match="Refusing to seed: DEBUG is off"):
        run()
    assert not Group.objects.exists()


@pytest.mark.django_db
def test_refuses_a_database_that_is_not_loopback(monkeypatch):
    monkeypatch.setitem(settings.DATABASES["default"], "HOST", "db.internal.example")
    with override_settings(DEBUG=True):
        assert seed_all.environment_problems() == ["the database is not on this machine (loopback)"]
        with pytest.raises(CommandError, match="Refusing to seed"):
            run()
    assert not Group.objects.exists()


@pytest.mark.django_db
def test_loopback_and_debug_is_accepted():
    with override_settings(DEBUG=True):
        assert seed_all.environment_problems() == []


@pytest.mark.django_db
def test_the_override_flag_runs_but_skips_the_local_only_steps():
    with override_settings(DEBUG=False):
        text = run(
            "--allow-nonlocal-i-understand",
            "--only",
            "load-content",
            "seed-treasure-rush",
            "publish-treasure-rush",
        )
    assert "ran  seed-treasure-rush" in text
    assert "skipped  publish-treasure-rush  (local development only)" in text


@pytest.mark.django_db
def test_production_settings_and_s3_storage_are_refused_even_with_the_override(monkeypatch):
    for name, value in (
        ("SETTINGS_MODULE", "config.settings.production"),
        ("LAI_ASSET_STORAGE", "s3"),
        ("LAI_SPEECH_STORAGE", "S3"),
        ("LAI_CHILD_PHOTO_STORAGE", "s3"),
    ):
        with override_settings(DEBUG=True, **{name: value}):
            assert seed_all.hard_refusals(), name
            with pytest.raises(CommandError, match="does not override it"):
                run("--allow-nonlocal-i-understand")
            # A dry run only lists, so it is still allowed.
            assert "dry run" in run("--dry-run", "--allow-nonlocal-i-understand")
    assert not Group.objects.exists()
    with override_settings(DEBUG=True):
        assert seed_all.hard_refusals() == []


# --- dry run, selection ---------------------------------------------------------------------


@pytest.mark.django_db
def test_dry_run_lists_every_step_and_writes_nothing():
    before = (Group.objects.count(), ContentAsset.objects.count())
    text = run("--dry-run")  # allowed even with DEBUG off: it writes nothing
    assert (Group.objects.count(), ContentAsset.objects.count()) == before
    for step in seed_registry.STEPS:
        assert step.name in text
    assert "would run migrate --noinput" in text
    assert "dry run: 0 ran" in text


@pytest.mark.django_db
def test_only_skip_and_unknown_names():
    text = run("--dry-run", "--only", "seed-npc-pip", "migrate", "--skip", "migrate")
    assert "seed-npc-pip" in text and "load-content" not in text and "migrate  " not in text
    with pytest.raises(CommandError, match="Unknown name"):
        run("--dry-run", "--only", "seed-everything")


# --- what is passed through, and stopping on failure ----------------------------------------


class Recorder:
    def __init__(self, fail_on: str | None = None, error: Exception | None = None):
        self.calls: list[tuple[str, tuple]] = []
        self.fail_on = fail_on
        self.error = error

    def __call__(self, command, *args, **kwargs):
        self.calls.append((command, args))
        if command == self.fail_on:
            raise self.error
        kwargs["stdout"].write("0 row(s) created\n")


@pytest.mark.django_db
def test_publish_is_passed_only_to_the_release_steps(monkeypatch):
    recorder = Recorder()
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    with override_settings(DEBUG=True):
        run("--publish", "--skip", "migrate")
    published = {name for name, args in recorder.calls if "--publish" in args}
    expected = {s.command for s in seed_registry.STEPS if s.publish_args and not s.opt_in}
    assert published == expected and "seed_npc_pip" in published
    default = Recorder()
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", default)
    with override_settings(DEBUG=True):
        run("--skip", "migrate")
    assert not [1 for _, args in default.calls if "--publish" in args]


@pytest.mark.django_db
def test_seed_only_leaves_the_regions_as_draft(monkeypatch):
    recorder = Recorder()
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    with override_settings(DEBUG=True):
        run("--seed-only", "--skip", "migrate")
    ran = {name for name, _ in recorder.calls}
    assert "seed_treasure_rush" in ran
    assert not {name for name in ran if name.startswith("publish_")}


@pytest.mark.django_db
def test_stops_at_the_first_failure_and_exits_non_zero(monkeypatch):
    recorder = Recorder(fail_on="seed_treasure_rush", error=CommandError("Run load_content first."))
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    out, err = io.StringIO(), io.StringIO()
    with override_settings(DEBUG=True):
        with pytest.raises(CommandError, match="step seed-treasure-rush failed"):
            call_command("seed_all", "--skip", "migrate", stdout=out, stderr=err)
    commands = [name for name, _ in recorder.calls]
    assert commands[-1] == "seed_treasure_rush"
    assert "seed_crocodile_creek" not in commands and "seed_npc_pip" not in commands
    text = out.getvalue()
    assert "failed  seed-treasure-rush" in text
    assert "not run  seed-npc-pip  (after seed-treasure-rush failed)" in text
    assert "1 failed" in text
    # The command's own text may name rows: not shown without -v 2.
    assert "Run load_content first." not in err.getvalue() + text
    assert "CommandError" in err.getvalue()


@pytest.mark.django_db
def test_an_unexpected_error_is_named_by_type_never_by_message(monkeypatch):
    recorder = Recorder(fail_on="load_content", error=ValueError("Ada Lovelace, age 6"))
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    out, err = io.StringIO(), io.StringIO()
    with override_settings(DEBUG=True), pytest.raises(CommandError):
        call_command("seed_all", "--skip", "migrate", stdout=out, stderr=err)
    assert "ValueError" in err.getvalue()
    assert "Ada" not in out.getvalue() + err.getvalue()


# --- guards ---------------------------------------------------------------------------------


@pytest.mark.django_db
def test_an_existing_group_is_never_reset():
    group = Group.objects.create(name="NPC editors")  # hand-made, no permissions
    Group.objects.create(name="NPC publishers")
    with override_settings(DEBUG=True):
        text = run("--only", "roles-npc")
    assert "unchanged  roles-npc  (groups exist; never reset here)" in text
    assert group.permissions.count() == 0


@pytest.mark.django_db
def test_some_groups_existing_is_reported_partial_and_nothing_is_reset(monkeypatch):
    """Only one of the two groups exists: not 'unchanged', and the command (which would reset
    the existing group) is not run."""
    group = Group.objects.create(name="NPC editors")
    recorder = Recorder()
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    with override_settings(DEBUG=True):
        text = run("--only", "roles-npc")
    assert "partial  roles-npc  (missing: NPC publishers." in text
    assert "1 partial" in text and "unchanged  roles-npc" not in text
    assert recorder.calls == [] and group.permissions.count() == 0
    assert not Group.objects.filter(name="NPC publishers").exists()


@pytest.mark.django_db
def test_the_development_scoring_policy_is_opt_in_and_created_once():
    with override_settings(DEBUG=True):
        assert "skipped  scoring-dev-policy  (opt-in" in run("--only", "scoring-dev-policy")
        run("--only", "scoring-dev-policy", "--with", "dev-scoring-policy")
        text = run("--only", "scoring-dev-policy", "--with", "dev-scoring-policy")
    assert "unchanged  scoring-dev-policy" in text
    assert ScoringPolicy.objects.filter(is_development_fixture=True).count() == 1


# --- the real thing, twice, on an empty database ---------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_a_full_run_then_a_second_run_changes_nothing():
    with override_settings(DEBUG=True):
        first = run()
        assert re.search(r"seed_all: \d+ ran", first) and "failed" not in first
        groups = {
            group
            for step in seed_registry.STEPS
            for group in step.groups
            if not Group.objects.filter(name=group).exists()
        }
        assert not groups, f"role steps did not create {sorted(groups)}"
        counts = (
            Group.objects.count(),
            ContentAsset.objects.count(),
            ScoringPolicy.objects.count(),
        )
        second = run()
    assert "seed_all: 0 ran" in second, second
    assert (
        Group.objects.count(),
        ContentAsset.objects.count(),
        ScoringPolicy.objects.count(),
    ) == counts
    # Seeded, not published: no NPC release exists without --publish.
    from apps.npcs.models import NpcRelease

    assert not NpcRelease.objects.exists()


# --- CAE reference (ADR-098) -----------------------------------------------------------------


def test_the_cae_reference_step_is_opt_in_local_only_and_uses_the_repository_fixtures():
    step = next(s for s in seed_registry.STEPS if s.command == "seed_cae_reference")
    assert step.opt_in == "cae-reference" and step.stage == "reference"
    args = step.args_factory()
    assert args[0::2] == ("--ada", "--bo", "--clips", "--hat")
    for path in args[1::2]:
        assert Path(path).is_file(), path
    assert step.already_done is not None


@pytest.mark.django_db
def test_the_cae_reference_step_never_runs_by_default_or_in_the_nonlocal_path(monkeypatch):
    recorder = Recorder()
    monkeypatch.setattr(f"{SEED_ALL_MODULE}.call_command", recorder)
    with override_settings(DEBUG=True):
        assert "opt-in: --with cae-reference" in run("--only", "seed-cae-reference")
        run("--only", "seed-cae-reference", "--with", "cae-reference")
    assert [name for name, _ in recorder.calls] == ["seed_cae_reference"]
    recorder.calls.clear()
    with override_settings(DEBUG=False):
        text = run(
            "--allow-nonlocal-i-understand",
            "--only",
            "seed-cae-reference",
            "--with",
            "cae-reference",
        )
    assert "skipped  seed-cae-reference  (local development only)" in text
    assert recorder.calls == []
    with override_settings(DEBUG=True, LAI_ASSET_STORAGE="s3"), pytest.raises(CommandError):
        run("--only", "seed-cae-reference", "--with", "cae-reference")
    assert recorder.calls == []


@pytest.mark.django_db
@pytest.mark.no_default_provenance
def test_the_cae_reference_linked_check_needs_both_identities_linked_and_available():
    """Unlinked: False. Both linked: True. Only one linked, or one not AVAILABLE: False."""
    from apps.avatars.models import AvatarStatus, PlayerAvatar
    from apps.core.seed_registry import _cae_reference_linked

    step = next(s for s in seed_registry.STEPS if s.command == "seed_cae_reference")
    assert _cae_reference_linked() is False
    # The ADR-098 exception is on only in the local settings; the gate is otherwise closed.
    with override_settings(
        DEBUG=True, LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS=True, LAI_CAE_ENABLED=True
    ):
        call_command("seed_cae_reference", *step.args_factory(), stdout=io.StringIO())
    assert _cae_reference_linked() is True
    # The identities link with no licence confirmed by anyone (ADR-098).
    from apps.assets.models import AssetVersion

    humanoids = AssetVersion.objects.filter(asset__asset_id__in=["cae-ada", "cae-bo"])
    assert humanoids.count() == 2
    assert not humanoids.exclude(licence_confirmed_at__isnull=True).exists()

    owl = PlayerAvatar.objects.get(avatar_key="OWL")
    original = (owl.appearance_id, owl.status)
    PlayerAvatar.objects.filter(pk=owl.pk).update(appearance=None)  # only FOX linked
    assert _cae_reference_linked() is False
    PlayerAvatar.objects.filter(pk=owl.pk).update(appearance_id=original[0])
    assert _cae_reference_linked() is True
    PlayerAvatar.objects.filter(pk=owl.pk).update(status=AvatarStatus.DISABLED)
    assert _cae_reference_linked() is False  # linked but not AVAILABLE
    PlayerAvatar.objects.filter(pk=owl.pk).update(status=original[1])
    assert _cae_reference_linked() is True


@pytest.mark.django_db
def test_the_dry_run_prints_no_absolute_path_for_the_cae_step():
    with override_settings(DEBUG=True):
        text = run("--dry-run", "--with", "cae-reference", "--only", "seed-cae-reference")
    assert "would run seed_cae_reference" in text
    assert str(settings.BASE_DIR) not in text and "/home/" not in text and ".gltf" not in text


def test_the_cae_npc_looks_step_is_opt_in_local_only_and_after_what_it_needs():
    names = [s.name for s in seed_registry.STEPS]
    step = next(s for s in seed_registry.STEPS if s.command == "seed_npc_cae_looks")
    assert step.opt_in == "cae-npc-looks" and step.stage == "reference"
    assert step.publish_args == ("--publish",) and step.already_done is not None
    for needed in step.requires:
        assert names.index(needed) < names.index(step.name)
