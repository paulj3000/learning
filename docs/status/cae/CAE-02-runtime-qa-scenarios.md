# CAE-02 runtime scenarios for the consolidated Owner QA

Input for `CAE-OWNER-QA-CONSOLIDATED.md` (draft PR #576, LAI-14). Not a separate checklist. Decisions D1 and D3 were answered by the owner on 2026-12-20 (D1: Ada and Bo accepted as reference humanoids; D3: migrate all legacy manifest NPCs, no permanent exceptions). D2 and D4 are open. Steps below stay unreadied until the migration and in-gameplay evidence exist.

## Owner decisions (answer first, they change the steps)

- **D1** Are the two original generated humanoids acceptable as the "licensed reference pair" until Finn?
- **D2** Flag name `VITE_LAI_CAE_ENABLED` (browser) with `LAI_CAE_ENABLED` (server): acceptable?
- **D3** Migrate the legacy manifest NPCs, collectibles and props to the engine, or leave them as
  is for P0?
- **D4** `sit climb swim pickup`: add to the NPC vocabulary (NBDE), or keep them CAE-only?

## Group A: one session, flag ON, local Django (realm walk-through)

1. Open Treasure Cove, then Storykeeper Castle, then one platforming realm.
2. Each NPC appears (placeholder first, then model), idles, faces you, and Talk opens dialogue.
3. Your avatar loads, walks, runs, jumps and lands.
4. Leave and re-enter each realm three times: nothing doubles, nothing is missing, no stutter.
5. Turn on reduced motion: characters hold still apart from their authored clips.
6. Browser console: no errors.

## Group B: same session, flag OFF

1. Repeat A1 to A4 once. Everything must look and behave like the QA baseline.

## Group C: reference humanoids (two minutes)

1. Run `node react/cae-probe/run.mjs <folder>` (or open the screenshot) and check two clearly
   different people, one waving, one with a hat, both on the same skeleton.

## Group D: performance (read a table)

1. Read the table in `CAE-02-character-runtime.md`; on a real device check a scene with 8 characters
   still feels smooth.

## Group E: customisation and admin (LAI-09 and LAI-11 to fill in)

Rig registry, appearance publish and rollback, parent selection, unlock rules, child isolation.

## Group F: Finn (only when the real model exists)

Rig check passes with Finn's recorded joint map, clips play, height and sockets are right. Nothing
is accepted before then.
