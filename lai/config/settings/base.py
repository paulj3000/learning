"""Settings common to every environment. No secrets and no environment-specific behaviour."""

import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent.parent  # lai/
# The standard-library processing library (ADR-061, ADR-064) ships as processing/ beside lai/ in
# the repository, the native release and the Django image; the contract job kinds import it.
PROCESSING_DIR = BASE_DIR.parent / "processing"
if PROCESSING_DIR.is_dir() and str(PROCESSING_DIR) not in sys.path:
    sys.path.append(str(PROCESSING_DIR))
# The versioned content export and its schema (LAI-0302); the catalog imports from here.
CONTENT_DIR = BASE_DIR.parent / "content"
# Archived licence evidence (owner decision D-H1): `licenceEvidenceArchive` must name a file here.
# The Django image copies it (lai/Dockerfile) so the publish gate can check it where staff publish.
LAI_LICENCE_EVIDENCE_DIR = BASE_DIR.parent / "docs" / "assets" / "licence-evidence"

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# The Django Admin stack (LAI-0404, ADR-034): admin, auth, contenttypes, sessions, messages and
# staticfiles. Sessions and CSRF exist for the admin only. The API stays bearer-only: DRF never
# uses session authentication, and the admin cookies are scoped to the admin path. Auth's Group
# and Permission tables are created but unused: `ParentAccount` has no permission relations, and
# admin rights come from `is_staff` / `is_superuser` (see apps/users/backends.py).
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",  # ArrayField for ChildProfile.interests
    "rest_framework",
    "apps.core",
    "apps.users",
    "apps.catalog",
    "apps.assets",
    "apps.regions",
    "apps.audio",
    "apps.speech",
    "apps.npcs",
    "apps.avatars",
    "apps.game_sessions",
    "apps.education",
    "apps.progression",
    "apps.inventory",
    "apps.quests",
    "apps.ai",
    "apps.question_studio",
    "apps.seasons",
    "apps.jobs",
    "apps.scoring",
    "apps.living_world",
    "apps.analytics",
    "apps.cape",
    "apps.characters",
    "apps.personal_island",
]

# The parent account is the user model (LAI-0301, ADR-022). Set before any migration is applied.
AUTH_USER_MODEL = "users.ParentAccount"

# Session, CSRF, authentication and message middleware serve the Django Admin only. DRF views
# are CSRF-exempt and authenticate with Cognito bearer tokens alone, so a session cookie never
# authenticates an API request (tested in apps/core/tests/test_django_admin.py).
MIDDLEWARE = [
    "apps.core.middleware.RequestContextMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

# Templates exist for the admin only; the API renders JSON. `lai/templates` holds project-wide
# admin overrides (searched before app templates, so it can extend django.contrib.admin's own).
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

# --- Django Admin (LAI-0404, ADR-034) -----------------------------------------------------------
# Where the admin is mounted. Overridable because a same-origin deployment (CloudFront routing
# `/api/` to Django) cannot also route `/admin/`: that path is a React route.
ADMIN_URL_PATH = os.environ.get("DJANGO_ADMIN_URL_PATH", "admin/").strip()
if not re.fullmatch(r"(?:[a-z0-9][a-z0-9_-]*/)+", ADMIN_URL_PATH) or ADMIN_URL_PATH.startswith(
    "api/"
):
    raise ImproperlyConfigured("DJANGO_ADMIN_URL_PATH must look like 'admin/' (no leading '/').")

# Staff sign in with a Django password, never a Cognito token; parents have unusable passwords
# and cannot sign in here. ModelBackend is deliberately absent (it would match by Cognito sub).
AUTHENTICATION_BACKENDS = ["apps.users.backends.AdminPasswordBackend"]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Admin cookies: scoped to the admin path so browsers never send them to `/api/`, HttpOnly, and
# short-lived. Production also marks them Secure (production.py).
SESSION_COOKIE_NAME = "lai_admin_session"
SESSION_COOKIE_PATH = "/" + ADMIN_URL_PATH
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = 8 * 60 * 60
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
CSRF_COOKIE_NAME = "lai_admin_csrftoken"
CSRF_COOKIE_PATH = SESSION_COOKIE_PATH
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Lax"

# Admin static files, collected into STATIC_ROOT when the image is built (static_build.py) with
# hashed names. A deployment serves them from S3 behind CloudFront, or with WhiteNoise from
# STATIC_ROOT when nothing else does (production.py).
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MANIFEST_STATIC_STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = False
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Deny by default (CLAUDE.md section 10): every view needs a verified Cognito access token that
# maps to an active ParentAccount unless it opts out explicitly (the health view uses AllowAny;
# onboarding uses IsVerifiedPrincipal). JSON in, JSON out.
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.users.authentication.CognitoJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["apps.users.permissions.IsProvisionedParent"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "UNAUTHENTICATED_USER": None,
    "EXCEPTION_HANDLER": "apps.core.exceptions.api_exception_handler",
    # Only the game launch and child sign-in routes declare a throttle; 429 `throttled`.
    "DEFAULT_THROTTLE_RATES": {
        "game_launch": os.environ.get("LAI_GAME_LAUNCH_RATE", "30/min"),
        "child_sign_in": os.environ.get("LAI_CHILD_SIGN_IN_RATE", "20/min"),
        "child_account": os.environ.get("LAI_CHILD_ACCOUNT_RATE", "30/min"),
        # GET child-auth/session/ runs on every page load; its own scope, so reading the session
        # never spends the sign-in budget (LAI-09 review of #506).
        # My Living Island (contract section 10): opening the island is one request, a change one.
        "my_island": os.environ.get("LAI_MY_ISLAND_RATE", "120/min"),
        "child_session_read": os.environ.get("LAI_CHILD_SESSION_READ_RATE", "120/min"),
    },
    # How many trusted proxies add to `X-Forwarded-For` (DRF `get_ident`, used for per-address
    # limits). 0 means the connection's own address, so a client cannot choose its address with
    # a header. Set it to the load balancer chain when deployed (ADR-075 risk R8).
    "NUM_PROXIES": int(os.environ.get("LAI_NUM_PROXIES", "0")),
}
if not 0 <= REST_FRAMEWORK["NUM_PROXIES"] <= 5:
    raise ImproperlyConfigured("LAI_NUM_PROXIES must be between 0 and 5.")

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"

# No CORS: the browser reaches the API same-origin (CloudFront path routing, see
# docs/DJANGO_TARGET_ARCHITECTURE.md). No CORS package is installed on purpose.

# Console logging only, through apps/core/privacy.py (ADR-025). Never log request bodies, headers,
# cookies, tokens, query strings, raw paths, exception messages, child names, or free text.
# * `lai.request` writes the single access line per request (route pattern, never the raw path).
# * Exceptions print as type plus file:line:function only; raw tracebacks are a local opt-in.
# * The "django" logger gets NO handlers of its own (Django's default would attach one that emails
#   full request reports to ADMINS and one that bypasses our formatter); records reach the root.
# * django.request is limited to ERROR (unexpected 500s) so 4xx are not logged twice.
# * django.db.backends is pinned above DEBUG: at DEBUG it logs every SQL statement with its
#   parameters (nicknames, subs). django.server (runserver) is discarded: it logs full request
#   lines, query strings included.
# * The root level can be raised but never lowered below INFO.
LOG_RAW_EXCEPTIONS = False  # local.py may opt in; test and production force False
ADMINS: list = []  # error-report email is not used; keep it impossible by accident
MANAGERS: list = []
DEFAULT_EXCEPTION_REPORTER_FILTER = "apps.core.reporting.PrivacyExceptionReporterFilter"

_LEVELS = {"INFO", "WARNING", "ERROR", "CRITICAL"}
_requested_level = os.environ.get("DJANGO_LOG_LEVEL", "INFO").strip().upper()
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {
        "request_id": {"()": "apps.core.privacy.RequestIdLogFilter"},
        "privacy": {"()": "apps.core.privacy.PrivacyFilter"},
    },
    "formatters": {
        "plain": {
            "()": "apps.core.privacy.PrivacyFormatter",
            "format": "%(asctime)s %(levelname)s %(name)s [req=%(request_id)s] %(message)s",
        }
    },
    "handlers": {
        "discard": {"class": "logging.NullHandler"},
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "plain",
            "filters": ["request_id", "privacy"],
        },
    },
    "loggers": {
        "django": {"handlers": [], "level": "INFO", "propagate": True},
        "django.request": {"level": "ERROR"},
        "django.db.backends": {"level": "WARNING"},
        "django.server": {"handlers": ["discard"], "propagate": False},
    },
    "root": {
        "handlers": ["console"],
        "level": _requested_level if _requested_level in _LEVELS else "INFO",
    },
}

