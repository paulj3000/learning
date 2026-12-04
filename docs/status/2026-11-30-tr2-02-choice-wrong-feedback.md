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
option still clears "Not quite" and is a new answer to check. Shared by every choose-answer puzzle;
nothing is graded differently and nothing extra is sent.

## Treasure Cove behaviour change (cove is in the owner's MVP QA)

This changes Treasure Cove too: its map-reading waymarkers (`cove-treasure-map`, PATHS) and supply
dock (`cove-supply-dock`, CARDS) are choose-answer puzzles (`treasure_cove_stages.py`). There the
same lost "Not quite" is fixed: touching the option just answered wrong, after closing the panel,
now keeps the feedback. The earlier version of this note wrongly said the cove had none (corrected
after LAI 05's review). LAI 05 is flagging it to the owner.

## Tests

- New `AreaPuzzleLayerChoice.test.tsx` case: fails without the change, passes with it.
- New `AreaPuzzleLayerCoveChoice.test.tsx`: both cove choose-answer stages from the seed snapshot,
  every band (6 cases): wrong, close, same option keeps "Not quite", another option is a new
  answer. All 6 fail on main's `areaPuzzleUi.ts`, pass with the change.
- Cove and layer suites (`region-play/treasureCove*`, `regionPlay/AreaPuzzleLayer*`): 9 files,
  99 passed.
- Vitest `regionPlay/` and `region-play/`: 65 files, 792 passed. Typecheck, oxlint, prettier clean.

Deferred: LAI 05's browser rerun.
