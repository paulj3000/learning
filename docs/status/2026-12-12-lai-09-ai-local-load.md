# LAI-09: local load test of the AI turn path (AI-17)

**Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

- **Added:** `lai/apps/ai/tests/test_local_load.py`, fake provider only. Eight threads (two per
  child, four children in two families) each send 25 child-scoped HTTP turns, alternating the
  companion and the castle director, with their own database connections.
  - **Limits on:** all 200 turns return 200 with source `AI` or `FALLBACK` and no nickname; each
    is audited once; no child gets more model calls than its per-minute limit (30, one frozen
    window); every turn that missed the model was `RATE_LIMITED`; each child's token counter is
    exactly 30 tokens per call.
  - **Outage:** the fake provider times out on every call. All 200 turns get authored content;
    model calls stay within the breaker's trip count plus the threads already past the check;
    the rest are audited `CIRCUIT_OPEN`; only turns that reached the provider charge tokens.
- **Timings:** printed (`-s`), never asserted. The fake model answers at once, so they measure
  Django's overhead on this machine only. Three local runs: about 96 to 99 turns/s with limits on
  (p50 63 to 70 ms, p95 153 to 174 ms) and 110 to 136 turns/s during the outage. Not a capacity
  figure; real Bedrock latency needs an owner-approved live check.
- **No product code changed.** No AWS, no network, no spend.
