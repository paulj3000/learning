# Per-ticket status entries

Owner decision of 2026-11-29 ("Option A"): each ticket or PR records its status in its own file
in this folder, instead of adding an entry at the top of
[docs/IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md). Separate files mean parallel PRs no
longer conflict over one shared file.

- **One file per ticket or PR**, named `YYYY-MM-DD-<ticket-id-or-slug>.md`, for example
  `2026-11-28-lai-2206-fossil-ridge-camp.md`. The date is the day the entry was created.
- **Contents:** exactly what a top-of-file entry in `IMPLEMENTATION_STATUS.md` held before: the
  heading, the Status line and the bullets.
- **Ownership:** an agent creates and edits only its own file, never another agent's. Correcting
  another entry needs the owner's instruction or verified evidence, noted in the commit body.
- **Order:** newest first by filename date. There is no index to maintain; do not add one.

`IMPLEMENTATION_STATUS.md` keeps its "Current state" section and the history recorded up to
2026-11-29.
