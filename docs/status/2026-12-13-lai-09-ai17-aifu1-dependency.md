## LAI-09: AI-17's dependency on AI-FU-1 (2026-12-13)

**Status:** Development Complete (docs only). LAI-09, branch `docs/LAI-09-ai17-aifu1-dependency`,
from `main` `8a4b5b2f`. This answers the open "AI-FU-1: LAI-09 to confirm" row from #418. Not
owner accepted.

- **Change:** `docs/AI_COST_CONTROLS.md` section 9 replaces "no definition was found" with what
  AI-FU-1 is: Trello LAI-CORE-T67, runbook `docs/AI_BEDROCK_ACCEPTANCE.md` section 5.
- **Answer:** AI-17's code does not depend on AI-FU-1. Two acceptance steps overlap, and both are
  owner-gated:
  - the price settings, which `services/costs.py` needs to show a USD estimate;
  - live tuning of the breaker and budgets in Gate A.
- **Also recorded:** on the LAI-AI-17 Trello card (comment of 2026-12-13).
- **Not changed:** `docs/ai/AI_RUNTIME_AUDIT.md` G3 still says AI-FU-1 has no repository trace. It
  is LAI 05's audit, so it is flagged for them and not edited here.
- **Checks:** none needed, since this is docs only. `git diff --check` is clean. No live call.
