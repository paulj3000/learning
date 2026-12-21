"""A disposable local Django for the Playwright acceptance suites (react/e2e/acceptance).

    python tests/e2e/django_server.py

Never deployed and never imported by `lai/`. It refuses to run unless the database is the
loopback docker-compose PostgreSQL and its name starts with `lai_e2e`, because it drops and
recreates that database on every start so each run begins from the same state:

1. migrate, `load_content`, `seed_treasure_rush`, `publish_treasure_rush`, `seed_crocodile_creek`,
   `publish_crocodile_creek`, the two Firepeak adventures (`seed_firepeak`, `publish_firepeak`,
   `seed_firepeak_heart` and `publish_firepeak_heart`), `ensure_asset_roles`,
   `seed_environment_fixture` (environment-assets acceptance textures and materials, local only),
   then the NPC Manager roles and Pip and Quill as unpublished drafts (`ensure_npc_roles`,
   `seed_speech_voices`, `seed_npc_pip`, `seed_npc_quill`);
2. synthetic staff accounts and the Studio groups suggested in docs/AI_QUESTION_STUDIO.md
   section 10 (passwords are synthetic, local, and printed nowhere but this file);
3. a locally generated RSA key stands in for Cognito's signing key: the JWKS cache for the
   configured issuer is replaced in-process (no production code reads this), and the private key
   is written to the state directory so the browser tests can mint access and ID tokens, and
   the recent sign-in revocation check (Cognito `GetUser`) answers locally;
4. `runserver` on loopback without the reloader.

Settings are `config.settings.local` driven by environment variables: fake AI and speech
providers, inline Studio runs, in-memory asset and speech storage, Django delivery. Nothing
reaches AWS.
"""

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LAI = ROOT / "lai"
STATE_DIR = Path(os.environ.get("LAI_E2E_STATE_DIR", ROOT / "react" / "test-results" / ".e2e"))
PORT = os.environ.get("LAI_E2E_DJANGO_PORT", "8765")

E2E_ENV = {
    "DJANGO_SETTINGS_MODULE": "config.settings.local",
    "DJANGO_DEBUG": "true",
    # LAI_E2E_POSTGRES_DB lets parallel agents keep their own copy; it must still start lai_e2e.
    "POSTGRES_DB": os.environ.get("LAI_E2E_POSTGRES_DB", "lai_e2e"),
    "COGNITO_REGION": "us-east-1",
    "COGNITO_USER_POOL_ID": "us-east-1_E2Elocal",
    "COGNITO_ALLOWED_CLIENT_IDS": "e2elocalclient",
    "LAI_AI_PROVIDER": "fake",
    # `inline` by default; LAI_E2E_STUDIO_RUN_MODE=thread runs the AQS-026 thread-mode check.
    "LAI_STUDIO_RUN_MODE": os.environ.get("LAI_E2E_STUDIO_RUN_MODE", "inline"),
    # Speech (SM-P8, ADR-049): the deterministic fake provider, kept in memory and streamed by
    # Django. NPC lines get real 200 responses and playable-in-shape clips without AWS; the live
    # Polly path stays in `manage.py speech_live_smoke`. Set here, not in settings: these values
    # override the shell, so this stack can never call Polly or write to S3.
    "LAI_SPEECH_PROVIDER": "fake",
    "LAI_SPEECH_STORAGE": "memory",
    "LAI_SPEECH_DELIVERY": "django",
    "LAI_ASSET_STORAGE": "memory",
    "LAI_ASSET_DELIVERY": "django",
    # Small enough that the oversized-upload test needs only a few megabytes.
    "LAI_ASSET_MAX_UPLOAD_BYTES": str(2 * 1024 * 1024),
    "DJANGO_LOG_LEVEL": "WARNING",
    # Independent child sign-in (ADR-075): the in-memory fake child pool, never Cognito, and a
    # local-only consent version (production refuses any version not approved in code, OD-2).
    "LAI_CHILD_IDENTITY_PROVIDER": "fake",
    "LAI_CHILD_SIGN_IN_CONSENT_VERSION": "e2e-local-unapproved",
    "LAI_CHILD_COOKIE_SECURE": "false",
    # One loopback address drives every test, so the per-address route throttle (20/min by
    # default) would refuse the suite itself. The shared per-name and per-address failure limits
    # in PostgreSQL stay at their defaults.
    "LAI_CHILD_SIGN_IN_RATE": "600/min",
}

