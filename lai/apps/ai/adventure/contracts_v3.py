"""Django mirror of the bounded director decision, version 3 (LAI-AI-06 slice D4; owner decision
OD-30, 2026-12-13).

`game/src/contracts/adventureDirectorV3.ts` is the source of truth; both validators test against
`tests/contracts/adventure-director-v3.json`, and an issue path here equals the TypeScript one.

v3 sits beside v1 and v2, which are unchanged. **Nothing serves v3 yet**, and Django builds the
new field only behind `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` (default off). A v3 decision is a
v2 decision plus one optional, presentation-only field:

* `routeVariant`: `{"questId", "objectiveId"}`, a reference to an **optional** objective of the
  child's current quest stage that the server found eligible (`game_sessions.route_variants`),
  or null. A host may offer it; it is never required.

**A route variant never moves the child**: a host must not navigate, teleport or open a
destination because of it, and the child stays free to ignore it. It carries no words, no
destination, no reward, no unlock and no progress; the quest engine alone decides when an
objective is complete. `DISABLED` carries nothing.
"""

from __future__ import annotations

from .contracts import SEMANTIC_ID, Issue
from .contracts_v2 import DECISION_KEYS as V2_KEYS
from .contracts_v2 import validate_decision_v2

VERSION = 3
DECISION_KEYS = (*V2_KEYS, "routeVariant")
ROUTE_VARIANT_KEYS = ("questId", "objectiveId")


def _join(path: str, key: str) -> str:
    return f"{path}.{key}" if path else key


def _strict_keys(value: dict, allowed: tuple[str, ...], path: str, issues: list[Issue]) -> None:
    for key in value:
        if key not in allowed:
            issues.append(Issue(_join(path, str(key)), "is not part of the v3 contract"))
    for key in allowed:
        if key not in value:
            issues.append(Issue(_join(path, key), "is required"))


def validate_decision_v3(raw: object) -> list[Issue]:
    """Every reason `raw` is not a v3 bounded director decision (empty when it is). Never raises."""
    if not isinstance(raw, dict):
        return [Issue("", "must be an object")]
    issues: list[Issue] = []
    _strict_keys(raw, DECISION_KEYS, "", issues)

    if not (type(raw.get("version")) is int and raw.get("version") == VERSION):
        issues.append(Issue("version", f"must be {VERSION}"))
    # The shared fields, by the v2 rules (and through them the v1 rules).
    v2_view = {key: raw[key] for key in V2_KEYS if key != "version" and key in raw}
    v2_view["version"] = 2
    # A missing top-level key is already reported by the v3 key check above.
    for issue in validate_decision_v2(v2_view):
        if not (issue.message == "is required" and issue.path in V2_KEYS and issue.path not in raw):
            issues.append(issue)

    variant = raw.get("routeVariant")
    if variant is not None:
        if raw.get("source") == "DISABLED":
            issues.append(Issue("routeVariant", "must be null when source is DISABLED"))
        elif not isinstance(variant, dict):
            issues.append(Issue("routeVariant", "must be an object or null"))
        else:
            _strict_keys(variant, ROUTE_VARIANT_KEYS, "routeVariant", issues)
            for key in ROUTE_VARIANT_KEYS:
                value = variant.get(key)
                if key in variant and (
                    not isinstance(value, str) or SEMANTIC_ID.fullmatch(value) is None
                ):
                    issues.append(Issue(f"routeVariant.{key}", "must be a semantic id"))
    return issues
