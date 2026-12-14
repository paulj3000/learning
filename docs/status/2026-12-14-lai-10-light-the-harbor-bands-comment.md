# LAI-10: light-the-harbor ageBands comment (LAI-09's #477 nit)

- Ticket: LAI-10, a follow-up the manager approved
- Branch: `feature/LAI-10-light-the-harbor-bands-comment`, worktree `lai-10-ai-adventure-integration`
- Baseline: `b46628fd` (main, with #477 merged)
- Gate reached: Development Complete. This is not Owner Accepted and not merged.

## Change

The comment on `ageBands` for light-the-harbor in `react/src/features/quests/content/clockworkHarborQuests.ts`
still gave the old SOLVE on `the-dark-lighthouse-groups` as the reason for the bands. OD-39
replaced that SOLVE. The comment now cites OD-38 for the bands and OD-39 for the BUILD on the
shared key. It also notes that a Sprout already on the quest can still finish it through the
counting variant (QST-1c, #477). The bands themselves are unchanged.

## Checks

- `npm run content:export` produced no diff, because the comment is not in the export. No
  regeneration was needed, and the golden is unchanged.
- Prettier: clean.

## Deploy path

None. This changes only a source comment, so nothing reaches the content export or a database.