# --- Asset library (LAI-2200, ADR-035; docs/ASSET_LIBRARY.md section 13) --------------------
# Development defaults; production.py requires explicit values and test.py uses memory.
LAI_ASSET_STORAGE = os.environ.get("LAI_ASSET_STORAGE", "local").strip()
LAI_ASSET_BUCKET = os.environ.get("LAI_ASSET_BUCKET", "").strip()
LAI_ASSET_REGION = os.environ.get("LAI_ASSET_REGION", "").strip()
LAI_ASSET_LOCAL_ROOT = BASE_DIR / ".asset-storage"
LAI_ASSET_DELIVERY = os.environ.get("LAI_ASSET_DELIVERY", "django").strip()
LAI_ASSET_URL_TTL_SECONDS = int(os.environ.get("LAI_ASSET_URL_TTL_SECONDS", "3600"))
# 50 MiB = 52,428,800 bytes. The upload limit for 3D models (.glb and .gltf); images and audio
# have their own (LAI_ASSET_MAX_IMAGE_BYTES, LAI_ASSET_MAX_AUDIO_BYTES).
LAI_ASSET_MAX_UPLOAD_BYTES = int(os.environ.get("LAI_ASSET_MAX_UPLOAD_BYTES", "52428800"))
# GLB processing and inspection limit (owner decision 2026-11-17; docs/ASSET_LIBRARY.md section
# 13): one number for the Admin upload of a .glb, the `asset.validate_model` request's
# `max_input_bytes` and the `asset.inspect` payload's `max_bytes`. Default 50 MiB = 52,428,800
# bytes. Bounds: at least 1 MiB, at most LAI_ASSET_GLB_CEILING_BYTES. The effective limit is
# min(LAI_ASSET_MAX_GLB_BYTES, LAI_ASSET_MAX_UPLOAD_BYTES), so lowering the model upload limit
# still lowers it (apps.assets.validation.max_glb_bytes).
# The ceiling is the GLB validator profile's own input limit (`glb-default` v1,
# lai_processing GLB_LIMITS.max_input_bytes, 50 MiB), which is below the 64 MiB `asset.inspect`
# hard ceiling (apps.jobs.core.tasks.MAX_ASSET_BYTES). A larger GLB could be uploaded but never
# validated in the background, so raising it needs a new profile version first. Not configurable;
# lai/apps/assets/tests/test_glb_limit.py keeps it equal to the profile.
LAI_ASSET_GLB_CEILING_BYTES = 50 * 1024 * 1024
_glb_bytes_raw = os.environ.get("LAI_ASSET_MAX_GLB_BYTES", "52428800").strip()
try:
    LAI_ASSET_MAX_GLB_BYTES = int(_glb_bytes_raw)
except ValueError:
    raise ImproperlyConfigured("LAI_ASSET_MAX_GLB_BYTES must be a whole number of bytes.") from None
if not 1024 * 1024 <= LAI_ASSET_MAX_GLB_BYTES <= LAI_ASSET_GLB_CEILING_BYTES:
    raise ImproperlyConfigured(
        "LAI_ASSET_MAX_GLB_BYTES must be between 1048576 (1 MiB) and "
        f"{LAI_ASSET_GLB_CEILING_BYTES} (50 MiB) bytes."
    )
if LAI_ASSET_STORAGE not in {"s3", "local", "memory"}:
    raise ImproperlyConfigured("LAI_ASSET_STORAGE must be s3, local or memory.")
if LAI_ASSET_DELIVERY not in {"django", "s3"}:
    raise ImproperlyConfigured("LAI_ASSET_DELIVERY must be django or s3.")
if not 60 <= LAI_ASSET_URL_TTL_SECONDS <= 43200:
    raise ImproperlyConfigured("LAI_ASSET_URL_TTL_SECONDS must be between 60 and 43200.")
if LAI_ASSET_DELIVERY == "s3" and LAI_ASSET_STORAGE != "s3":
    raise ImproperlyConfigured("LAI_ASSET_DELIVERY=s3 needs LAI_ASSET_STORAGE=s3.")

# --- Spoken dialogue (SM-P8, ADR-049) -------------------------------------------------------
# Off unless an environment turns it on: `disabled` answers every speech request with 503, `fake`
# makes deterministic placeholder bytes (tests and local development), `polly` calls Amazon Polly.
# No setting here ever reaches a browser, and nothing enables live synthesis by itself.
LAI_SPEECH_PROVIDER = os.environ.get("LAI_SPEECH_PROVIDER", "disabled").strip()
LAI_SPEECH_AWS_REGION = os.environ.get("LAI_SPEECH_AWS_REGION", "").strip()
LAI_SPEECH_S3_REGION = os.environ.get("LAI_SPEECH_S3_REGION", LAI_SPEECH_AWS_REGION).strip()
LAI_SPEECH_STORAGE = os.environ.get("LAI_SPEECH_STORAGE", "local").strip()
LAI_SPEECH_BUCKET = os.environ.get("LAI_SPEECH_BUCKET", "").strip()
LAI_SPEECH_LOCAL_ROOT = BASE_DIR / ".speech-storage"
LAI_SPEECH_DELIVERY = os.environ.get("LAI_SPEECH_DELIVERY", "django").strip()
LAI_SPEECH_MAX_CHARS = int(os.environ.get("LAI_SPEECH_MAX_CHARS", "600"))
LAI_SPEECH_CHILD_DAILY_REQUESTS = int(os.environ.get("LAI_SPEECH_CHILD_DAILY_REQUESTS", "300"))
LAI_SPEECH_CHILD_DAILY_CHARS = int(os.environ.get("LAI_SPEECH_CHILD_DAILY_CHARS", "20000"))
LAI_SPEECH_GLOBAL_DAILY_CHARS = int(os.environ.get("LAI_SPEECH_GLOBAL_DAILY_CHARS", "500000"))
LAI_SPEECH_MAX_CONCURRENT = int(os.environ.get("LAI_SPEECH_MAX_CONCURRENT", "4"))
LAI_SPEECH_CLIP_TTL_HOURS = int(os.environ.get("LAI_SPEECH_CLIP_TTL_HOURS", "24"))
LAI_SPEECH_UTTERANCE_TTL_MINUTES = int(os.environ.get("LAI_SPEECH_UTTERANCE_TTL_MINUTES", "60"))
LAI_SPEECH_URL_TTL_SECONDS = int(os.environ.get("LAI_SPEECH_URL_TTL_SECONDS", "900"))
LAI_SPEECH_TIMEOUT_SECONDS = float(os.environ.get("LAI_SPEECH_TIMEOUT_SECONDS", "5"))
LAI_SPEECH_RETRIES = int(os.environ.get("LAI_SPEECH_RETRIES", "2"))
# Bump to make every cached clip stale (a voice or SSML change that must not be served from cache).
LAI_SPEECH_CACHE_VERSION = os.environ.get("LAI_SPEECH_CACHE_VERSION", "1").strip()
# An ESTIMATE only (characters x price), never a bill. Empty means no estimate is made.
_speech_price = os.environ.get("LAI_SPEECH_PRICE_PER_MCHAR_USD", "").strip()
LAI_SPEECH_PRICE_PER_MCHAR_USD = float(_speech_price) if _speech_price else None
if LAI_SPEECH_PROVIDER not in {"disabled", "fake", "polly"}:
    raise ImproperlyConfigured("LAI_SPEECH_PROVIDER must be disabled, fake or polly.")
