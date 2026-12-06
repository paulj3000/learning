# LAI 07: realm asset manifests, missing-asset inventory and licensing report (Wave 2, Priority 1)

- Date: 2026-12-05
- Agent: LAI 07
- Tickets: Trello #293 (TR2-07), #165 (SC-R06), #332 (SC-R05-F), #322 (SC-R13-05), #132 (LAI-JMP-01c), #331; GitHub #137
- Branch: `docs/LAI-07-realm-asset-manifests`, from `main` `ef353c78`
- Status: Development Complete (docs). Nothing was sourced, bought or published.

## Changes

- `docs/ASSET_REALM_MANIFESTS.md`, new.
  - How assets reach each kind of realm.
  - One ranked list of 38 missing-asset rows (P0, P1, P2), each with the fields the brief asks
    for: realm, adventure, asset id, type, use, animations, scale, licence, reusable alternative,
    source URL, price, priority and blocking dependency.
  - Manifests for every enterable realm: Treasure Rush, Firepeak, North Pole, Storykeeper Castle,
    Welcome Harbor, Pirate Builder Bay, Wonderwild Forest, Clockwork Harbor, Dragon's Sanctuary,
    the Writing Room and Fossil Ridge Camp.
  - Corrections, and four open questions.
- `docs/ASSET_LICENSING_REPORT.md`, new.
  - The licence state of every asset group.
  - Risks L1 to L6, each mapped to D11, D12, D13, D20 or D23.

## Findings

- Source-controlled realms load bundled models only, so a new Asset Library model has no effect
  there.
- `docs/MODELS_NEEDED.md` is stale.
- Two orphaned generated `.gltf` files exist.
- Clockwork Harbor has no in-app link.

## Testing

`make docs-check`. No code changed.
