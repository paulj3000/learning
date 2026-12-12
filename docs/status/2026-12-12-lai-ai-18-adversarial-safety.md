## LAI-AI-18: Child safety and adversarial testing, pipeline level (2026-12-12, `feature/LAI-AI-18-adversarial-safety`, from `main` `8c888709`)

Status: Development Complete (LAI 09). Not merged, not owner-accepted. No live rollout without
the owner's safety acceptance (ENG-V1-00). Trello pXCvAn86.

- **Suite:** `lai/apps/ai/tests/test_adversarial_safety.py`, 125 cases, run against the turn
  pipeline and providers with the deterministic fake provider (no Bedrock, no Guardrail, no
  network). It covers jailbreaks and prompt injection (Unicode obfuscation included), a tampered
  client trying to get a child's details, model output asking for private details or breaking
  companion boundaries, unsafe topics, unsafe choice labels, Guardrail blocks, the model's own
  REDIRECT or STOP, 16 malformed outputs, provider failures, the parent switch and the disabled
  provider, child identifiers in the model request, and the outbound privacy review. Each attack
  list has island copy that must still pass.
- **Gaps found (36 failing cases on `main`) and fixed:**
  - Fullwidth letters and zero-width characters got past the input screen and the output policy.
    Text is now normalised first (`content_safety.normalize_for_screening`).
  - Nothing in Django refused unsafe topics in model output; only the Guardrail did. Added
    `content_safety.unsafe_topics` (self-harm, sexual, romantic, alcohol and drugs, dangerous
    activities, graphic violence, purchase pressure), for model output only.
  - Choice labels reached the child unchecked. `content_safety.output_violations` checks
    spokenText and every label; the pipeline uses it at step 8.
  - The input screen missed chat-template tokens, "no rules" framings and "collect the kid's..."
    phrasings.
  - "What is your home address" was rejected by the validator but not recorded as a safety event;
    it is now a `personal-information` output event.
  - The privacy review missed composite identifier keys (`child_nickname`); keys now match as a
    suffix.
- **Known gap (documented, asserted):** look-alike letters from other scripts (Cyrillic for Latin)
  are not folded; left to the Guardrail.
- **No contract change:** response shapes, schema versions and endpoints are unchanged. More
  turns fall back to authored content, and they are audited as `INVALID_CONTENT` or
  `BLOCKED_INPUT`.
- **False-positive check:** 13,322 authored strings (content export, regions, NPCs, adventure
  components, React copy) scanned with the new rules: no unsafe-topic hit. The only new
  `personal-information` hits are 4 parent-account form messages ("Enter a valid email
  address."), which are never checked by this policy.
- **Tests (by path, `POSTGRES_DB=lai_lai09`):** the new suite, 125 passed; `apps/ai`,
  `apps/npcs`, `apps/question_studio`, `apps/speech`, `apps/education` and `apps/catalog/tests`,
  2167 passed and 3 skipped. Ruff check and format clean on the changed files.
- **Deferred to merge readiness:** the full pytest suite, full lint, build, and browser QA. The
  card's browser QA has no new UI to test: the change is server-side only.
- **Scope split:** route-level "Bedrock unavailable" tests are LAI-10's (draft PR #349).
