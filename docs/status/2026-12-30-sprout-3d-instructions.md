# Sprouts: tap wording in the 3D scene (follow-up to the Pirate Builder Bay entry, LAI-2202)

Status: Development Complete (draft PR). Not Owner QA, not merged.

## What changed

A Sprout in any 3D place now reads (and can have read aloud) "Tap the ground where you want to go,
and you will walk there. When something is close, tap the big button to say hello or take a closer
look." instead of the keyboard and mouse line each place authors for the other bands. The guided
profile (LAI-2104S) walks by tapping, so the old line described controls a Sprout does not have.
Pathfinders and Explorers keep each place's own line. One shared constant,
`runtime/guidedInstructions.ts`, used by `ThreeLocationWorldView`; no manifest changes.

Tests: runtime, routes, island-map and app by path (3,503 passed); `tsc` clean. The castle, Writing
Room and forest parity tests used the keyboard line as their "loaded" marker for Sprouts; they now
accept either line.

## Owner device checklist (Sprouts, voice-first narration)

Needs a real tablet and a real desktop. Automated tests cannot replace it (LAI-2303).

1. Open a Sprout's Pirate Builder Bay on a tablet. The line above shows, with no keyboard wording.
2. Is the line, Pip's talk and the bridge adventure's prompts spoken aloud, without reading? If not,
   record where narration is missing (this change does not add narration).
3. Tap the ground: the child walks there. Tap the big button near Pip, the rope, the toolbox and the
   broken bridge: each opens, with large targets.
4. The broken bridge offers Three Planks for the Bridge (pictures, one choice at a time).
5. Reduced motion on: no sudden camera moves.
6. Leave and return (back, refresh, direct link): progress and the bridge's state are kept.

Not covered here: narration itself, and the LAI-2303 Sprouts playtest.
