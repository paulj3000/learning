## LAI-2201 Welcome Harbor 3D hub parity (2026-11-28, `feature/LAI-2201-welcome-harbor-hub`, from `fd3d3974`); Development Complete, merged to `main` in #126 (`6d5852fa`, 2026-11-29), NOT owner accepted

- The 3D harbor (`manifests/welcomeHarbor.ts`) now carries all 12 Phaser harbor interactions, imported
  from `WELCOME_HARBOR_INTERACTIONS` so ids, actions and requirements are identical (`JSON.stringify`
  checked), plus Pip. Props: Chatty, dock sign, palm tree, harbor door. Walk-in zones: bridge, forest,
  castle, mountain, fossil ridge, Bolt's workshop and the hidden tide pool. Exits still navigate to
  the Phaser routes (GE-077 retargets them).
- `BRIDGE_REPAIRED` renders: broken stubs and a fallen plank, or the repaired deck; the gap collider
  exists only while broken. The span is not a jump route.
- `harbor-door` and `harbor-tide-pool` claim in 3D through the shared `DiscoveryAction` (same server
  write, same `exploration.discovery.found` claim); tests pin both.
- `GAPS` (12) and `STATE_GAPS` (1) for the harbor are removed from `phaserParity.test.ts`. No Phaser,
  route or Django change. No new assets: procedural scenery and existing kit pieces (LAI 07 models later).
- Audit sections 2, 3, 6 and 8 updated; section 1 not recomputed.