STAFF_PASSWORD = "e2e-Local-Only-Passw0rd!"  # noqa: S105 - synthetic, loopback database only
STUDIO_GROUPS = {
    "Question authors": (
        "add_generationbatch",
        "view_generationbatch",
        "view_question",
        "add_question",
        "change_question",
    ),
    "Question reviewers": (
        "view_question",
        "change_question",
        "approve_question",
        "view_questionrevision",
    ),
    "Question publishers": (
        "view_question",
        "change_question",
        "approve_question",
        "view_questionrevision",
        "publish_question",
        "retire_revision",
    ),
    "Pool managers": ("view_questionpool", "add_questionpool", "change_questionpool"),
}
# username -> (superuser, groups)
STAFF = {
    "e2e-super": (True, ()),
    "e2e-author": (False, ("Question authors",)),
    "e2e-reviewer": (False, ("Question reviewers",)),
    "e2e-publisher": (False, ("Question publishers", "Pool managers")),
    "e2e-asset-editor": (False, ("Asset editors",)),
    "e2e-asset-publisher": (False, ("Asset publishers",)),
    "e2e-no-perms": (False, ()),
    # NPC Manager QA (docs/NPC_MANAGER_QA_REPORT.md): groups from `ensure_npc_roles`.
    "e2e-npc-editor": (False, ("NPC editors", "Asset editors")),
    "e2e-npc-publisher": (False, ("NPC publishers", "Asset publishers")),
}


def configure_environment() -> None:
    for name, value in E2E_ENV.items():
        os.environ[name] = value
    os.environ.setdefault("POSTGRES_PORT", "5432")
    if os.environ.get("LAI_E2E_SEED_CAE") == "1":
        os.environ["LAI_CAE_ENABLED"] = "true"  # serve the appearance document (CAE-02)
    sys.path.insert(0, str(LAI))


def recreate_database() -> None:
    import psycopg

    name = os.environ["POSTGRES_DB"]
    if not name.startswith("lai_e2e"):
        raise SystemExit("The e2e server only recreates a database named lai_e2e*.")
    with psycopg.connect(
        host="127.0.0.1",
        port=int(os.environ["POSTGRES_PORT"]),
        user=os.environ.get("POSTGRES_USER", "lai"),
        password=os.environ.get("POSTGRES_PASSWORD", "local-dev-only-password"),
        dbname="postgres",
        autocommit=True,
    ) as connection:
        connection.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
        connection.execute(f'CREATE DATABASE "{name}"')


def write_signing_key() -> dict:
    """A fresh RSA key per run: Django trusts its public half, the tests sign with the rest."""
    import jwt
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(key.public_key()))
    public.update({"kid": "e2e-local-key", "alg": "RS256", "use": "sig"})
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    pem = key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    issuer = (
        f"https://cognito-idp.{os.environ['COGNITO_REGION']}.amazonaws.com/"
        f"{os.environ['COGNITO_USER_POOL_ID']}"
    )
    state = {
        "issuer": issuer,
        "kid": public["kid"],
        "clientId": os.environ["COGNITO_ALLOWED_CLIENT_IDS"],
        "region": os.environ["COGNITO_REGION"],
        "userPoolId": os.environ["COGNITO_USER_POOL_ID"],
        "privateKeyPem": pem.decode(),
        "djangoOrigin": f"http://127.0.0.1:{PORT}",
        "staffPassword": STAFF_PASSWORD,
    }
    (STATE_DIR / "cognito.json").write_text(json.dumps(state))
    return {"keys": [public]}


def guard_loopback() -> None:
    from django.conf import settings

    database = settings.DATABASES["default"]
    if database["HOST"] not in {"127.0.0.1", "localhost", "::1"} or not settings.DEBUG:
        raise SystemExit("The e2e server runs only with DEBUG on a loopback database.")
    # `runserver` is threaded: with the settings' CONN_MAX_AGE (60 s) every request thread keeps
    # its own PostgreSQL connection, and a long suite exhausts a default max_connections of 100
    # ("too many clients", HTTP 500). Close each connection at the end of its request instead.
    database["CONN_MAX_AGE"] = 0


def _pip_as_bo() -> None:
    """Pirate Pip is drawn as Bo (published appearance with the captain's hat).

    The realm then has a served NPC on the published rig beside the player. CAE-02 real-server
    proof, disposable database only.
    """
    from django.core.management import call_command

    from apps.catalog.models import ContentAsset
    from apps.characters import reference_seed
    from apps.characters.models import AppearanceDefinition
    from apps.npcs.models import NpcModelVariant

    bo = AppearanceDefinition.objects.get(key="cae-appearance-bo")
    # A published appearance is frozen: the captain's look is a second one on the same rig.
    appearance, _ = AppearanceDefinition.objects.get_or_create(
        key="cae-appearance-bo-captain",
        defaults={
            "display_name": "Bo, captain (reference)",
            "kind": bo.kind,
            "rig_version": bo.rig_version,
            "base_asset": bo.base_asset,
            "allowed_slots": bo.allowed_slots,
            "default_parts": {**bo.default_parts, "hat": "cae-hat-captain"},
        },
    )
    reference_seed._publish(appearance, reference_seed._staff())
    variant = NpcModelVariant.objects.get(
        character__definition__npc_id="pirate-pip", is_default=True
    )
    variant.model_asset = ContentAsset.objects.get(asset_id="cae-bo")
    variant.appearance = appearance
    variant.animation_map = {}
    variant.save()
    call_command("seed_npc_pip", publish=True, verbosity=0)


