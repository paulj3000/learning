"""The shared AI Adventure Engine (LAI-AI-02; docs/ai/AI_ADVENTURE_ENGINE.md).

- `contracts`: the Django mirror of `game/src/contracts/adventureDirector.ts` (signal in,
  decision out), tested against the same golden vectors.
- `components`: the authored component catalog, its validator, eligibility and the
  deterministic default.
- `flags`: the engine's feature flags, layered on the global AI controls.
- `apps.ai.services.adventure_director`: the decision service, a `TurnSpec` on the one shared
  pipeline (`run_turn`).

The engine decides presentation only. It never writes progress, scores, rewards, unlocks,
mastery, quest state or physics.
"""
