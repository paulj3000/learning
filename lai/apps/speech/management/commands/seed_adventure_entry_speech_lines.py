"""Create the adventure entry dialog's narration lines (LAI-ADV-LIFECYCLE-01, ADR-085).

    python manage.py seed_adventure_entry_speech_lines            # create what is missing
    python manage.py seed_adventure_entry_speech_lines --dry-run  # report only, write nothing

The same rules as `seed_castle_speech_lines`: idempotent, never changes an existing line (a text
that no longer matches is reported as `DIFFERS`), needs the `narrator` voice, and synthesizes
nothing. Running it on a deployed environment is an owner step.
"""

from apps.speech.adventure_entry_lines import CONTEXT, VOICE_PROFILE_ID, adventure_entry_lines

from .seed_castle_speech_lines import Command as CastleSeed


class Command(CastleSeed):
    help = "Create missing adventure entry narration lines. Never changes an existing line."
    context = CONTEXT
    voice_profile_id = VOICE_PROFILE_ID

    def lines(self):
        return adventure_entry_lines()
