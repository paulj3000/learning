from django.apps import AppConfig


class CharactersConfig(AppConfig):
    name = "apps.characters"
    label = "characters"
    verbose_name = "Characters and avatars (CAE)"

    def ready(self):
        # The asset library refuses to retire an asset a published part or appearance serves.
        # Registered here so `apps.assets` never imports this app.
        from .dependencies import register_usage_provider

        register_usage_provider()
