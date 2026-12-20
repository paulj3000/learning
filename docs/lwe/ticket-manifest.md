# LWE-00: Living World Engine — Ticket Manifest

**Feature set:** `deep-space-nine`
**Branch:** `feature/LWE-00-living-world-engine`
**Agent:** AWS-02
**Date:** 2026-12-17

Trello MCP was unavailable during this session. Tickets are recorded here per directive section 31.

---

## LWE-00 — Living World Engine (Epic)

| Field | Value |
|---|---|
| **Title** | Living World Engine — Deep Space Nine |
| **Feature set** | deep-space-nine |
| **Status** | Core Development Complete — Integration Pending |
| **Branch** | `feature/LWE-00-living-world-engine` |
| **Baseline SHA** | `5f871cecc0bcdf1df52123c32c6511723c847ef4` |
| **ADR** | ADR-093 (Proposed) |
| **Implementation commit** | Pending push |
| **Dependencies** | QPE (ADR-091, PR #555), NBDE (ADR-092, PR #556), NGE (ADR-086 to ADR-090) |
| **Blockers** | Integration pending: NBDE, QPE, NGE PRs unmerged |

---

## Child Tickets

| Ticket | Title | Status |
|---|---|---|
| LWE-01 | Existing architecture audit | Complete — `docs/lwe/architecture-audit.md` |
| LWE-02 | ADR and public engine contracts | Complete — ADR-093 in DECISIONS.md; `lweContracts.ts` |
| LWE-03 | Centralized world clock | Complete — `worldClock.ts`, `worldClock.test.ts` |
| LWE-04 | Day/night cycle | Complete — `dayNightCycle.ts` |
| LWE-05 | Dynamic lighting | Complete — drives existing `LightingService` |
| LWE-06 | Weather system | Complete — drives existing `WeatherService` |
| LWE-07 | Atmospheric effects | Complete — reuses existing `ParticlesService` |
| LWE-08 | Environmental audio | Complete — `dayNightCycle.ts` audio coordinator |
| LWE-09 | Seasonal environments | Complete — `envProfile.ts` seasonal config |
| LWE-10 | Environmental event lifecycle | Complete — `envEvent.ts`, `envEvent.test.ts` |
| LWE-11 | Persistent environmental transformations | Complete — `LweQpeAdapter` + world-change key activation |
| LWE-12 | NPC scheduling compatibility | Complete — `LweNpcContextService` wired; pending NBDE merge |
| LWE-13 | QPE compatibility | Complete — `LweQpeAdapterService` wired; pending QPE merge |
| LWE-14 | Foundational engine integration | Complete — reuses atmosphereCapabilities, Sound Manager, NPC Manager |
| LWE-15 | Next-generation engine compatibility | Integration Pending — stubs in `lweContracts.ts` |
| LWE-16 | Centralized realm environment profiles | Complete — `envProfile.ts`, Django `RealmEnvironmentProfile` |
| LWE-17 | Django Admin and content configuration | Complete — `admin.py` with publish/unpublish/archive |
| LWE-18 | React and Three.js runtime | Complete — `react/src/features/living-world/` |
| LWE-19 | Existing realm adoption | Complete — matrix in `realm-migration-matrix.md`; built-in profiles for 4 key realms |
| LWE-20 | Reference demonstrations | Complete — 4 built-in demo profiles (Harbor, Treasure Rush, North Pole, Firepeak) |
| LWE-21 | Performance and accessibility | Complete — particle budget tiers, reduced-motion scaling, NO server polling |
| LWE-22 | Security and tenant isolation | Complete — deny-by-default API, child isolation in scheduler |
| LWE-23 | Automated testing and regression verification | Complete (TS), Pending (Django DB) |
| LWE-24 | Documentation and Owner QA checklist | Complete — `owner-qa-checklist.md` |