if LAI_SPEECH_STORAGE not in {"s3", "local", "memory"}:
    raise ImproperlyConfigured("LAI_SPEECH_STORAGE must be s3, local or memory.")
if LAI_SPEECH_DELIVERY not in {"django", "s3"}:
    raise ImproperlyConfigured("LAI_SPEECH_DELIVERY must be django or s3.")
if LAI_SPEECH_DELIVERY == "s3" and LAI_SPEECH_STORAGE != "s3":
    raise ImproperlyConfigured("LAI_SPEECH_DELIVERY=s3 needs LAI_SPEECH_STORAGE=s3.")
if not 1 <= LAI_SPEECH_MAX_CHARS <= 3000:
    raise ImproperlyConfigured("LAI_SPEECH_MAX_CHARS must be between 1 and 3000.")
if not 60 <= LAI_SPEECH_URL_TTL_SECONDS <= 3600:
    raise ImproperlyConfigured("LAI_SPEECH_URL_TTL_SECONDS must be between 60 and 3600.")
if LAI_SPEECH_PROVIDER == "polly" and not LAI_SPEECH_AWS_REGION:
    raise ImproperlyConfigured("LAI_SPEECH_PROVIDER=polly needs LAI_SPEECH_AWS_REGION.")
if LAI_SPEECH_STORAGE == "s3" and not LAI_SPEECH_BUCKET:
    raise ImproperlyConfigured("LAI_SPEECH_STORAGE=s3 needs LAI_SPEECH_BUCKET.")

# --- Child profile photos (LAI-0904, ADR-042; docs/platform/CHILD_PHOTO_STORAGE.md) ---------
# A separate store from the asset library: never the asset bucket, never published, never a CDN.
# `disabled` answers every photo request with 503 `photo_storage_unavailable`.
LAI_CHILD_PHOTO_STORAGE = os.environ.get("LAI_CHILD_PHOTO_STORAGE", "local").strip()
LAI_CHILD_PHOTOS_BUCKET = os.environ.get("LAI_CHILD_PHOTOS_BUCKET", "").strip()
LAI_CHILD_PHOTOS_REGION = os.environ.get("LAI_CHILD_PHOTOS_REGION", "").strip()
LAI_CHILD_PHOTO_LOCAL_ROOT = BASE_DIR / ".child-photo-storage"
LAI_CHILD_PHOTO_MAX_BYTES = int(os.environ.get("LAI_CHILD_PHOTO_MAX_BYTES", "1048576"))  # 1 MB
LAI_CHILD_PHOTO_MAX_DIMENSION = int(os.environ.get("LAI_CHILD_PHOTO_MAX_DIMENSION", "1024"))
LAI_CHILD_PHOTO_URL_TTL_SECONDS = int(os.environ.get("LAI_CHILD_PHOTO_URL_TTL_SECONDS", "300"))
if LAI_CHILD_PHOTO_STORAGE not in {"s3", "local", "memory", "disabled"}:
    raise ImproperlyConfigured("LAI_CHILD_PHOTO_STORAGE must be s3, local, memory or disabled.")
if not 1024 <= LAI_CHILD_PHOTO_MAX_BYTES <= 5 * 1024 * 1024:
    raise ImproperlyConfigured("LAI_CHILD_PHOTO_MAX_BYTES must be between 1 KB and 5 MB.")
if not 64 <= LAI_CHILD_PHOTO_MAX_DIMENSION <= 4096:
    raise ImproperlyConfigured("LAI_CHILD_PHOTO_MAX_DIMENSION must be between 64 and 4096.")
if not 30 <= LAI_CHILD_PHOTO_URL_TTL_SECONDS <= 900:
    raise ImproperlyConfigured("LAI_CHILD_PHOTO_URL_TTL_SECONDS must be between 30 and 900.")

# Uploads above this stay on disk while they are checked, never in memory.
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024

LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}
# Development bootstrap of the approved seed content on the AWS dev environment (ADR-055). Only
# production settings can turn it on, and only for LAI_ENVIRONMENT=dev; see production.py.
LAI_DEV_BOOTSTRAP_PUBLISH = False


def env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


def env_int(name: str, default: int) -> int:
    """An integer from the environment; unset or blank gives the default, anything else that is
    not a whole number fails closed."""
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        raise ImproperlyConfigured(f"{name} must be an integer.") from None


def env_model_routes(name: str) -> dict[str, list]:
    """`LAI_AI_MODEL_ROUTES` as JSON: `{"route": ["provider:model-id", ...]}` (an entry may also
    be `{"provider": ..., "model_id": ...}`). Unset or blank is `{}`; a value of any other shape
    fails closed. Which providers and models a route may name is checked per turn
    (`apps/ai/providers/routing.py`), exactly as for a value set in Python."""
    raw = os.environ.get(name, "").strip()
    if not raw:
        return {}
    try:
        routes = json.loads(raw)
    except ValueError:
        raise ImproperlyConfigured(f"{name} must be a JSON object.") from None

    def entry_ok(entry) -> bool:
        if isinstance(entry, str):
            return bool(entry.strip())
        return (
            isinstance(entry, dict)
            and set(entry) <= {"provider", "model_id"}
            and all(isinstance(value, str) for value in entry.values())
        )

    if not isinstance(routes, dict) or not all(
        isinstance(route, str)
        and route.strip()
        and isinstance(entries, list)
        and all(entry_ok(entry) for entry in entries)
        for route, entries in routes.items()
    ):
        raise ImproperlyConfigured(
            f'{name} must map route names to lists of "provider:model-id" entries.'
        )
    return routes


