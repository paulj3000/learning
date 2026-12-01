# TR2-02: "Not quite" survives reopening a choice panel from the same pad

Status: Development Complete (not integrated, not owner accepted).
Branch: `fix/tr2-choice-wrong-feedback` from `origin/main`. Reported by LAI 05's Creek browser
acceptance on main (intermittent: after a wrong L2 pad answer the panel showed no "Not quite").

## Cause

Touching a pad opens its panel with that option picked (`selectOption`). Picking always reset the
result to `none`, so walking away (the panel closes) and touching the same pad again dropped the
wrong-answer feedback. The probe's teleport did exactly that.

## Change

`selectOption` keeps the state when the option picked is the one just answered wrong. Another
option still clears "Not quite" and is a new answer to check. Shared by every choose-answer puzzle
(Crocodile Creek pads, Heart of Firepeak); nothing is graded differently and nothing is sent.

## Tests

- New `AreaPuzzleLayerChoice.test.tsx` case: fails without the change, passes with it.
- Vitest `regionPlay/` and `region-play/`: 65 files, 792 passed. Typecheck, oxlint, prettier clean.

Deferred: LAI 05's browser rerun.
