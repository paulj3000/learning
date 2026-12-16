# AI cost management and caching (LAI-AI-17)

Status: implemented and tested with the fake model only (level 4 in `docs/AI_SERVICE.md`
section 10). No live provider call, deploy or spend has been made. Branch
`feature/lai-09-ai-engine-core`, not committed, not merged.

This builds on what LAI-0708 already shipped and does not replace any of it: the PostgreSQL usage
counters and turn limits, the `AIServiceControl` kill switch, the `ai.turn v1` metric line and
its CloudWatch filters, and the per-turn cost estimate (`docs/AI_SERVICE.md` sections 5 to 7).
Everything new runs inside the one shared pipeline (`lai/apps/ai/services/pipeline.py`), so
every AI route (companion, tutor, NPC hint, Castle Director, Adventure Director) gets it.

## 1. What was added

| Control | Where | Default | Effect when it triggers |
|---|---|---|---|
| Per-session token budget | `services/usage.py` (`SESSION_TOKENS`) | 120,000 tokens per session per day | `RATE_LIMITED` / `BUDGET_EXHAUSTED`, authored content, no model call |
| Per-child token budget | `services/usage.py` (`CHILD_TOKENS`) | 400,000 tokens per child per day | same |
| Per-route kill switch | `AIServiceControl.disabled_routes` (Django Admin) | none | `RATE_LIMITED` / `KILL_SWITCH` for that route only |
| Cache kill switch | `AIServiceControl.response_cache_enabled` | on (but see the deploy setting) | no cached reply is served |
| Response cache | `services/response_cache.py` | **off** (`LAI_AI_RESPONSE_CACHE_ENABLED`) | a validated reply is reused, provider `cache`, no model call |
| Circuit breaker | `services/circuit.py` | 5 transient failures in 30 s open it for 30 s | `ERROR` / `CIRCUIT_OPEN`, no model call, no wait |
| Cost telemetry | `ai.cost v1` log line (`services/auditing.py`) | always | one line per audited turn |

Unchanged: the global kill switch, `LAI_AI_PROVIDER=disabled`, every turn limit, the provider
timeouts (`LAI_AI_TIMEOUT_SECONDS`, `LAI_AI_MAX_ATTEMPTS`, `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS`),
the input screen, Guardrail, contract validation and output policy.

## 2. Pipeline order

Step 3 of the pipeline is now, in order (the docstring of `pipeline.py` is the source of truth):

1. Kill switch, global or for this route.
2. Provider built from settings; a missing provider or an out-of-range cost setting fails closed
   (`ERROR` / `CONFIGURATION`).
3. Response cache lookup, only for eligible turns (section 4). A hit is re-validated by the same
   contract, output-policy and disposition checks as a fresh reply and served with
   `provider=cache`; a hit that no longer passes is evicted and the turn continues.
4. Circuit breaker.
5. Turn limits (unchanged), then the token budgets, then the in-flight slot.
6. Model call. Afterwards: tokens charged to the session and child budgets (the provider's
   reported usage, or a conservative estimate when none was reported, for example on a timeout
   that may still be billed); the breaker records the outcome; a reply that ended as a validated
   `ALLOW` turn is stored in the cache when the turn is eligible.

A turn that stops at 1 to 4 bumps no counter and is not charged. Every audited turn still writes
exactly one audit row and one `ai.turn v1` line (unchanged format), plus one `ai.cost v1` line.

## 3. Budgets

Tokens (input plus output) per UTC day, in the existing `AIUsageCounter` table with two new
scopes, updated with the same atomic upsert as the turn counters, so they hold across workers
and instances. Admission refuses a turn once the tokens already spent reach the budget. Usage is
only known after a call, so one turn can overshoot by at most its own size; the next one is
refused. Charging is best effort: a failed write is logged and never changes the child's turn.
The child budget spans every session; siblings and other families are unaffected. Counters are
pruned after two days and deleted with the child, as before.

**The Adventure Director spends at most one model call per signal** (manager ruling for AI-08,
2026-12-13). It has two optional model choices, the component (`adventure_director`) and the
pace (`director_pacing`, LAI-AI-06 D3). The pace choice runs only when no component-choice call
ran for that signal (`decide_with_call` reports it; `choose(model_call_spent=...)`, a required
keyword, honours it);
otherwise the deterministic D2 pace is used. A failed component call still counts as the
signal's call. So a signal costs what a v1 decision costs, and the turn caps and token budgets
above need no change for it. Tests: `test_director_model_choice.py::TestOneModelCallPerSignal`.