# --- AI companion and tutor (Phase 7, LAI-0701 to 0704; docs/AI_SERVICE.md) ------------------
# `fake` answers locally with no network; `bedrock` calls Amazon Bedrock Converse with the
# Guardrail; `disabled` serves authored fallback content only. Credentials are never settings:
# boto3 uses its default chain (the EC2 instance role in AWS). production.py fails closed.
LAI_AI_PROVIDER = os.environ.get("LAI_AI_PROVIDER", "fake").strip()
LAI_AI_BEDROCK_REGION = os.environ.get("LAI_AI_BEDROCK_REGION", "").strip()
# The US geographic cross-Region inference profile (source us-west-1 routes to us-east-1,
# us-east-2, us-west-1 and us-west-2). Haiku 4.5 has no in-Region on-demand model id.
LAI_AI_MODEL_ID = os.environ.get(
    "LAI_AI_MODEL_ID", "us.anthropic.claude-haiku-4-5-20251001-v1:0"
).strip()
LAI_AI_GUARDRAIL_ID = os.environ.get("LAI_AI_GUARDRAIL_ID", "").strip()
LAI_AI_GUARDRAIL_VERSION = os.environ.get("LAI_AI_GUARDRAIL_VERSION", "").strip()
LAI_AI_STRUCTURED_OUTPUT = env_bool("LAI_AI_STRUCTURED_OUTPUT", True)
# Same limits as the retired Amplify routes (temperature 0.4, 300 output tokens).
LAI_AI_MAX_OUTPUT_TOKENS = int(os.environ.get("LAI_AI_MAX_OUTPUT_TOKENS", "300"))
LAI_AI_TEMPERATURE = float(os.environ.get("LAI_AI_TEMPERATURE", "0.4"))
LAI_AI_TIMEOUT_SECONDS = float(os.environ.get("LAI_AI_TIMEOUT_SECONDS", "10"))
# Optional longer read timeout for only the first request per structured-output schema in a
# process (Bedrock compiles the grammar then). Unset leaves the normal timeout everywhere. Set it
# only from live evidence (`ai_live_check --warm-up` reports first-call latency), never blindly.
_first_call = os.environ.get("LAI_AI_FIRST_CALL_TIMEOUT_SECONDS", "").strip()
LAI_AI_FIRST_CALL_TIMEOUT_SECONDS = float(_first_call) if _first_call else None
# Shared limits on model calls (LAI-0708, apps/ai/services/usage.py): PostgreSQL counters, so
# they hold across workers and instances. A denied turn gets authored content, never a model call.
LAI_AI_CHILD_TURNS_PER_MINUTE = int(os.environ.get("LAI_AI_CHILD_TURNS_PER_MINUTE", "12"))
LAI_AI_CHILD_TURNS_PER_DAY = int(os.environ.get("LAI_AI_CHILD_TURNS_PER_DAY", "300"))
LAI_AI_FAMILY_TURNS_PER_DAY = int(os.environ.get("LAI_AI_FAMILY_TURNS_PER_DAY", "750"))
LAI_AI_SESSION_TURNS_PER_DAY = int(os.environ.get("LAI_AI_SESSION_TURNS_PER_DAY", "150"))
LAI_AI_CHILD_CONCURRENT_TURNS = int(os.environ.get("LAI_AI_CHILD_CONCURRENT_TURNS", "2"))
# The application's own daily cost ceiling across every family (pilot scale).
LAI_AI_GLOBAL_TURNS_PER_DAY = int(os.environ.get("LAI_AI_GLOBAL_TURNS_PER_DAY", "20000"))
# Attempts per model call (botocore standard retry mode); 1 means no retry.
LAI_AI_MAX_ATTEMPTS = int(os.environ.get("LAI_AI_MAX_ATTEMPTS", "2"))
# Largest accepted request body for an AI turn, in bytes.
LAI_AI_MAX_REQUEST_BYTES = int(os.environ.get("LAI_AI_MAX_REQUEST_BYTES", "8192"))
# Cost estimates (apps/ai/services/costs.py): unset means no estimate, never a guessed price.
_price_in = os.environ.get("LAI_AI_PRICE_INPUT_PER_MTOK_USD", "").strip()
_price_out = os.environ.get("LAI_AI_PRICE_OUTPUT_PER_MTOK_USD", "").strip()
LAI_AI_PRICE_INPUT_PER_MTOK_USD = float(_price_in) if _price_in else None
LAI_AI_PRICE_OUTPUT_PER_MTOK_USD = float(_price_out) if _price_out else None
LAI_AI_PRICE_TABLE_VERSION = os.environ.get("LAI_AI_PRICE_TABLE_VERSION", "").strip()
# CLIENT_AUTHORED context (the browser's authored copy) is a migration path (LAI-0709). It can
# be switched off once every caller has a server-owned context; the classic adventure runner
# (co-op, formerly on Amplify sessions) and story scenes (no Django story catalog yet) still
# need it. Turning it off is an owner decision, not part of the Amplify removal (AMP-05).
LAI_AI_ALLOW_CLIENT_AUTHORED = env_bool("LAI_AI_ALLOW_CLIENT_AUTHORED", True)
# Per-route model routing and provider fallback (LAI-AI-16, docs/AI_PROVIDERS.md). All empty by
# default: every route then uses LAI_AI_PROVIDER with LAI_AI_MODEL_ID, the providers a route may
# name are [LAI_AI_PROVIDER] and the approved models are [LAI_AI_MODEL_ID]. Any other value is an
# owner decision.
LAI_AI_MODEL_ROUTES = env_model_routes("LAI_AI_MODEL_ROUTES")
LAI_AI_ENABLED_PROVIDERS = env_list("LAI_AI_ENABLED_PROVIDERS")
LAI_AI_APPROVED_MODEL_IDS = env_list("LAI_AI_APPROVED_MODEL_IDS")
# AI Adventure Engine (LAI-AI-02, apps/ai/adventure/flags.py): off, no realm allowlisted, and no
# model choice by default. Each realm is turned on deliberately (comma-separated realm ids).
LAI_AI_ADVENTURE_ENGINE_ENABLED = env_bool("LAI_AI_ADVENTURE_ENGINE_ENABLED", False)
LAI_AI_ADVENTURE_ENGINE_REALMS = env_list("LAI_AI_ADVENTURE_ENGINE_REALMS")
LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = env_bool("LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE", False)
# The v2 pacing rule (LAI-AI-27, apps/ai/adventure/pacing.py). OD-11: off until it is validated
# and separately approved by the owner.
LAI_AI_ADVENTURE_PACING_ENABLED = env_bool("LAI_AI_ADVENTURE_PACING_ENABLED", False)
# Director route variants in contract v3 (LAI-AI-06 slice D4, apps/game_sessions/route_variants.py).
# OD-30: added now, behind this flag, off by default.
LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED = env_bool("LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED", False)
# Cost controls (LAI-AI-17, docs/AI_COST_CONTROLS.md, apps/ai/cost_settings.py, which holds the
# same defaults and bounds and checks them again on every turn). Daily model-token budgets per
# session and per child; the response cache stays OFF unless the owner turns it on; the circuit
# breaker opens after LAI_AI_BREAKER_FAILURES provider failures (0 turns it off).
LAI_AI_SESSION_TOKENS_PER_DAY = env_int("LAI_AI_SESSION_TOKENS_PER_DAY", 120_000)
LAI_AI_CHILD_TOKENS_PER_DAY = env_int("LAI_AI_CHILD_TOKENS_PER_DAY", 400_000)
LAI_AI_RESPONSE_CACHE_ENABLED = env_bool("LAI_AI_RESPONSE_CACHE_ENABLED", False)
LAI_AI_RESPONSE_CACHE_TTL_SECONDS = env_int("LAI_AI_RESPONSE_CACHE_TTL_SECONDS", 3600)
LAI_AI_RESPONSE_CACHE_MAX_ENTRIES = env_int("LAI_AI_RESPONSE_CACHE_MAX_ENTRIES", 2000)
LAI_AI_BREAKER_FAILURES = env_int("LAI_AI_BREAKER_FAILURES", 5)
LAI_AI_BREAKER_WINDOW_SECONDS = env_int("LAI_AI_BREAKER_WINDOW_SECONDS", 30)
LAI_AI_BREAKER_OPEN_SECONDS = env_int("LAI_AI_BREAKER_OPEN_SECONDS", 30)
# Total time budget per AI turn, in whole seconds (LAI-09, apps/ai/providers/deadline.py, which
# holds the same default and bounds and checks them again on every turn). It bounds the SDK
# timeouts times attempts and the fallback; it is not a hard wall-clock cancel.
LAI_AI_TURN_BUDGET_SECONDS = env_int("LAI_AI_TURN_BUDGET_SECONDS", 40)

# Content authoring (ADR-047-Q1, LAI-0818). Off: one administrator with the publish permission
# may publish what they drafted. On: a version must be submitted and approved by a different
# administrator. The owner decides; the code never turns it on.
LAI_CONTENT_INDEPENDENT_APPROVAL = env_bool("LAI_CONTENT_INDEPENDENT_APPROVAL", False)

# Adventure attempts (LAI-ADV-LIFECYCLE-01a, ADR-085). On: the three legacy start routes stop
# opening a new attempt for a COMPLETED adventure and answer 409 `lifecycle_choice_required`, so
# only the entry gate's Play Again replays. Off until the client entry gate (LAI-12) has merged,
# because about twelve client callers still pre-start through those routes.
LAI_LIFECYCLE_START_BACKSTOP = env_bool("LAI_LIFECYCLE_START_BACKSTOP", False)

