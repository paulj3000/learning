# Trello Card Description Template

- **Status:** Guidance (template), proposed 2026-12-31, not yet used on the board
- **Owner:** project owner
- **Last reviewed:** 2026-12-31
- **Canonical sources:** [trello-workflow.md](../trello-workflow.md),
  [definition-of-done.md](../definition-of-done.md)

The description of an **active** card states the **current** state. History (earlier statuses,
reconciliations, test logs, retired plans) stays in the card's **comments**. Before a description is
rewritten, the old text is posted verbatim as a comment headed `DESCRIPTION SNAPSHOT before
reconciliation <date>` (split into several comments if it exceeds the comment limit).

Facts only. Every PR number, head, merge commit and merge status is read with `gh api` at the time
of writing. Anything not verified is written `UNVERIFIED`; nothing is guessed. The gates stay
separate: Development Complete, Independent Review, Integration Complete, Owner QA Passed (owner
only), Authorized for Main Merge, Production Ready. No secrets and no child identifiers. Keep it
under the Trello limit of 16384 characters.

Do not move, rename, relabel, re-date, archive, close or mark a card complete as part of writing
a description. Cards in a Complete list, archived cards and superseded cards are not rewritten; if
one is contradicted by the facts, record it for the owner instead.

---

```text
Current status: <one line: what state it is in now, naming the gate it has reached and the gates it has not>
Assigned agent: <agent id | owner | unassigned>
Implemented functionality: <what exists on main, with what is behind a flag (flag name and default) and what is not built>
GitHub PRs and merge status: <#N head <8 chars> open|draft|merged (merge <8 chars>) ... | none>
Remaining development: <what is left, as a short list | none>
Dependencies and blockers: <cards, PRs, owner decisions, external approvals | none>
Owner QA requirements: <what the owner must test, and the result the owner recorded with its comment date | not recorded>
Acceptance criteria: <the criteria, short, as on the card or as the owner stated them>
Target release: <M1 2027-01-10 | M2 2027-01-24 | M3 2027-02-07 | M4 2027-02-15 | Not scheduled | Post-RC | Owner decision pending>
Last verified: <date> on main <8 chars of the main SHA verified against>
```

Rules for the fields:

- **Current status** never says "Complete" or "Production Ready" unless the owner recorded it. A
  DS9, CAE or NGE card says whether its flag is off and that it is not production-activated.
- **Owner QA requirements** reflects only what the owner recorded, with the date of that comment.
  An agent's own test result is not an Owner QA pass.
- **Last verified** names the main SHA actually checked, not the latest one.
