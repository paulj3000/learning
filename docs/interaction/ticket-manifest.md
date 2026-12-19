# OIE-00 Ticket Manifest

**Branch:** `feature/OIE-00-object-interaction-engine`
**Date:** 2026-12-17

## Foundation (this branch, OIE-00)

| Ticket | Title | Status |
|---|---|---|
| OIE-00 | Object Interaction Engine: core capability, registry, focus system, React integration | Development Complete |

## Follow-on tickets

### Phase 1: Realm adoption

| Ticket | Title | Depends on | Tier |
|---|---|---|---|
| OIE-05 | Adopt OIE in Pirate Builder Bay | OIE-00 | 1 |
| OIE-06 | Adopt OIE in Pirate Builder Bay / Shipwreck Cove (TR2) | OIE-00 | 1 |
| OIE-07 | Adopt OIE in Wonderwild Forest | OIE-00 | 1 |
| OIE-08 | Adopt OIE in Treasure Cove | OIE-00 | 1 |
| OIE-09 | Adopt OIE in Dragon's Sanctuary | OIE-00 | 1 |
| OIE-10 | Adopt OIE in Fossil Ridge Camp | OIE-00 | 2 |
| OIE-11 | Adopt OIE in North Pole | OIE-00 | 1 |

### Phase 2: Cross-engine contracts

| Ticket | Title | Depends on |
|---|---|---|
| OIE-12 | QPE integration: quest events trigger interactions via OIE | OIE-00, QPE-00 |
| OIE-13 | NBDE integration: NPC dialogue triggers interactions via OIE | OIE-00, NBDE-00 |
| OIE-14 | LWE integration: world-event signals trigger interactions via OIE | OIE-00, LWE-00 |

### Phase 3: Django Admin configuration

| Ticket | Title | Depends on |
|---|---|---|
| OIE-15 | Django model: `InteractableConfig` for admin-authored verb/label/lock overrides | OIE-00 |
| OIE-16 | Django Admin: register `InteractableConfig` in area admin | OIE-15 |
| OIE-17 | Area config loader: merge Django `InteractableConfig` into engine spec at session start | OIE-15 |

### Phase 4: Reference demonstrations

| Ticket | Title | Depends on |
|---|---|---|
| OIE-18 | Demo A: Chest with OIE prompt and E-key (Pirate Builder Bay) | OIE-05 |
| OIE-19 | Demo B: Door with locked state and quest unlock (Pirate Builder Bay) | OIE-05, OIE-12 |
| OIE-20 | Demo C: Switch that lowers a bridge (Treasure Cove) | OIE-08 |
| OIE-21 | Demo D: Carriable crate deposit (Shipwreck Cove) | OIE-06 |
| OIE-22 | Demo E: NPC-triggered interaction via NBDE (Wonderwild Forest) | OIE-07, OIE-13 |

### Phase 5: Accessibility and polish

| Ticket | Title | Depends on |
|---|---|---|
| OIE-23 | Gamepad confirm button integration in `useInteractAction` | OIE-00 |
| OIE-24 | Localisation: externalise `DEFAULT_MESSAGES` to i18n strings | OIE-00 |
| OIE-25 | Interaction cooldown: prevent rapid re-trigger within configurable window | OIE-00 |
| OIE-26 | Focus priority: authored `focusPriority` field breaks ties when multiple objects equidistant | OIE-00 |
| OIE-27 | Analytics: `InteractableActionResult` emits a sanitised analytics event (no child data) | OIE-00 |
| OIE-28 | Playwright E2E test: OIE prompt, E-key, and result for Pirate Builder Bay chest | OIE-05 |
