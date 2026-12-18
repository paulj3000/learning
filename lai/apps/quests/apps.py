from django.apps import AppConfig


class QuestsConfig(AppConfig):
    name = "apps.quests"
    label = "quests"
    verbose_name = "Quest progress"

    def ready(self) -> None:
        from apps.quests.realm_integration import _register_known_realms

        _register_known_realms()
        import apps.quests.signals  # noqa: F401 — registers QPE audit signal
