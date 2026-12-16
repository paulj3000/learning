"""The adventure entry dialog's authored narration lines (LAI-ADV-LIFECYCLE-01, ADR-085).

Four shared lines in the `narrator` voice, one per narrated dialog state. The ids and texts live in
`adventure_entry_speech.json`, which must equal the client's `copy.ts` (`ENTRY_LINE_IDS`). Staff
wrote them; nothing is AI-generated and nothing is a child's text. The client shows the same words
as the caption, so a voice that is off or fails leaves exactly these words on screen.
"""

import json
from pathlib import Path

from apps.speech.castle_lines import VOICE_PROFILE_ID, CastleLine

CONTEXT = "adventure-entry"

_SOURCE = json.loads((Path(__file__).parent / "adventure_entry_speech.json").read_text("utf-8"))


def adventure_entry_lines() -> tuple[CastleLine, ...]:
    return tuple(CastleLine(line["id"], line["text"]) for line in _SOURCE["lines"])


__all__ = ["CONTEXT", "VOICE_PROFILE_ID", "adventure_entry_lines"]
