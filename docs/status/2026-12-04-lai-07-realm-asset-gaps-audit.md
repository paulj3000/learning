## LAI-07 realm asset gaps audit: animation, scale, naming, licences (2026-12-04, `docs/LAI-07-realm-asset-gaps-audit`, `main` `dd5c425a`); docs only, NOT merged

- [ASSET_REALM_GAPS_AUDIT.md](../ASSET_REALM_GAPS_AUDIT.md): NPC animation mappings for every
  realm (clip names read from the bundled files), player avatars, model scale against
  placements and colliders, asset naming, and licence, attribution and provenance coverage, with
  an owner for each gap.
- Verified by hand:
  - the Firepeak clip-contract conflict (latent: only if the NPC seed runs before the region seed; LAI 03 is fixing it), and North Pole has no clip defect (corrected the same day)
    and upload validation refuses the difference);
  - the `regionAudioFor` fallback to Treasure Rush for unregistered regions (Firepeak Volcano);
  - the licence gate covering only profiled images.
- Realm notes from LAI 01 and LAI 03. No tooling built; nothing published.
- Tests: `make docs-check`.
