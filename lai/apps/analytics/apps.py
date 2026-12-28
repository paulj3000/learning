from django.apps import AppConfig


class AnalyticsConfig(AppConfig):
    name = "apps.analytics"
    label = "analytics"
    verbose_name = "Learning Analytics Engine"

    def ready(self):
        import apps.analytics.signals  # noqa: F401
