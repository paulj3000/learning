## LAI 05: realm redesign roadmap and cross-agent dependencies (2026-11-30, `docs/realm-redesign-coordination`, `main` `d17b530f`)

Status: Development Complete on its branch (docs only); not merged. A coordination record, not a
design or an approval.

- **What it adds:** [REALM_REDESIGN_ROADMAP.md](../REALM_REDESIGN_ROADMAP.md): the owner's
  priorities (Crocodile Creek first; Storykeeper Castle 2.0, North Pole 2.0 and Firepeak 2.0 as
  design-only Priority 2), separate design and implementation gates, the Crocodile Creek
  dependency and ownership matrix with the integration order and hotspot files, the cross-realm
  matrix, the shared engine requirement register (ER-01 to ER-16) for deduplication, and the
  open owner decisions.
- **Verified on `main` `d17b530f`:** ER-01 to ER-09 merged (#140, #143, #144, #152 to #158);
  TR2-06 merged (#145, #149, #150); creek #147 and #161 merged; #163 merged; ADR-078 Proposed;
  no route passes `platformingSetting` to `ThreeLocationWorldView` yet (the ER-06 host gap).
- No code changed.