**AI-07 quest assembly** is a staff action with no child, so it is outside these child budgets
(manager ruling, 2026-12-13). It makes at most one model call per assembly, and at most five
quests per admin action. The call is checked against the AIServiceControl kill switch, Studio's
generation switch and daily staff token cap (`StudioLimits`), and the route's circuit breaker;
any closed gate gives the deterministic first candidate. Every call it makes, whatever its
outcome, is charged to that same cap: a `StaffModelSpend` row (ids and token counts only), which
Studio's `tokens_today` sums with its batches, so neither spends outside the cap that limits both.
The charge is never below real use, counting every billed send one call can make (botocore
retries up to each target's attempts, and the router's fallback to a second target). One send
is bounded by the UTF-8 bytes sent (a token covers at least one byte) plus a framing allowance,
and the request's output ceiling. A failed call is charged that bound for every send it could
have made. A call that answered is charged its reported counts plus the bound for every send
that may have preceded the answer. A call refused before anything was sent (privacy
review, every breaker open, configuration, no time left) is not charged, as in `run_turn`.

## 4. Cache safety: no cross-child leakage

A reply is reused only when **all** of these hold, checked in code on every turn:

1. the route opted in (`TurnSpec.cacheable`): only the Castle Director and the Adventure
   Director, whose prompts contain the age band plus published catalog ids and mood tags;
2. `context_source` is `DJANGO_CATALOG`;
3. there is no client-supplied text (`untrusted_context` is empty);
4. the serialized request contains neither the child's id nor the session id (otherwise no key);
5. `LAI_AI_RESPONSE_CACHE_ENABLED` is on and `AIServiceControl.response_cache_enabled` is on,
   and the global and route kill switches are off.

The key is a SHA-256 over the whole request (route, prompt version, system prompt, message parts,
schema, token and temperature limits, provider, model id, Guardrail id and version) plus the
kill-switch row's `updated_at`. Two children share a reply only when their requests are
byte-identical, so a reply can never contain anything about another child: there is nothing about
any child in the request. Different age bands, candidate sets, models or Guardrail versions never
share. Companion, tutor and NPC turns are never cached: they carry client text or child state
(relationship level, active quest, mastery).

Entries live in process memory only (bounded LRU, TTL): no model text goes to a shared store or
to disk, so the "no text in audit tables" rule is unchanged. Saving the `AIServiceControl` row in
Admin invalidates every entry on every process within 15 s. Only validated `ALLOW` replies are
stored; a director reply is an id, and what the child sees is the authored line for that id.

The cache is **off by default** because it makes a reused reply deterministic for identical
requests; turning it on is an owner decision.

## 5. Circuit breaker and timeouts

The provider's timeouts bound one call. During an outage every turn would still wait up to
`timeout x attempts` and pay for retries. The breaker counts transient failures (`TIMEOUT`,
`THROTTLED`, `UNAVAILABLE`, the provider's own `RETRYABLE_CATEGORIES`) per model client, so per
process and configuration. After `LAI_AI_BREAKER_FAILURES` within
`LAI_AI_BREAKER_WINDOW_SECONDS` it opens for `LAI_AI_BREAKER_OPEN_SECONDS`: turns get the
authored fallback at once (`ERROR` / `CIRCUIT_OPEN`, so the existing `ProviderErrors` alarm still
fires). The next call after the pause is a probe: a success closes it, a failure reopens it.
Access-denied and rejected requests do not trip it. `LAI_AI_BREAKER_FAILURES=0` turns it off.

With provider routing (LAI-AI-16, `providers/routing.py`) the routed client is built per turn,
so each breaker is keyed on a target's provider client, which the provider factory keeps per
configuration. The pipeline hands the breaker to the router, which skips a target whose breaker
is open and records every target it calls with that target's own breaker (LAI-09 retry policy,
`providers/retry.py`). A primary failure followed by a successful fallback therefore counts
against the primary, and while the primary's breaker is open turns go straight to the second
target. A turn is `CIRCUIT_OPEN` only when every target's breaker is open. After a pause, only one turn at a
time probes a recovering target (`circuit.acquire`): concurrent turns skip it as if it were still
open, until the probe's outcome is recorded or `LAI_AI_BREAKER_OPEN_SECONDS` pass. Two audit
limits: when the primary's breaker is open and too little of the turn budget is left for the
fallback, the turn is audited `CIRCUIT_OPEN`, not as a budget outcome, and the audit cannot tell
the two apart; and the local `fake` provider is built per turn, so it keeps no breaker state. That
matters little, because an unscripted fake never fails; tests inject a breaker and scripted
clients. When a fallback target refuses a request in the privacy review after the primary
failed, the audit shows the primary's failure, which was a real, charged call. (Before this change a
primary failure followed by a fallback success was recorded only as the success, and an open
primary breaker refused the turn without trying the second target.) An outbound
privacy refusal (`REQUEST_REJECTED`) reaches no provider, so it is neither charged nor counted.
A reply from a fallback target is served but never cached, because the cache key names the
primary target.

## 6. Telemetry

`ai.cost v1 <route> <HIT|STORED|MISS|SKIP> <CLOSED|OPEN|-> <failure|-> <charged_tokens>` on
logger `lai.ai`, closed vocabulary and numbers only (no ids, no text; tested). It is a separate
line so the `ai.turn v1` metric filters keep working unchanged. A cache hit's `ai.turn` line
has `source=AI`, `provider=cache` and zero tokens, so it counts in `Generations` but not in the
Bedrock latency metric. Audit rows gain `provider=cache` and failure categories
`BUDGET_EXHAUSTED` and `CIRCUIT_OPEN` (closed vocabulary; migration `0008_cost_controls`).

