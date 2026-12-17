"""Dynamic Adventure Director (DAD), contract `dad.v0` (NGE-00 directive section 8; owner LAI-12).

DAD orchestrates; it does not own learning, world state or mechanics. It reads the other systems
only through their v0 ports (`ports.py`) and writes nothing: it returns a validated plan's findings
(`validate_plan`) and a selection (`select_next`). Mutations stay on the existing authorized routes.

- `validate_plan` extends the AI-07 quest plan validator (`apps.quests.plan_validator`, Q1) with the
  directive's checks on registered mechanics, assets, routes, band difficulty and jump-only
  objectives. Q1 itself is unchanged, so quest assembly keeps its own rules.
- `select_next` is the deterministic fallback selection: the ALE-classified ranking in
  `apps.education.director`, filtered by the Adventure entry gate's START rule (so nothing it
  selects bypasses an unlock), plus ALE's objective and a registered EML mechanic when those ports
  are present. It adds no selector of its own (D-AI-2).

Both are behind `LAI_DAD_ENABLED` (default off) where they serve anything; nothing calls them yet.
See `docs/engineering/integration/next-generation-engines.md` section 5.4 (draft #532).
"""

from .select import Selection, select_next
from .validate import DAD_CODES, PlanFinding, validate_plan

CONTRACT = "dad.v0"

__all__ = ["CONTRACT", "DAD_CODES", "PlanFinding", "Selection", "select_next", "validate_plan"]