def seed() -> None:
    from django.contrib.auth.models import Group, Permission
    from django.core.management import call_command

    from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

    call_command("migrate", verbosity=0)
    call_command("load_content", verbosity=0)
    call_command("seed_treasure_rush", verbosity=0)
    call_command("publish_treasure_rush", verbosity=0)
    # Treasure Rush 2.0: Crocodile Creek (its own Place), after the cove it is entered from.
    call_command("seed_crocodile_creek", verbosity=0)
    call_command("publish_crocodile_creek", verbosity=0)
    # Firepeak (P0 #100, #256): both adventures, so firepeak.spec.ts plays them end to end.
    call_command("seed_firepeak", verbosity=0)
    call_command("publish_firepeak", verbosity=0)
    call_command("seed_firepeak_heart", verbosity=0)
    call_command("publish_firepeak_heart", verbosity=0)
    call_command("ensure_asset_roles", verbosity=0)
    # LAI-ENV (#227, #231): an original test texture and materials through the real publish path,
    # for environment-assets.spec.ts. Local storage only; no shipped scene references them.
    call_command("seed_environment_fixture", verbosity=0)
    # NPC Manager content as READY drafts with no release: until a spec publishes one, every
    # world serves its legacy NPCs, so the suites written before the NPC Manager are unaffected.
    call_command("ensure_npc_roles", verbosity=0)
    call_command("seed_speech_voices", verbosity=0)
    # LAI-ADV-LIFECYCLE-01d: the adventure entry dialog's narration (LAI-ADV-LIFECYCLE-01a).
    call_command("seed_adventure_entry_speech_lines", verbosity=0)
    call_command("seed_npc_pip", verbosity=0)
    call_command("seed_npc_quill", verbosity=0)
    if os.environ.get("LAI_E2E_SEED_CAE") == "1":
        # CAE-02: the published reference rig, shared animation library and hat (dev and QA only
        # assets, on this disposable database); opt in, so the other suites are unaffected.
        fixtures = ROOT / "react" / "src" / "test" / "fixtures" / "models" / "cae"
        call_command(
            "seed_cae_reference",
            ada=str(fixtures / "explorer-ada.gltf"),
            bo=str(fixtures / "explorer-bo.gltf"),
            clips=str(fixtures / "explorer-clips.gltf"),
            hat=str(fixtures / "hat-captain.gltf"),
            verbosity=0,
        )
        _pip_as_bo()
    for name, codenames in STUDIO_GROUPS.items():
        group, _ = Group.objects.get_or_create(name=name)
        group.permissions.set(
            Permission.objects.filter(
                content_type__app_label="question_studio", codename__in=codenames
            )
        )
    for username, (superuser, groups) in STAFF.items():
        account = ParentAccount(
            cognito_sub=f"{ADMIN_ONLY_SUB_PREFIX}{username}",
            admin_username=username,
            is_staff=True,
            is_superuser=superuser,
            is_active=True,
        )
        account.set_password(STAFF_PASSWORD)
        account.save()
        account.groups.set(Group.objects.filter(name__in=groups))


def trust_local_signing_key(jwks: dict) -> None:
    from apps.users import authentication
    from apps.users.jwks import JwksCache

    body = json.dumps(jwks).encode()
    cache = JwksCache("https://e2e.invalid/jwks.json", fetcher=lambda _url, _timeout: body)
    authentication._cache_for = lambda _issuer: cache


def check_revocation_locally() -> None:
    """Recent sign-in (LAI-0209) asks Cognito `GetUser` whether the token is revoked. The minted
    tokens are not Cognito's, so here the check answers with the token's own `sub` (its signature
    was already verified against the local key) and no request leaves the machine."""
    import jwt

    from apps.users import recent_auth

    def local_check(access_token: str) -> str:
        return jwt.decode(access_token, options={"verify_signature": False})["sub"]

    recent_auth.get_revocation_check = lambda: local_check


def main() -> None:
    configure_environment()
    recreate_database()
    jwks = write_signing_key()
    import django

    django.setup()
    guard_loopback()
    seed()
    trust_local_signing_key(jwks)
    check_revocation_locally()
    from django.core.management import call_command

    print(f"e2e Django ready on 127.0.0.1:{PORT}", flush=True)
    call_command("runserver", f"127.0.0.1:{PORT}", use_reloader=False, verbosity=1)


if __name__ == "__main__":
    main()