**Metric filters and alarms** (`infra/lib/aiGuardrailStack.ts` `addAiMonitoring`, namespace
`LearningAdventureIsland/DjangoAI`, `AI_COST_FIELDS` and `costPattern` mirror the line). Defined in
CDK and tested by synthesis in memory (`infra/lib/aiGuardrailStack.test.ts`); not deployed, which
is an owner approval. Alarms go to `lai-django-alarms-<env>`, missing data not breaching, and the
thresholds are pilot defaults (`DEFAULT_AI_ALARMS`) to confirm against real traffic in Gate A.

| Metric | From the line | Alarm |
|---|---|---|
| `CacheHits`, `CacheMisses`, `CacheStores` | cache `HIT`, `MISS`, `STORED` (a lookup that found nothing is `MISS`, or `STORED` once cached) | `cache-hit-rate`: hits / lookups under 0.05 over an hour, only once 200 lookups ran. With the cache off every line is `SKIP`, so it never fires |
| `BreakerOpenTurns` | breaker `OPEN` | `breaker-open`: 20 or more in 15 minutes |
| `BudgetExhausted` | failure `BUDGET_EXHAUSTED` | `budget-exhausted`: 50 or more in an hour |
| `ChargedTokens` | `charged_tokens` summed | `charged-tokens`: 5,000,000 or more in a day |

## 7. Settings

Declared in `lai/config/settings/base.py` from environment variables of the same name
(LAI-AI-20), with the defaults and ranges below; an out-of-range or non-integer value stops the
settings from loading. They are read through `lai/apps/ai/cost_settings.py`, which holds the same
defaults and ranges and checks them again on every turn, failing closed (`CONFIGURATION`, no
model call). The full AI engine settings table is in `docs/AI_SERVICE.md` section 5.

| Setting | Default | Range |
|---|---|---|
| `LAI_AI_SESSION_TOKENS_PER_DAY` | 120000 | 1000 to 5,000,000 |
| `LAI_AI_CHILD_TOKENS_PER_DAY` | 400000 | 1000 to 20,000,000 |
| `LAI_AI_RESPONSE_CACHE_ENABLED` | false | bool |
| `LAI_AI_RESPONSE_CACHE_TTL_SECONDS` | 3600 | 1 to 86400 |
| `LAI_AI_RESPONSE_CACHE_MAX_ENTRIES` | 2000 | 1 to 100000 |
| `LAI_AI_BREAKER_FAILURES` | 5 | 0 (off) to 1000 |
| `LAI_AI_BREAKER_WINDOW_SECONDS` | 30 | 1 to 3600 |
| `LAI_AI_BREAKER_OPEN_SECONDS` | 30 | 1 to 3600 |

## 8. Tests (fake model, no AWS)

`lai/apps/ai/tests/test_cost_controls.py`: budgets (session, child, day rollover, charging
reported and estimated tokens, no charge without a call, audit, fail closed on bad settings and
on a failing charge); kill switches (per route, Admin validation, unreadable control row); cache
(off by default, cross-child reuse with no second call, age bands never shared, client-text and
child-state routes never cached, eligibility and child-id guards, runtime switch and
invalidation, kill switch over cache, eviction of a stale reply, only `ALLOW` stored, TTL and LRU
bounds, copy isolation); breaker (open, probe, window, non-transient, off, independent clients,
an outage through the endpoint); telemetry line; load (a 50-turn session against a budget gives
exactly 34 calls; 80 castle turns across four children reach the model only for the first
child); concurrency (12 parallel charges lose nothing; cache and breaker under 8 threads).

## 9. Dependencies and remaining work (outside this ticket's paths)

- ~~**`lai/config/settings/base.py`**: declare the settings in section 7 from environment
  variables, with the same range checks.~~ Done in LAI-AI-20 (2026-12-07).
- **AI-FU-2**: operators write AI settings to SSM (`/lai/<env>/django/LAI_AI_*`); the new
  settings follow the same path. Turning the cache on in an environment is an owner decision.
- **AI-FU-1** (Trello LAI-CORE-T67; runbook `docs/AI_BEDROCK_ACCEPTANCE.md` section 5): the
  owner-run live items (rate-limit and kill-switch drills, the Studio batch, price settings, Cost
  Explorer). No code here depends on it (LAI-09, 2026-12-13). Two acceptance steps overlap, both
  owner-gated: `services/costs.py` shows a USD estimate only once the price settings are
  confirmed (tokens are counted either way), and the "Live check" below fits the same authorized
  live session.
- **`infra/lib/aiGuardrailStack.ts`**: the `ai.cost v1` metric filters and alarms are defined
  (section 6). Deploying them is an owner approval step; nothing was deployed or synthesized
  against an account.
- **Live check**: breaker thresholds and budget sizes should be confirmed against real latency and
  token usage during Gate A (`docs/AI_SERVICE.md` section 9). No live call was made here.
