# LAI-09: request-shaped contact-detail rule in the shared boundary policy (P0, LAI-AI-18 review N1)

**Status:** Development Complete (draft PR from main `7da07f8f`). Not merged, no owner acceptance.

- **Defect (review N1, on main since #362):** LAI-AI-18 added
  `\b(home address|phone number|e-?mail address)\b` to `boundary_violations`. It matched a mere
  mention, so the shared policy flagged child-safety copy such as "Never share your phone number
  with a stranger." That policy is used by the catalog, Question Studio, adventure components,
  speech, NPC persona and education gates, and by model output.
- **Fix:** the rule is request-shaped. It needs a request verb before "your" and the contact
  detail: what is / what's, tell me, give me, send me, share with me, can I have, may I have,
  I need. Real requests ("What is your home address?", "Tell me your email address.", "Can I have
  your email, please?") are still caught and still recorded as personal-information safety
  events.
- **Known gap, not changed:** `requests_personal_information` ports the TypeScript validator
  (golden-vector parity) and has always flagged a bare mention. The catalog, Question Studio,
  component, speech, persona and written-story gates also call it, so they still refuse such
  copy, exactly as before LAI-AI-18. Only education story scenes rely on `boundary_violations`
  alone, and they now accept safety advice again. Making the other gates accept it changes the
  parity contract: an owner and contract decision. A test keeps the gap visible.
- **Also:** the turn-budget docs (`providers/deadline.py`, `docs/AI_SERVICE.md`) now say the bound
  is on the SDK's timeouts (connect and read timeout times attempts, plus back-off), not a hard
  wall-clock cancel. This was review feedback on #375.
- **Tests:** `test_adversarial_safety.py`, 140 passed. That is 15 new cases: 5 pieces of safety
  advice pass, 7 requests are caught, and 3 known-gap assertions. The regression run across
  `apps/ai`, `npcs`, `question_studio`, `speech`, `education`, `catalog/tests` and
  `game_sessions` gave 2,928 passed and 3 skipped, run with `POSTGRES_DB=lai_lai09` and `-n 4`.
  The authored-content scan covered 13,335 strings with 0 hits; before the fix it had 4 hits on
  the contact-detail phrase.
- **Deferred to merge readiness:** full suite, full lint and build.
