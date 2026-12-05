# Pirate Pip: dialogue revision spec (two lines, December 2026)

- **Status:** Proposed. Ready to apply as an NPC revision in Django Admin (ADR-047). Nothing is
  applied or published; publishing a release is an owner or staff step.
- **Owner:** Project owner (the publisher); prepared by LAI 01.
- **Last reviewed:** 2026-12-04
- **Related tickets:** Trello TR2-02 (#288) and the copy audit card (#362); GitHub PR #251 (the copy
  fixes that deferred these two lines)
- **Canonical sources:** `lai/apps/npcs/pip_content.py` (the seed), the NPC release in Django Admin
  (what children hear)

The copy audit of 2026-12-04 found two of Pip's lines that break the child-facing copy rules
(CLAUDE.md sections 3 and 13). Pip's lines are versioned NPC content: the NPC acceptance tests pin
the seeded release, and staff change what children hear by publishing a new release. So these lines
are not edited in code by PR #251. This spec gives an administrator the exact rows to change.

## Where to edit

Django Admin, NPCs:
1. Open **NPC dialogue nodes**.
2. Filter by character `pirate-pip`.
3. Open each node below and replace its **Text**.
4. Validate the release, then **Publish a new release** with a note such as "Copy audit: hint and
   mission ask".

A release that is already published is never changed. Children hear the new lines from the next
release, and conversations that are already open end kindly (`conversation_ended`).

## Change 1: the wrong-answer hint always talks about coins

Pip says this after every incorrect answer (`on_incorrect_answer`). That includes the map signs,
the dock crates, the rune stones and the torches, where there are no coins. Since PR #213, Area
stage answers reach Pip too, so this line is heard on every stage.

| Field | Value |
|---|---|
| Character | `pirate-pip` |
| Dialogue | `hint-wrong-answer` ("Hint after a wrong answer"), trigger `on_incorrect_answer` |
| Node | `hint` |
| Current text | `Count slowly. Say one number for each coin.` |
| Proposed text, all bands | `Take your time. Look at each one again, then try.` |

**Why one line for every band:** it is 10 words, one step, and true on every stage, so Sprouts
read it as easily as Explorers. The stage's own hints (shown with the Hint button) carry the
stage-specific help.

**Hybrid releases:** if the release uses the hybrid hint (a `Help me` choice and an AI hint), the
`hint` node is the same row. Change only its text; keep `allowAiHint` and the allowed topic as they
are.

## Change 2: the mission ask speaks of Pip in the third person

| Field | Value |
|---|---|
| Character | `pirate-pip` |
| Dialogue | `mission-offer` ("Pip asks for help"), trigger `on_interact`, priority 10, condition: Pip's quest `NOT_STARTED` |
| Node | `ask` (its choices `yes` "Yes, I will help!" and `later` "Maybe later" stay as they are) |
| Current text | `Pip lost four treasures around the cove. Find them all and bring them back to Pip! Will you help me?` |
| Proposed text, all bands | `I lost four treasures around the cove. Can you help me find them?` |

**Why:** Pip is speaking, so "I" and "me". The new line is 12 words, and it says what the child
will do without a second instruction. The next node (`thanks`) already says "The treasure is
waiting for you".

**Optional, Sprouts only:** if the owner wants an even shorter Sprout line, add a second dialogue
rather than editing this one:
- **Dialogue key:** `mission-offer-sprout`.
- **Trigger, conditions and choices:** the same as `mission-offer`.
- **Priority:** 11 (higher wins).
- **Age bands:** `SPROUT`.
- **Node `ask`:** `I lost my treasures. Will you help me find them?`

Dialogue age bands are a field on the dialogue (`NpcDialogue.age_bands`). Nodes have no band field,
so a per-band line is always a separate dialogue.

## Checks after publishing

- **Talk to Pip as a new child:** the ask uses "I" and "me", and the choices are unchanged.
- **Answer a stage wrongly, for example the dock crates:** Pip's bubble says "Take your time. Look
  at each one again, then try." It is not modal and costs nothing.
- **Validate the release:** "Ready: no problems found."

## Keeping the seed in step (later, by PR)

A fresh environment still seeds release 1 with the old lines. After the owner accepts the wording,
a small PR can update `lai/apps/npcs/pip_content.py` with the same text. The NPC acceptance test
`lai/apps/npcs/tests/test_acceptance_flow.py` pins the seeded ask through `OLD_ASK_START`, so the
test's constant changes in the same PR. That PR is not part of this spec.
