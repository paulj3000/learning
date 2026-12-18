"""Content Authoring and Publishing Engine (ADR-096, CAPE-00)."""

from django.apps import AppConfig


class CapeConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.cape"
    verbose_name = "Content Authoring and Publishing Engine"

    def ready(self) -> None:
        from . import contracts as _contracts  # noqa: F401

        _contracts._register_builtin_engines()
