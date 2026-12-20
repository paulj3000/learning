"""Subject taxonomy: maps catalog ``LearningObjective.domain`` values to display names.

``LearningObjective.domain`` is the authoritative source (catalog model).  This module
normalises domain strings to slugs for consistent storage and provides human-readable labels
for the parent dashboard.

No static lookup table owns the full objective list; the catalog is authoritative.  This
module only provides slug normalisation and display labels for well-known domains.
"""

from __future__ import annotations

import re

_DISPLAY: dict[str, str] = {
    "mathematics": "Mathematics",
    "language-arts": "Language Arts",
    "science": "Science",
    "geography": "Geography",
    "history": "History",
    "logic": "Logic",
    "spatial-reasoning": "Spatial Reasoning",
    "computational-thinking": "Computational Thinking",
    "social-emotional": "Social and Emotional Learning",
    "creative-arts": "Creative Arts",
}

_DEFAULT_DISPLAY = "Learning Activities"


def domain_to_slug(domain: str) -> str:
    """Normalise a ``LearningObjective.domain`` value to a stable slug for storage."""
    return re.sub(r"[^a-z0-9]+", "-", domain.strip().lower()).strip("-") or "other"


def display_name(slug: str) -> str:
    return _DISPLAY.get(slug, slug.replace("-", " ").title() or _DEFAULT_DISPLAY)


def known_subjects() -> list[str]:
    """Ordered list of well-known subject slugs for display."""
    return list(_DISPLAY)
