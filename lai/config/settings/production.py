"""Production settings. Everything sensitive comes from the environment; nothing is in source.

Importing this module fails with a clear error when a required value is missing, so a
misconfigured deployment cannot start. The EC2 release pipeline that supplies these values is in
docs/platform/DJANGO_EC2_DEPLOYMENT.md (ADR-037); nothing is provisioned until the owner approves.
"""

import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import (
    LAI_AI_ENABLED_PROVIDERS,
    LAI_AI_MODEL_ROUTES,
    MANIFEST_STATIC_STORAGES,
    MIDDLEWARE,
    database_from_url,
    env_bool,
    env_list,
)


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ImproperlyConfigured(f"{name} must be set for production settings.")
    return value


DEBUG = False
LOG_RAW_EXCEPTIONS = False  # never from the environment in production
SECRET_KEY = _required("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured("DJANGO_ALLOWED_HOSTS must list explicit host names (no '*').")

DATABASES = {"default": database_from_url(_required("DATABASE_URL"))}

# Trust the proxy's forwarded protocol only when told a trusted proxy (for example a load
# balancer) is in front. Off by default because no deployment topology is decided yet.
if env_bool("DJANGO_TRUST_PROXY_SSL_HEADER", False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", True)
# Load balancer and container health checks call over plain HTTP inside the network.
SECURE_REDIRECT_EXEMPT = [r"^api/v1/health/$", r"^api/v1/health/ready/$"]
SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
LAI_GAME_COOKIE_SECURE = True  # the game session cookie (ADR-036) is never sent over plain HTTP
LAI_CHILD_COOKIE_SECURE = True  # child session and remembered-device cookies (ADR-075) likewise

# Django Admin (LAI-0404, ADR-034). Every origin that serves the admin login form must be listed,
# as https:// origins, so CSRF accepts its POSTs.
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS")
if any(not origin.startswith("https://") or "*" in origin for origin in CSRF_TRUSTED_ORIGINS):
    raise ImproperlyConfigured("DJANGO_CSRF_TRUSTED_ORIGINS must list explicit https:// origins.")

# Admin static files: collected with hashed names when the image is built, so the manifest in the
# image matches the files uploaded to S3 (scripts/release-admin-static.sh). STATIC_URL stays
# `/static/` when CloudFront routes that path to the bucket on the admin's own host; set
# DJANGO_STATIC_URL only if the files live on another origin. WhiteNoise serves the same files
# from the image when no CloudFront behaviour is in front (local container runs, fallback).
STATIC_URL = os.environ.get("DJANGO_STATIC_URL", "").strip() or STATIC_URL  # noqa: F405
_static_is_url = ":" in STATIC_URL or STATIC_URL.startswith("//")
if _static_is_url and not STATIC_URL.startswith("https://"):
    raise ImproperlyConfigured("DJANGO_STATIC_URL must be https:// or a path.")
if not STATIC_URL.endswith("/"):
    raise ImproperlyConfigured("DJANGO_STATIC_URL must end with '/'.")
MIDDLEWARE = [*MIDDLEWARE]
MIDDLEWARE.insert(
    MIDDLEWARE.index("django.middleware.security.SecurityMiddleware") + 1,
    "whitenoise.middleware.WhiteNoiseMiddleware",
)
STORAGES = MANIFEST_STATIC_STORAGES

# Asset library (LAI-2200): storage must be chosen explicitly; never local disk in production.
LAI_ASSET_STORAGE = _required("LAI_ASSET_STORAGE")
if LAI_ASSET_STORAGE != "s3":
    raise ImproperlyConfigured("LAI_ASSET_STORAGE must be s3 in production.")
LAI_ASSET_BUCKET = _required("LAI_ASSET_BUCKET")
LAI_ASSET_REGION = _required("LAI_ASSET_REGION")

# Child photos (LAI-0904, ADR-042): S3 or explicitly off, never local disk. Unset means off, so
# a release that reaches an environment before the LaiChildPhotos stack still starts; the photo
# endpoints then answer 503. The photo bucket is never the asset bucket.
LAI_CHILD_PHOTO_STORAGE = os.environ.get("LAI_CHILD_PHOTO_STORAGE", "disabled").strip()
if LAI_CHILD_PHOTO_STORAGE not in {"s3", "disabled"}:
    raise ImproperlyConfigured("LAI_CHILD_PHOTO_STORAGE must be s3 or disabled in production.")
if LAI_CHILD_PHOTO_STORAGE == "s3":
    LAI_CHILD_PHOTOS_BUCKET = _required("LAI_CHILD_PHOTOS_BUCKET")
    LAI_CHILD_PHOTOS_REGION = _required("LAI_CHILD_PHOTOS_REGION")
    if LAI_CHILD_PHOTOS_BUCKET == LAI_ASSET_BUCKET:
        raise ImproperlyConfigured("LAI_CHILD_PHOTOS_BUCKET must not be the asset bucket.")

# Generated speech (SM-P8-05) keeps a child's own clips under `speech/child/`: per-family data,
# so its bucket is never the shared asset bucket nor the child photo bucket (D10 isolation).
if LAI_SPEECH_STORAGE == "s3":  # noqa: F405
    if LAI_SPEECH_BUCKET == LAI_ASSET_BUCKET:  # noqa: F405
        raise ImproperlyConfigured("LAI_SPEECH_BUCKET must not be the asset bucket.")
    if LAI_CHILD_PHOTO_STORAGE == "s3" and LAI_SPEECH_BUCKET == LAI_CHILD_PHOTOS_BUCKET:  # noqa: F405
        raise ImproperlyConfigured("LAI_SPEECH_BUCKET must not be the child photo bucket.")

# Cognito (ADR-024): all three are mandatory. Without them every request would be rejected, so
# refuse to start rather than run an API nobody can use. Values come only from the environment.
COGNITO_REGION = _required("COGNITO_REGION")
COGNITO_USER_POOL_ID = _required("COGNITO_USER_POOL_ID")
COGNITO_ALLOWED_CLIENT_IDS = env_list("COGNITO_ALLOWED_CLIENT_IDS")
if not COGNITO_ALLOWED_CLIENT_IDS:
    raise ImproperlyConfigured("COGNITO_ALLOWED_CLIENT_IDS must list the allowed app client ids.")
if not COGNITO_USER_POOL_ID.startswith(COGNITO_REGION + "_"):
    raise ImproperlyConfigured("COGNITO_USER_POOL_ID must belong to COGNITO_REGION.")
# Independent child sign-in (ADR-075): off (`disabled`) until the owner approves the child pool.
# The fake provider is never allowed here, and a configured child pool is never the parent pool.
if LAI_CHILD_IDENTITY_PROVIDER == "fake":
    raise ImproperlyConfigured("LAI_CHILD_IDENTITY_PROVIDER must be cognito or disabled.")
if LAI_CHILD_IDENTITY_PROVIDER == "cognito":
    COGNITO_CHILD_USER_POOL_ID = _required("COGNITO_CHILD_USER_POOL_ID")
    COGNITO_CHILD_CLIENT_ID = _required("COGNITO_CHILD_CLIENT_ID")
    # The per-address sign-in limits key on the client address (DRF `get_ident`). Behind the load
    # balancer with NUM_PROXIES left at its default 0, every request carries the balancer's
    # address, so one shared bucket would pause child sign-in for everyone (LAI-09 review of
    # #506). The deployment must say how many proxies it has, even when the answer is 0.
    if "LAI_NUM_PROXIES" not in os.environ:
        raise ImproperlyConfigured(
            "LAI_NUM_PROXIES must be set (the trusted proxy count) when child sign-in is on."
        )
if COGNITO_CHILD_USER_POOL_ID:
    if COGNITO_CHILD_USER_POOL_ID == COGNITO_USER_POOL_ID:
        raise ImproperlyConfigured("COGNITO_CHILD_USER_POOL_ID must not be the parent pool.")
    if not COGNITO_CHILD_USER_POOL_ID.startswith(COGNITO_REGION + "_"):
        raise ImproperlyConfigured("COGNITO_CHILD_USER_POOL_ID must belong to COGNITO_REGION.")
    if COGNITO_CHILD_CLIENT_ID in set(COGNITO_ALLOWED_CLIENT_IDS):
        raise ImproperlyConfigured("Child and parent app clients must be different.")
# Real child sign-in needs an approved consent text (OD-2, gate G9): a version the owner and
# legal review approved, listed in code. Anything else refuses to start.
if (
    LAI_CHILD_SIGN_IN_CONSENT_VERSION
    and LAI_CHILD_SIGN_IN_CONSENT_VERSION not in LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS
):
    raise ImproperlyConfigured(
        "LAI_CHILD_SIGN_IN_CONSENT_VERSION must be an approved consent text version."
    )
if LAI_CHILD_SIGN_IN_CONSENT_VERSION and not LAI_PRIVACY_POLICY_URL.startswith("https://"):
    raise ImproperlyConfigured(
        "LAI_PRIVACY_POLICY_URL must be the https address of the published Privacy Policy "
        "when LAI_CHILD_SIGN_IN_CONSENT_VERSION is set."
    )
# Child sign-in limits (OD-10): production may be stricter than the designed limits, never looser.
# The e2e stack raises the route rate for itself (tests/e2e/django_server.py); that must never
# reach a deployment.
_SIGN_IN_RATE = REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["child_sign_in"]
try:
    _requests, _period = _SIGN_IN_RATE.split("/")
    _per_second = int(_requests) / {"s": 1, "m": 60, "h": 3600, "d": 86400}[_period.strip()[0]]
except (ValueError, KeyError, IndexError):
    raise ImproperlyConfigured("LAI_CHILD_SIGN_IN_RATE must look like 20/min.") from None
if _per_second > 20 / 60:
    raise ImproperlyConfigured("LAI_CHILD_SIGN_IN_RATE must not be looser than 20/min.")
if LAI_CHILD_SIGN_IN_MAX_FAILURES > 10 or LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS < 900:
    raise ImproperlyConfigured("The per-name child sign-in limit must be at most 10/15min.")
if LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS > 50 or LAI_CHILD_SIGN_IN_ADDRESS_WINDOW_SECONDS < 900:
    raise ImproperlyConfigured("The per-address child sign-in limit must be at most 50/15min.")

# AI (Phase 7, LAI-0704; docs/AI_SERVICE.md): fail closed. Unset means `disabled` (authored
# fallback content only), so a release that reaches an environment before the Guardrail stack
# still starts. The fake model is a development tool and never runs here. Bedrock without a
# region, model or Guardrail refuses to start rather than call the model unguarded.
LAI_AI_PROVIDER = os.environ.get("LAI_AI_PROVIDER", "disabled").strip()
if LAI_AI_PROVIDER not in {"bedrock", "disabled"}:
    raise ImproperlyConfigured("LAI_AI_PROVIDER must be bedrock or disabled in production.")


# Nor as an enabled provider or a route target (a provider fallback included): a fake target
# would answer a child's turn with test replies, and a malformed request would raise
# `MalformedModelRequest` past the pipeline's fallback (LAI-09's #460). Names are compared as the
# router reads them, ignoring case and spaces, so no spelling slips through.
def _is_fake(provider: object) -> bool:
    return str(provider).strip().lower() == "fake"


def _route_provider(entry: object) -> str:
    if isinstance(entry, dict):
        return str(entry.get("provider", ""))
    return str(entry).partition(":")[0]


if any(_is_fake(provider) for provider in LAI_AI_ENABLED_PROVIDERS):
    raise ImproperlyConfigured("LAI_AI_ENABLED_PROVIDERS must not include fake in production.")
_FAKE_ROUTES = sorted(
    route
    for route, entries in LAI_AI_MODEL_ROUTES.items()
    if any(_is_fake(_route_provider(entry)) for entry in entries)
)
if _FAKE_ROUTES:
    raise ImproperlyConfigured(
        "LAI_AI_MODEL_ROUTES must not route to fake in production (routes: "
        + ", ".join(_FAKE_ROUTES)
        + ")."
    )
if LAI_AI_PROVIDER == "bedrock":
    LAI_AI_BEDROCK_REGION = _required("LAI_AI_BEDROCK_REGION")
    LAI_AI_MODEL_ID = _required("LAI_AI_MODEL_ID")
    LAI_AI_GUARDRAIL_ID = _required("LAI_AI_GUARDRAIL_ID")
    LAI_AI_GUARDRAIL_VERSION = _required("LAI_AI_GUARDRAIL_VERSION")
    if LAI_AI_GUARDRAIL_VERSION.upper() == "DRAFT":
        raise ImproperlyConfigured("LAI_AI_GUARDRAIL_VERSION must be a published version.")

# Background jobs (apps.jobs): `sqs` (Lambda workers) or `disabled`, chosen explicitly; unset is
# `disabled`. The in-process `inline` backend is for development and tests and never runs here.
# The queue URLs and results bucket are validated in base.py when the backend is `sqs`.
LAI_JOBS_BACKEND = os.environ.get("LAI_JOBS_BACKEND", "disabled").strip()
if LAI_JOBS_BACKEND not in {"sqs", "disabled"}:
    raise ImproperlyConfigured("LAI_JOBS_BACKEND must be sqs or disabled in production.")
# AI Question Studio (ADR-055, docs/AI_QUESTION_STUDIO.md "Background processing"): a batch never
# runs on a web request or a thread of the web process here, where a restart would strand it.
# `jobs` hands each chunk to the Lambda workers; `manual` leaves queued batches for an operator's
# `manage.py studio_run_batch`. Unset is `manual`. `thread` and `inline` are local/test modes.
LAI_STUDIO_RUN_MODE = os.environ.get("LAI_STUDIO_RUN_MODE", "manual").strip()
if LAI_STUDIO_RUN_MODE not in {"jobs", "manual"}:
    raise ImproperlyConfigured("LAI_STUDIO_RUN_MODE must be jobs or manual in production.")
if LAI_STUDIO_RUN_MODE == "jobs" and LAI_JOBS_BACKEND != "sqs":
    raise ImproperlyConfigured("LAI_STUDIO_RUN_MODE=jobs needs LAI_JOBS_BACKEND=sqs.")
# Re-checked here because production's jobs backend default (`disabled`) differs from base.py's.
if LAI_ASSET_ASYNC_VALIDATION == "on" and LAI_JOBS_BACKEND != "sqs":
    raise ImproperlyConfigured("LAI_ASSET_ASYNC_VALIDATION=on needs LAI_JOBS_BACKEND=sqs.")
# Derived-artifact workloads (ADR-066) likewise run only on the sqs backend, never inline here,
# and each needs its queue URL.
for _control, _queue in (
    ("LAI_AUDIO_TRANSCODING", "LAI_JOBS_AUDIO_QUEUE_URL"),
    ("LAI_IMAGE_CONVERSION", "LAI_JOBS_IMAGE_QUEUE_URL"),
    ("LAI_GLB_MESHOPT", "LAI_JOBS_OPTIMIZE_QUEUE_URL"),
    ("LAI_GLB_KTX2", "LAI_JOBS_OPTIMIZE_QUEUE_URL"),
):
    if globals()[_control] == "on":
        if LAI_JOBS_BACKEND != "sqs":
            raise ImproperlyConfigured(f"{_control}=on needs LAI_JOBS_BACKEND=sqs.")
        if not globals()[_queue]:
            raise ImproperlyConfigured(f"{_control}=on needs {_queue}.")

# Development bootstrap (ADR-055, docs/infrastructure/dev-native-environment.md): the dev
# environment's installer may publish the approved Treasure Rush seed content once. Both values
# arrive only in the environment of that single bootstrap command (bootstrap-native.sh); the
# settings renderer refuses LAI_DEV_BOOTSTRAP_PUBLISH from SSM, so a running server never has it.
# The publish still runs every content validation; only the local-machine guard is waived.
LAI_ENVIRONMENT = os.environ.get("LAI_ENVIRONMENT", "").strip()
LAI_DEV_BOOTSTRAP_PUBLISH = env_bool("LAI_DEV_BOOTSTRAP_PUBLISH", False)
if LAI_DEV_BOOTSTRAP_PUBLISH and LAI_ENVIRONMENT != "dev":
    raise ImproperlyConfigured(
        "LAI_DEV_BOOTSTRAP_PUBLISH is allowed only with LAI_ENVIRONMENT=dev."
    )

# Scoring (GE-100): provisional development values never award in a deployed environment.
if LAI_SCORING_ALLOW_UNAPPROVED:
    raise ImproperlyConfigured("LAI_SCORING_ALLOW_UNAPPROVED is for local development only.")