# --- Next-generation engines (NGE-00, contract nge.v0 section 6) -------------------------------
# Each engine owner adds only its own line here. All are off by default; with every one off,
# every existing route answers as before, and the production release needs none of them.
# WSE (LAI-10, ADR-087): the wse.v0 read port answers from the engine (attempt checkpoints reach
# spawn, region sessions save a place checkpoint and can start over). Off: the existing
# lifecycle, checkpoint and world-change paths run unchanged, and the port answers FALLBACK.
LAI_WSE_ENABLED = env_bool("LAI_WSE_ENABLED", False)

# NPC narration may be limited to dialogue nodes the child is eligible for, judged from Django
# records (relationship, memory flags, world changes, quests). Off until Django holds NPC state
# for children (LAI-0605); NPC state written before the Amplify exit was never imported, so
# enforcing now could refuse narration a child has legitimately unlocked. The check is built and
# tested either way.
LAI_AI_NPC_ENFORCE_ELIGIBILITY = env_bool("LAI_AI_NPC_ENFORCE_ELIGIBILITY", False)
# No approved retention period yet (LAI-0707, LAI-0308 gate G9): unset means `ai_retention`
# refuses to delete unless an operator passes --older-than-days explicitly.
_retention = os.environ.get("LAI_AI_AUDIT_RETENTION_DAYS", "").strip()
LAI_AI_AUDIT_RETENTION_DAYS = int(_retention) if _retention else None
if LAI_AI_PROVIDER not in {"fake", "bedrock", "disabled"}:
    raise ImproperlyConfigured("LAI_AI_PROVIDER must be fake, bedrock or disabled.")
if not 50 <= LAI_AI_MAX_OUTPUT_TOKENS <= 1000:
    raise ImproperlyConfigured("LAI_AI_MAX_OUTPUT_TOKENS must be between 50 and 1000.")
if not 0.0 <= LAI_AI_TEMPERATURE <= 1.0:
    raise ImproperlyConfigured("LAI_AI_TEMPERATURE must be between 0 and 1.")
if not 1 <= LAI_AI_TIMEOUT_SECONDS <= 60:
    raise ImproperlyConfigured("LAI_AI_TIMEOUT_SECONDS must be between 1 and 60.")
if LAI_AI_FIRST_CALL_TIMEOUT_SECONDS is not None and not (
    LAI_AI_TIMEOUT_SECONDS <= LAI_AI_FIRST_CALL_TIMEOUT_SECONDS <= 60
):
    raise ImproperlyConfigured(
        "LAI_AI_FIRST_CALL_TIMEOUT_SECONDS must be between LAI_AI_TIMEOUT_SECONDS and 60."
    )
for _name, _low, _high in (
    ("LAI_AI_CHILD_TURNS_PER_MINUTE", 1, 120),
    ("LAI_AI_CHILD_TURNS_PER_DAY", 1, 5000),
    ("LAI_AI_FAMILY_TURNS_PER_DAY", 1, 20000),
    ("LAI_AI_SESSION_TURNS_PER_DAY", 1, 5000),
    ("LAI_AI_CHILD_CONCURRENT_TURNS", 1, 10),
    ("LAI_AI_GLOBAL_TURNS_PER_DAY", 1, 1000000),
    ("LAI_AI_MAX_ATTEMPTS", 1, 3),
    ("LAI_AI_MAX_REQUEST_BYTES", 1024, 65536),
    # Same bounds as apps/ai/cost_settings.BOUNDS (a test keeps the two in step).
    ("LAI_AI_SESSION_TOKENS_PER_DAY", 1_000, 5_000_000),
    ("LAI_AI_CHILD_TOKENS_PER_DAY", 1_000, 20_000_000),
    ("LAI_AI_RESPONSE_CACHE_TTL_SECONDS", 1, 86_400),
    ("LAI_AI_RESPONSE_CACHE_MAX_ENTRIES", 1, 100_000),
    ("LAI_AI_BREAKER_FAILURES", 0, 1_000),
    ("LAI_AI_BREAKER_WINDOW_SECONDS", 1, 3_600),
    ("LAI_AI_BREAKER_OPEN_SECONDS", 1, 3_600),
    # Same bounds as apps/ai/providers/deadline.BOUNDS (a test keeps the two in step).
    ("LAI_AI_TURN_BUDGET_SECONDS", 5, 120),
):
    if not _low <= globals()[_name] <= _high:
        raise ImproperlyConfigured(f"{_name} must be between {_low} and {_high}.")
for _price in (LAI_AI_PRICE_INPUT_PER_MTOK_USD, LAI_AI_PRICE_OUTPUT_PER_MTOK_USD):
    if _price is not None and not 0 <= _price <= 1000:
        raise ImproperlyConfigured("LAI_AI_PRICE_*_PER_MTOK_USD must be between 0 and 1000.")


# DATABASE_URL query options passed to libpq: TLS to RDS (`?sslmode=verify-full&sslrootcert=...`,
# docs/platform/DJANGO_EC2_DEPLOYMENT.md). Anything else in the query string is refused.
DATABASE_URL_OPTIONS = {"sslmode", "sslrootcert", "connect_timeout"}
DATABASE_SSL_MODES = {"disable", "allow", "prefer", "require", "verify-ca", "verify-full"}


def database_from_url(url: str) -> dict:
    """Build a Django PostgreSQL config from a DATABASE_URL (stdlib only, no extra dependency)."""
    parts = urlsplit(url)
    if parts.scheme not in {"postgres", "postgresql"} or not parts.path.strip("/"):
        raise ImproperlyConfigured("DATABASE_URL must be postgresql://user:password@host:port/name")
    options = dict(parse_qsl(parts.query, keep_blank_values=True))
    unknown = set(options) - DATABASE_URL_OPTIONS
    if unknown:
        raise ImproperlyConfigured(f"DATABASE_URL has unsupported options: {sorted(unknown)}")
    if "sslmode" in options and options["sslmode"] not in DATABASE_SSL_MODES:
        raise ImproperlyConfigured("DATABASE_URL sslmode is not a libpq sslmode.")
    config = {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parts.path.lstrip("/")),
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "HOST": parts.hostname or "",
        "PORT": str(parts.port or 5432),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
    if options:
        config["OPTIONS"] = options
    return config


def compose_database() -> dict:
    """The docker-compose PostgreSQL on loopback, from compose's own POSTGRES_* variables."""
    user = os.environ.get("POSTGRES_USER", "lai")
    password = os.environ.get("POSTGRES_PASSWORD", "local-dev-only-password")
    name = os.environ.get("POSTGRES_DB", "lai")
    port = os.environ.get("POSTGRES_PORT", "5432")
    return database_from_url(f"postgresql://{user}:{password}@127.0.0.1:{port}/{name}")


# Cognito (ADR-024). No defaults: if any is empty, every bearer token is rejected (fail closed).
# Production settings require all three. The client ids are an allow-list; the web app client
# (created with the pool by the retired Amplify backend, kept) is the only one in use and no new
# app client is created.
COGNITO_REGION = os.environ.get("COGNITO_REGION", "").strip()
COGNITO_USER_POOL_ID = os.environ.get("COGNITO_USER_POOL_ID", "").strip()
COGNITO_ALLOWED_CLIENT_IDS = env_list("COGNITO_ALLOWED_CLIENT_IDS")

# Recent sign-in verification for sensitive actions (LAI-0209, ADR-043): how old the token's
# Cognito `auth_time` may be. 60 to 900 seconds; the default is 5 minutes.
LAI_RECENT_AUTH_MAX_AGE_SECONDS = int(os.environ.get("LAI_RECENT_AUTH_MAX_AGE_SECONDS", "300"))
if not 60 <= LAI_RECENT_AUTH_MAX_AGE_SECONDS <= 900:
    raise ImproperlyConfigured("LAI_RECENT_AUTH_MAX_AGE_SECONDS must be between 60 and 900.")


