# LAI-2303: Sprouts playtest, facts for the procedure (LAI-14 Session D)

- **Author:** LAI-11. **Date:** 2026-12-30. **Main read:** `2e096f48` or newer.
- **Status:** facts only. The playtest is a human gate (owner plus Sprouts children) and cannot be
  replaced by automated tests. Nothing here records a pass. No browser or device was run.
- **Card:** #269 (LAI-2303, Backlog, human APPROVAL). Related: LAI-2104S (guided profile), LAI-2201
  (harbor), LAI-2202 (bay, #604 and #605 merged), #607 (consolidated checklist).

## Worlds and how a Sprout enters each (from the destination registry)

| World | Entry for a Sprout | Notes |
|---|---|---|
| Welcome Harbor | The harbor page (card hub) is the Sprout default; the 3D walk is offered | Sprouts keep the card hub (owner D1) |
| Pirate Builder Bay | Directly into the 3D bay (every band, since 2026-12-30) | Three Planks for the Bridge is the secondary link; at the broken bridge a Sprout gets Three Planks |
| Storykeeper Castle | Directly into the 3D castle (D-NAV-02d) | Picture Story is no longer first |
| Wonderwild Forest | Directly into the 3D forest (D-NAV-02-E) | ADR-008 waiver for this entry |

## What to check, per world (the card's scope)

1. **Guided profile (LAI-2104S):** tap-to-move works; the instruction line reads "Tap the ground to walk.
   Tap the big button near things." (11 words, no em dash); the line shows, not the keyboard line.
2. **Movement:** a Sprout can reach every required thing by tapping, without jumping.
3. **Non-jump routes:** every required step has a walking way (the bay's bridge, the castle rooms, the
   forest path). No arithmetic exit gate.
4. **Interaction targets:** the big button near things is large enough for a small hand on a tablet and
   works first time; no tiny targets.
5. **Reading load:** a child who cannot read can still tell what to do (pictures, sound, an adult nearby
   is allowed for the playtest).
6. **Reduced motion:** with the device setting on, motion is calm and nothing is needed to be fast.
7. **Refresh and return:** leaving and coming back lands in the same world with progress kept.
8. **Calm:** no timers, no countdowns, no shame on a wrong try.

Record per world: pass, or the defects found, with the child's band, the device, and the tested SHA.

## Voice-first narration: what exists (verified in code, not a device)

The product asks Sprouts to be voice-first (CLAUDE.md section 3). The shared speech stack exists
(`audio/speech/SpeechPlayer`, `useSpeech`, Django-served Polly audio with a caption fallback).
Where it is mounted today:

- the castle tale (`useCastleSpeech`), the Writing Room and the adventure entry gate;
- **the NPC scene host** (`useNpcSceneHost`, which takes a `speechSource`, default Django speech for
  the child): when a managed NPC's dialogue node is entered it plays that node's voice by reference
  (`npcDialogueNode`, never text) on the Sound Manager's voice channel, with the caption always shown
  and a text-only outcome when there is no voice profile, speech is off, muted or the request fails.
  It is mounted by `RegionPlayCompanion` (the Django-published regions: Treasure Rush, North Pole,
  Firepeak) and by `useCastleNpcs` (the castle). It speaks NPC dialogue lines only.

The generic 3D location view that runs the bay, harbor and forest does **not** speak its instruction
line or its object prompts, and those worlds' NPCs still use the legacy NPC path, which does not mount
the NPC scene host. So for the bay, harbor and forest a Sprout reads text or is told by an adult.

This means the narration device check cannot pass for those worlds today: it is a build item, not a
check. It is feature expansion, so it needs the owner's decision first (options sent to the manager):

- **A. Narrate only the Sprouts instruction line** in the generic 3D view through the existing
  `useSpeech`, with the caption already shown. Smallest change. Recommended.
- **B. Also narrate object prompts and NPC lines** in the 3D view. Larger, touches NPC dialogue.
- **C. Defer narration to after the first playtest** and test reading load and targets only.

Until the owner chooses, the procedure should mark narration "not built, not testable" for the bay,
harbor and forest, and test it only where it exists (castle tale and castle NPCs, Writing Room, entry
dialog, and managed NPC dialogue in Treasure Cove, North Pole and Firepeak).
