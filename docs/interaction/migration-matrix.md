# OIE-00 Realm Adoption Matrix

**Date:** 2026-12-17
**Branch:** `feature/OIE-00-object-interaction-engine`

This matrix records which existing realms/areas should adopt the OIE capability and in what priority order.

## Adoption tiers

| Tier | Criteria | Action |
|---|---|---|
| **Tier 1 — Immediate** | Area uses chests, doors, or switches; has an E-key interaction today | Add `interactableRegistryCapability` first in capability list; wire `InteractionPromptOverlay` |
| **Tier 2 — Next sprint** | Area uses carriable objects or collectibles with explicit prompts | Same as Tier 1 |
| **Tier 3 — Opportunistic** | Area has only auto-collect collectibles (no prompt needed) | Optional; defer |
| **Tier 4 — Not applicable** | Storykeeper/storytelling areas with no 3D interaction | Do not adopt |

## Realm matrix

| Realm | Area | Has chests | Has doors | Has switches | Has carry | Tier | Ticket |
|---|---|---|---|---|---|---|---|
| Pirate Builder Bay | Main Bay | Yes | Yes | No | Yes | 1 | OIE-05 |
| Pirate Builder Bay | Shipwreck Cove (TR2) | Yes | Yes | Yes | Yes | 1 | OIE-06 |
| Wonderwild Forest | Main Forest | No | Yes | No | No | 1 | OIE-07 |
| Storykeeper Castle | Story Hall | No | Yes | No | No | 4 | — (storytelling; skip) |
| Treasure Cove | Main | Yes | Yes | Yes | No | 1 | OIE-08 |
| Dragon's Sanctuary | Main | Yes | No | Yes | No | 1 | OIE-09 |
| Fossil Ridge Camp | Main | No | Yes | No | Yes | 2 | OIE-10 |
| North Pole | Main | Yes | Yes | No | No | 1 | OIE-11 |
| Welcome Harbor | Hub | No | No | No | No | 4 | — (hub; no object interaction) |

## Notes

- Storykeeper Castle (ADR-001 educational/storytelling) is Tier 4; jumping and 3D object interaction are explicitly not required there per CLAUDE.md section 1.
- Each Tier 1 migration ticket also updates the adventure's `requiredCapabilities` to list `'oie.interactable-registry'` before the existing capabilities.
- The migration does NOT break existing behaviour; OIE registration is strictly additive.