# --- Game-only WebView launches (LAI-ANDROID-API-001, ADR-036) ----------------------------------
# docs/android/ANDROID_GAME_LAUNCH.md. The game runtime is served from the same origin as the API
# (CloudFront path routing), so the cookie is host-only, scoped to `/api/v1/`, HttpOnly and
# SameSite=Strict. It authenticates only the game runtime routes
# (apps/game_sessions/runtime_auth.py).
LAI_GAME_ENTRY_URL = os.environ.get("LAI_GAME_ENTRY_URL", "/game/").strip()
LAI_GAME_ALLOWED_ORIGINS = env_list("LAI_GAME_ALLOWED_ORIGINS")
LAI_GAME_TICKET_TTL_SECONDS = int(os.environ.get("LAI_GAME_TICKET_TTL_SECONDS", "60"))
LAI_GAME_SESSION_TTL_SECONDS = int(os.environ.get("LAI_GAME_SESSION_TTL_SECONDS", "3600"))
LAI_GAME_COOKIE_NAME = "lai_game_session"
LAI_GAME_COOKIE_PATH = "/api/v1/"
LAI_GAME_COOKIE_SECURE = env_bool("LAI_GAME_COOKIE_SECURE", True)
if not 10 <= LAI_GAME_TICKET_TTL_SECONDS <= 300:
    raise ImproperlyConfigured("LAI_GAME_TICKET_TTL_SECONDS must be between 10 and 300.")
if not 300 <= LAI_GAME_SESSION_TTL_SECONDS <= 4 * 3600:
    raise ImproperlyConfigured("LAI_GAME_SESSION_TTL_SECONDS must be between 300 and 14400.")
if not (LAI_GAME_ENTRY_URL.startswith("/") or LAI_GAME_ENTRY_URL.startswith("https://")):
    raise ImproperlyConfigured("LAI_GAME_ENTRY_URL must be a path or an https URL.")
if any(not origin.startswith("https://") for origin in LAI_GAME_ALLOWED_ORIGINS):
    raise ImproperlyConfigured("LAI_GAME_ALLOWED_ORIGINS must list https origins only.")


# --- Independent child sign-in (LAI-AUTH-02 to 07, ADR-075) ------------------------------------
# docs/platform/FAMILY_CHILD_AUTHENTICATION.md. Read by `apps.users.child_auth` and
# `apps.users.child_session`. Session expiry is a security control, never a play-time limit
# (ADR-053): a remembered device reopens an expired child session without interrupting play.
def _bounded_seconds(name: str, default: int, low: int, high: int) -> int:
    value = int(os.environ.get(name, str(default)))
    if not low <= value <= high:
        raise ImproperlyConfigured(f"{name} must be between {low} and {high}.")
    return value


LAI_CHILD_SESSION_IDLE_SECONDS = _bounded_seconds(
    "LAI_CHILD_SESSION_IDLE_SECONDS", 2 * 3600, 900, 4 * 3600
)
LAI_CHILD_SESSION_MAX_SECONDS = _bounded_seconds(
    "LAI_CHILD_SESSION_MAX_SECONDS", 12 * 3600, 3600, 86400
)
# "Remember me": how long a remembered device may reopen a child's session without a password.
LAI_CHILD_DEVICE_REMEMBER_SECONDS = _bounded_seconds(
    "LAI_CHILD_DEVICE_REMEMBER_SECONDS", 30 * 86400, 86400, 90 * 86400
)
# A child-pool token is exchanged for a session only right after the child signed in.
LAI_CHILD_SIGN_IN_MAX_AGE_SECONDS = _bounded_seconds(
    "LAI_CHILD_SIGN_IN_MAX_AGE_SECONDS", 300, 60, 900
)
if LAI_CHILD_SESSION_IDLE_SECONDS > LAI_CHILD_SESSION_MAX_SECONDS:
    raise ImproperlyConfigured(
        "LAI_CHILD_SESSION_IDLE_SECONDS must not exceed LAI_CHILD_SESSION_MAX_SECONDS."
    )
LAI_CHILD_SESSION_COOKIE_NAME = "lai_child_session"
LAI_CHILD_SESSION_COOKIE_PATH = "/api/v1/"
LAI_CHILD_DEVICE_COOKIE_NAME = "lai_child_device"
LAI_CHILD_DEVICE_COOKIE_PATH = "/api/v1/child-auth/"
LAI_CHILD_COOKIE_SECURE = env_bool("LAI_CHILD_COOKIE_SECURE", True)
# The site's own origin when the API sees another host (CloudFront forwards the API host, so
# `Origin: https://<site>` differs from `Host`). Exact https origins only; the request's own
# scheme and host are always accepted.
LAI_CHILD_ALLOWED_ORIGINS = env_list("LAI_CHILD_ALLOWED_ORIGINS")
if any(not origin.startswith("https://") for origin in LAI_CHILD_ALLOWED_ORIGINS):
    raise ImproperlyConfigured("LAI_CHILD_ALLOWED_ORIGINS must list https origins only.")
# The child Cognito pool (ADR-075): separate from the parent pool, username-only, no public
# sign-up. Same region as the parent pool. Children sign in through Django only (OD-10): the
# one app client allows `ADMIN_USER_PASSWORD_AUTH` and nothing a browser can use. No defaults:
# with the pool or client empty, child sign-in is refused (fail closed).
COGNITO_CHILD_USER_POOL_ID = os.environ.get("COGNITO_CHILD_USER_POOL_ID", "").strip()
COGNITO_CHILD_CLIENT_ID = os.environ.get("COGNITO_CHILD_CLIENT_ID", "").strip()
# Shared sign-in limits (OD-10, `apps.users.rate_limits`, in PostgreSQL so every process
# agrees). Failures per login name lock that name for the rest of the window (a parent's new
# password lifts it); attempts per client address limit guessing across many names.
LAI_CHILD_SIGN_IN_MAX_FAILURES = int(os.environ.get("LAI_CHILD_SIGN_IN_MAX_FAILURES", "10"))
LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS = _bounded_seconds(
    "LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS", 900, 60, 86400
)
LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS = int(os.environ.get("LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS", "50"))
LAI_CHILD_SIGN_IN_ADDRESS_WINDOW_SECONDS = _bounded_seconds(
    "LAI_CHILD_SIGN_IN_ADDRESS_WINDOW_SECONDS", 900, 60, 86400
)
if not 3 <= LAI_CHILD_SIGN_IN_MAX_FAILURES <= 50:
    raise ImproperlyConfigured("LAI_CHILD_SIGN_IN_MAX_FAILURES must be between 3 and 50.")
if not 10 <= LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS <= 1000:
    raise ImproperlyConfigured("LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS must be between 10 and 1000.")
# "That username is already taken" answers one parent may get per day: names are unique across
# every family, so the answer says a name exists somewhere; the cap stops it being a directory.
LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY = int(
    os.environ.get("LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY", "20")
)
if not 5 <= LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY <= 100:
    raise ImproperlyConfigured("LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY must be between 5 and 100.")
# Who creates and manages child-pool users: `cognito` (the admin API, production), `fake`
# (in memory, local development and tests), or `disabled` (every provisioning call refused).
LAI_CHILD_IDENTITY_PROVIDER = os.environ.get("LAI_CHILD_IDENTITY_PROVIDER", "disabled").strip()
if LAI_CHILD_IDENTITY_PROVIDER not in {"cognito", "fake", "disabled"}:
    raise ImproperlyConfigured("LAI_CHILD_IDENTITY_PROVIDER must be cognito, fake or disabled.")
