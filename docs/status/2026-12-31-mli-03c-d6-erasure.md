# MLI-03c: D6 erasure rule (owner decision 2026-12-31)

- **Status:** Development in progress (draft, flag off, local only). Not merged. LAI-13 reviews before any merge (it touches the erasure path). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-10; the one-line hook in `QuestListView.delete` is LAI-12's (quests code owner)
- **Ticket:** Trello MLI-03 (#599). Branch `feature/MLI-03c-d6-erasure`, stacked on #683.

## What changed

`personal_island/erasure_rule.py` is now `remove_unqualified_selections(child)`: after the explicit erasure event it deletes this child's selection rows whose slot no longer qualifies (eligibility only, never asset presentation), flag-gated, returns the count. The earlier keep-or-delete switch is removed; the snapshot never deletes; a refused choice deletes nothing. Contract section 11 item 6 and section 10 rule 9 updated.

## Checks actually run

`POSTGRES_DB=lai_lai10 pytest apps/personal_island`: 139 passed (erase removes only that child's row, a re-earned completion shows ready, qualifying progress loses nothing, a withdrawn asset is not an erasure, a read never deletes, flag off is a no-op, a definition-only slot's stray row is removed). ruff clean. No browser, no full suite.

## Open

LAI-12's call in `QuestListView.delete` (same atomic block, flag-gated) and its tests E1 to E9; LAI-13 review; the owner's per-PR word.

## Added after LAI-13's re-review

`manage.py check_island_rules` (read only, no flag needed) lists slots whose non-draft rule is empty or malformed, exit 1 when any, so staff see an unjudgeable rule before a parent's quest clear hits it (the error-level log names the slot only). A test pins that retiring the only published default is refused while selections depend on it. This head also merges #683 136bac76 (first-write revision pin, reset reads defaults in its transaction).

## Operations note (LAI-13)

Run `manage.py check_island_rules` after every content import (and after any change to a published or retired definition's rule). A content change that drops or renames a quest makes a rule unjudgeable, and a parent's quest clear then fails closed (a safe 503) for children with a selection in that slot until staff fix it. Also tested: one evaluator instance answers two children independently, and a shared instance removes only the disqualified child's row in either call order.
