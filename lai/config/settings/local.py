"""Local development settings. Never used by deployments (those set production)."""

import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import compose_database, database_from_url, env_bool, env_list

DEBUG = env_bool("DJANGO_DEBUG", True)
# Raw tracebacks show exception messages, which can quote private data. Opt in only with synthetic
# data. Local settings only: production and test force this off.
LOG_RAW_EXCEPTIONS = env_bool("LAI_LOG_RAW_EXCEPTIONS", False)
# ADR-098: the owner's limited-use authorization for four CAE reference files, local checkout only.
# A literal, not an environment variable; base and production keep it False.
LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS = True
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "local-development-only-not-a-secret")  # noqa: S105
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,[::1]")
# runserver is plain HTTP; an emulator WebView would never send a Secure cookie back (ADR-036).
LAI_GAME_COOKIE_SECURE = env_bool("LAI_GAME_COOKIE_SECURE", False)
LAI_CHILD_COOKIE_SECURE = env_bool("LAI_CHILD_COOKIE_SECURE", False)
# Local development provisions child sign-ins in memory (mocked Cognito), never the live pool.
LAI_CHILD_IDENTITY_PROVIDER = os.environ.get("LAI_CHILD_IDENTITY_PROVIDER", "fake").strip()
if LAI_CHILD_IDENTITY_PROVIDER == "cognito":
    raise ImproperlyConfigured("Local settings never use the live child pool.")
# Local QA needs the sign-in setup to be usable: with no consent text version the whole feature
# fails closed and the parent sees no way to set a child up. This names a development-only
# version. It approves nothing: production refuses any version not in
# LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS (gate G9 stays open), and local never reaches the
# live pool.
LAI_CHILD_SIGN_IN_CONSENT_VERSION = (
    os.environ.get("LAI_CHILD_SIGN_IN_CONSENT_VERSION", "").strip() or "local-development"
)

# The app has no Privacy Policy page yet. This placeholder only lets local QA see the link in the
# consent; production requires a real https address (settings/production.py).
LAI_PRIVACY_POLICY_URL = os.environ.get("LAI_PRIVACY_POLICY_URL", "").strip() or "/privacy-policy"

# DATABASE_URL wins; otherwise the docker-compose PostgreSQL on loopback (`make up`).
DATABASES = {
    "default": (
        database_from_url(os.environ["DATABASE_URL"])
        if os.environ.get("DATABASE_URL")
        else compose_database()
    )
}
# `runserver` serves every request on a new thread. With persistent connections (base keeps them
# for 60 s, which suits gunicorn's long-lived sync workers), every finished request thread leaves
# its connection open, so a page that fires many API calls exhausts PostgreSQL's max_connections.
# Locally, close the connection at the end of each request unless the developer opts in.
DATABASES["default"]["CONN_MAX_AGE"] = int(os.environ.get("LAI_DB_CONN_MAX_AGE", "0"))