# The approved consent text for independent child sign-in (gate G9, LAI-0308). Empty means no
# text is approved: no parent can consent, so no child can sign in (fails closed).
LAI_CHILD_SIGN_IN_CONSENT_VERSION = os.environ.get("LAI_CHILD_SIGN_IN_CONSENT_VERSION", "").strip()
# Consent text versions the owner and legal review have approved (OD-2). Production refuses any
# other `LAI_CHILD_SIGN_IN_CONSENT_VERSION`, so real child sign-in cannot be switched on by
# configuration alone: adding a version here is a reviewed code change. Empty until approved.
LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS: tuple[str, ...] = ("2026-12-20",)
# Where the Privacy Policy the consent text refers to is published. The app has no policy page of
# its own; production refuses to start with a child sign-in consent version but no https address.
LAI_PRIVACY_POLICY_URL = os.environ.get("LAI_PRIVACY_POLICY_URL", "").strip()


# --- AI Question Studio (Phase 28, ADR-046, docs/AI_QUESTION_STUDIO.md) -----------------------
# Staff authoring reuses the ADR-044 model client and Guardrail. `LAI_STUDIO_RUN_MODE`: `thread`
# runs a queued batch on a background thread, `manual` leaves it for `manage.py studio_run_batch`,
# `inline` runs it in the request (tests only).
# `jobs` hands each chunk to the background workers (`LAI_JOBS_BACKEND`, apps.jobs).
LAI_STUDIO_RUN_MODE = os.environ.get("LAI_STUDIO_RUN_MODE", "thread").strip()
# Questions per model call. A batch is split into chunks so each call is bounded and a failed
# chunk costs only itself (partial success).
LAI_STUDIO_CHUNK_SIZE = int(os.environ.get("LAI_STUDIO_CHUNK_SIZE", "5"))
LAI_STUDIO_MAX_ATTEMPTS = int(os.environ.get("LAI_STUDIO_MAX_ATTEMPTS", "2"))
LAI_STUDIO_MAX_OUTPUT_TOKENS = int(os.environ.get("LAI_STUDIO_MAX_OUTPUT_TOKENS", "2500"))
LAI_STUDIO_TEMPERATURE = float(os.environ.get("LAI_STUDIO_TEMPERATURE", "0.7"))
# Authoring calls are longer than a companion turn, so they get their own timeout.
LAI_STUDIO_TIMEOUT_SECONDS = float(os.environ.get("LAI_STUDIO_TIMEOUT_SECONDS", "60"))
# Models staff may generate with. Empty approves only LAI_AI_MODEL_ID. A request for any other
# model is refused, never silently substituted.
LAI_STUDIO_APPROVED_MODEL_IDS = env_list("LAI_STUDIO_APPROVED_MODEL_IDS")

# --- Scoring and progression (GE-100, docs/scoring/SCORING_CONTRACTS.md section 8) -------------
# Off by default: the XP/coins/levels economy is proposed, not owner-approved (ADR-011 part A
# still stands until the draft ADR is accepted). When on, an active policy still awards nothing
# without the owner's economy approval unless ALLOW_UNAPPROVED is set, which only local
# development and tests may do (production settings refuse it).
LAI_SCORING_ENABLED = env_bool("LAI_SCORING_ENABLED", False)
LAI_SCORING_ALLOW_UNAPPROVED = env_bool("LAI_SCORING_ALLOW_UNAPPROVED", False)
LAI_SCORING_EXCLUDED_SCOPE_PREFIXES = env_list("LAI_SCORING_EXCLUDED_SCOPE_PREFIXES")

# --- My Living Island (MLI-02, docs/design/my-living-island/CONTRACTS.md) ------------------------
# On by default (owner decision 2026-12-31: the product has not launched). Set the environment
# variable LAI_MY_ISLAND_ENABLED=false to turn it off: every island route then answers 404 after
# authentication and the seed is a no-op. No settings module may hard-code it (tripwire in
# apps/core/tests/test_ds9_production_independence.py).
LAI_MY_ISLAND_ENABLED = env_bool("LAI_MY_ISLAND_ENABLED", True)

# --- Character and Avatar Engine (CAE, ADR-097, docs/cae/CAE-CONTRACTS.md) --------------------
# Off by default: off means today's behaviour exactly (whole-GLB variants, six player identities).
LAI_CAE_ENABLED = env_bool("LAI_CAE_ENABLED", False)
# ADR-098: off everywhere except the local settings module. Never set it in a deployed environment.
LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS = False
LAI_STUDIO_MODEL_ID = os.environ.get("LAI_STUDIO_MODEL_ID", "").strip()
if LAI_STUDIO_RUN_MODE not in {"thread", "manual", "inline", "jobs"}:
    raise ImproperlyConfigured("LAI_STUDIO_RUN_MODE must be thread, manual, inline or jobs.")


# --- Background jobs (apps.jobs; Lambda + SQS in the native dev environment) ------------------
# `inline` runs a job in-process through the same task code the Lambda worker runs (local
# development and tests), `sqs` sends it to the work queue for its kind and applies results from
# `manage.py jobs_consume_results`, `disabled` refuses to submit. Production must choose `sqs` or
# `disabled` explicitly (production.py).
LAI_JOBS_BACKEND = os.environ.get("LAI_JOBS_BACKEND", "inline").strip()
LAI_JOBS_AI_QUEUE_URL = os.environ.get("LAI_JOBS_AI_QUEUE_URL", "").strip()
LAI_JOBS_MEDIA_QUEUE_URL = os.environ.get("LAI_JOBS_MEDIA_QUEUE_URL", "").strip()
# Native workload queues (ADR-066): optional, empty unless the matching feature control is on.
LAI_JOBS_AUDIO_QUEUE_URL = os.environ.get("LAI_JOBS_AUDIO_QUEUE_URL", "").strip()
LAI_JOBS_IMAGE_QUEUE_URL = os.environ.get("LAI_JOBS_IMAGE_QUEUE_URL", "").strip()
LAI_JOBS_OPTIMIZE_QUEUE_URL = os.environ.get("LAI_JOBS_OPTIMIZE_QUEUE_URL", "").strip()
LAI_JOBS_RESULTS_QUEUE_URL = os.environ.get("LAI_JOBS_RESULTS_QUEUE_URL", "").strip()
LAI_JOBS_RESULTS_BUCKET = os.environ.get("LAI_JOBS_RESULTS_BUCKET", "").strip()
# Pending or running jobs older than this are failed by `jobs_sweep` (error code `timeout`).
LAI_JOBS_STALE_MINUTES = int(os.environ.get("LAI_JOBS_STALE_MINUTES", "60"))
# Completed jobs older than this are deleted by `jobs_sweep`. Failed jobs are kept for review.
LAI_JOBS_RETENTION_DAYS = int(os.environ.get("LAI_JOBS_RETENTION_DAYS", "30"))
# Completed `asset.validate_model` jobs (the publication gate's evidence) are kept this long
# instead (owner decision 2026-11-17). An unpublished GLB whose passing job was pruned must be
# validated again before it can be published; published versions are never affected.
LAI_ASSET_VALIDATION_JOB_RETENTION_DAYS = int(
    os.environ.get("LAI_ASSET_VALIDATION_JOB_RETENTION_DAYS", "90")
)
# Validation jobs allowed per logical validation (one version, file and processor version):
# bounds staff resubmissions after failures (owner decision 2026-11-17).
LAI_ASSET_VALIDATION_MAX_ATTEMPTS = int(os.environ.get("LAI_ASSET_VALIDATION_MAX_ATTEMPTS", "5"))
if LAI_JOBS_BACKEND not in {"inline", "sqs", "disabled"}:
    raise ImproperlyConfigured("LAI_JOBS_BACKEND must be inline, sqs or disabled.")
