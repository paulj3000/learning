from django.apps import AppConfig


class EducationConfig(AppConfig):
    name = "apps.education"
    label = "education"
    verbose_name = "Skill evidence, progress and story artifacts"

    def ready(self):
        from .authoring_kinds import register_kinds

        register_kinds()

        # ALE's consumer of EML's lai.mechanic-outcome records (nge.v0 §5.3). It does nothing
        # while LAI_ALE_ENABLED is off, and nothing is registered when EML is not installed.
        from .outcome_evidence import subscribe

        subscribe()
