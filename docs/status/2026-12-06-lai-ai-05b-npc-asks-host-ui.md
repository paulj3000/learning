## LAI-AI-05b: context-aware NPC asks in the NPC host UI (2026-12-06)

**Status:** IMPLEMENTED, awaiting integration review (LAI-09, branch
`feature/lai-09-ai-engine-core`, on top of `7acd5191`, uncommitted). Not merged or deployed. No
AWS, no model calls. Browser QA deferred to merge readiness.

Continuation of LAI-AI-05 (backend asks route, anchored Pip rule, unused `npcAsks.ts` client).

- **One client per route.** `react/src/features/npc-manager/host/npcHintApi.ts` is the only
  client of `.../interactions/<conversation>/hint/`: `hint` (v1, `POST {}`), `options` (`GET`)
  and `ask` (`POST {ask}`, an unknown ask refused before any request).
  `react/src/features/npc/npcAsks.ts` keeps only the contract (`NPC_ASKS`, types, `isNpcAsk`,
  `parseAskOptions`, `parseAskAnswer`); its `createNpcAskApi` client is gone.
- **Host UI** (`useNpcSceneHost.tsx`). After a `REQUEST_HINT` choice the host GETs the asks:
  - two or more asks show as large buttons with the server's labels, above the line's own
    choices, or above a Continue button when the line has none;
  - tapping one POSTs it, its words replace the line, and each ask is offered once per line;
  - a single ask is answered at once;
  - an empty list keeps the authored line;
  - a failed GET (an older server) takes the v1 `{}` hint, unchanged;
  - a refused ask keeps the line, drops that button and shows no error;
  - the asks go when the conversation moves on or ends.

  No text box. Labels come from the server (`ASK_LABELS`), which keeps them short, readable
  aloud and free of em dashes.
- **Docs.** `docs/NPC_MANAGER_CONTRACTS.md`:
  - section 3: the anchored-character rule (`ANCHORED_NPC_IDS`, Pip: stationary or reactive
    only);
  - section 5.3: the asks contract (table, GET, `ask` field, errors, fallbacks, client, host UI);
  - section 7: rules 7 and 8;
  - change log row.
- **Tests.** Vitest, from `react/`:
  - `npx vitest run src/features/npc-manager/host src/features/npc/npcAsks.test.ts src/features/npc-manager/acceptance`:
    5 files, 59 passed;
  - `npx vitest run src/features/npc src/features/npc-manager`: 35 files, 455 passed.

  New: 4 client tests in `npcHintApi.test.ts` and 8 host tests ("context-aware asks"). The v1
  hint and refusal tests now also assert no ask is sent.
- **Not run here:** `tsc` and `prettier --check` are refused by this worker's permission rules.
  Run them at integration. No Python changed.
- **Remaining:** typecheck and format check at integration, browser QA of the ask buttons (Pip
  in Treasure Cove, with and without an active quest), and a per-NPC voice for hint answers
  (`speech` is still null, workstream E).