if LAI_JOBS_BACKEND == "sqs":
    for _name in (
        "LAI_JOBS_AI_QUEUE_URL",
        "LAI_JOBS_MEDIA_QUEUE_URL",
        "LAI_JOBS_RESULTS_QUEUE_URL",
        "LAI_JOBS_RESULTS_BUCKET",
    ):
        if not globals()[_name]:
            raise ImproperlyConfigured(f"LAI_JOBS_BACKEND=sqs needs {_name}.")
    _queue_url = re.compile(r"https://sqs\.[a-z0-9-]+\.amazonaws\.com/\d{12}/[\w-]{1,80}")
    for _name in ("LAI_JOBS_AI_QUEUE_URL", "LAI_JOBS_MEDIA_QUEUE_URL"):
        if not _queue_url.fullmatch(globals()[_name]):
            raise ImproperlyConfigured(f"{_name} must be an https SQS queue URL.")
    if not _queue_url.fullmatch(LAI_JOBS_RESULTS_QUEUE_URL):
        raise ImproperlyConfigured("LAI_JOBS_RESULTS_QUEUE_URL must be an https SQS queue URL.")
    # The native workload queues may be empty (the workload is then refused), but never malformed.
    for _name in (
        "LAI_JOBS_AUDIO_QUEUE_URL",
        "LAI_JOBS_IMAGE_QUEUE_URL",
        "LAI_JOBS_OPTIMIZE_QUEUE_URL",
    ):
        if globals()[_name] and not _queue_url.fullmatch(globals()[_name]):
            raise ImproperlyConfigured(f"{_name} must be an https SQS queue URL.")
if not 5 <= LAI_JOBS_STALE_MINUTES <= 1440:
    raise ImproperlyConfigured("LAI_JOBS_STALE_MINUTES must be between 5 and 1440.")
if not 1 <= LAI_JOBS_RETENTION_DAYS <= 365:
    raise ImproperlyConfigured("LAI_JOBS_RETENTION_DAYS must be between 1 and 365.")
if not 1 <= LAI_ASSET_VALIDATION_JOB_RETENTION_DAYS <= 730:
    raise ImproperlyConfigured("LAI_ASSET_VALIDATION_JOB_RETENTION_DAYS must be between 1 and 730.")
if not 1 <= LAI_ASSET_VALIDATION_MAX_ATTEMPTS <= 20:
    raise ImproperlyConfigured("LAI_ASSET_VALIDATION_MAX_ATTEMPTS must be between 1 and 20.")
if LAI_STUDIO_RUN_MODE == "jobs" and LAI_JOBS_BACKEND == "disabled":
    raise ImproperlyConfigured("LAI_STUDIO_RUN_MODE=jobs needs LAI_JOBS_BACKEND inline or sqs.")

# Asynchronous model validation (LAI-LAMBDA-006, owner-approved 2026-11-17, ADR-064). `off` (the
# default in every environment): uploads behave exactly as before. `on`: a GLB upload that passes
# the synchronous checks is stored as a DRAFT version and an `asset.validate_model` job (media
# queue) is submitted in the same transaction; its result moves the draft to VALIDATED or
# REJECTED, and publishing a GLB needs a matching passing result. Refused with the jobs backend
# disabled. Never switched on by a deployment.
LAI_ASSET_ASYNC_VALIDATION = os.environ.get("LAI_ASSET_ASYNC_VALIDATION", "off").strip().lower()
if LAI_ASSET_ASYNC_VALIDATION not in {"off", "on"}:
    raise ImproperlyConfigured("LAI_ASSET_ASYNC_VALIDATION must be off or on.")
if LAI_ASSET_ASYNC_VALIDATION == "on" and LAI_JOBS_BACKEND == "disabled":
    raise ImproperlyConfigured(
        "LAI_ASSET_ASYNC_VALIDATION=on needs LAI_JOBS_BACKEND inline or sqs."
    )

# Derived-artifact workload controls (ADR-066, COMPLETION_INTEGRATION.md section 3). Each is `off`
# in every environment until the owner turns it on after the compatibility-gated release. A kind
# is submitted only while its control is `on` and (with the sqs backend) its queue URL is set;
# `apps.jobs.workloads` is the one place that decides. LAI_THUMBNAIL_CAPTURE gates the staff
# browser capture view (no job, no queue).
LAI_AUDIO_TRANSCODING = os.environ.get("LAI_AUDIO_TRANSCODING", "off").strip().lower()
LAI_IMAGE_CONVERSION = os.environ.get("LAI_IMAGE_CONVERSION", "off").strip().lower()
LAI_GLB_MESHOPT = os.environ.get("LAI_GLB_MESHOPT", "off").strip().lower()
LAI_GLB_KTX2 = os.environ.get("LAI_GLB_KTX2", "off").strip().lower()
LAI_THUMBNAIL_CAPTURE = os.environ.get("LAI_THUMBNAIL_CAPTURE", "off").strip().lower()
for _name in (
    "LAI_AUDIO_TRANSCODING",
    "LAI_IMAGE_CONVERSION",
    "LAI_GLB_MESHOPT",
    "LAI_GLB_KTX2",
    "LAI_THUMBNAIL_CAPTURE",
):
    if globals()[_name] not in {"off", "on"}:
        raise ImproperlyConfigured(f"{_name} must be off or on.")
if LAI_JOBS_BACKEND == "disabled" and "on" in (
    LAI_AUDIO_TRANSCODING,
    LAI_IMAGE_CONVERSION,
    LAI_GLB_MESHOPT,
    LAI_GLB_KTX2,
):
    raise ImproperlyConfigured("A workload control set to on needs LAI_JOBS_BACKEND inline or sqs.")

# Optional release manifest (ADR-071, docs/processing/PROCESSING_RELEASE.md section 4): the path of
# the JSON written by `scripts/release/processing_release.py manifest create` for the workers
# deployed with this release. When set, a derived-artifact kind is submitted only if some manifest
# artifact lists it in `supported_kinds` (an unreadable or invalid file refuses every workload),
# and when LAI_RELEASE_SHA is also set the manifest's `git_sha` must equal it. Unset (the default,
# and local development) adds no check.
LAI_PROCESSING_RELEASE_MANIFEST = os.environ.get("LAI_PROCESSING_RELEASE_MANIFEST", "").strip()
LAI_RELEASE_SHA = os.environ.get("LAI_RELEASE_SHA", "").strip()

# Derived artifact retention (ADR-066, owner-approved 2026-11-18): an artifact nobody reviewed
# expires this many days after it was created; a superseded or rejected one this many days after.
# Accepted and promoted artifacts, held artifacts and artifacts of active jobs never expire.
LAI_ARTIFACT_RETENTION_UNREVIEWED_DAYS = int(
    os.environ.get("LAI_ARTIFACT_RETENTION_UNREVIEWED_DAYS", "90")
)
LAI_ARTIFACT_RETENTION_SUPERSEDED_DAYS = int(
    os.environ.get("LAI_ARTIFACT_RETENTION_SUPERSEDED_DAYS", "30")
)
# Objects under processing/artifacts/ with no row are orphans (a failed attempt, a lost result);
# the reconciliation leaves any younger than this many hours alone (an attempt may be committing).
LAI_ARTIFACT_ORPHAN_GRACE_HOURS = int(os.environ.get("LAI_ARTIFACT_ORPHAN_GRACE_HOURS", "48"))
if not 1 <= LAI_ARTIFACT_RETENTION_UNREVIEWED_DAYS <= 730:
    raise ImproperlyConfigured("LAI_ARTIFACT_RETENTION_UNREVIEWED_DAYS must be 1 to 730.")
if not 1 <= LAI_ARTIFACT_RETENTION_SUPERSEDED_DAYS <= 365:
    raise ImproperlyConfigured("LAI_ARTIFACT_RETENTION_SUPERSEDED_DAYS must be 1 to 365.")
if not 1 <= LAI_ARTIFACT_ORPHAN_GRACE_HOURS <= 720:
    raise ImproperlyConfigured("LAI_ARTIFACT_ORPHAN_GRACE_HOURS must be 1 to 720.")
