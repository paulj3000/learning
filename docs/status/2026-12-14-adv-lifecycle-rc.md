# integration/adv-lifecycle-rc (LAI-ADV-LIFECYCLE-01d, LAI-15): DO NOT MERGE

Status: integration candidate only. It is never merged; the four PRs merge on their own once the owner approves. Owner QA, acceptance and Complete belong to the owner.

## Composition

Base: main `dfdbbb4c`. Merged in dependency order with `--no-ff`; no conflicts.

| Order | PR | Ticket | Agent | Head merged |
|---|---|---|---|---|
| 1 | #490 | LAI-ADV-LIFECYCLE-01a backend (entry contract v1, ADR-085, migration 0011) | LAI-09 | `8918d4fe1c22d3b28d1b2b5103e3c1a60d8ac688` |
| 2 | #489 | LAI-ADV-LIFECYCLE-01b entry gate and dialog | LAI-12 | `cdbabf8d20adcb38ea78da092c18cbaf66256cc5` |
| 3 | #488 | LAI-ADV-LIFECYCLE-01c checkpoints and safe spawn | LAI-11 | `699e693ae820f3ec4bded460a09f03d92f1ac37c` |
| 4 | #487 | LAI-ADV-LIFECYCLE-01d tests and guards | LAI-15 | `ddaf0b3e9ed56057ca5467e11cf9df694e858fd1` |

Merge dependency: #489 calls #490's entry route on every gated adventure, and #487's integration tests and Playwright spec need it too. Neither merges before #490.

## Local set-up for narration

The acceptance Django server (`tests/e2e/django_server.py`, #487) runs `seed_speech_voices` and then `seed_adventure_entry_speech_lines`, so the entry dialog is read aloud. In a deployed environment, running those seeds is an owner step.

## Configuration

`LAI_LIFECYCLE_START_BACKSTOP` stays off (the default). With it off, the three legacy start routes still open a new attempt after a completion. Turning it on once #489 is in is an owner deploy decision.

## Results

Recorded in the PR body and on Trello gANuBywA: GitHub CI run ids and counts, plus the local Playwright run of `react/e2e/acceptance/adventure-lifecycle.spec.ts`.
